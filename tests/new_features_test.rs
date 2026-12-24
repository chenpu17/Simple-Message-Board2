//! 新增功能与安全修复集成测试（P0 / P1 / P2）

use actix_web::{test, web, App};
use message_board::db::{ExportPayload, Repository};
use message_board::handlers::{
    api_export, api_health, api_import, api_messages, api_tags, dashboard, delete_message,
    delete_reply, edit_message, home, pin_message, serve_static_asset, submit_message,
    submit_reply,
};
use serde_json::Value;

async fn create_test_repo() -> Repository {
    Repository::new("sqlite::memory:")
        .await
        .expect("Failed to create test database")
}

#[actix_rt::test]
async fn test_api_health_endpoint() {
    let repo = create_test_repo().await;
    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo))
            .route("/health", web::get().to(api_health)),
    )
    .await;

    let req = test::TestRequest::get().uri("/health").to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());

    let body: Value = test::read_body_json(resp).await;
    assert_eq!(body["status"], "ok");
    assert_eq!(body["database"], "ok");
    assert!(body["version"].is_string());
}

#[actix_rt::test]
async fn test_api_messages_negative_limit_clamped() {
    let repo = create_test_repo().await;
    let now = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
    for i in 0..10 {
        repo.create_message(&format!("Msg {}", i), &now)
            .await
            .unwrap();
    }

    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo))
            .route("/api/messages", web::get().to(api_messages)),
    )
    .await;

    for uri in ["/api/messages?limit=-1", "/api/messages?limit=0"] {
        let req = test::TestRequest::get().uri(uri).to_request();
        let resp = test::call_service(&app, req).await;
        assert!(resp.status().is_success());
        let body: Value = test::read_body_json(resp).await;
        assert_eq!(
            body.as_array().unwrap().len(),
            1,
            "{} should clamp limit to 1",
            uri
        );
    }
}

#[actix_rt::test]
async fn test_ajax_lifecycle_submit_edit_pin_reply_delete() {
    let repo = create_test_repo().await;
    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo.clone()))
            .route("/submit", web::post().to(submit_message))
            .route("/edit", web::post().to(edit_message))
            .route("/pin", web::post().to(pin_message))
            .route("/reply", web::post().to(submit_reply))
            .route("/delete", web::post().to(delete_message))
            .route("/delete-reply", web::post().to(delete_reply))
            .route("/api/tags", web::get().to(api_tags)),
    )
    .await;

    // 1. 空留言 AJAX 返回 400 JSON
    let req = test::TestRequest::post()
        .uri("/submit")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("message", "   "), ("tags", "")])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 400);

    // 2. 正常 AJAX 提交留言
    let req = test::TestRequest::post()
        .uri("/submit")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("message", "Hello AJAX"), ("tags", "rust,oldtag")])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let body: Value = test::read_body_json(resp).await;
    assert_eq!(body["ok"], true);
    let msg_id = body["id"].as_i64().unwrap();
    assert_eq!(body["total_messages"], 1);
    assert_eq!(body["message"]["content"], "Hello AJAX");

    // 3. AJAX 编辑留言（同时替换标签）
    let msg_id_str = msg_id.to_string();
    let req = test::TestRequest::post()
        .uri("/edit")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([
            ("id", msg_id_str.as_str()),
            ("content", "Edited AJAX content"),
            ("tags", "rust,newtag"),
        ])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let body: Value = test::read_body_json(resp).await;
    assert_eq!(body["ok"], true);
    assert_eq!(body["message"]["content"], "Edited AJAX content");
    assert!(body["message"]["updated_at"].is_string());

    // /api/tags 只返回活跃（count > 0）标签，oldtag 应被过滤
    let req = test::TestRequest::get().uri("/api/tags").to_request();
    let resp = test::call_service(&app, req).await;
    let tags: Value = test::read_body_json(resp).await;
    let tag_names: Vec<&str> = tags
        .as_array()
        .unwrap()
        .iter()
        .map(|t| t["name"].as_str().unwrap())
        .collect();
    assert!(tag_names.contains(&"rust"));
    assert!(tag_names.contains(&"newtag"));
    assert!(!tag_names.contains(&"oldtag"));

    // 4. AJAX 置顶 & 取消置顶
    let req = test::TestRequest::post()
        .uri("/pin")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    let body: Value = test::read_body_json(resp).await;
    assert_eq!(body["ok"], true);
    assert_eq!(body["is_pinned"], true);

    let req = test::TestRequest::post()
        .uri("/pin")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    let body: Value = test::read_body_json(resp).await;
    assert_eq!(body["is_pinned"], false);

    // 5. AJAX 发布并删除答复
    let req = test::TestRequest::post()
        .uri("/reply")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([
            ("message_id", msg_id_str.as_str()),
            ("content", "AJAX reply"),
        ])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let body: Value = test::read_body_json(resp).await;
    let reply_id = body["reply"]["id"].as_i64().unwrap();
    let reply_id_str = reply_id.to_string();

    let req = test::TestRequest::post()
        .uri("/delete-reply")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("id", reply_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    assert_eq!(repo.get_total_replies().await.unwrap(), 0);

    // 6. AJAX 删除留言
    let req = test::TestRequest::post()
        .uri("/delete")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let body: Value = test::read_body_json(resp).await;
    assert_eq!(body["total_messages"], 0);
}

#[actix_rt::test]
async fn test_pin_message_sorts_first_on_home() {
    let repo = create_test_repo().await;
    let now = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();

    let first_id = repo
        .create_message("Older pinned message", &now)
        .await
        .unwrap();
    let _second_id = repo
        .create_message("Newer normal message", &now)
        .await
        .unwrap();

    repo.toggle_pin_message(first_id).await.unwrap();

    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo))
            .route("/", web::get().to(home)),
    )
    .await;

    let req = test::TestRequest::get().uri("/").to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let html = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();

    let pinned_pos = html.find("Older pinned message").unwrap();
    let newer_pos = html.find("Newer normal message").unwrap();
    assert!(
        pinned_pos < newer_pos,
        "Pinned message should appear before newer unpinned messages"
    );
    assert!(html.contains("📌 置顶"));
}

#[actix_rt::test]
async fn test_combined_search_tag_filter_and_reply_search() {
    let repo = create_test_repo().await;
    let now = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();

    let msg1 = repo
        .create_message("Frontend layout note", &now)
        .await
        .unwrap();
    let msg2 = repo
        .create_message("Backend deployment note", &now)
        .await
        .unwrap();

    let rust_tag = repo.get_or_create_tag("rust").await.unwrap();
    let ui_tag = repo.get_or_create_tag("ui").await.unwrap();
    repo.add_tag_to_message(msg1, ui_tag.id).await.unwrap();
    repo.add_tag_to_message(msg2, rust_tag.id).await.unwrap();

    // 在 msg2 的回复中添加独特关键词
    repo.create_reply(msg2, "Contains secret_reply_keyword inside reply", &now)
        .await
        .unwrap();

    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo))
            .route("/", web::get().to(home)),
    )
    .await;

    // 1. 搜索回复中的关键词应命中 msg2
    let req = test::TestRequest::get()
        .uri("/?q=secret_reply_keyword")
        .to_request();
    let resp = test::call_service(&app, req).await;
    let html = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();
    assert!(html.contains("Backend deployment note"));
    assert!(!html.contains("Frontend layout note"));

    // 2. 组合筛选：q=note + tag=ui 应只命中 msg1
    let req = test::TestRequest::get()
        .uri(&format!("/?q=note&tag={}", ui_tag.id))
        .to_request();
    let resp = test::call_service(&app, req).await;
    let html = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();
    assert!(html.contains("Frontend layout note"));
    assert!(!html.contains("Backend deployment note"));
}

#[actix_rt::test]
async fn test_export_json_markdown_and_import_roundtrip() {
    let source_repo = create_test_repo().await;
    let now = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let msg_id = source_repo
        .create_message_atomic(
            "Backup message **markdown**",
            &now,
            "2026-12-24",
            "127.0.0.1",
            &["backup", "rust"],
            500,
        )
        .await
        .unwrap();
    source_repo.toggle_pin_message(msg_id).await.unwrap();
    source_repo
        .create_reply_atomic(msg_id, "Reply inside backup", &now, "2026-12-24")
        .await
        .unwrap();

    let source_app = test::init_service(
        App::new()
            .app_data(web::Data::new(source_repo))
            .route("/api/export", web::get().to(api_export)),
    )
    .await;

    // 导出 Markdown
    let req = test::TestRequest::get()
        .uri("/api/export?format=markdown")
        .to_request();
    let resp = test::call_service(&source_app, req).await;
    assert!(resp.status().is_success());
    let md = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();
    assert!(md.contains("Backup message **markdown**"));
    assert!(md.contains("Reply inside backup"));
    assert!(md.contains("📌"));

    // 导出 JSON
    let req = test::TestRequest::get()
        .uri("/api/export?format=json")
        .to_request();
    let resp = test::call_service(&source_app, req).await;
    assert!(resp.status().is_success());
    let payload: ExportPayload = test::read_body_json(resp).await;
    assert_eq!(payload.messages.len(), 1);
    assert!(payload.messages[0].is_pinned);
    assert_eq!(payload.messages[0].replies.len(), 1);

    // 导入到全新数据库
    let dest_repo = create_test_repo().await;
    let dest_app = test::init_service(
        App::new()
            .app_data(web::Data::new(dest_repo.clone()))
            .route("/api/import", web::post().to(api_import)),
    )
    .await;

    let req = test::TestRequest::post()
        .uri("/api/import")
        .set_json(&payload)
        .to_request();
    let resp = test::call_service(&dest_app, req).await;
    assert!(resp.status().is_success());
    let res: Value = test::read_body_json(resp).await;
    assert_eq!(res["ok"], true);
    assert_eq!(res["imported"], 1);

    let restored = dest_repo.get_all_messages_with_details().await.unwrap();
    assert_eq!(restored.len(), 1);
    assert_eq!(restored[0].content, "Backup message **markdown**");
    assert!(restored[0].is_pinned);
    assert_eq!(restored[0].tags.len(), 2);
    assert_eq!(restored[0].replies.len(), 1);
    assert_eq!(restored[0].replies[0].content, "Reply inside backup");
}

#[actix_rt::test]
async fn test_embedded_static_assets_and_traversal_blocked() {
    let app = test::init_service(
        App::new().route("/static/{filename:.*}", web::get().to(serve_static_asset)),
    )
    .await;

    for path in [
        "/static/app.css",
        "/static/app.js",
        "/static/js/main.js",
        "/static/vendor/tailwind.css",
        "/static/vendor/marked.min.js",
        "/static/vendor/purify.min.js",
        "/static/vendor/highlight.min.js",
        "/static/vendor/chart.umd.min.js",
    ] {
        let req = test::TestRequest::get().uri(path).to_request();
        let resp = test::call_service(&app, req).await;
        assert!(resp.status().is_success(), "{} should return 200 OK", path);
        if path.starts_with("/static/vendor/") {
            let body = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();
            assert!(
                !body.contains("sourceMappingURL"),
                "{} should not reference missing source maps",
                path
            );
        }
    }

    for bad in [
        "/static/../Cargo.toml",
        "/static/..%2FCargo.toml",
        "/static/C:/Windows/win.ini",
        "/static/..\\Cargo.toml",
        "/static/..%5CCargo.toml",
    ] {
        let req = test::TestRequest::get().uri(bad).to_request();
        let resp = test::call_service(&app, req).await;
        assert_eq!(resp.status().as_u16(), 404, "{} should be blocked", bad);
    }
}

#[actix_rt::test]
async fn test_pages_have_zero_external_cdn_links() {
    let repo = create_test_repo().await;
    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo))
            .route("/", web::get().to(home))
            .route("/dashboard", web::get().to(dashboard)),
    )
    .await;

    for uri in ["/", "/dashboard"] {
        let req = test::TestRequest::get().uri(uri).to_request();
        let resp = test::call_service(&app, req).await;
        assert!(resp.status().is_success());
        let html = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();
        assert!(
            !html.contains("cdn.tailwindcss.com"),
            "{} has Tailwind CDN",
            uri
        );
        assert!(
            !html.contains("cdn.jsdelivr.net"),
            "{} has jsDelivr CDN",
            uri
        );
        assert!(
            !html.contains("fonts.googleapis.com"),
            "{} has Google Fonts CDN",
            uri
        );
        assert!(
            html.contains("/static/vendor/tailwind.css"),
            "{} missing local tailwind.css",
            uri
        );
        assert!(
            html.contains("https://github.com/chenpu17/Simple-Message-Board2"),
            "{} missing GitHub Star link",
            uri
        );
        assert!(
            html.contains("rel=\"noopener noreferrer\""),
            "{} external GitHub link missing noopener noreferrer",
            uri
        );
    }
}

#[actix_rt::test]
async fn test_concurrent_get_or_create_tag_race_free() {
    let repo = create_test_repo().await;
    let mut handles = Vec::new();
    for _ in 0..16 {
        let r = repo.clone();
        handles.push(tokio::spawn(async move {
            r.get_or_create_tag("race-free-tag").await.unwrap().id
        }));
    }

    let mut ids = Vec::new();
    for h in handles {
        ids.push(h.await.unwrap());
    }
    let first = ids[0];
    assert!(ids.iter().all(|&id| id == first));
}

#[actix_rt::test]
async fn test_submit_deduplicates_and_caps_tags() {
    let repo = create_test_repo().await;
    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo.clone()))
            .route("/submit", web::post().to(submit_message)),
    )
    .await;

    // 30 个标签 + 重复大小写变体，应去重并截断为 MAX_TAGS_PER_MESSAGE (20)
    let mut tags: Vec<String> = (1..=30).map(|i| format!("tag{}", i)).collect();
    tags.push("TAG1".to_string());
    tags.push("tag2".to_string());
    let tags_str = tags.join(",");

    let req = test::TestRequest::post()
        .uri("/submit")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([
            ("message", "Message with many tags"),
            ("tags", tags_str.as_str()),
        ])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let body: Value = test::read_body_json(resp).await;
    let returned_tags = body["message"]["tags"].as_array().unwrap();
    assert_eq!(
        returned_tags.len(),
        message_board::config::MAX_TAGS_PER_MESSAGE
    );
}

#[actix_rt::test]
async fn test_out_of_range_page_clamps_to_last_page() {
    let repo = create_test_repo().await;
    let now = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
    repo.create_message("Only message on page 1", &now)
        .await
        .unwrap();

    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo))
            .route("/", web::get().to(home)),
    )
    .await;

    let req = test::TestRequest::get().uri("/?page=99").to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let html = String::from_utf8(test::read_body(resp).await.to_vec()).unwrap();
    assert!(html.contains("Only message on page 1"));
    assert!(html.contains("data-current-page=\"1\""));
}

#[actix_rt::test]
async fn test_import_validates_timestamps_and_hourly_distribution_resilient() {
    let repo = create_test_repo().await;
    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo.clone()))
            .route("/api/import", web::post().to(api_import)),
    )
    .await;

    // 传入非法 created_at 与过多标签，导入应自动规整为有效 RFC3339 时间且不影响 24h 分布查询
    let payload = serde_json::json!({
        "version": "1.3.6",
        "exported_at": "2026-12-24T00:00:00Z",
        "messages": [
            {
                "content": "Imported with invalid timestamp",
                "created_at": "not-a-timestamp",
                "updated_at": "also-invalid",
                "is_pinned": false,
                "tags": ["a", "A", "b"],
                "replies": [
                    { "content": "Reply with bad time", "created_at": "bad-time" }
                ]
            }
        ]
    });

    let req = test::TestRequest::post()
        .uri("/api/import")
        .set_json(&payload)
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());

    let msgs = repo.get_all_messages_with_details().await.unwrap();
    assert_eq!(msgs.len(), 1);
    assert!(chrono::DateTime::parse_from_rfc3339(&msgs[0].created_at).is_ok());
    assert!(msgs[0].updated_at.is_none());
    assert_eq!(msgs[0].tags.len(), 2);

    let hourly = repo.get_hourly_distribution().await.unwrap();
    assert_eq!(hourly.len(), 24);
    assert_eq!(hourly.iter().sum::<i64>(), 1);
}

#[actix_rt::test]
async fn test_legacy_v136_sqlite_schema_auto_migration() {
    use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
    use std::str::FromStr;

    let tmp_dir = tempfile::tempdir().unwrap();
    let db_path = tmp_dir.path().join("legacy_v136.db");
    let db_url = format!("sqlite:{}?mode=rwc", db_path.display());

    // 1. 使用旧版 v1.3.6 表结构（无 updated_at、无 is_pinned）创建真实 SQLite 文件并写入历史数据
    let opts = SqliteConnectOptions::from_str(&db_url)
        .unwrap()
        .create_if_missing(true);
    let legacy_pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(opts)
        .await
        .unwrap();

    sqlx::query(
        r#"
        CREATE TABLE messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE replies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
        );
        CREATE TABLE tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            color TEXT NOT NULL
        );
        CREATE TABLE message_tags (
            message_id INTEGER NOT NULL,
            tag_id INTEGER NOT NULL,
            PRIMARY KEY (message_id, tag_id)
        );
        CREATE TABLE stats (
            key TEXT PRIMARY KEY,
            value INTEGER NOT NULL DEFAULT 0
        );
        "#,
    )
    .execute(&legacy_pool)
    .await
    .unwrap();

    sqlx::query("INSERT INTO messages (content, created_at) VALUES (?, ?)")
        .bind("Legacy message from v1.3.6")
        .bind("2026-01-01T10:00:00Z")
        .execute(&legacy_pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO tags (name, color) VALUES ('legacy', '#6366f1')")
        .execute(&legacy_pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO message_tags (message_id, tag_id) VALUES (1, 1)")
        .execute(&legacy_pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO replies (message_id, content, created_at) VALUES (1, 'Legacy reply', '2026-01-01T11:00:00Z')")
        .execute(&legacy_pool)
        .await
        .unwrap();
    legacy_pool.close().await;

    // 2. 用新版 Repository 打开该旧库，验证无损自动迁移
    let repo = Repository::new(&db_url).await.unwrap();
    let messages = repo.get_all_messages_with_details().await.unwrap();
    assert_eq!(messages.len(), 1);
    assert_eq!(messages[0].content, "Legacy message from v1.3.6");
    assert!(!messages[0].is_pinned);
    assert!(messages[0].updated_at.is_none());
    assert_eq!(messages[0].tags.len(), 1);
    assert_eq!(messages[0].replies.len(), 1);

    // 3. 验证迁移后置顶和编辑功能可正常写入新列
    assert_eq!(
        repo.toggle_pin_message(messages[0].id).await.unwrap(),
        Some(true)
    );
    assert!(repo
        .update_message(
            messages[0].id,
            "Migrated and edited",
            "2026-12-24T12:00:00Z",
            Some(&["legacy", "migrated"])
        )
        .await
        .unwrap());

    let updated = repo
        .get_message_with_details(messages[0].id)
        .await
        .unwrap()
        .unwrap();
    assert!(updated.is_pinned);
    assert_eq!(updated.content, "Migrated and edited");
    assert_eq!(updated.updated_at.as_deref(), Some("2026-12-24T12:00:00Z"));
    assert_eq!(updated.tags.len(), 2);
}
