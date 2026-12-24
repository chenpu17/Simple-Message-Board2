use crate::config::VERSION;
use crate::db::Repository;
use crate::utils::*;
use actix_web::{web, HttpResponse};
use askama::Template;
use std::process::Command;

struct TagRankingItem {
    rank: usize,
    name: String,
    color: String,
    usage_count: i64,
    percentage_int: i64,
}

struct TopMessageItem {
    rank: usize,
    content: String,
    reply_count: i64,
}

struct DailyIpStatItem {
    date: String,
    source_ip: String,
    message_count: i64,
}

struct RuntimeMetricItem {
    label: &'static str,
    value: String,
    hint: &'static str,
}

#[derive(Template)]
#[template(path = "dashboard.html")]
struct DashboardTemplate {
    version: &'static str,
    total_messages_ever: i64,
    current_message_count: i64,
    current_reply_count: i64,
    avg_message_length: i64,
    unique_source_ip_count: i64,
    tag_ranking: Vec<TagRankingItem>,
    daily_ip_stats: Vec<DailyIpStatItem>,
    runtime_metrics: Vec<RuntimeMetricItem>,
    top_messages: Vec<TopMessageItem>,
    daily_labels_json: String,
    daily_message_data_json: String,
    daily_reply_data_json: String,
    hourly_data_json: String,
}

/// 序列化为适合内嵌在 `<script type="application/json">` 中的安全 JSON（转义 `<`、`>`、`&` 防止闭合标签注入）
fn json_for_script_tag<T: serde::Serialize>(value: &T) -> String {
    serde_json::to_string(value)
        .unwrap_or_else(|_| "[]".to_string())
        .replace('<', "\\u003c")
        .replace('>', "\\u003e")
        .replace('&', "\\u0026")
}

/// UTF-8 安全的字符串截断
fn truncate_utf8(s: &str, max_chars: usize) -> String {
    if s.chars().count() <= max_chars {
        s.to_string()
    } else {
        s.chars().take(max_chars).collect::<String>() + "..."
    }
}

fn format_bytes(bytes: i64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = KB * 1024.0;
    const GB: f64 = MB * 1024.0;

    let value = bytes.max(0) as f64;
    if value >= GB {
        format!("{:.2} GB", value / GB)
    } else if value >= MB {
        format!("{:.2} MB", value / MB)
    } else if value >= KB {
        format!("{:.2} KB", value / KB)
    } else {
        format!("{} B", bytes.max(0))
    }
}

#[cfg(unix)]
fn get_process_usage() -> (String, String) {
    let pid = std::process::id().to_string();
    let output = Command::new("ps")
        .args(["-o", "%cpu=", "-o", "rss=", "-p", &pid])
        .output();

    let Ok(output) = output else {
        return ("N/A".to_string(), "N/A".to_string());
    };

    if !output.status.success() {
        return ("N/A".to_string(), "N/A".to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let parts: Vec<&str> = stdout.split_whitespace().collect();
    if parts.len() < 2 {
        return ("N/A".to_string(), "N/A".to_string());
    }

    let cpu = parts[0]
        .parse::<f64>()
        .map(|value| format!("{value:.1}%"))
        .unwrap_or_else(|_| "N/A".to_string());
    let memory = parts[1]
        .parse::<i64>()
        .map(|rss_kb| format_bytes(rss_kb.saturating_mul(1024)))
        .unwrap_or_else(|_| "N/A".to_string());

    (cpu, memory)
}

#[cfg(not(unix))]
fn get_process_usage() -> (String, String) {
    ("N/A".to_string(), "N/A".to_string())
}

pub async fn dashboard(repo: web::Data<Repository>) -> HttpResponse {
    let total_messages_ever_raw = repo.get_stat("total_messages_ever").await.unwrap_or(0);
    let current_message_count = repo.count_messages().await.unwrap_or(0);
    let total_messages_ever = total_messages_ever_raw.max(current_message_count);
    let current_reply_count = repo.get_total_replies().await.unwrap_or(0);
    let unique_source_ip_count = repo.get_unique_source_ip_count().await.unwrap_or(0);
    let database_size_bytes = repo.get_database_size_bytes().await.unwrap_or(0);
    let pid = std::process::id();
    let (cpu_usage, memory_usage) = tokio::task::spawn_blocking(get_process_usage)
        .await
        .unwrap_or_else(|_| ("N/A".to_string(), "N/A".to_string()));

    let avg_message_length = repo.get_average_message_length().await.unwrap_or(0.0) as i64;

    let tags = repo.get_active_tags_with_count().await.unwrap_or_default();
    let max_count = tags.iter().map(|t| t.count).max().unwrap_or(1).max(1);
    let tag_ranking: Vec<TagRankingItem> = tags
        .iter()
        .take(10)
        .enumerate()
        .map(|(i, t)| TagRankingItem {
            rank: i + 1,
            name: t.name.clone(),
            color: get_safe_color(&t.color),
            usage_count: t.count,
            percentage_int: ((t.count as f64 / max_count as f64) * 100.0).round() as i64,
        })
        .collect();

    let daily_stats = repo.get_daily_stats().await.unwrap_or_default();
    let daily_labels: Vec<String> = daily_stats
        .iter()
        .map(|d| {
            if d.date.len() > 5 {
                d.date[5..].to_string()
            } else {
                d.date.clone()
            }
        })
        .collect();
    let daily_message_data: Vec<i64> = daily_stats.iter().map(|d| d.message_count).collect();
    let daily_reply_data: Vec<i64> = daily_stats.iter().map(|d| d.reply_count).collect();

    let hourly_data = repo
        .get_hourly_distribution()
        .await
        .unwrap_or_else(|_| vec![0; 24]);

    let top_msg_data = repo
        .get_top_messages_by_replies(5)
        .await
        .unwrap_or_default();
    let top_messages: Vec<TopMessageItem> = top_msg_data
        .into_iter()
        .enumerate()
        .map(|(i, (content, reply_count))| TopMessageItem {
            rank: i + 1,
            content: truncate_utf8(&content, 80),
            reply_count,
        })
        .collect();

    let daily_ip_stats: Vec<DailyIpStatItem> = repo
        .get_daily_ip_stats(20)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|item| DailyIpStatItem {
            date: item.date,
            source_ip: item.source_ip,
            message_count: item.message_count,
        })
        .collect();

    let runtime_metrics = vec![
        RuntimeMetricItem {
            label: "CPU 利用率",
            value: cpu_usage,
            hint: "当前后端进程瞬时占用",
        },
        RuntimeMetricItem {
            label: "内存占用",
            value: memory_usage,
            hint: "当前进程 RSS 常驻内存",
        },
        RuntimeMetricItem {
            label: "数据库大小",
            value: format_bytes(database_size_bytes),
            hint: "SQLite 已分配页大小",
        },
        RuntimeMetricItem {
            label: "进程 PID",
            value: pid.to_string(),
            hint: "当前 dashboard 所属后端进程",
        },
    ];

    let tmpl = DashboardTemplate {
        version: VERSION,
        total_messages_ever,
        current_message_count,
        current_reply_count,
        avg_message_length,
        unique_source_ip_count,
        tag_ranking,
        daily_ip_stats,
        runtime_metrics,
        top_messages,
        daily_labels_json: json_for_script_tag(&daily_labels),
        daily_message_data_json: json_for_script_tag(&daily_message_data),
        daily_reply_data_json: json_for_script_tag(&daily_reply_data),
        hourly_data_json: json_for_script_tag(&hourly_data),
    };

    match tmpl.render() {
        Ok(html) => HttpResponse::Ok()
            .content_type("text/html; charset=utf-8")
            .body(html),
        Err(e) => {
            tracing::error!("Failed to render dashboard template: {}", e);
            HttpResponse::InternalServerError().body("Template render error")
        }
    }
}
