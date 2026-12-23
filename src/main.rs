mod pages;

use axum::{
    Router,
    extract::Request,
    http::{HeaderName, HeaderValue, header},
    middleware::{self, Next},
    response::Response,
    routing::get,
};
use std::{
    env,
    io::{Read, Write},
    net::{SocketAddr, TcpStream},
    process::ExitCode,
    time::{Duration, Instant},
};
use tower_http::{compression::CompressionLayer, services::ServeDir};

static X_RESPONSE_TIME_US: HeaderName = HeaderName::from_static("x-response-time-us");
static SERVER_TIMING: HeaderName = HeaderName::from_static("server-timing");
static REFERRER_POLICY: HeaderName = HeaderName::from_static("referrer-policy");
static PERMISSIONS_POLICY: HeaderName = HeaderName::from_static("permissions-policy");
static CONTENT_SECURITY_POLICY: HeaderName = HeaderName::from_static("content-security-policy");

const CSP: &str = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

async fn security_and_timing(req: Request, next: Next) -> Response {
    let is_static = req.uri().path().starts_with("/static/");
    let started = Instant::now();
    let mut res = next.run(req).await;
    let elapsed = started.elapsed();
    let status_ok = res.status().is_success();
    let headers = res.headers_mut();

    let micros = elapsed.as_micros();
    let ms = elapsed.as_secs_f64() * 1000.0;
    if let Ok(v) = HeaderValue::from_str(&micros.to_string()) {
        headers.insert(X_RESPONSE_TIME_US.clone(), v);
    }
    if let Ok(v) = HeaderValue::from_str(&format!("app;dur={ms:.3}")) {
        headers.insert(SERVER_TIMING.clone(), v);
    }

    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    headers.insert(
        REFERRER_POLICY.clone(),
        HeaderValue::from_static("strict-origin-when-cross-origin"),
    );
    headers.insert(
        PERMISSIONS_POLICY.clone(),
        HeaderValue::from_static("camera=(), microphone=(), geolocation=()"),
    );
    headers.insert(
        CONTENT_SECURITY_POLICY.clone(),
        HeaderValue::from_static(CSP),
    );

    if is_static && status_ok {
        headers.insert(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=86400"),
        );
    }

    res
}

pub fn build_app() -> Router {
    Router::new()
        .route("/", get(pages::home))
        .route("/work", get(pages::work))
        .route("/work/{slug}", get(pages::work_detail))
        .route("/about", get(pages::about))
        .route("/contact", get(pages::contact).post(pages::contact_submit))
        .route("/healthz", get(pages::healthz))
        .nest_service("/static", ServeDir::new("static"))
        .fallback(pages::not_found)
        .layer(middleware::from_fn(security_and_timing))
        .layer(CompressionLayer::new())
}

fn read_port() -> Result<u16, String> {
    match env::var("PORT") {
        Ok(raw) => raw
            .trim()
            .parse::<u16>()
            .map_err(|_| format!("invalid PORT value: {raw:?}")),
        Err(_) => Ok(3000),
    }
}

fn bind_addr() -> Result<SocketAddr, String> {
    let port = read_port()?;
    let default_host = if env::var_os("RENDER").is_some() || env::var_os("PORT").is_some() {
        "0.0.0.0"
    } else {
        "127.0.0.1"
    };
    let host = env::var("HOST").unwrap_or_else(|_| default_host.to_string());
    let addr_str = format!("{}:{}", host.trim(), port);
    addr_str
        .parse::<SocketAddr>()
        .map_err(|_| format!("invalid HOST/PORT address: {addr_str:?}"))
}

fn run_healthcheck() -> ExitCode {
    let Ok(port) = read_port() else {
        return ExitCode::FAILURE;
    };
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_secs(2)) else {
        return ExitCode::FAILURE;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
    let req =
        format!("GET /healthz HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(req.as_bytes()).is_err() {
        return ExitCode::FAILURE;
    }
    let mut buf = [0u8; 64];
    match stream.read(&mut buf) {
        Ok(n)
            if n > 0
                && std::str::from_utf8(&buf[..n]).is_ok_and(|s| s.starts_with("HTTP/1.1 200")) =>
        {
            ExitCode::SUCCESS
        }
        _ => ExitCode::FAILURE,
    }
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    println!("Lumen shutting down gracefully...");
}

#[tokio::main]
async fn main() -> ExitCode {
    if env::args().any(|arg| arg == "--healthcheck") {
        return run_healthcheck();
    }

    let addr = match bind_addr() {
        Ok(addr) => addr,
        Err(err) => {
            eprintln!("Configuration error: {err}");
            return ExitCode::FAILURE;
        }
    };

    let listener = match tokio::net::TcpListener::bind(addr).await {
        Ok(listener) => listener,
        Err(err) => {
            eprintln!("Failed to bind {addr}: {err}");
            return ExitCode::FAILURE;
        }
    };

    println!("Lumen running at http://{addr}");
    if let Err(err) = axum::serve(listener, build_app())
        .with_graceful_shutdown(shutdown_signal())
        .await
    {
        eprintln!("Server error: {err}");
        return ExitCode::FAILURE;
    }

    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{body::Body, http::StatusCode};
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    async fn get_path(uri: &str) -> (Response, String) {
        let res = build_app()
            .oneshot(Request::builder().uri(uri).body(Body::empty()).unwrap())
            .await
            .unwrap();
        let (parts, body) = res.into_parts();
        let body_bytes = body.collect().await.unwrap().to_bytes();
        let text = String::from_utf8_lossy(&body_bytes).to_string();
        (Response::from_parts(parts, Body::empty()), text)
    }

    #[tokio::test]
    async fn home_renders_with_security_headers_and_timing() {
        let (res, html) = get_path("/").await;
        assert_eq!(res.status(), StatusCode::OK);
        assert!(html.contains("Lumen"));
        assert!(html.contains("lumen-moon-header"));
        assert!(html.contains("lumen-moon-footer"));
        assert!(html.contains("lumen-moon-loader"));
        assert!(html.contains("Pure Rust SSR."));
        assert_eq!(
            res.headers()
                .get(header::X_CONTENT_TYPE_OPTIONS)
                .and_then(|v| v.to_str().ok()),
            Some("nosniff")
        );
        assert_eq!(
            res.headers()
                .get(header::X_FRAME_OPTIONS)
                .and_then(|v| v.to_str().ok()),
            Some("DENY")
        );
        assert!(res.headers().contains_key(&REFERRER_POLICY));
        assert!(res.headers().contains_key(&CONTENT_SECURITY_POLICY));
        assert!(res.headers().contains_key(&SERVER_TIMING));
        assert!(res.headers().contains_key(&X_RESPONSE_TIME_US));
    }

    #[tokio::test]
    async fn work_and_detail_routes_render() {
        let (work_res, work_html) = get_path("/work").await;
        assert_eq!(work_res.status(), StatusCode::OK);
        assert!(work_html.contains("Ledgerline"));
        assert!(work_html.contains("Atelier Nord"));
        assert!(work_html.contains("Pulsegrid"));
        assert!(work_html.contains("Fieldnotes"));

        let (detail_res, detail_html) = get_path("/work/ledgerline").await;
        assert_eq!(detail_res.status(), StatusCode::OK);
        assert!(detail_html.contains("Nordbank AG"));
        assert!(detail_html.contains("Measured, not promised"));
    }

    #[tokio::test]
    async fn unknown_slug_and_route_return_styled_404() {
        for path in ["/work/does-not-exist", "/nope"] {
            let (res, html) = get_path(path).await;
            assert_eq!(res.status(), StatusCode::NOT_FOUND, "path: {path}");
            assert!(
                html.contains("Nowhere to slide"),
                "missing 404 heading on {path}"
            );
            assert!(
                html.contains("site-header"),
                "missing base layout on {path}"
            );
            assert!(html.contains("Back to home"), "missing home link on {path}");
        }
    }

    #[tokio::test]
    async fn about_and_healthz_routes_ok() {
        let (about_res, about_html) = get_path("/about").await;
        assert_eq!(about_res.status(), StatusCode::OK);
        assert!(about_html.contains("Craft over decoration"));

        let (health_res, health_body) = get_path("/healthz").await;
        assert_eq!(health_res.status(), StatusCode::OK);
        assert_eq!(health_body, "ok");
    }

    #[tokio::test]
    async fn contact_get_shows_sent_banner_from_query() {
        let (res, html) = get_path("/contact?sent=1").await;
        assert_eq!(res.status(), StatusCode::OK);
        assert!(html.contains("Message received."));
    }

    #[tokio::test]
    async fn contact_post_redirects_on_valid_input() {
        let req = Request::builder()
            .method("POST")
            .uri("/contact")
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(Body::from(
                "name=Ada+Lovelace&email=ada%40example.com&message=Building+a+fast+Rust+site",
            ))
            .unwrap();

        let res = build_app().oneshot(req).await.unwrap();
        assert_eq!(res.status(), StatusCode::SEE_OTHER);
        assert_eq!(
            res.headers()
                .get(header::LOCATION)
                .and_then(|v| v.to_str().ok()),
            Some("/contact?sent=1")
        );
    }

    #[tokio::test]
    async fn contact_post_rejects_blank_and_invalid_email_preserving_input() {
        let blank_req = Request::builder()
            .method("POST")
            .uri("/contact")
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(Body::from("name=+++&email=ada%40example.com&message=Hello"))
            .unwrap();
        let blank_res = build_app().oneshot(blank_req).await.unwrap();
        assert_eq!(blank_res.status(), StatusCode::UNPROCESSABLE_ENTITY);
        let blank_html = String::from_utf8(
            blank_res
                .into_body()
                .collect()
                .await
                .unwrap()
                .to_bytes()
                .to_vec(),
        )
        .unwrap();
        assert!(blank_html.contains("Please enter your name."));

        let bad_email_req = Request::builder()
            .method("POST")
            .uri("/contact")
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(Body::from(
                "name=Ada&email=not-an-email&message=Testing+preservation",
            ))
            .unwrap();
        let bad_email_res = build_app().oneshot(bad_email_req).await.unwrap();
        assert_eq!(bad_email_res.status(), StatusCode::UNPROCESSABLE_ENTITY);
        let bad_email_html = String::from_utf8(
            bad_email_res
                .into_body()
                .collect()
                .await
                .unwrap()
                .to_bytes()
                .to_vec(),
        )
        .unwrap();
        assert!(bad_email_html.contains("Please enter a valid email address."));
        assert!(bad_email_html.contains("value=\"Ada\""));
        assert!(bad_email_html.contains("Testing preservation"));
    }

    #[tokio::test]
    async fn static_assets_set_cache_control() {
        let (res, css) = get_path("/static/css/style.css").await;
        assert_eq!(res.status(), StatusCode::OK);
        assert!(css.contains(":root"));
        assert_eq!(
            res.headers()
                .get(header::CACHE_CONTROL)
                .and_then(|v| v.to_str().ok()),
            Some("public, max-age=86400")
        );
    }
}
