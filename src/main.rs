mod pages;

use axum::{routing::get, Router};
use tower_http::services::ServeDir;

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/", get(pages::home))
        .route("/work", get(pages::work))
        .route("/work/{slug}", get(pages::work_detail))
        .route("/about", get(pages::about))
        .route("/contact", get(pages::contact).post(pages::contact_submit))
        .nest_service("/static", ServeDir::new("static"))
        .fallback(pages::not_found);

    let listener = tokio::net::TcpListener::bind("127.0.0.1:3000").await.unwrap();
    println!("Lumen running at http://127.0.0.1:3000");
    axum::serve(listener, app).await.unwrap();
}
