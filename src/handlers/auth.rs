use crate::config;
use actix_web::{
    cookie::{Cookie, SameSite},
    web, HttpRequest, HttpResponse,
};
use serde::{Deserialize, Serialize};

pub const ADMIN_COOKIE_NAME: &str = "mb_admin_token";
const COOKIE_DOMAIN_PREFIX: &[u8] = b"mb-admin-cookie-v1:";

/// 轻量无外部依赖的标准 SHA-256（FIPS 180-4），用于派生 Cookie 摘要与定长恒定时间比对
fn sha256(data: &[u8]) -> [u8; 32] {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];

    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];

    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut padded = Vec::with_capacity(data.len() + 72);
    padded.extend_from_slice(data);
    padded.push(0x80);
    while (padded.len() % 64) != 56 {
        padded.push(0);
    }
    padded.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in padded.as_chunks::<64>().0 {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }

        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }

        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = [0u8; 32];
    for (i, word) in h.iter().enumerate() {
        out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

fn derive_cookie_value(secret: &str) -> String {
    let mut input = Vec::with_capacity(COOKIE_DOMAIN_PREFIX.len() + secret.len());
    input.extend_from_slice(COOKIE_DOMAIN_PREFIX);
    input.extend_from_slice(secret.as_bytes());
    let digest = sha256(&input);
    let mut hex = String::with_capacity(64);
    for b in digest {
        use std::fmt::Write;
        let _ = write!(&mut hex, "{:02x}", b);
    }
    hex
}

/// 恒定时间比对：先对两端计算 SHA-256 定长摘要，消除长度时序泄露
fn constant_time_secret_eq(candidate: &str, expected: &str) -> bool {
    let a = sha256(candidate.as_bytes());
    let b = sha256(expected.as_bytes());
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= std::hint::black_box(x ^ y);
    }
    diff == 0
}

/// 针对依赖 Cookie 认证的状态变更请求（POST），校验 Origin / Referer 与 Host 同源以防跨端口/跨子域 CSRF
fn is_same_origin_request(req: &HttpRequest) -> bool {
    if req.method() == actix_web::http::Method::GET || req.method() == actix_web::http::Method::HEAD
    {
        return true;
    }

    let expected_host = req.connection_info().host().to_ascii_lowercase();
    if expected_host.is_empty() {
        return true;
    }

    let extract_authority = |raw: &str| -> Option<String> {
        let rest = raw
            .strip_prefix("http://")
            .or_else(|| raw.strip_prefix("https://"))?;
        let authority = rest.split('/').next()?.trim().to_ascii_lowercase();
        if authority.is_empty() {
            None
        } else {
            Some(authority)
        }
    };

    if let Some(origin) = req.headers().get("Origin").and_then(|v| v.to_str().ok()) {
        return extract_authority(origin)
            .map(|auth| auth == expected_host)
            .unwrap_or(false);
    }

    if let Some(referer) = req.headers().get("Referer").and_then(|v| v.to_str().ok()) {
        return extract_authority(referer)
            .map(|auth| auth == expected_host)
            .unwrap_or(false);
    }

    // 无 Origin/Referer（如 curl / 测试客户端）允许通过
    true
}

pub fn is_admin_protected() -> bool {
    config::admin_token().is_some()
}

/// 校验请求是否具备管理员权限（未配置 ADMIN_TOKEN 时直接放行）
pub fn is_admin_authorized(req: &HttpRequest, form_token: Option<&str>) -> bool {
    let Some(expected) = config::admin_token() else {
        return true;
    };

    if let Some(header_val) = req
        .headers()
        .get("X-Admin-Token")
        .and_then(|v| v.to_str().ok())
    {
        if constant_time_secret_eq(header_val.trim(), &expected) {
            return true;
        }
    }

    if let Some(token) = form_token {
        if constant_time_secret_eq(token.trim(), &expected) {
            return true;
        }
    }

    if let Some(cookie) = req.cookie(ADMIN_COOKIE_NAME) {
        let expected_cookie = derive_cookie_value(&expected);
        if constant_time_secret_eq(cookie.value(), &expected_cookie) && is_same_origin_request(req)
        {
            return true;
        }
    }

    false
}

#[derive(Deserialize)]
pub struct AdminVerifyRequest {
    pub token: String,
}

#[derive(Serialize)]
pub struct AdminStatusResponse {
    pub protected: bool,
    pub authorized: bool,
}

pub async fn api_admin_status(req: HttpRequest) -> HttpResponse {
    HttpResponse::Ok().json(AdminStatusResponse {
        protected: is_admin_protected(),
        authorized: is_admin_authorized(&req, None),
    })
}

pub async fn api_admin_verify(
    req: HttpRequest,
    body: web::Json<AdminVerifyRequest>,
) -> HttpResponse {
    let Some(expected) = config::admin_token() else {
        return HttpResponse::Ok().json(serde_json::json!({
            "ok": true,
            "protected": false,
            "authorized": true
        }));
    };

    if !constant_time_secret_eq(body.token.trim(), &expected) {
        // 轻微延迟减缓暴力猜测
        tokio::time::sleep(std::time::Duration::from_millis(150)).await;
        return HttpResponse::Unauthorized().json(serde_json::json!({
            "ok": false,
            "error": "管理口令不正确"
        }));
    }

    let is_https = req.connection_info().scheme().eq_ignore_ascii_case("https");
    let cookie = Cookie::build(ADMIN_COOKIE_NAME, derive_cookie_value(&expected))
        .path("/")
        .http_only(true)
        .secure(is_https)
        .same_site(SameSite::Lax)
        .finish();

    HttpResponse::Ok().cookie(cookie).json(serde_json::json!({
        "ok": true,
        "protected": true,
        "authorized": true
    }))
}

pub async fn api_admin_logout(req: HttpRequest) -> HttpResponse {
    let is_https = req.connection_info().scheme().eq_ignore_ascii_case("https");
    let mut cookie = Cookie::build(ADMIN_COOKIE_NAME, "")
        .path("/")
        .http_only(true)
        .secure(is_https)
        .same_site(SameSite::Lax)
        .finish();
    cookie.make_removal();

    HttpResponse::Ok().cookie(cookie).json(serde_json::json!({
        "ok": true,
        "protected": is_admin_protected(),
        "authorized": !is_admin_protected()
    }))
}
