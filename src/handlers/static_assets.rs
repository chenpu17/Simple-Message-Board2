use actix_web::{web, HttpResponse};
use rust_embed::RustEmbed;
use std::path::{Component, Path};

#[derive(RustEmbed)]
#[folder = "public/"]
struct EmbeddedPublicAssets;

/// 严格校验相对资源路径：拒绝反斜杠、空路径、盘符前缀、根路径与父目录跳转，
/// 仅允许全部由普通路径段（Component::Normal）组成的路径。
fn is_safe_asset_path(path: &str) -> bool {
    if path.is_empty() || path.contains('\0') || path.contains('\\') || path.contains(':') {
        return false;
    }

    let mut has_component = false;
    for comp in Path::new(path).components() {
        match comp {
            Component::Normal(_) => has_component = true,
            _ => return false,
        }
    }
    has_component
}

fn cache_control_for(path: &str) -> &'static str {
    if path.starts_with("vendor/") {
        "public, max-age=86400"
    } else {
        "public, max-age=300"
    }
}

/// 静态资源服务：
/// - Release 构建中完全从二进制内嵌资源读取（零磁盘 I/O、无 CWD 劫持、无符号链接穿越）
/// - Debug 构建中 rust-embed 自动按 CARGO_MANIFEST_DIR/public 动态读取并做规范化校验
pub async fn serve_static_asset(path: web::Path<String>) -> HttpResponse {
    let rel_path = path.into_inner();
    if !is_safe_asset_path(&rel_path) {
        return HttpResponse::NotFound().finish();
    }

    let mime = mime_guess::from_path(&rel_path).first_or_octet_stream();
    let cache = cache_control_for(&rel_path);

    match EmbeddedPublicAssets::get(&rel_path) {
        Some(content) => HttpResponse::Ok()
            .content_type(mime.as_ref())
            .insert_header(("Cache-Control", cache))
            .body(content.data.into_owned()),
        None => HttpResponse::NotFound().finish(),
    }
}
