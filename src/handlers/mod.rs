mod api;
pub mod auth;
mod dashboard;
mod home;
pub mod static_assets;

use crate::config::{
    MAX_MESSAGES, MAX_MESSAGE_LENGTH, MAX_REPLY_LENGTH, MAX_TAGS_PER_MESSAGE, MAX_TAG_NAME_LENGTH,
};
use crate::db::Repository;
use crate::handlers::auth::is_admin_authorized;
use crate::utils::*;
use actix_web::{web, HttpRequest, HttpResponse};
use serde::Deserialize;
use tracing::{error, warn};

pub use api::{api_export, api_health, api_import, api_messages, api_tags};
pub use auth::{api_admin_logout, api_admin_status, api_admin_verify};
pub use dashboard::dashboard;
pub use home::home;
pub use static_assets::serve_static_asset;

#[derive(Deserialize)]
pub struct SubmitForm {
    message: String,
    #[serde(default)]
    tags: String,
}

#[derive(Deserialize)]
pub struct EditForm {
    id: i64,
    content: String,
    #[serde(default)]
    tags: Option<String>,
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
    tag: Option<String>,
    admin_token: Option<String>,
}

#[derive(Deserialize)]
pub struct PinForm {
    id: i64,
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
    tag: Option<String>,
    admin_token: Option<String>,
}

#[derive(Deserialize)]
pub struct DeleteForm {
    id: i64,
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
    tag: Option<String>,
    admin_token: Option<String>,
}

#[derive(Deserialize)]
pub struct ReplyForm {
    message_id: i64,
    content: String,
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
    tag: Option<String>,
}

#[derive(Deserialize)]
pub struct DeleteReplyForm {
    id: i64,
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
    tag: Option<String>,
    admin_token: Option<String>,
}

fn wants_json(req: &HttpRequest) -> bool {
    if let Some(xrw) = req
        .headers()
        .get("X-Requested-With")
        .and_then(|v| v.to_str().ok())
    {
        if xrw.eq_ignore_ascii_case("fetch") || xrw.eq_ignore_ascii_case("XMLHttpRequest") {
            return true;
        }
    }
    if let Some(accept) = req.headers().get("Accept").and_then(|v| v.to_str().ok()) {
        if accept.contains("application/json") && !accept.contains("text/html") {
            return true;
        }
    }
    false
}

fn parse_tag_names(raw: &str) -> Vec<&str> {
    let mut seen = std::collections::HashSet::new();
    let mut result = Vec::new();
    for s in raw
        .split([',', ' ', '，'])
        .map(|s| s.trim())
        .filter(|s| !s.is_empty() && s.chars().count() <= MAX_TAG_NAME_LENGTH)
    {
        if seen.insert(s.to_lowercase()) {
            result.push(s);
            if result.len() >= MAX_TAGS_PER_MESSAGE {
                break;
            }
        }
    }
    result
}

fn build_redirect_path(
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<&str>,
    tag: Option<&str>,
) -> String {
    let page = page.unwrap_or(1);
    let page_size = normalize_page_size(page_size);
    let mut params = Vec::new();

    if page > 1 {
        params.push(format!("page={}", page));
    }
    if page_size != crate::config::PAGE_SIZE {
        params.push(format!("page_size={}", page_size));
    }
    if let Some(search) = q {
        if !search.is_empty() {
            params.push(format!("q={}", urlencoding::encode(search)));
        }
    }
    if let Some(tag_id) = tag.and_then(|t| t.trim().parse::<i64>().ok().filter(|&id| id > 0)) {
        params.push(format!("tag={}", tag_id));
    }

    if params.is_empty() {
        "/".to_string()
    } else {
        format!("/?{}", params.join("&"))
    }
}

pub async fn submit_message(
    repo: web::Data<Repository>,
    request: HttpRequest,
    form: web::Form<SubmitForm>,
) -> HttpResponse {
    let is_json = wants_json(&request);
    let content = form.message.trim();

    // 输入验证：检查留言是否为空
    if content.is_empty() {
        if is_json {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": "留言内容不能为空"
            }));
        }
        return HttpResponse::Found()
            .insert_header(("Location", "/"))
            .finish();
    }

    // 输入验证：检查留言长度（按Unicode字符计数）
    if content.chars().count() > MAX_MESSAGE_LENGTH {
        if is_json {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": format!("留言内容不能超过 {} 个字符", MAX_MESSAGE_LENGTH)
            }));
        }
        return HttpResponse::Found()
            .insert_header(("Location", "/"))
            .finish();
    }

    let created_at = now_iso();
    let today = today_date();
    let source_ip = extract_client_ip(request.connection_info().realip_remote_addr());
    let tag_names = parse_tag_names(&form.tags);

    let message_id = match repo
        .create_message_atomic(
            content,
            &created_at,
            &today,
            &source_ip,
            &tag_names,
            MAX_MESSAGES,
        )
        .await
    {
        Ok(id) => id,
        Err(e) => {
            error!("Failed to create message: {}", e);
            if is_json {
                return HttpResponse::InternalServerError().json(serde_json::json!({
                    "ok": false,
                    "error": "保存留言失败，请稍后重试"
                }));
            }
            return HttpResponse::InternalServerError().finish();
        }
    };

    if is_json {
        let message = repo
            .get_message_with_details(message_id)
            .await
            .ok()
            .flatten();
        let total = repo.count_messages().await.unwrap_or(0);
        let total_ever = repo
            .get_stat("total_messages_ever")
            .await
            .unwrap_or(0)
            .max(total);
        return HttpResponse::Ok().json(serde_json::json!({
            "ok": true,
            "id": message_id,
            "message": message,
            "total_messages": total,
            "total_messages_ever": total_ever
        }));
    }

    HttpResponse::Found()
        .insert_header(("Location", "/?submitted=1"))
        .finish()
}

pub async fn edit_message(
    repo: web::Data<Repository>,
    request: HttpRequest,
    form: web::Form<EditForm>,
) -> HttpResponse {
    let is_json = wants_json(&request);
    let redirect = build_redirect_path(
        form.page,
        form.page_size,
        form.q.as_deref(),
        form.tag.as_deref(),
    );

    if !is_admin_authorized(&request, form.admin_token.as_deref()) {
        if is_json {
            return HttpResponse::Unauthorized().json(serde_json::json!({
                "ok": false,
                "error": "需要管理员口令才能编辑留言"
            }));
        }
        return HttpResponse::Unauthorized().finish();
    }

    let content = form.content.trim();
    if content.is_empty() || content.chars().count() > MAX_MESSAGE_LENGTH {
        if is_json {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": format!("留言内容需在 1 ~ {} 个字符之间", MAX_MESSAGE_LENGTH)
            }));
        }
        return HttpResponse::Found()
            .insert_header(("Location", redirect))
            .finish();
    }

    let updated_at = now_iso();
    let parsed_tags: Option<Vec<&str>> = form.tags.as_deref().map(parse_tag_names);

    match repo
        .update_message(form.id, content, &updated_at, parsed_tags.as_deref())
        .await
    {
        Ok(true) => {
            if is_json {
                let message = repo.get_message_with_details(form.id).await.ok().flatten();
                return HttpResponse::Ok().json(serde_json::json!({
                    "ok": true,
                    "message": message
                }));
            }
            HttpResponse::Found()
                .insert_header(("Location", redirect))
                .finish()
        }
        Ok(false) => {
            if is_json {
                return HttpResponse::NotFound().json(serde_json::json!({
                    "ok": false,
                    "error": "留言不存在"
                }));
            }
            HttpResponse::Found()
                .insert_header(("Location", redirect))
                .finish()
        }
        Err(e) => {
            error!("Failed to edit message {}: {}", form.id, e);
            if is_json {
                return HttpResponse::InternalServerError().json(serde_json::json!({
                    "ok": false,
                    "error": "更新留言失败"
                }));
            }
            HttpResponse::InternalServerError().finish()
        }
    }
}

pub async fn pin_message(
    repo: web::Data<Repository>,
    request: HttpRequest,
    form: web::Form<PinForm>,
) -> HttpResponse {
    let is_json = wants_json(&request);
    let redirect = build_redirect_path(
        form.page,
        form.page_size,
        form.q.as_deref(),
        form.tag.as_deref(),
    );

    if !is_admin_authorized(&request, form.admin_token.as_deref()) {
        if is_json {
            return HttpResponse::Unauthorized().json(serde_json::json!({
                "ok": false,
                "error": "需要管理员口令才能置顶留言"
            }));
        }
        return HttpResponse::Unauthorized().finish();
    }

    match repo.toggle_pin_message(form.id).await {
        Ok(Some(is_pinned)) => {
            if is_json {
                return HttpResponse::Ok().json(serde_json::json!({
                    "ok": true,
                    "id": form.id,
                    "is_pinned": is_pinned
                }));
            }
            HttpResponse::Found()
                .insert_header(("Location", redirect))
                .finish()
        }
        Ok(None) => {
            if is_json {
                return HttpResponse::NotFound().json(serde_json::json!({
                    "ok": false,
                    "error": "留言不存在"
                }));
            }
            HttpResponse::Found()
                .insert_header(("Location", redirect))
                .finish()
        }
        Err(e) => {
            error!("Failed to toggle pin for message {}: {}", form.id, e);
            if is_json {
                return HttpResponse::InternalServerError().json(serde_json::json!({
                    "ok": false,
                    "error": "置顶操作失败"
                }));
            }
            HttpResponse::InternalServerError().finish()
        }
    }
}

pub async fn delete_message(
    repo: web::Data<Repository>,
    request: HttpRequest,
    form: web::Form<DeleteForm>,
) -> HttpResponse {
    let is_json = wants_json(&request);

    if !is_admin_authorized(&request, form.admin_token.as_deref()) {
        if is_json {
            return HttpResponse::Unauthorized().json(serde_json::json!({
                "ok": false,
                "error": "需要管理员口令才能删除留言"
            }));
        }
        return HttpResponse::Unauthorized().finish();
    }

    if let Err(e) = repo.delete_message(form.id).await {
        warn!("Failed to delete message {}: {}", form.id, e);
        if is_json {
            return HttpResponse::InternalServerError().json(serde_json::json!({
                "ok": false,
                "error": "删除留言失败"
            }));
        }
        return HttpResponse::InternalServerError().finish();
    }

    if is_json {
        let total = repo.count_messages().await.unwrap_or(0);
        return HttpResponse::Ok().json(serde_json::json!({
            "ok": true,
            "id": form.id,
            "total_messages": total
        }));
    }

    let redirect = build_redirect_path(
        form.page,
        form.page_size,
        form.q.as_deref(),
        form.tag.as_deref(),
    );
    HttpResponse::Found()
        .insert_header(("Location", redirect))
        .finish()
}

pub async fn submit_reply(
    repo: web::Data<Repository>,
    request: HttpRequest,
    form: web::Form<ReplyForm>,
) -> HttpResponse {
    let is_json = wants_json(&request);
    let content = form.content.trim();
    let redirect = build_redirect_path(
        form.page,
        form.page_size,
        form.q.as_deref(),
        form.tag.as_deref(),
    );

    if content.is_empty() {
        if is_json {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": "回复内容不能为空"
            }));
        }
        return HttpResponse::Found()
            .insert_header(("Location", redirect))
            .finish();
    }

    if content.chars().count() > MAX_REPLY_LENGTH {
        if is_json {
            return HttpResponse::BadRequest().json(serde_json::json!({
                "ok": false,
                "error": format!("回复内容不能超过 {} 个字符", MAX_REPLY_LENGTH)
            }));
        }
        return HttpResponse::Found()
            .insert_header(("Location", redirect))
            .finish();
    }

    let created_at = now_iso();
    let today = today_date();

    match repo
        .create_reply_atomic(form.message_id, content, &created_at, &today)
        .await
    {
        Ok(reply_id) => {
            if is_json {
                return HttpResponse::Ok().json(serde_json::json!({
                    "ok": true,
                    "reply": {
                        "id": reply_id,
                        "message_id": form.message_id,
                        "content": content,
                        "created_at": created_at
                    }
                }));
            }
            HttpResponse::Found()
                .insert_header(("Location", redirect))
                .finish()
        }
        Err(e) => {
            warn!("Failed to create reply for {}: {}", form.message_id, e);
            if is_json {
                return HttpResponse::BadRequest().json(serde_json::json!({
                    "ok": false,
                    "error": "发布回复失败，目标留言可能已被删除"
                }));
            }
            HttpResponse::Found()
                .insert_header(("Location", redirect))
                .finish()
        }
    }
}

pub async fn delete_reply(
    repo: web::Data<Repository>,
    request: HttpRequest,
    form: web::Form<DeleteReplyForm>,
) -> HttpResponse {
    let is_json = wants_json(&request);

    if !is_admin_authorized(&request, form.admin_token.as_deref()) {
        if is_json {
            return HttpResponse::Unauthorized().json(serde_json::json!({
                "ok": false,
                "error": "需要管理员口令才能删除回复"
            }));
        }
        return HttpResponse::Unauthorized().finish();
    }

    if let Err(e) = repo.delete_reply(form.id).await {
        warn!("Failed to delete reply {}: {}", form.id, e);
        if is_json {
            return HttpResponse::InternalServerError().json(serde_json::json!({
                "ok": false,
                "error": "删除回复失败"
            }));
        }
        return HttpResponse::InternalServerError().finish();
    }

    if is_json {
        return HttpResponse::Ok().json(serde_json::json!({
            "ok": true,
            "id": form.id
        }));
    }

    let redirect = build_redirect_path(
        form.page,
        form.page_size,
        form.q.as_deref(),
        form.tag.as_deref(),
    );
    HttpResponse::Found()
        .insert_header(("Location", redirect))
        .finish()
}
