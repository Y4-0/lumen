use askama::Template;
use axum::{
    extract::{Form, Path, Query},
    http::StatusCode,
    response::{Html, IntoResponse, Redirect, Response},
};
use serde::Deserialize;

fn render_with_status<T: Template>(status: StatusCode, tpl: T) -> Response {
    match tpl.render() {
        Ok(html) => (status, Html(html)).into_response(),
        Err(e) => {
            eprintln!("template render error: {e}");
            let fallback = ErrorPage {
                title: "Server error — Lumen",
                active: "",
                status_code: 500,
                heading: "Something went wrong",
                message: "We hit an unexpected error while rendering this page. Please try again shortly.",
            };
            match fallback.render() {
                Ok(html) => (StatusCode::INTERNAL_SERVER_ERROR, Html(html)).into_response(),
                Err(fallback_err) => {
                    eprintln!("error template render failed: {fallback_err}");
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Html("<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>500 — Lumen</title></head><body><h1>500 — Internal Server Error</h1><p>Please try again shortly.</p></body></html>"),
                    )
                        .into_response()
                }
            }
        }
    }
}

fn render<T: Template>(tpl: T) -> Response {
    render_with_status(StatusCode::OK, tpl)
}

pub async fn healthz() -> impl IntoResponse {
    (StatusCode::OK, "ok")
}

pub async fn not_found() -> Response {
    render_with_status(
        StatusCode::NOT_FOUND,
        ErrorPage {
            title: "404 — Lumen",
            active: "",
            status_code: 404,
            heading: "Nowhere to slide",
            message: "The page you're looking for doesn't exist or has moved. Try heading back home or browsing selected work.",
        },
    )
}

#[derive(Clone)]
pub struct Slide {
    pub num: &'static str,
    pub kicker: &'static str,
    pub title: &'static str,
    pub body: &'static str,
    pub tag: &'static str,
    pub tone: &'static str, // css gradient class
    pub link: &'static str, // "" = not clickable
}

fn hero_slides() -> Vec<Slide> {
    vec![
        Slide {
            num: "01",
            kicker: "Independent design studio",
            title: "Interfaces that feel inevitable",
            body: "We design and engineer fast, resilient web experiences — where every pixel earns its place and every transition tells a story.",
            tag: "Brand · Product · Web",
            tone: "tone-a",
            link: "",
        },
        Slide {
            num: "02",
            kicker: "Rust-native engineering",
            title: "Speed you can measure",
            body: "Our stack is built on Axum and Askama — memory-safe, allocation-light, and serving pages in microseconds.",
            tag: "Axum · Askama · CSS",
            tone: "tone-b",
            link: "",
        },
        Slide {
            num: "03",
            kicker: "Motion, done right",
            title: "Slides that carry the narrative",
            body: "Shared slide components drive the hero carousel here — and the same partials power the work and studio pages.",
            tag: "Components · Motion",
            tone: "tone-c",
            link: "",
        },
    ]
}

fn work_slides() -> Vec<Slide> {
    vec![
        Slide {
            num: "01",
            kicker: "2025 · Fintech",
            title: "Ledgerline",
            body: "Real-time treasury dashboard for a European neobank. 40k concurrent traders, sub-50ms updates over WebSockets.",
            tag: "Dashboard · Rust",
            tone: "tone-a",
            link: "/work/ledgerline",
        },
        Slide {
            num: "02",
            kicker: "2025 · E-commerce",
            title: "Atelier Nord",
            body: "Headless storefront for a Copenhagen design house. Edge-rendered product pages with a 98 Lighthouse score.",
            tag: "Commerce · Edge",
            tone: "tone-b",
            link: "/work/atelier-nord",
        },
        Slide {
            num: "03",
            kicker: "2024 · Health",
            title: "Pulsegrid",
            body: "Clinical scheduling platform used by 120 clinics. Offline-first PWA with end-to-end encrypted notes.",
            tag: "Health · PWA",
            tone: "tone-c",
            link: "/work/pulsegrid",
        },
        Slide {
            num: "04",
            kicker: "2024 · Media",
            title: "Fieldnotes",
            body: "A publishing platform for long-form photo essays, with a custom Rust image pipeline and CDN-aware lazy loading.",
            tag: "Publishing · Rust",
            tone: "tone-d",
            link: "/work/fieldnotes",
        },
    ]
}

fn values_slides() -> Vec<Slide> {
    vec![
        Slide {
            num: "01",
            kicker: "Principle 01",
            title: "Craft over decoration",
            body: "Every gradient, easing curve and type size is a decision. We remove until it breaks, then add one thing back.",
            tag: "Design",
            tone: "tone-a",
            link: "",
        },
        Slide {
            num: "02",
            kicker: "Principle 02",
            title: "Performance is a feature",
            body: "Rust on the server, zero-JS-critical CSS, and content that paints before it hydrates. Speed is the UX.",
            tag: "Engineering",
            tone: "tone-b",
            link: "",
        },
        Slide {
            num: "03",
            kicker: "Principle 03",
            title: "Systems, not pages",
            body: "One slide partial, one token set, one nav — reused everywhere. Consistency compounds into trust.",
            tag: "Systems",
            tone: "tone-c",
            link: "",
        },
    ]
}

// ---------- Templates ----------

#[derive(Template)]
#[template(path = "index.html")]
struct Home {
    title: &'static str,
    active: &'static str,
    slides: Vec<Slide>,
    stats: Vec<(&'static str, &'static str)>,
}

#[derive(Template)]
#[template(path = "work.html")]
struct Work {
    title: &'static str,
    active: &'static str,
    slides: Vec<Slide>,
}

#[derive(Template)]
#[template(path = "about.html")]
struct About {
    title: &'static str,
    active: &'static str,
    slides: Vec<Slide>,
}

#[derive(Template)]
#[template(path = "contact.html")]
struct Contact {
    title: &'static str,
    active: &'static str,
    sent: bool,
    error: String,
    name: String,
    email: String,
    message: String,
}

#[derive(Template)]
#[template(path = "error.html")]
struct ErrorPage {
    title: &'static str,
    active: &'static str,
    status_code: u16,
    heading: &'static str,
    message: &'static str,
}

// ---------- Handlers ----------

pub async fn home() -> Response {
    render(Home {
        title: "Lumen — Design & Engineering Studio",
        active: "home",
        slides: hero_slides(),
        stats: vec![
            ("48", "products shipped"),
            ("12", "design awards"),
            ("99.9%", "uptime SLA"),
            ("<40ms", "p50 response"),
        ],
    })
}

pub async fn work() -> Response {
    render(Work {
        title: "Work — Lumen",
        active: "work",
        slides: work_slides(),
    })
}

pub async fn about() -> Response {
    render(About {
        title: "Studio — Lumen",
        active: "about",
        slides: values_slides(),
    })
}

pub async fn work_detail(Path(slug): Path<String>) -> Response {
    match project(&slug) {
        Some(p) => render(p),
        None => not_found().await,
    }
}

#[derive(Deserialize)]
pub struct ContactQuery {
    sent: Option<String>,
}

pub async fn contact(Query(q): Query<ContactQuery>) -> Response {
    render(Contact {
        title: "Contact — Lumen",
        active: "contact",
        sent: q.sent.as_deref() == Some("1"),
        error: String::new(),
        name: String::new(),
        email: String::new(),
        message: String::new(),
    })
}

// ---------- Case study detail pages ----------

#[derive(Template)]
#[template(path = "work_detail.html")]
struct WorkDetail {
    title: &'static str,
    active: &'static str,
    slide: Slide,
    client: &'static str,
    year: &'static str,
    scope: &'static str,
    challenge: &'static str,
    approach: &'static str,
    results: Vec<(&'static str, &'static str)>,
    related: Vec<Slide>,
}

fn related_work(current: &str) -> Vec<Slide> {
    work_slides()
        .into_iter()
        .filter(|s| s.link != current)
        .collect()
}

fn project(slug: &str) -> Option<WorkDetail> {
    let me = format!("/work/{slug}");
    let base = WorkDetail {
        title: "Case study — Lumen",
        active: "work",
        slide: Slide {
            num: "",
            kicker: "",
            title: "",
            body: "",
            tag: "",
            tone: "tone-a",
            link: "",
        },
        client: "",
        year: "",
        scope: "",
        challenge: "",
        approach: "",
        results: vec![],
        related: related_work(&me),
    };

    Some(match slug {
        "ledgerline" => WorkDetail {
            title: "Ledgerline — Lumen",
            slide: Slide {
                num: "01",
                kicker: "Fintech · Treasury",
                title: "Ledgerline",
                body: "A real-time treasury dashboard for a European neobank — 40,000 concurrent traders watching positions move in under 50 milliseconds.",
                tag: "Dashboard · Rust · WebSockets",
                tone: "tone-a",
                link: "",
            },
            client: "Nordbank AG",
            year: "2025",
            scope: "Product design, frontend architecture, Rust gateway",
            challenge: "Traders were stitching together four tools and a spreadsheet to see their book. Every refresh was a support ticket, and latency was measured in seconds they couldn't afford.",
            approach: "We designed a single-glass cockpit: positions, risk and blotter in one surface, streamed over a Rust WebSocket gateway. The UI was engineered around 60fps updates — virtualized tables, canvas-rendered sparklines, and optimistic interactions that never block the main thread.",
            results: vec![
                ("<50ms", "p50 update latency"),
                ("40k", "concurrent traders"),
                ("-62%", "support tickets"),
                ("4.9/5", "trader satisfaction"),
            ],
            ..base
        },
        "atelier-nord" => WorkDetail {
            title: "Atelier Nord — Lumen",
            slide: Slide {
                num: "02",
                kicker: "E-commerce · Copenhagen",
                title: "Atelier Nord",
                body: "A headless storefront for a Copenhagen design house — editorial product pages, edge-rendered and scoring 98 on Lighthouse.",
                tag: "Commerce · Edge · CMS",
                tone: "tone-b",
                link: "",
            },
            client: "Atelier Nord ApS",
            year: "2025",
            scope: "Art direction, storefront build, headless CMS",
            challenge: "The brand lived on Instagram; their storefront was a theme-template afterthought that buried the products under generic e-commerce chrome.",
            approach: "We built the store as a publication — full-bleed editorial layouts, lookbooks that read like magazine spreads, and a checkout that never leaves the narrative. Product data flows from a headless CMS through an edge cache, so pages render at the edge in milliseconds.",
            results: vec![
                ("98", "Lighthouse score"),
                ("+41%", "average order value"),
                ("<800ms", "LCP at the edge"),
                ("2.3x", "session duration"),
            ],
            ..base
        },
        "pulsegrid" => WorkDetail {
            title: "Pulsegrid — Lumen",
            slide: Slide {
                num: "03",
                kicker: "Health · Clinical",
                title: "Pulsegrid",
                body: "An offline-first scheduling platform for 120 clinics — with end-to-end encrypted patient notes and zero missed appointments.",
                tag: "Health · PWA · Encryption",
                tone: "tone-c",
                link: "",
            },
            client: "Pulse Health AS",
            year: "2024",
            scope: "Product design, PWA engineering, security audit",
            challenge: "Clinic staff worked across basements, wards and dead zones. The legacy desktop app lost notes whenever the Wi-Fi blinked — and compliance demanded encryption they didn't have.",
            approach: "We shipped a PWA with a local-first data layer: notes encrypt on-device with per-clinic keys, sync when connectivity returns, and conflict-resolve invisibly. The scheduling engine was rebuilt around real clinic workflows — room conflicts, staff rotations, emergency slots.",
            results: vec![
                ("120", "clinics onboarded"),
                ("0", "lost notes in 12 months"),
                ("-35%", "no-show rate"),
                ("GDPR", "compliant by design"),
            ],
            ..base
        },
        "fieldnotes" => WorkDetail {
            title: "Fieldnotes — Lumen",
            slide: Slide {
                num: "04",
                kicker: "Media · Publishing",
                title: "Fieldnotes",
                body: "A publishing platform for long-form photo essays, powered by a custom Rust image pipeline and CDN-aware lazy loading.",
                tag: "Publishing · Rust · CDN",
                tone: "tone-d",
                link: "",
            },
            client: "Fieldnotes Media",
            year: "2024",
            scope: "Platform engineering, design system, performance",
            challenge: "Photo essays are image-heavy by definition. Their platform served 12MB pages on mobile connections, and photographers had no way to sequence a story — just a wall of uploads.",
            approach: "We wrote a Rust image pipeline that generates responsive AVIF/WebP variants at ingest, pairs them with CDN-aware lazy loading, and lets editors compose stories as scroll-driven scenes rather than pages. The reader gets magazine pacing on a 3G connection.",
            results: vec![
                ("-88%", "median page weight"),
                ("60fps", "scroll storytelling"),
                ("3.1x", "avg. read completion"),
                ("12k", "stories published"),
            ],
            ..base
        },
        _ => return None,
    })
}

#[derive(Deserialize)]
pub struct ContactForm {
    name: String,
    email: String,
    message: String,
}

fn is_valid_email(email: &str) -> bool {
    if email.is_empty() || email.len() > 254 || email.chars().any(char::is_whitespace) {
        return false;
    }
    let Some((local, domain)) = email.split_once('@') else {
        return false;
    };
    if local.is_empty() || domain.contains('@') || !domain.contains('.') {
        return false;
    }
    domain.split('.').all(|label| !label.is_empty())
}

fn validate_contact(name: &str, email: &str, message: &str) -> Option<&'static str> {
    if name.is_empty() {
        return Some("Please enter your name.");
    }
    if name.chars().count() > 120 {
        return Some("Name must be 120 characters or fewer.");
    }
    if !is_valid_email(email) {
        return Some("Please enter a valid email address.");
    }
    if message.is_empty() {
        return Some("Please share a few details about your project.");
    }
    if message.chars().count() > 5000 {
        return Some("Message must be 5,000 characters or fewer.");
    }
    None
}

pub async fn contact_submit(Form(f): Form<ContactForm>) -> Response {
    let name = f.name.trim().to_string();
    let email = f.email.trim().to_string();
    let message = f.message.trim().to_string();

    if let Some(err) = validate_contact(&name, &email, &message) {
        return render_with_status(
            StatusCode::UNPROCESSABLE_ENTITY,
            Contact {
                title: "Contact — Lumen",
                active: "contact",
                sent: false,
                error: err.to_string(),
                name,
                email,
                message,
            },
        );
    }

    // In production: persist or dispatch via email provider without logging full PII.
    println!(
        "contact submission accepted (name_len={}, message_len={})",
        name.chars().count(),
        message.chars().count()
    );

    Redirect::to("/contact?sent=1").into_response()
}
