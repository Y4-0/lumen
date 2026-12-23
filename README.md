<div align="center">

# ✦ Lumen

**A fast, server-side rendered design & engineering studio website built in Rust.**  
*Zero frontend frameworks. Compile-time templates. Microsecond responses.*

`Rust (Edition 2024)` · `Axum 0.8` · `Askama 0.16` · `Tokio` · `Vanilla HTML / CSS / JS`

<!-- Once deployed, replace #live-preview below with your live URL -->
**[ ✦ Live Preview → ](#live-preview)**

</div>

## ✨ Highlights

- **Rust-Native SSR (`Axum` + `Tokio` + `Askama`)** — Templates are compiled directly into the Rust binary with type-checked routes and zero runtime template parsing.
- **Reusable Component Architecture** — One shared `Slide` struct and `templates/partials/slide.html` partial power the carousels across Home, Work, and Studio pages.
- **Pointer-Reactive Motion (`static/js/main.js`)** — Cursor-following hero spotlight, 3D card tilt & parallax, magnetic buttons, velocity-skewed sliders, custom trailing cursor, and a full-screen `<canvas>` particle trail with ambient dust.
- **Flash-Free Theme System** — Respects system dark/light preference before first paint, persists in `localStorage`, and toggles anytime via the header button or the **`T`** key.
- **Accessible by Default** — Automatically scales down motion and canvas animations when `prefers-reduced-motion: reduce` is enabled.

## 🗺️ Routes

| Route | Method | Description |
| :--- | :--- | :--- |
| `/` | `GET` | Home page with 3-slide hero carousel and animated studio stats |
| `/work` | `GET` | Portfolio carousel featuring 4 interactive case studies |
| `/work/{slug}` | `GET` | Dynamic case study detail page (`ledgerline`, `atelier-nord`, `pulsegrid`, `fieldnotes`) |
| `/about` | `GET` | Studio overview and 3 core engineering/design principles |
| `/contact` | `GET` / `POST` | Contact form with server-side validation, error preservation, and `303` PRG redirect (`/contact?sent=1`) |
| `/healthz` | `GET` | Lightweight health check endpoint (`200 OK`) for Docker and Render |
| `/static/*` | `GET` | Static CSS and JavaScript assets served via `tower-http` with `Cache-Control` and gzip |

## 🚀 Quick Start

**Prerequisites:** Rust toolchain (`cargo` & `rustc` supporting Rust Edition 2024).

```bash
git clone https://github.com/Y4-0/lumen.git
cd lumen
cargo run
```

Open **`http://127.0.0.1:3000`** in your browser.

### Docker & Render Deployment

Build and run the multi-stage production container locally:

```bash
docker build -t lumen .
docker run --rm -p 3000:3000 lumen
```

To deploy a live preview on **Render**, push this repo to GitHub and choose **New → Blueprint** in Render — the included [`render.yaml`](./render.yaml) configures the Docker service, `HOST=0.0.0.0`, and `/healthz` health check automatically.

**Environment variables:**
- `HOST` — bind address (defaults to `127.0.0.1` locally, `0.0.0.0` when `PORT` or `RENDER` is set)
- `PORT` — listen port (defaults to `3000`)

**Tests:**
```bash
cargo test
```

**Shortcuts & Tips:**
- Press **`T`** anywhere (outside form inputs) to toggle **Dark / Light** mode.
- Swipe or hover over carousels to control autoplay and trigger velocity skew.

## 📁 Project Structure

```text
lumen/
├── Cargo.toml                           # Dependencies (axum, askama, tokio, tower-http, serde)
├── src/
│   ├── main.rs                          # Axum router, static file service, TCP listener
│   └── pages.rs                         # Route handlers, Askama templates & slide/project data
├── templates/
│   ├── base.html                        # Master layout, theme script, nav, footer, canvas
│   ├── index.html                       # Home page
│   ├── work.html                        # Portfolio overview
│   ├── work_detail.html                 # Dynamic case study detail page
│   ├── about.html                       # Studio & principles page
│   ├── contact.html                     # Contact form & submitted confirmation state
│   └── partials/
│       └── slide.html                   # Shared slide card component
├── static/
│   ├── css/style.css                    # Design tokens, dark/light themes, layout & animations
│   └── js/main.js                       # Sliders, 3D tilt, particle canvas, scroll & cursor FX
├── DESIGN-AND-ENGINEERING-RATIONALE.md  # Architecture & design decisions
└── CHANGELOG.md                         # Version history
```

## 📚 Further Reading

- [Design & Engineering Rationale](./DESIGN-AND-ENGINEERING-RATIONALE.md)
- [Changelog](./CHANGELOG.md)
