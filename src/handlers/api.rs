use crate::config::{
    MAX_IMPORT_PAYLOAD_SIZE, MAX_MESSAGES, MAX_MESSAGE_LENGTH, MAX_REPLIES_PER_IMPORT_MESSAGE,
    MAX_REPLY_LENGTH, MAX_TAGS_PER_MESSAGE, MAX_TAG_NAME_LENGTH, VERSION,
};
use crate::db::{ExportMessage, ExportPayload, ExportReply, Repository};
use crate::handlers::auth::is_admin_authorized;
use crate::utils::{now_iso, today_date};
use actix_web::{web, HttpRequest, HttpResponse};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
pub struct MessagesQuery {
    since_id: Option<i64>,
    limit: Option<i64>,
}

#[derive(Deserialize)]
pub struct ExportQuery {
    format: Option<String>,
}

#[derive(Serialize)]
pub struct MessageResponse {
    pub id: i64,
    pub content: String,
    pub created_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
    pub is_pinned: bool,
    pub tags: Vec<TagResponse>,
    pub replies: Vec<ReplyResponse>,
}

#[derive(Serialize)]
pub struct TagResponse {
    pub id: i64,
    pub name: String,
    pub color: String,
}

#[derive(Serialize)]
pub struct ReplyResponse {
    pub id: i64,
    pub content: String,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct TagWithCountResponse {
    pub id: i64,
    pub name: String,
    pub color: String,
    pub count: i64,
}

pub async fn api_health(repo: web::Data<Repository>) -> HttpResponse {
    match repo.health_check().await {
        Ok(()) => HttpResponse::Ok().json(serde_json::json!({
            "status": "ok",
            "version": VERSION,
            "database": "ok"
        })),
        Err(_) => HttpResponse::ServiceUnavailable().json(serde_json::json!({
            "status": "degraded",
            "version": VERSION,
            "database": "error"
        })),
    }
}

pub async fn api_messages(
    repo: web::Data<Repository>,
    query: web::Query<MessagesQuery>,
) -> HttpResponse {
    let since_id = query.since_id.unwrap_or(0).max(0);
    // 修复负数 limit 在 SQLite 中导致无上限返回的问题
    let limit = query.limit.unwrap_or(20).clamp(1, 100);

    match repo.get_messages_since(since_id, limit).await {
        Ok(messages) => {
            let response: Vec<MessageResponse> = messages
                .iter()
                .map(|m| MessageResponse {
                    id: m.id,
                    content: m.content.clone(),
                    created_at: m.created_at.clone(),
                    updated_at: m.updated_at.clone(),
                    is_pinned: m.is_pinned,
                    tags: m
                        .tags
                        .iter()
                        .map(|t| TagResponse {
                            id: t.id,
                            name: t.name.clone(),
                            color: t.color.clone(),
                        })
                        .collect(),
                    replies: m
                        .replies
                        .iter()
                        .map(|r| ReplyResponse {
                            id: r.id,
                            content: r.content.clone(),
                            created_at: r.created_at.clone(),
                        })
                        .collect(),
                })
                .collect();

            HttpResponse::Ok()
                .content_type("application/json")
                .json(response)
        }
        Err(_) => HttpResponse::InternalServerError().finish(),
    }
}

pub async fn api_tags(repo: web::Data<Repository>) -> HttpResponse {
    match repo.get_active_tags_with_count().await {
        Ok(tags) => {
            let response: Vec<TagWithCountResponse> = tags
                .iter()
                .map(|t| TagWithCountResponse {
                    id: t.id,
                    name: t.name.clone(),
                    color: t.color.clone(),
                    count: t.count,
                })
                .collect();

            HttpResponse::Ok()
                .content_type("application/json")
                .json(response)
        }
        Err(_) => HttpResponse::InternalServerError().finish(),
    }
}

pub async fn api_export(
    repo: web::Data<Repository>,
    query: web::Query<ExportQuery>,
) -> HttpResponse {
    let format = query.format.as_deref().unwrap_or("json").to_lowercase();
    let date = today_date();

    if format == "markdown" || format == "md" {
        let messages = match repo.get_all_messages_with_details().await {
            Ok(list) => list,
            Err(_) => return HttpResponse::InternalServerError().finish(),
        };
        let mut md = format!(
            "# 简易留言板导出\n\n- 导出时间: {}\n- 版本: v{}\n- 留言总数: {}\n\n---\n\n",
            now_iso(),
            VERSION,
            messages.len()
        );
        for msg in &messages {
            let pin_marker = if msg.is_pinned { "📌 " } else { "" };
            md.push_str(&format!(
                "## {}#{} ({})\n\n",
                pin_marker, msg.id, msg.created_at
            ));
            if !msg.tags.is_empty() {
                let tag_line: Vec<String> =
                    msg.tags.iter().map(|t| format!("`#{}`", t.name)).collect();
                md.push_str(&format!("标签: {}\n\n", tag_line.join(" ")));
            }
            md.push_str(&msg.content);
            md.push_str("\n\n");
            if !msg.replies.is_empty() {
                md.push_str("### 回复\n\n");
                for reply in &msg.replies {
                    md.push_str(&format!(
                        "- **#{} ({})**: {}\n",
                        reply.id,
                        reply.created_at,
                        reply.content.replace('\n', "\n  ")
                    ));
                }
                md.push('\n');
            }
            md.push_str("---\n\n");
        }

        let disposition = format!("attachment; filename=\"message-board-export-{}.md\"", date);
        return HttpResponse::Ok()
            .content_type("text/markdown; charset=utf-8")
            .insert_header(("Content-Disposition", disposition))
            .body(md);
    }

    let messages = match repo.get_all_messages_chronological_with_details().await {
        Ok(list) => list,
        Err(_) => return HttpResponse::InternalServerError().finish(),
    };

    let payload = ExportPayload {
        version: VERSION.to_string(),
        exported_at: now_iso(),
        messages: messages
            .into_iter()
            .map(|m| ExportMessage {
                content: m.content,
                created_at: m.created_at,
                updated_at: m.updated_at,
                is_pinned: m.is_pinned,
                tags: m.tags.into_iter().map(|t| t.name).collect(),
                replies: m
                    .replies
                    .into_iter()
                    .map(|r| ExportReply {
                        content: r.content,
                        created_at: r.created_at,
                    })
                    .collect(),
            })
            .collect(),
    };

    let disposition = format!(
        "attachment; filename=\"message-board-export-{}.json\"",
        date
    );
    HttpResponse::Ok()
        .content_type("application/json; charset=utf-8")
        .insert_header(("Content-Disposition", disposition))
        .json(payload)
}

pub async fn api_import(
    repo: web::Data<Repository>,
    req: HttpRequest,
    payload: web::Payload,
) -> HttpResponse {
    if !is_admin_authorized(&req, None) {
        return HttpResponse::Unauthorized().json(serde_json::json!({
            "ok": false,
            "error": "需要管理员口令才能导入数据"
        }));
    }

    let body = match payload.to_bytes_limited(MAX_IMPORT_PAYLOAD_SIZE).await {
        Ok(Ok(bytes)) => bytes,
        Err(_) => {
            return HttpResponse::PayloadTooLarge().json(serde_json::json!({
                "ok": false,
                "error": "导入文件过大"
            }));
        }
        Ok(Err(_)) => {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": "读取导入数据失败"
            }));
        }
    };

    let parsed: ExportPayload = match serde_json::from_slice(&body) {
        Ok(p) => p,
        Err(_) => {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": "导入文件不是有效的 JSON 备份格式"
            }));
        }
    };

    if parsed.messages.len() > MAX_MESSAGES as usize {
        return HttpResponse::BadRequest().json(serde_json::json!({
            "ok": false,
            "error": format!("单次最多导入 {} 条留言", MAX_MESSAGES)
        }));
    }

    match repo
        .import_messages(
            &parsed.messages,
            MAX_MESSAGE_LENGTH,
            MAX_REPLY_LENGTH,
            MAX_TAG_NAME_LENGTH,
            MAX_TAGS_PER_MESSAGE,
            MAX_REPLIES_PER_IMPORT_MESSAGE,
            MAX_MESSAGES,
        )
        .await
    {
        Ok(imported) => HttpResponse::Ok().json(serde_json::json!({
            "ok": true,
            "imported": imported
        })),
        Err(_) => HttpResponse::InternalServerError().json(serde_json::json!({
            "ok": false,
            "error": "导入数据时发生数据库错误"
        })),
    }
}
