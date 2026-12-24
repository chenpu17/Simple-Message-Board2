//! 管理员口令保护（ADMIN_TOKEN）隔离测试
//!
//! 独立测试二进制避免环境变量影响其他并行集成测试

use actix_web::cookie::Cookie;
use actix_web::{test, web, App};
use message_board::db::Repository;
use message_board::handlers::{
    api_admin_logout, api_admin_status, api_admin_verify, api_import, delete_message, edit_message,
    pin_message,
};
use serde_json::Value;

#[actix_rt::test]
async fn test_admin_token_protection_flow() {
    std::env::set_var("ADMIN_TOKEN", "super-secret-token-123");

    let repo = Repository::new("sqlite::memory:").await.unwrap();
    let now = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let msg_id = repo
        .create_message("Protected message", &now)
        .await
        .unwrap();
    let msg_id_str = msg_id.to_string();

    let app = test::init_service(
        App::new()
            .app_data(web::Data::new(repo.clone()))
            .route("/edit", web::post().to(edit_message))
            .route("/pin", web::post().to(pin_message))
            .route("/delete", web::post().to(delete_message))
            .route("/api/import", web::post().to(api_import))
            .route("/api/admin/status", web::get().to(api_admin_status))
            .route("/api/admin/verify", web::post().to(api_admin_verify))
            .route("/api/admin/logout", web::post().to(api_admin_logout)),
    )
    .await;

    // 1. 未认证状态查询
    let req = test::TestRequest::get()
        .uri("/api/admin/status")
        .to_request();
    let resp = test::call_service(&app, req).await;
    let status: Value = test::read_body_json(resp).await;
    assert_eq!(status["protected"], true);
    assert_eq!(status["authorized"], false);

    // 2. 未带口令删除/置顶/编辑均返回 401
    let req = test::TestRequest::post()
        .uri("/delete")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401);
    assert_eq!(repo.count_messages().await.unwrap(), 1);

    let req = test::TestRequest::post()
        .uri("/pin")
        .insert_header(("X-Requested-With", "fetch"))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401);

    // 3. 错误口令验证返回 401
    let req = test::TestRequest::post()
        .uri("/api/admin/verify")
        .set_json(serde_json::json!({ "token": "wrong-token" }))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401);

    // 4. 正确口令验证返回 200 并下发 HttpOnly 摘要 Cookie（不能泄露明文口令）
    let req = test::TestRequest::post()
        .uri("/api/admin/verify")
        .set_json(serde_json::json!({ "token": "super-secret-token-123" }))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    let set_cookie = resp
        .headers()
        .get("set-cookie")
        .unwrap()
        .to_str()
        .unwrap()
        .to_string();
    assert!(set_cookie.contains("mb_admin_token="));
    assert!(set_cookie.contains("HttpOnly"));
    assert!(
        !set_cookie.contains("super-secret-token-123"),
        "Cookie must store SHA-256 digest, never raw ADMIN_TOKEN"
    );

    let cookie_val = set_cookie
        .split(';')
        .next()
        .unwrap()
        .trim_start_matches("mb_admin_token=");
    assert_eq!(cookie_val.len(), 64, "Digest cookie should be 64 hex chars");

    // 4b. Cookie 认证请求携带跨站 Origin 应被 CSRF 防护拒绝 (401)
    let req = test::TestRequest::post()
        .uri("/pin")
        .insert_header(("Host", "127.0.0.1:8080"))
        .insert_header(("Origin", "http://evil.example"))
        .cookie(Cookie::new("mb_admin_token", cookie_val))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401);

    // 4c. Cookie 认证同源请求应放行 (200)
    let req = test::TestRequest::post()
        .uri("/pin")
        .insert_header(("Host", "127.0.0.1:8080"))
        .insert_header(("Origin", "http://127.0.0.1:8080"))
        .insert_header(("X-Requested-With", "fetch"))
        .cookie(Cookie::new("mb_admin_token", cookie_val))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());

    // 4d. 未认证访问 /api/import 应直接返回 401
    let req = test::TestRequest::post()
        .uri("/api/import")
        .set_payload("{invalid-json")
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401);

    // 5. 使用 X-Admin-Token 请求头可正常编辑、置顶和删除
    let req = test::TestRequest::post()
        .uri("/edit")
        .insert_header(("X-Requested-With", "fetch"))
        .insert_header(("X-Admin-Token", "super-secret-token-123"))
        .set_form([
            ("id", msg_id_str.as_str()),
            ("content", "Admin edited message"),
        ])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());

    let req = test::TestRequest::post()
        .uri("/delete")
        .insert_header(("X-Requested-With", "fetch"))
        .insert_header(("X-Admin-Token", "super-secret-token-123"))
        .set_form([("id", msg_id_str.as_str())])
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());
    assert_eq!(repo.count_messages().await.unwrap(), 0);

    // 6. 退出解锁清除 Cookie
    let req = test::TestRequest::post()
        .uri("/api/admin/logout")
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert!(resp.status().is_success());

    std::env::remove_var("ADMIN_TOKEN");
}
