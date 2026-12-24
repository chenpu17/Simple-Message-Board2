pub const MAX_MESSAGES: i64 = 10_240;
pub const PAGE_SIZE: i64 = 20;
pub const PAGE_SIZE_OPTIONS: [i64; 3] = [20, 40, 60];
pub const MAX_PAGES: i64 = (MAX_MESSAGES + PAGE_SIZE - 1) / PAGE_SIZE;
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
pub const VERSION_DATE: &str = "2026-12-24";

// 输入长度与数量限制（按Unicode字符计数）
pub const MAX_MESSAGE_LENGTH: usize = 10_000;
pub const MAX_REPLY_LENGTH: usize = 5_000;
pub const MAX_TAG_NAME_LENGTH: usize = 50;
pub const MAX_TAGS_PER_MESSAGE: usize = 20;
pub const MAX_REPLIES_PER_IMPORT_MESSAGE: usize = 200;
pub const MAX_SEARCH_LENGTH: usize = 200;

// HTTP 负载大小限制
pub const MAX_FORM_PAYLOAD_SIZE: usize = 256 * 1024; // 256 KiB
pub const MAX_API_JSON_PAYLOAD_SIZE: usize = 64 * 1024; // 64 KiB
pub const MAX_IMPORT_PAYLOAD_SIZE: usize = 10 * 1024 * 1024; // 10 MiB

/// 读取可选的管理员口令（未设置则保持默认开放模式）
pub fn admin_token() -> Option<String> {
    std::env::var("ADMIN_TOKEN")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}
