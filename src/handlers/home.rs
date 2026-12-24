use crate::config::{
    MAX_MESSAGES, MAX_MESSAGE_LENGTH, MAX_PAGES, MAX_SEARCH_LENGTH, PAGE_SIZE_OPTIONS, VERSION,
    VERSION_DATE,
};
use crate::db::Repository;
use crate::handlers::auth::{is_admin_authorized, is_admin_protected};
use crate::utils::*;
use actix_web::{web, HttpRequest, HttpResponse};
use askama::Template;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct QueryParams {
    q: Option<String>,
    page: Option<i64>,
    page_size: Option<i64>,
    tag: Option<String>,
}

struct MessageView {
    id: i64,
    id_suffix: String,
    content: String,
    created_at: String,
    display_time: String,
    updated_at: Option<String>,
    is_pinned: bool,
    avatar_gradient: String,
    tags: Vec<TagView>,
    tags_csv: String,
    replies: Vec<ReplyView>,
}

struct TagView {
    id: i64,
    name: String,
    color: String,
}

struct ReplyView {
    id: i64,
    id_suffix: String,
    content: String,
    created_at: String,
    display_time: String,
    avatar_gradient: String,
}

struct TagSidebarItem {
    id: i64,
    name: String,
    color: String,
    message_count: i64,
    is_active: bool,
}

struct PageSizeOption {
    value: i64,
    is_selected: bool,
}

struct PageItem {
    label: String,
    is_ellipsis: bool,
    page_num: i64,
    is_active: bool,
}

#[derive(Template)]
#[template(path = "home.html")]
struct HomeTemplate {
    version: &'static str,
    version_date: &'static str,
    max_messages: i64,
    max_message_length: usize,
    messages: Vec<MessageView>,
    all_tags: Vec<TagSidebarItem>,
    search_term: String,
    search_encoded: String,
    tag_filter: String,
    active_tag_name: Option<String>,
    current_page: i64,
    page_size: i64,
    page_size_options: Vec<PageSizeOption>,
    total_pages: i64,
    prev_page: i64,
    next_page: i64,
    pages: Vec<PageItem>,
    total_messages: i64,
    total_messages_ever: i64,
    admin_protected: bool,
    admin_authorized: bool,
}

fn id_tail(id: i64) -> String {
    let s = id.to_string();
    if s.len() > 2 {
        s[s.len() - 2..].to_string()
    } else {
        s
    }
}

pub async fn home(
    repo: web::Data<Repository>,
    request: HttpRequest,
    query: web::Query<QueryParams>,
) -> HttpResponse {
    // 限制搜索词长度，防止 DoS
    let search_term: String = query
        .q
        .as_deref()
        .map(|s| s.trim().chars().take(MAX_SEARCH_LENGTH).collect())
        .unwrap_or_default();
    let page_size = normalize_page_size(query.page_size);
    let max_pages = ((MAX_MESSAGES + page_size - 1) / page_size).clamp(1, MAX_PAGES);
    let tag_filter_raw = query.tag.clone().unwrap_or_default();

    // 验证 tag_filter 是否为有效的数字 ID
    let tag_id_opt: Option<i64> = if !tag_filter_raw.is_empty() {
        tag_filter_raw.parse().ok().filter(|&id| id > 0)
    } else {
        None
    };
    let tag_filter = tag_id_opt.map(|id| id.to_string()).unwrap_or_default();

    let search_opt = if search_term.is_empty() {
        None
    } else {
        Some(search_term.as_str())
    };

    // 先统计匹配总数并计算总页数，再将 current_page 钳位到 [1, total_pages] 避免页码越界空列表
    let total_messages = repo
        .count_query_messages(search_opt, tag_id_opt)
        .await
        .unwrap_or(0);

    let total_pages = ((total_messages + page_size - 1) / page_size)
        .max(1)
        .min(max_pages);
    let current_page = query.page.unwrap_or(1).clamp(1, total_pages);

    // 联合条件查询（支持搜索词 + 标签筛选组合生效，且搜索覆盖回复内容，置顶优先）
    let messages = match repo
        .query_messages_with_tags_batch(search_opt, tag_id_opt, current_page, page_size)
        .await
    {
        Ok(m) => m,
        Err(_) => return HttpResponse::InternalServerError().body("Database error"),
    };

    let total_messages_ever = repo.get_stat("total_messages_ever").await.unwrap_or(0);
    let total_messages_ever = std::cmp::max(total_messages_ever, total_messages);

    // 仅展示活跃标签（count > 0），避免孤儿 0 计数标签堆积
    let all_tags = repo.get_active_tags_with_count().await.unwrap_or_default();
    let mut active_tag_name = None;
    let tag_sidebar: Vec<TagSidebarItem> = all_tags
        .iter()
        .map(|t| {
            let is_active = tag_id_opt == Some(t.id);
            if is_active {
                active_tag_name = Some(t.name.clone());
            }
            TagSidebarItem {
                id: t.id,
                name: t.name.clone(),
                color: get_safe_color(&t.color),
                message_count: t.count,
                is_active,
            }
        })
        .collect();

    let message_ids: Vec<i64> = messages.iter().map(|m| m.id).collect();
    let all_replies = repo
        .get_replies_for_messages_batch(&message_ids)
        .await
        .unwrap_or_default();

    let message_views: Vec<MessageView> = messages
        .into_iter()
        .map(|msg| {
            let reply_views: Vec<ReplyView> = all_replies
                .get(&msg.id)
                .map(|replies| {
                    replies
                        .iter()
                        .map(|r| ReplyView {
                            id: r.id,
                            id_suffix: id_tail(r.id),
                            content: r.content.clone(),
                            created_at: r.created_at.clone(),
                            display_time: format_display_time(&r.created_at),
                            avatar_gradient: get_avatar_gradient(r.id).to_string(),
                        })
                        .collect()
                })
                .unwrap_or_default();

            let tag_views: Vec<TagView> = msg
                .tags
                .iter()
                .map(|t| TagView {
                    id: t.id,
                    name: t.name.clone(),
                    color: get_safe_color(&t.color),
                })
                .collect();
            let tags_csv = tag_views
                .iter()
                .map(|t| t.name.as_str())
                .collect::<Vec<_>>()
                .join(", ");

            MessageView {
                id: msg.id,
                id_suffix: id_tail(msg.id),
                content: msg.content,
                display_time: format_display_time(&msg.created_at),
                created_at: msg.created_at,
                updated_at: msg.updated_at,
                is_pinned: msg.is_pinned,
                avatar_gradient: get_avatar_gradient(msg.id).to_string(),
                tags: tag_views,
                tags_csv,
                replies: reply_views,
            }
        })
        .collect();

    let pages = generate_pages(current_page, total_pages)
        .into_iter()
        .map(|p| {
            if p == "..." {
                PageItem {
                    label: p,
                    is_ellipsis: true,
                    page_num: 0,
                    is_active: false,
                }
            } else {
                let page_num = p.parse::<i64>().unwrap_or(1);
                PageItem {
                    label: p,
                    is_ellipsis: false,
                    page_num,
                    is_active: page_num == current_page,
                }
            }
        })
        .collect();

    let search_encoded = if search_term.is_empty() {
        String::new()
    } else {
        urlencoding::encode(&search_term).into_owned()
    };

    let page_size_options = PAGE_SIZE_OPTIONS
        .iter()
        .map(|&value| PageSizeOption {
            value,
            is_selected: value == page_size,
        })
        .collect();

    let tmpl = HomeTemplate {
        version: VERSION,
        version_date: VERSION_DATE,
        max_messages: MAX_MESSAGES,
        max_message_length: MAX_MESSAGE_LENGTH,
        messages: message_views,
        all_tags: tag_sidebar,
        search_term,
        search_encoded,
        tag_filter,
        active_tag_name,
        current_page,
        page_size,
        page_size_options,
        total_pages,
        prev_page: (current_page - 1).max(1),
        next_page: (current_page + 1).min(total_pages),
        pages,
        total_messages,
        total_messages_ever,
        admin_protected: is_admin_protected(),
        admin_authorized: is_admin_authorized(&request, None),
    };

    match tmpl.render() {
        Ok(html) => HttpResponse::Ok()
            .content_type("text/html; charset=utf-8")
            .body(html),
        Err(e) => {
            tracing::error!("Failed to render home template: {}", e);
            HttpResponse::InternalServerError().body("Template render error")
        }
    }
}

fn generate_pages(current: i64, total: i64) -> Vec<String> {
    if total <= 7 {
        return (1..=total).map(|i| i.to_string()).collect();
    }

    let mut pages = Vec::new();
    let mut show = std::collections::HashSet::new();

    show.insert(1);
    show.insert(total);
    for i in (current - 1).max(1)..=(current + 1).min(total) {
        show.insert(i);
    }

    let mut sorted: Vec<i64> = show.iter().cloned().collect();
    sorted.sort();

    let mut last = 0i64;
    for page in sorted {
        if last > 0 && page - last > 1 {
            pages.push("...".to_string());
        }
        pages.push(page.to_string());
        last = page;
    }

    pages
}
