use serde::{Deserialize, Serialize};
use sqlx::Row;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Message {
    pub id: i64,
    pub content: String,
    pub created_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
    #[serde(default)]
    pub is_pinned: bool,
}

impl sqlx::FromRow<'_, sqlx::sqlite::SqliteRow> for Message {
    fn from_row(row: &sqlx::sqlite::SqliteRow) -> Result<Self, sqlx::Error> {
        let updated_at: Option<String> = row.try_get("updated_at").ok().flatten();
        let is_pinned: bool = row.try_get::<i64, _>("is_pinned").unwrap_or(0) != 0;
        Ok(Message {
            id: row.try_get("id")?,
            content: row.try_get("content")?,
            created_at: row.try_get("created_at")?,
            updated_at,
            is_pinned,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tag {
    pub id: i64,
    pub name: String,
    pub color: String,
}

impl sqlx::FromRow<'_, sqlx::sqlite::SqliteRow> for Tag {
    fn from_row(row: &sqlx::sqlite::SqliteRow) -> Result<Self, sqlx::Error> {
        Ok(Tag {
            id: row.try_get("id")?,
            name: row.try_get("name")?,
            color: row.try_get("color")?,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MessageTag {
    pub message_id: i64,
    pub tag_id: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Reply {
    pub id: i64,
    pub message_id: i64,
    pub content: String,
    pub created_at: String,
}

impl sqlx::FromRow<'_, sqlx::sqlite::SqliteRow> for Reply {
    fn from_row(row: &sqlx::sqlite::SqliteRow) -> Result<Self, sqlx::Error> {
        Ok(Reply {
            id: row.try_get("id")?,
            message_id: row.try_get("message_id")?,
            content: row.try_get("content")?,
            created_at: row.try_get("created_at")?,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Stat {
    pub key: String,
    pub value: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyStat {
    pub date: String,
    pub message_count: i64,
    pub reply_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyIpStat {
    pub date: String,
    pub source_ip: String,
    pub message_count: i64,
}

impl sqlx::FromRow<'_, sqlx::sqlite::SqliteRow> for DailyIpStat {
    fn from_row(row: &sqlx::sqlite::SqliteRow) -> Result<Self, sqlx::Error> {
        Ok(DailyIpStat {
            date: row.try_get("date")?,
            source_ip: row.try_get("source_ip")?,
            message_count: row.try_get("message_count")?,
        })
    }
}

impl sqlx::FromRow<'_, sqlx::sqlite::SqliteRow> for DailyStat {
    fn from_row(row: &sqlx::sqlite::SqliteRow) -> Result<Self, sqlx::Error> {
        Ok(DailyStat {
            date: row.try_get("date")?,
            message_count: row.try_get("message_count")?,
            reply_count: row.try_get("reply_count")?,
        })
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct MessageWithTags {
    pub id: i64,
    pub content: String,
    pub created_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
    #[serde(default)]
    pub is_pinned: bool,
    pub tags: Vec<Tag>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MessageWithDetails {
    pub id: i64,
    pub content: String,
    pub created_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
    #[serde(default)]
    pub is_pinned: bool,
    pub tags: Vec<Tag>,
    pub replies: Vec<Reply>,
}

#[derive(Debug, Clone, Serialize)]
pub struct TagWithCount {
    pub id: i64,
    pub name: String,
    pub color: String,
    pub count: i64,
}

impl sqlx::FromRow<'_, sqlx::sqlite::SqliteRow> for TagWithCount {
    fn from_row(row: &sqlx::sqlite::SqliteRow) -> Result<Self, sqlx::Error> {
        Ok(TagWithCount {
            id: row.try_get("id")?,
            name: row.try_get("name")?,
            color: row.try_get("color")?,
            count: row.try_get("count")?,
        })
    }
}

/// 导出/导入数据结构
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportPayload {
    pub version: String,
    pub exported_at: String,
    pub messages: Vec<ExportMessage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportMessage {
    pub content: String,
    pub created_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
    #[serde(default)]
    pub is_pinned: bool,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub replies: Vec<ExportReply>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportReply {
    pub content: String,
    pub created_at: String,
}
