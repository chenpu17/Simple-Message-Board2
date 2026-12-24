use crate::db::models::*;
use sqlx::{
    sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous},
    Row, SqlitePool,
};
use std::collections::HashMap;
use std::str::FromStr;
use std::time::Duration;

/// 转义LIKE查询中的通配符，防止通配符注入
fn escape_like_pattern(query: &str) -> String {
    query
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

#[derive(Clone)]
pub struct Repository {
    pool: SqlitePool,
}

impl Repository {
    pub async fn new(database_url: &str) -> Result<Self, sqlx::Error> {
        // 配置SQLite连接选项：启用外键约束、超时等待；文件库额外启用 WAL 与 NORMAL 同步
        let is_memory = database_url.contains(":memory:");
        let mut options = SqliteConnectOptions::from_str(database_url)?
            .pragma("foreign_keys", "ON")
            .busy_timeout(Duration::from_millis(5000));

        if !is_memory {
            options = options
                .journal_mode(SqliteJournalMode::Wal)
                .synchronous(SqliteSynchronous::Normal);
        }

        // 创建连接池，确保每个连接都应用PRAGMA
        let pool = SqlitePoolOptions::new().connect_with(options).await?;

        let repo = Repository { pool };
        repo.init_tables().await?;
        repo.create_indexes().await?;
        Ok(repo)
    }

    async fn create_indexes(&self) -> Result<(), sqlx::Error> {
        let indexes = [
            "CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at)",
            "CREATE INDEX IF NOT EXISTS idx_messages_source_ip ON messages(source_ip)",
            "CREATE INDEX IF NOT EXISTS idx_messages_pinned_id ON messages(is_pinned DESC, id DESC)",
            "CREATE INDEX IF NOT EXISTS idx_replies_message_id ON replies(message_id)",
            "CREATE INDEX IF NOT EXISTS idx_replies_created_at ON replies(created_at)",
            "CREATE INDEX IF NOT EXISTS idx_message_tags_tag_id ON message_tags(tag_id)",
            "CREATE INDEX IF NOT EXISTS idx_daily_stats_date ON daily_stats(date)",
            "CREATE INDEX IF NOT EXISTS idx_daily_ip_stats_date ON daily_ip_stats(date)",
            "CREATE INDEX IF NOT EXISTS idx_daily_ip_stats_source_ip ON daily_ip_stats(source_ip)",
        ];

        for idx in indexes {
            sqlx::query(idx).execute(&self.pool).await?;
        }
        Ok(())
    }

    pub async fn init_tables(&self) -> Result<(), sqlx::Error> {
        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                source_ip TEXT NOT NULL DEFAULT '',
                updated_at TEXT,
                is_pinned INTEGER NOT NULL DEFAULT 0
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        let message_columns = sqlx::query("PRAGMA table_info(messages)")
            .fetch_all(&self.pool)
            .await?;
        let has_col = |target: &str| {
            message_columns.iter().any(|column| {
                column
                    .try_get::<String, _>("name")
                    .map(|name| name == target)
                    .unwrap_or(false)
            })
        };

        if !has_col("source_ip") {
            sqlx::query("ALTER TABLE messages ADD COLUMN source_ip TEXT NOT NULL DEFAULT ''")
                .execute(&self.pool)
                .await?;
        }
        if !has_col("updated_at") {
            sqlx::query("ALTER TABLE messages ADD COLUMN updated_at TEXT")
                .execute(&self.pool)
                .await?;
        }
        if !has_col("is_pinned") {
            sqlx::query("ALTER TABLE messages ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0")
                .execute(&self.pool)
                .await?;
        }

        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS tags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                color TEXT NOT NULL DEFAULT '#3b82f6'
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS message_tags (
                message_id INTEGER NOT NULL,
                tag_id INTEGER NOT NULL,
                PRIMARY KEY (message_id, tag_id),
                FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
                FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS replies (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                message_id INTEGER NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS stats (
                key TEXT PRIMARY KEY,
                value INTEGER NOT NULL DEFAULT 0
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS daily_stats (
                date TEXT PRIMARY KEY,
                message_count INTEGER NOT NULL DEFAULT 0,
                reply_count INTEGER NOT NULL DEFAULT 0
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS daily_ip_stats (
                date TEXT NOT NULL,
                source_ip TEXT NOT NULL,
                message_count INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (date, source_ip)
            )
            "#,
        )
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    // Message operations
    pub async fn create_message_with_ip(
        &self,
        content: &str,
        created_at: &str,
        source_ip: &str,
    ) -> Result<i64, sqlx::Error> {
        let result =
            sqlx::query("INSERT INTO messages (content, created_at, source_ip) VALUES (?, ?, ?)")
                .bind(content)
                .bind(created_at)
                .bind(source_ip)
                .execute(&self.pool)
                .await?;
        Ok(result.last_insert_rowid())
    }

    pub async fn create_message(
        &self,
        content: &str,
        created_at: &str,
    ) -> Result<i64, sqlx::Error> {
        self.create_message_with_ip(content, created_at, "").await
    }

    /// 原子事务创建留言（同时更新统计、关联标签与清理超出上限的旧留言）
    pub async fn create_message_atomic(
        &self,
        content: &str,
        created_at: &str,
        today: &str,
        source_ip: &str,
        tag_names: &[&str],
        max_messages: i64,
    ) -> Result<i64, sqlx::Error> {
        let mut tx = self.pool.begin().await?;

        let result =
            sqlx::query("INSERT INTO messages (content, created_at, source_ip) VALUES (?, ?, ?)")
                .bind(content)
                .bind(created_at)
                .bind(source_ip)
                .execute(&mut *tx)
                .await?;
        let message_id = result.last_insert_rowid();

        sqlx::query(
            "INSERT INTO stats (key, value) VALUES ('total_messages_ever', 1) ON CONFLICT(key) DO UPDATE SET value = value + 1",
        )
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            r#"
            INSERT INTO daily_stats (date, message_count, reply_count) VALUES (?, 1, 0)
            ON CONFLICT(date) DO UPDATE SET message_count = message_count + 1
            "#,
        )
        .bind(today)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            r#"
            INSERT INTO daily_ip_stats (date, source_ip, message_count) VALUES (?, ?, 1)
            ON CONFLICT(date, source_ip) DO UPDATE SET message_count = message_count + 1
            "#,
        )
        .bind(today)
        .bind(source_ip)
        .execute(&mut *tx)
        .await?;

        for &name in tag_names {
            let color = Self::generate_tag_color(name);
            sqlx::query("INSERT OR IGNORE INTO tags (name, color) VALUES (?, ?)")
                .bind(name)
                .bind(&color)
                .execute(&mut *tx)
                .await?;

            let tag_id: (i64,) = sqlx::query_as("SELECT id FROM tags WHERE name = ?")
                .bind(name)
                .fetch_one(&mut *tx)
                .await?;

            sqlx::query("INSERT OR IGNORE INTO message_tags (message_id, tag_id) VALUES (?, ?)")
                .bind(message_id)
                .bind(tag_id.0)
                .execute(&mut *tx)
                .await?;
        }

        let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM messages")
            .fetch_one(&mut *tx)
            .await?;
        if count.0 > max_messages {
            let delete_count = count.0 - max_messages;
            // 优先保留置顶留言
            sqlx::query(
                "DELETE FROM messages WHERE id IN (SELECT id FROM messages ORDER BY is_pinned ASC, id ASC LIMIT ?)",
            )
            .bind(delete_count)
            .execute(&mut *tx)
            .await?;
        }

        tx.commit().await?;
        Ok(message_id)
    }

    /// 编辑留言正文（可选同步替换标签）
    pub async fn update_message(
        &self,
        id: i64,
        content: &str,
        updated_at: &str,
        tag_names: Option<&[&str]>,
    ) -> Result<bool, sqlx::Error> {
        let mut tx = self.pool.begin().await?;

        let result = sqlx::query("UPDATE messages SET content = ?, updated_at = ? WHERE id = ?")
            .bind(content)
            .bind(updated_at)
            .bind(id)
            .execute(&mut *tx)
            .await?;

        if result.rows_affected() == 0 {
            tx.rollback().await?;
            return Ok(false);
        }

        if let Some(names) = tag_names {
            sqlx::query("DELETE FROM message_tags WHERE message_id = ?")
                .bind(id)
                .execute(&mut *tx)
                .await?;

            for &name in names {
                let color = Self::generate_tag_color(name);
                sqlx::query("INSERT OR IGNORE INTO tags (name, color) VALUES (?, ?)")
                    .bind(name)
                    .bind(&color)
                    .execute(&mut *tx)
                    .await?;

                let tag_id: (i64,) = sqlx::query_as("SELECT id FROM tags WHERE name = ?")
                    .bind(name)
                    .fetch_one(&mut *tx)
                    .await?;

                sqlx::query(
                    "INSERT OR IGNORE INTO message_tags (message_id, tag_id) VALUES (?, ?)",
                )
                .bind(id)
                .bind(tag_id.0)
                .execute(&mut *tx)
                .await?;
            }
        }

        tx.commit().await?;
        Ok(true)
    }

    /// 原子切换留言置顶状态，返回新状态（不存在返回 None）
    pub async fn toggle_pin_message(&self, id: i64) -> Result<Option<bool>, sqlx::Error> {
        let updated: Option<(i64,)> = sqlx::query_as(
            "UPDATE messages SET is_pinned = CASE WHEN is_pinned = 0 THEN 1 ELSE 0 END WHERE id = ? RETURNING is_pinned",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await?;

        Ok(updated.map(|(v,)| v != 0))
    }

    pub async fn get_messages(
        &self,
        page: i64,
        per_page: i64,
    ) -> Result<Vec<Message>, sqlx::Error> {
        let offset = (page - 1) * per_page;
        sqlx::query_as::<_, Message>(
            "SELECT id, content, created_at, updated_at, is_pinned FROM messages ORDER BY is_pinned DESC, id DESC LIMIT ? OFFSET ?",
        )
        .bind(per_page)
        .bind(offset)
        .fetch_all(&self.pool)
        .await
    }

    pub async fn get_message_with_details(
        &self,
        id: i64,
    ) -> Result<Option<MessageWithDetails>, sqlx::Error> {
        let message = sqlx::query_as::<_, Message>(
            "SELECT id, content, created_at, updated_at, is_pinned FROM messages WHERE id = ?",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await?;

        let Some(msg) = message else {
            return Ok(None);
        };

        let mut tags_map = self.get_tags_for_messages_batch(&[msg.id]).await?;
        let mut replies_map = self.get_replies_for_messages_batch(&[msg.id]).await?;

        Ok(Some(MessageWithDetails {
            id: msg.id,
            content: msg.content,
            created_at: msg.created_at,
            updated_at: msg.updated_at,
            is_pinned: msg.is_pinned,
            tags: tags_map.remove(&msg.id).unwrap_or_default(),
            replies: replies_map.remove(&msg.id).unwrap_or_default(),
        }))
    }

    pub async fn delete_message(&self, id: i64) -> Result<(), sqlx::Error> {
        sqlx::query("DELETE FROM messages WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn count_messages(&self) -> Result<i64, sqlx::Error> {
        let result: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM messages")
            .fetch_one(&self.pool)
            .await?;
        Ok(result.0)
    }

    pub async fn count_search_messages(&self, query: &str) -> Result<i64, sqlx::Error> {
        let search_pattern = format!("%{}%", escape_like_pattern(query));
        let result: (i64,) = sqlx::query_as(
            r#"
            SELECT COUNT(*) FROM messages m
            WHERE m.content LIKE ? ESCAPE '\'
               OR EXISTS (
                   SELECT 1 FROM replies r
                   WHERE r.message_id = m.id AND r.content LIKE ? ESCAPE '\'
               )
            "#,
        )
        .bind(&search_pattern)
        .bind(&search_pattern)
        .fetch_one(&self.pool)
        .await?;
        Ok(result.0)
    }

    pub async fn count_messages_by_tag(&self, tag_id: i64) -> Result<i64, sqlx::Error> {
        let result: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM message_tags WHERE tag_id = ?")
            .bind(tag_id)
            .fetch_one(&self.pool)
            .await?;
        Ok(result.0)
    }

    /// 联合条件计数（支持搜索词 + 标签筛选同时生效，搜索范围覆盖留言与回复）
    pub async fn count_query_messages(
        &self,
        search: Option<&str>,
        tag_id: Option<i64>,
    ) -> Result<i64, sqlx::Error> {
        let search = search.map(str::trim).filter(|s| !s.is_empty());
        match (search, tag_id) {
            (Some(q), Some(tid)) => {
                let pattern = format!("%{}%", escape_like_pattern(q));
                let result: (i64,) = sqlx::query_as(
                    r#"
                    SELECT COUNT(*) FROM messages m
                    JOIN message_tags mt ON m.id = mt.message_id
                    WHERE mt.tag_id = ?
                      AND (
                          m.content LIKE ? ESCAPE '\'
                          OR EXISTS (
                              SELECT 1 FROM replies r
                              WHERE r.message_id = m.id AND r.content LIKE ? ESCAPE '\'
                          )
                      )
                    "#,
                )
                .bind(tid)
                .bind(&pattern)
                .bind(&pattern)
                .fetch_one(&self.pool)
                .await?;
                Ok(result.0)
            }
            (Some(q), None) => self.count_search_messages(q).await,
            (None, Some(tid)) => self.count_messages_by_tag(tid).await,
            (None, None) => self.count_messages().await,
        }
    }

    /// 联合条件分页查询（置顶优先，支持搜索词 + 标签筛选同时生效，搜索覆盖留言与回复）
    pub async fn query_messages_with_tags_batch(
        &self,
        search: Option<&str>,
        tag_id: Option<i64>,
        page: i64,
        per_page: i64,
    ) -> Result<Vec<MessageWithTags>, sqlx::Error> {
        let search = search.map(str::trim).filter(|s| !s.is_empty());
        let offset = (page - 1) * per_page;

        let messages = match (search, tag_id) {
            (Some(q), Some(tid)) => {
                let pattern = format!("%{}%", escape_like_pattern(q));
                sqlx::query_as::<_, Message>(
                    r#"
                    SELECT m.id, m.content, m.created_at, m.updated_at, m.is_pinned
                    FROM messages m
                    JOIN message_tags mt ON m.id = mt.message_id
                    WHERE mt.tag_id = ?
                      AND (
                          m.content LIKE ? ESCAPE '\'
                          OR EXISTS (
                              SELECT 1 FROM replies r
                              WHERE r.message_id = m.id AND r.content LIKE ? ESCAPE '\'
                          )
                      )
                    ORDER BY m.is_pinned DESC, m.id DESC
                    LIMIT ? OFFSET ?
                    "#,
                )
                .bind(tid)
                .bind(&pattern)
                .bind(&pattern)
                .bind(per_page)
                .bind(offset)
                .fetch_all(&self.pool)
                .await?
            }
            (Some(q), None) => {
                let pattern = format!("%{}%", escape_like_pattern(q));
                sqlx::query_as::<_, Message>(
                    r#"
                    SELECT m.id, m.content, m.created_at, m.updated_at, m.is_pinned
                    FROM messages m
                    WHERE m.content LIKE ? ESCAPE '\'
                       OR EXISTS (
                           SELECT 1 FROM replies r
                           WHERE r.message_id = m.id AND r.content LIKE ? ESCAPE '\'
                       )
                    ORDER BY m.is_pinned DESC, m.id DESC
                    LIMIT ? OFFSET ?
                    "#,
                )
                .bind(&pattern)
                .bind(&pattern)
                .bind(per_page)
                .bind(offset)
                .fetch_all(&self.pool)
                .await?
            }
            (None, Some(tid)) => {
                sqlx::query_as::<_, Message>(
                    r#"
                    SELECT m.id, m.content, m.created_at, m.updated_at, m.is_pinned
                    FROM messages m
                    JOIN message_tags mt ON m.id = mt.message_id
                    WHERE mt.tag_id = ?
                    ORDER BY m.is_pinned DESC, m.id DESC
                    LIMIT ? OFFSET ?
                    "#,
                )
                .bind(tid)
                .bind(per_page)
                .bind(offset)
                .fetch_all(&self.pool)
                .await?
            }
            (None, None) => self.get_messages(page, per_page).await?,
        };

        self.attach_tags_batch(messages).await
    }

    async fn attach_tags_batch(
        &self,
        messages: Vec<Message>,
    ) -> Result<Vec<MessageWithTags>, sqlx::Error> {
        if messages.is_empty() {
            return Ok(Vec::new());
        }

        let message_ids: Vec<i64> = messages.iter().map(|m| m.id).collect();
        let all_tags = self.get_tags_for_messages_batch(&message_ids).await?;

        Ok(messages
            .into_iter()
            .map(|msg| {
                let tags = all_tags.get(&msg.id).cloned().unwrap_or_default();
                MessageWithTags {
                    id: msg.id,
                    content: msg.content,
                    created_at: msg.created_at,
                    updated_at: msg.updated_at,
                    is_pinned: msg.is_pinned,
                    tags,
                }
            })
            .collect())
    }

    // Tag operations (竞态安全：INSERT OR IGNORE + SELECT)
    pub async fn get_or_create_tag(&self, name: &str) -> Result<Tag, sqlx::Error> {
        let color = Self::generate_tag_color(name);
        sqlx::query("INSERT OR IGNORE INTO tags (name, color) VALUES (?, ?)")
            .bind(name)
            .bind(&color)
            .execute(&self.pool)
            .await?;

        sqlx::query_as::<_, Tag>("SELECT id, name, color FROM tags WHERE name = ?")
            .bind(name)
            .fetch_one(&self.pool)
            .await
    }

    fn generate_tag_color(name: &str) -> String {
        let colors = [
            "#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16",
        ];
        let hash = name
            .bytes()
            .fold(0usize, |acc, b| acc.wrapping_add(b as usize));
        colors[hash % colors.len()].to_string()
    }

    pub async fn add_tag_to_message(
        &self,
        message_id: i64,
        tag_id: i64,
    ) -> Result<(), sqlx::Error> {
        sqlx::query("INSERT OR IGNORE INTO message_tags (message_id, tag_id) VALUES (?, ?)")
            .bind(message_id)
            .bind(tag_id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn get_tags_with_count(&self) -> Result<Vec<TagWithCount>, sqlx::Error> {
        sqlx::query_as::<_, TagWithCount>(
            r#"
            SELECT t.id, t.name, t.color, COUNT(mt.message_id) as count
            FROM tags t
            LEFT JOIN message_tags mt ON t.id = mt.tag_id
            GROUP BY t.id
            ORDER BY t.name
            "#,
        )
        .fetch_all(&self.pool)
        .await
    }

    /// 仅返回至少被 1 条留言引用的活跃标签（用于侧边栏与看板展示）
    pub async fn get_active_tags_with_count(&self) -> Result<Vec<TagWithCount>, sqlx::Error> {
        sqlx::query_as::<_, TagWithCount>(
            r#"
            SELECT t.id, t.name, t.color, COUNT(mt.message_id) as count
            FROM tags t
            JOIN message_tags mt ON t.id = mt.tag_id
            GROUP BY t.id
            HAVING COUNT(mt.message_id) > 0
            ORDER BY count DESC, t.name ASC
            "#,
        )
        .fetch_all(&self.pool)
        .await
    }

    // Reply operations
    pub async fn create_reply(
        &self,
        message_id: i64,
        content: &str,
        created_at: &str,
    ) -> Result<i64, sqlx::Error> {
        let result =
            sqlx::query("INSERT INTO replies (message_id, content, created_at) VALUES (?, ?, ?)")
                .bind(message_id)
                .bind(content)
                .bind(created_at)
                .execute(&self.pool)
                .await?;
        Ok(result.last_insert_rowid())
    }

    pub async fn create_reply_atomic(
        &self,
        message_id: i64,
        content: &str,
        created_at: &str,
        today: &str,
    ) -> Result<i64, sqlx::Error> {
        let mut tx = self.pool.begin().await?;
        let result =
            sqlx::query("INSERT INTO replies (message_id, content, created_at) VALUES (?, ?, ?)")
                .bind(message_id)
                .bind(content)
                .bind(created_at)
                .execute(&mut *tx)
                .await?;
        let reply_id = result.last_insert_rowid();

        sqlx::query(
            r#"
            INSERT INTO daily_stats (date, message_count, reply_count) VALUES (?, 0, 1)
            ON CONFLICT(date) DO UPDATE SET reply_count = reply_count + 1
            "#,
        )
        .bind(today)
        .execute(&mut *tx)
        .await?;

        tx.commit().await?;
        Ok(reply_id)
    }

    pub async fn delete_reply(&self, id: i64) -> Result<(), sqlx::Error> {
        sqlx::query("DELETE FROM replies WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    // Stats operations
    pub async fn get_stat(&self, key: &str) -> Result<i64, sqlx::Error> {
        let result: Option<(i64,)> = sqlx::query_as("SELECT value FROM stats WHERE key = ?")
            .bind(key)
            .fetch_optional(&self.pool)
            .await?;

        Ok(result.map(|r| r.0).unwrap_or(0))
    }

    pub async fn increment_stat(&self, key: &str) -> Result<(), sqlx::Error> {
        sqlx::query(
            "INSERT INTO stats (key, value) VALUES (?, 1) ON CONFLICT(key) DO UPDATE SET value = value + 1"
        )
        .bind(key)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn get_total_replies(&self) -> Result<i64, sqlx::Error> {
        let result: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM replies")
            .fetch_one(&self.pool)
            .await?;
        Ok(result.0)
    }

    pub async fn get_daily_stats(&self) -> Result<Vec<DailyStat>, sqlx::Error> {
        sqlx::query_as::<_, DailyStat>(
            "SELECT date, message_count, reply_count FROM daily_stats ORDER BY date DESC LIMIT 30",
        )
        .fetch_all(&self.pool)
        .await
    }

    pub async fn update_daily_stats(
        &self,
        date: &str,
        is_message: bool,
    ) -> Result<(), sqlx::Error> {
        if is_message {
            sqlx::query(
                r#"
                INSERT INTO daily_stats (date, message_count, reply_count) VALUES (?, 1, 0)
                ON CONFLICT(date) DO UPDATE SET message_count = message_count + 1
                "#,
            )
            .bind(date)
            .execute(&self.pool)
            .await?;
        } else {
            sqlx::query(
                r#"
                INSERT INTO daily_stats (date, message_count, reply_count) VALUES (?, 0, 1)
                ON CONFLICT(date) DO UPDATE SET reply_count = reply_count + 1
                "#,
            )
            .bind(date)
            .execute(&self.pool)
            .await?;
        }
        Ok(())
    }

    pub async fn update_daily_ip_stats(
        &self,
        date: &str,
        source_ip: &str,
    ) -> Result<(), sqlx::Error> {
        sqlx::query(
            r#"
            INSERT INTO daily_ip_stats (date, source_ip, message_count) VALUES (?, ?, 1)
            ON CONFLICT(date, source_ip) DO UPDATE SET message_count = message_count + 1
            "#,
        )
        .bind(date)
        .bind(source_ip)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn get_daily_ip_stats(&self, limit: i64) -> Result<Vec<DailyIpStat>, sqlx::Error> {
        sqlx::query_as::<_, DailyIpStat>(
            r#"
            SELECT date, source_ip, message_count
            FROM daily_ip_stats
            ORDER BY date DESC, message_count DESC, source_ip ASC
            LIMIT ?
            "#,
        )
        .bind(limit)
        .fetch_all(&self.pool)
        .await
    }

    pub async fn get_unique_source_ip_count(&self) -> Result<i64, sqlx::Error> {
        let result: (i64,) = sqlx::query_as(
            "SELECT COUNT(DISTINCT source_ip) FROM messages WHERE source_ip IS NOT NULL AND source_ip != ''",
        )
        .fetch_one(&self.pool)
        .await?;
        Ok(result.0)
    }

    pub async fn get_database_size_bytes(&self) -> Result<i64, sqlx::Error> {
        let page_count: (i64,) = sqlx::query_as("PRAGMA page_count")
            .fetch_one(&self.pool)
            .await?;
        let page_size: (i64,) = sqlx::query_as("PRAGMA page_size")
            .fetch_one(&self.pool)
            .await?;
        Ok(page_count.0.saturating_mul(page_size.0))
    }

    /// 健康检查：验证数据库连接可用
    pub async fn health_check(&self) -> Result<(), sqlx::Error> {
        let _: (i64,) = sqlx::query_as("SELECT 1").fetch_one(&self.pool).await?;
        Ok(())
    }

    // Cleanup old messages (单条原子 SQL，优先保留置顶留言)
    pub async fn cleanup_old_messages(&self, max_count: i64) -> Result<(), sqlx::Error> {
        sqlx::query(
            "DELETE FROM messages WHERE id IN (SELECT id FROM messages ORDER BY is_pinned ASC, id ASC LIMIT MAX(0, (SELECT COUNT(*) FROM messages) - ?))",
        )
        .bind(max_count)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    // API: Get messages with details
    pub async fn get_messages_since(
        &self,
        since_id: i64,
        limit: i64,
    ) -> Result<Vec<MessageWithDetails>, sqlx::Error> {
        let messages = sqlx::query_as::<_, Message>(
            "SELECT id, content, created_at, updated_at, is_pinned FROM messages WHERE id > ? ORDER BY id ASC LIMIT ?",
        )
        .bind(since_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        self.attach_details_batch(messages).await
    }

    /// 导出全部留言（含标签与回复，按置顶优先、倒序排列）
    pub async fn get_all_messages_with_details(
        &self,
    ) -> Result<Vec<MessageWithDetails>, sqlx::Error> {
        let messages = sqlx::query_as::<_, Message>(
            "SELECT id, content, created_at, updated_at, is_pinned FROM messages ORDER BY is_pinned DESC, id DESC",
        )
        .fetch_all(&self.pool)
        .await?;

        self.attach_details_batch(messages).await
    }

    /// 导出全部留言（按时间倒序 id DESC，供 JSON 备份无损还原顺序）
    pub async fn get_all_messages_chronological_with_details(
        &self,
    ) -> Result<Vec<MessageWithDetails>, sqlx::Error> {
        let messages = sqlx::query_as::<_, Message>(
            "SELECT id, content, created_at, updated_at, is_pinned FROM messages ORDER BY id DESC",
        )
        .fetch_all(&self.pool)
        .await?;

        self.attach_details_batch(messages).await
    }

    fn normalize_rfc3339_or_default(raw: &str, fallback: &str) -> String {
        let trimmed = raw.trim();
        if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(trimmed) {
            dt.with_timezone(&chrono::Utc)
                .format("%Y-%m-%dT%H:%M:%SZ")
                .to_string()
        } else {
            fallback.to_string()
        }
    }

    fn normalize_optional_rfc3339(raw: Option<&str>) -> Option<String> {
        raw.and_then(|s| {
            let trimmed = s.trim();
            chrono::DateTime::parse_from_rfc3339(trimmed)
                .ok()
                .map(|dt| {
                    dt.with_timezone(&chrono::Utc)
                        .format("%Y-%m-%dT%H:%M:%SZ")
                        .to_string()
                })
        })
    }

    /// 批量导入留言（单个事务内完成，严格校验时间戳、数量上限与去重）
    #[allow(clippy::too_many_arguments)]
    pub async fn import_messages(
        &self,
        items: &[ExportMessage],
        max_message_len: usize,
        max_reply_len: usize,
        max_tag_len: usize,
        max_tags_per_message: usize,
        max_replies_per_message: usize,
        max_messages: i64,
    ) -> Result<usize, sqlx::Error> {
        let mut tx = self.pool.begin().await?;
        let mut imported = 0usize;
        let fallback_now = crate::utils::now_iso();
        let cap = (max_messages.max(0) as usize).min(items.len());

        // 按时间正序插入以保持 ID 顺序自然
        for item in items.iter().take(cap).rev() {
            let content = item.content.trim();
            if content.is_empty() || content.chars().count() > max_message_len {
                continue;
            }
            let created_at = Self::normalize_rfc3339_or_default(&item.created_at, &fallback_now);
            let updated_at = Self::normalize_optional_rfc3339(item.updated_at.as_deref());

            let res = sqlx::query(
                "INSERT INTO messages (content, created_at, source_ip, updated_at, is_pinned) VALUES (?, ?, 'import', ?, ?)",
            )
            .bind(content)
            .bind(&created_at)
            .bind(&updated_at)
            .bind(if item.is_pinned { 1i64 } else { 0i64 })
            .execute(&mut *tx)
            .await?;
            let message_id = res.last_insert_rowid();

            let mut seen_tags = std::collections::HashSet::new();
            for raw_tag in &item.tags {
                let tag_name = raw_tag.trim();
                if tag_name.is_empty() || tag_name.chars().count() > max_tag_len {
                    continue;
                }
                if !seen_tags.insert(tag_name.to_lowercase()) {
                    continue;
                }
                if seen_tags.len() > max_tags_per_message {
                    break;
                }
                let color = Self::generate_tag_color(tag_name);
                sqlx::query("INSERT OR IGNORE INTO tags (name, color) VALUES (?, ?)")
                    .bind(tag_name)
                    .bind(&color)
                    .execute(&mut *tx)
                    .await?;
                let tag_id: (i64,) = sqlx::query_as("SELECT id FROM tags WHERE name = ?")
                    .bind(tag_name)
                    .fetch_one(&mut *tx)
                    .await?;
                sqlx::query(
                    "INSERT OR IGNORE INTO message_tags (message_id, tag_id) VALUES (?, ?)",
                )
                .bind(message_id)
                .bind(tag_id.0)
                .execute(&mut *tx)
                .await?;
            }

            let mut imported_replies = 0usize;
            for reply in &item.replies {
                if imported_replies >= max_replies_per_message {
                    break;
                }
                let r_content = reply.content.trim();
                if r_content.is_empty() || r_content.chars().count() > max_reply_len {
                    continue;
                }
                let r_time = Self::normalize_rfc3339_or_default(&reply.created_at, &created_at);
                sqlx::query(
                    "INSERT INTO replies (message_id, content, created_at) VALUES (?, ?, ?)",
                )
                .bind(message_id)
                .bind(r_content)
                .bind(&r_time)
                .execute(&mut *tx)
                .await?;
                imported_replies += 1;
            }

            imported += 1;
        }

        if imported > 0 {
            sqlx::query(
                "INSERT INTO stats (key, value) VALUES ('total_messages_ever', ?) ON CONFLICT(key) DO UPDATE SET value = value + ?",
            )
            .bind(imported as i64)
            .bind(imported as i64)
            .execute(&mut *tx)
            .await?;

            let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM messages")
                .fetch_one(&mut *tx)
                .await?;
            if count.0 > max_messages {
                let delete_count = count.0 - max_messages;
                sqlx::query(
                    "DELETE FROM messages WHERE id IN (SELECT id FROM messages ORDER BY is_pinned ASC, id ASC LIMIT ?)",
                )
                .bind(delete_count)
                .execute(&mut *tx)
                .await?;
            }
        }

        tx.commit().await?;
        Ok(imported)
    }

    async fn attach_details_batch(
        &self,
        messages: Vec<Message>,
    ) -> Result<Vec<MessageWithDetails>, sqlx::Error> {
        if messages.is_empty() {
            return Ok(Vec::new());
        }

        let message_ids: Vec<i64> = messages.iter().map(|m| m.id).collect();
        let all_tags = self.get_tags_for_messages_batch(&message_ids).await?;
        let all_replies = self.get_replies_for_messages_batch(&message_ids).await?;

        Ok(messages
            .into_iter()
            .map(|msg| {
                let tags = all_tags.get(&msg.id).cloned().unwrap_or_default();
                let replies = all_replies.get(&msg.id).cloned().unwrap_or_default();
                MessageWithDetails {
                    id: msg.id,
                    content: msg.content,
                    created_at: msg.created_at,
                    updated_at: msg.updated_at,
                    is_pinned: msg.is_pinned,
                    tags,
                    replies,
                }
            })
            .collect())
    }

    // Batch operations to fix N+1 queries
    pub async fn get_tags_for_messages_batch(
        &self,
        message_ids: &[i64],
    ) -> Result<HashMap<i64, Vec<Tag>>, sqlx::Error> {
        if message_ids.is_empty() {
            return Ok(HashMap::new());
        }

        let mut result: HashMap<i64, Vec<Tag>> = HashMap::new();
        // 分块查询以避免超出 SQLite 变量上限（999）
        for chunk in message_ids.chunks(500) {
            let placeholders: Vec<&str> = chunk.iter().map(|_| "?").collect();
            let sql = format!(
                "SELECT t.id, t.name, t.color, mt.message_id FROM tags t JOIN message_tags mt ON t.id = mt.tag_id WHERE mt.message_id IN ({})",
                placeholders.join(",")
            );

            let mut query = sqlx::query(&sql);
            for &id in chunk {
                query = query.bind(id);
            }

            let rows = query.fetch_all(&self.pool).await?;
            for row in rows {
                let message_id: i64 = row.try_get("message_id")?;
                let tag = Tag {
                    id: row.try_get("id")?,
                    name: row.try_get("name")?,
                    color: row.try_get("color")?,
                };
                result.entry(message_id).or_default().push(tag);
            }
        }

        Ok(result)
    }

    pub async fn get_replies_for_messages_batch(
        &self,
        message_ids: &[i64],
    ) -> Result<HashMap<i64, Vec<Reply>>, sqlx::Error> {
        if message_ids.is_empty() {
            return Ok(HashMap::new());
        }

        let mut result: HashMap<i64, Vec<Reply>> = HashMap::new();
        for chunk in message_ids.chunks(500) {
            let placeholders: Vec<&str> = chunk.iter().map(|_| "?").collect();
            let sql = format!(
                "SELECT id, message_id, content, created_at FROM replies WHERE message_id IN ({}) ORDER BY id ASC",
                placeholders.join(",")
            );

            let mut query = sqlx::query(&sql);
            for &id in chunk {
                query = query.bind(id);
            }

            let rows = query.fetch_all(&self.pool).await?;
            for row in rows {
                let message_id: i64 = row.try_get("message_id")?;
                let reply = Reply {
                    id: row.try_get("id")?,
                    message_id,
                    content: row.try_get("content")?,
                    created_at: row.try_get("created_at")?,
                };
                result.entry(message_id).or_default().push(reply);
            }
        }

        Ok(result)
    }

    // Dashboard real data queries
    pub async fn get_average_message_length(&self) -> Result<f64, sqlx::Error> {
        let result: (f64,) =
            sqlx::query_as("SELECT COALESCE(AVG(LENGTH(content)), 0.0) FROM messages")
                .fetch_one(&self.pool)
                .await?;
        Ok(result.0)
    }

    /// 按服务器本地时区统计 24 小时留言分布（过滤非法时间戳防止单条脏数据清空整张图表）
    pub async fn get_hourly_distribution(&self) -> Result<Vec<i64>, sqlx::Error> {
        let rows: Vec<(Option<i32>, i64)> = sqlx::query_as(
            r#"
            SELECT CAST(strftime('%H', created_at, 'localtime') AS INTEGER) as hour, COUNT(*) as count
            FROM messages
            WHERE strftime('%H', created_at, 'localtime') IS NOT NULL
            GROUP BY hour
            ORDER BY hour
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        let mut hourly = vec![0i64; 24];
        for (hour_opt, count) in rows {
            if let Some(hour) = hour_opt {
                if (0..24).contains(&hour) {
                    hourly[hour as usize] = count;
                }
            }
        }
        Ok(hourly)
    }

    pub async fn get_top_messages_by_replies(
        &self,
        limit: i64,
    ) -> Result<Vec<(String, i64)>, sqlx::Error> {
        let rows: Vec<(String, i64)> = sqlx::query_as(
            r#"
            SELECT m.content, COUNT(r.id) as reply_count
            FROM messages m
            JOIN replies r ON m.id = r.message_id
            GROUP BY m.id
            ORDER BY reply_count DESC
            LIMIT ?
            "#,
        )
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;
        Ok(rows)
    }

    pub async fn get_messages_with_tags_batch(
        &self,
        page: i64,
        per_page: i64,
    ) -> Result<Vec<MessageWithTags>, sqlx::Error> {
        self.query_messages_with_tags_batch(None, None, page, per_page)
            .await
    }

    pub async fn search_messages_with_tags_batch(
        &self,
        query: &str,
        page: i64,
        per_page: i64,
    ) -> Result<Vec<MessageWithTags>, sqlx::Error> {
        self.query_messages_with_tags_batch(Some(query), None, page, per_page)
            .await
    }

    pub async fn get_messages_by_tag_with_tags_batch(
        &self,
        tag_id: i64,
        page: i64,
        per_page: i64,
    ) -> Result<Vec<MessageWithTags>, sqlx::Error> {
        self.query_messages_with_tags_batch(None, Some(tag_id), page, per_page)
            .await
    }
}
