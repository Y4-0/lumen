# Changelog — Lumen

Every change made to fulfill the requirements, in order, with the
requirement each one satisfied.

---

## Requirements baseline

| # | Requirement | Status |
|---|---|---|
| R1 | Rust as primary language | ✅ Axum + Askama, 100% of server logic |
| R2 | Suitable stack for performance | ✅ SSR, no client framework, <1ms TTFB |
| R3 | Light and dark mode | ✅ Token-based, no-flash, persisted |
| R4 | More than one page | ✅ 4 page types, 9 routes |
| R5 | Reused slides across pages | ✅ 1 partial + 1 struct + 1 CSS system, 10 slides |
| R6 | Good colour palette | ✅ Warm-paper light / deep-ink dark, iris+coral accents |
| R7 | Feature-rich, impressive | ✅ Carousels, case studies, cursor, counters, shortcuts |

---

## Session 1 — Foundation

**Requirement:** R1, R2, R4, R5, R6

### Project scaffolding
- `cargo new lumen` — binary crate, edition 2024
- Dependencies added: `axum 0.8.9`, `tokio (full)`, `askama 0.16.1`,
  `serde (derive)`, `tower-http (fs)`
- Directory layout created: `templates/`, `templates/partials/`,
  `static/css/`, `static/js/`, `src/pages.rs`

### Server (`src/main.rs`)
- Axum router with routes `GET /`, `/work`, `/about`, `/contact`
  (GET+POST), `/static` nest, 404 fallback
- Bound to `127.0.0.1:3000`

### Pages module (`src/pages.rs`)
- `Slide` struct: `num, kicker, title, body, tag, tone, link`
- Three slide collections: `hero_slides()` (3), `work_slides()` (4),
  `values_slides()` (3)
- Askama template structs: `Home`, `Work`, `About`, `Contact` — each with
  `title`, `active` (nav state), `slides`, page-specific fields
- Handlers for all routes + `ContactForm` POST handler
- `render()` helper converting Askama output to `Html<String>` responses

### Templates
- `base.html` — full layout: head theme-boot script (applies saved/system
  theme **before first paint**), sticky glass header, footer, deferred JS
- `partials/slide.html` — the single reusable slide component
- `index.html` — hero slider, stats band, feature grid
- `work.html`, `about.html` — card carousels reusing the partial
- `contact.html` — form + aside cards + success state

### Design system (`static/css/style.css`, ~500 lines)
- CSS custom properties: complete light + dark token sets
- Slide tones `tone-a`–`tone-d` (gradient + rotating conic glow)
- Slider, dots, arrows, hero stats, feature cards, CTA band, contact form,
  footer, responsive breakpoints (860/560px), `prefers-reduced-motion`

### JavaScript (`static/js/main.js`, v1)
- Theme toggle + `localStorage` persistence
- Mobile hamburger nav
- Slider engine: dots generation, autoplay, arrows, touch swipe,
  pause-on-hover
- Scroll reveal via `IntersectionObserver`
- Footer year

**Verified:** all 5 routes 200, POST returns confirmation, <1ms responses.

---

## Session 2 — Debugging & motion pass

**Requirement:** R7 ("fix the scaling", "more animations", "react with
pointers and speed")

### Scaling fixes
- Card slides: `flex-basis: min(480px, 78%)` → `clamp(300px, 44vw, 480px)`
  (% resolved against indefinite track width → unpredictable sizing)
- Hero card height: `52vw` → `clamp(440px, 60vh, 620px)`
- Mobile card padding/typography tightened at ≤640px

### Slider bug fixes (see RATIONALE §6 for root causes)
- Removed double-negation of slide offset
- Replaced `100/N%` step math with pixel-derived
  `slideWidth / sliderWidth × 100` step

### Motion layer added
- 3D tilt on `.slide-card` (`--rx/--ry`, perspective 1100px)
- Parallax: glow counter-drifts, text co-drifts via `--px/--py`
- Hero dual cursor spotlight (`--mx/--my` radial gradients)
- Velocity skew on `.slider-track` (`--skew`, rAF decay)
- Magnetic pull on `.btn` / `.theme-toggle`
- Hover scale on slider buttons; glow spin animation
- All gated behind `prefers-reduced-motion` + `pointer: fine`

**Verified:** live DOM click test — transform moves exactly one slide
width; no horizontal scroll at 409px viewport.

---

## Session 3 — Feature expansion

**Requirement:** R7 ("add functionality… try to impress me")

### Case-study detail pages
- `Slide.link` field added; all 10 literals updated (work slides link,
  others `""`)
- `partials/slide.html` — conditional stretched link `.slide-hit` makes
  entire card clickable
- `WorkDetail` template struct + `project(slug)` data for 4 projects
  (Ledgerline, Atelier Nord, Pulsegrid, Fieldnotes) with client, year,
  scope, challenge, approach, 4 outcome stats each, related-work filter
- `work_detail.html` template: hero (reuses slide partial), meta chips,
  challenge/approach grid, outcomes stats, related carousel, CTA
- Route `GET /work/{slug}` (axum 0.8 path syntax); unknown slug → 404

### Global UX features
- `#loader` preloader (pulsing brand mark, 2.5s failsafe)
- `#scroll-progress` gradient bar (rAF-throttled scroll handler)
- `.cursor-dot` + `.cursor-ring` custom cursor (lerped follow, hover
  expansion, fine-pointer only)
- `.to-top` back-to-top button (>600px scroll)
- Count-up animation for `.stat-value` (eased rAF, parses prefixes like
  `<`, `+`, `-` and suffixes like `ms`, `%`, `/5`, `k`, `fps`)
- `T` keyboard shortcut toggles theme (ignores form fields)
- `slider-count` readout (`01 / 03`) driven by JS from slide count

### CSS additions (~180 lines)
Loader, progress bar, cursor, to-top, `.slide-hit`, detail-page layout
(`.detail-hero`, `.detail-meta`, `.meta-chip`, `.detail-grid`,
`.detail-text`), mobile refinements.

### Askama syntax corrections
- `{% if related|length > 0 %}` → `related.len()` (no `length` filter)
- `not_found` made `async` (required by `Router::fallback`)

**Verified:** 9 routes tested — 8 × 200, `/work/nope` → 404; detail page
renders meta/results/3 related slides; loader hides; cursor + progress
confirmed in DOM.

---

## Session 4 — Mouse FX v1: aurora (reverted)

**Requirement:** R7 — "improvise on the mouse following effect… make it a
dynamic background effect… with direction"

- Added `.aurora` layer (3 radial blobs), velocity-trailing rAF physics,
  `--b1/--b2/--b3` theme tokens
- **Reverted in Session 5** — user rejected the look ("don't look good")

## Session 5 — Mouse FX v2: particle trail + universal tilt

**Requirement:** R7 — "improvise and improvise more"

- Removed aurora markup/CSS/JS entirely
- `base.html`: `<canvas id="fx-canvas">` replaces the aurora div
- `style.css`: canvas layer (`fixed`, `z-index: 2`, `pointer-events:
  none`); tilt vars extended to `.feature-card`, `.stat`, `.aside-card`
  with `--lift` hover var; `.reveal` switched from `transform` to the
  independent `translate` property (fixes reveal↔tilt conflict)
- `main.js`: particle engine — speed-scaled emission (1–5/event),
  pointer-velocity inheritance + drag + lift, ease in/out alpha, theme
  palette read live from CSS vars, `"lighter"` composite in dark mode,
  idle dust emitter, 220-particle cap, delta-time physics (120Hz-safe),
  coarse-pointer + reduced-motion opt-out; tilt selector widened to all
  card types; hero scroll parallax (translateY 70px, scale .95, fade)

**Verified:** canvas present, aurora gone, lit pixels detected after
synthetic pointer events; particles render in both themes.

**Follow-up fix (same session):** canvas initially sat at `z-index: 2`
*above* all content, and the `main`/footer z-lift had been deleted with
the aurora CSS — particles painted over text/cards ("displaced and
mixed"). Canvas moved to `z-index: 0` with `main`/`.site-footer` restored
to `z-index: 1`; emission count, size, lifetime, alpha and dust rate all
reduced ~60%. Particles now live strictly in the background layer.

---

## File manifest

```
lumen/
├── Cargo.toml                  # axum, tokio, askama, serde, tower-http
├── src/
│   ├── main.rs                 # router, static serving, 127.0.0.1:3000
│   └── pages.rs                # Slide data, 5 templates, 9 handlers
├── templates/
│   ├── base.html               # layout, fx canvas, theme boot, loader, cursor, nav
│   ├── index.html              # hero slider + stats + marquee + features
│   ├── work.html               # project carousel + CTA
│   ├── work_detail.html        # case study (NEW)
│   ├── about.html              # principles carousel + process
│   ├── contact.html            # POST form + aside
│   └── partials/
│       └── slide.html          # THE reusable slide component
├── static/
│   ├── css/style.css           # ~680 lines, full design system
│   └── js/main.js              # ~300 lines, all interactions
├── DESIGN-AND-ENGINEERING-RATIONALE.md   # this project's journal
└── CHANGELOG.md                # this file
```

## Known limitations / next steps

- Contact form validates presence only; submissions are discarded (no DB)
- No asset pipeline — CSS/JS served raw (fine at this size)
- No tests yet; verification has been manual + live-DOM checks
- Content is fictional placeholder copy
