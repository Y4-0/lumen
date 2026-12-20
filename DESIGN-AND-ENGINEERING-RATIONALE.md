# Lumen — Design & Engineering Rationale

> A working design-studio website built entirely in Rust, documenting every
decision, finding, bug, and piece of reasoning that went into it.

---

## 1. Project intent

The brief was open-ended but had hard requirements:

- **Rust as the primary language**, with a suitable stack for performance
- **Light and dark mode**
- **More than one page**
- **Reusable "slides"** shared across pages
- **A good colour palette**
- **A feature-rich, polished experience** — explicitly "the best you can do"

The site is a fictional independent studio called **Lumen**. The subject matter
was chosen deliberately: a studio that builds fast Rust-powered websites is the
most honest possible demo of the stack — the medium is the message.

---

## 2. Stack selection — the core study

### Candidates considered

| Option | Verdict |
|---|---|
| **Leptos** (Rust → WASM SPA) | Rejected for v1: requires a WASM toolchain (`trunk`/`cargo-leptos`), none installed; multi-page CSR apps pay a hydration cost and complicate sharing; heavier build complexity for a demo. |
| **Dioxus** | Same WASM toolchain problem. |
| **Axum + Askama (SSR)** | **Chosen.** Server-rendered HTML, zero client framework, sub-millisecond responses, real multi-page routing, compile-time templates. |
| **Axum + Maud / raw HTML** | Viable, but Askama gives template inheritance + includes — exactly what "reusing the same slides" needs. |
| **Tailwind** | No Node.js on the machine, and a CSS build step adds friction. Hand-written CSS with custom properties proved more than sufficient and keeps the project dependency-free at the asset layer. |

### Why Axum + Askama specifically

- **Axum 0.8** is the de-facto Rust web framework: type-safe routing
  (`/work/{slug}` path params), `Form` extractors for the contact POST,
  `tower-http`'s `ServeDir` for static assets, and `fallback` for 404s.
- **Askama** compiles templates at build time — a template syntax error is a
  *compile* error, not a runtime 500. It supports `{% extends %}` /
  `{% block %}` inheritance (one `base.html` layout for every page) and
  `{% include %}` (the shared slide partial).
- The result: every page is a fully-formed HTML document with working nav,
  theme, and footer before a single byte of JavaScript runs — the fastest
  possible first paint.

### Dependency note

`cargo add askama --features with-axum` failed — Askama 0.16 renamed/removed
that feature. Rather than chase the integration feature, templates render to
`String` via a small `render()` helper returning `Html<String>` — five lines
of code, zero magic, total control over error responses.

---

## 3. Information architecture

```
/               Home — hero slider, stats, marquee, feature grid
/work           Project carousel (same slide partial) + CTA
/work/{slug}    Case-study detail pages (4 projects, real data)
/about          Principles carousel + process timeline
/contact        Working POST form + studio details
/static/*       CSS + JS, cache-friendly, no build step
```

The slide system is the architectural centrepiece:

- **One Rust struct** (`Slide` in `src/pages.rs`) carries all slide data:
  `num`, `kicker`, `title`, `body`, `tag`, `tone`, `link`.
- **One Askama partial** (`templates/partials/slide.html`) renders it.
- **Three slide collections** feed it: `hero_slides()` (3), `work_slides()`
  (4), `values_slides()` (3) — 10 slides, one component.
- **One CSS class family** (`.slide-card`, `.tone-a`…`.tone-d`) themes them.
- **One JS slider engine** initialises every `.slider` on the page.

The same partial powers the homepage hero carousel, the `/work` project
carousel, the `/about` principles carousel, *and* the hero of every case-study
detail page. Change the partial once, the whole site changes — that is the
reusability requirement exercised, not just claimed.

---

## 4. Design system

### Colour palette

Light mode — "warm paper":

| Token | Value | Role |
|---|---|---|
| `--bg` | `#f7f4ee` | Warm off-white page |
| `--surface` | `#ffffff` | Cards |
| `--ink` | `#191a26` | Near-black text |
| `--accent` | `#5147d6` | Iris — primary |
| `--accent-2` | `#e8552f` | Coral — secondary |

Dark mode — "deep ink":

| Token | Value | Role |
|---|---|---|
| `--bg` | `#0d0f1a` | Deep blue-black |
| `--surface` | `#171a2e` | Elevated cards |
| `--ink` | `#eceaf6` | Soft white text |
| `--accent` | `#8f89ff` | Brightened iris |
| `--accent-2` | `#ff8a5c` | Brightened coral |

Every component reads tokens, never literals — theming is a two-block
`:root` / `[data-theme="dark"]` swap. `color-mix()` is used for translucent
variants so accents stay harmonious at any opacity.

### Typography

- **Display**: Iowan Old Style / Palatino / Georgia serif — editorial,
  distinctive, zero webfont download cost.
- **Body**: system sans stack — fast, native feel on every OS.

### Slide tones

Each slide picks a `tone-a`…`tone-d` class that redefines three CSS variables
(`--slide-bg`, `--glow-a`, `--glow-b`), giving every card a unique duotone
gradient + conic "aurora" glow that slowly rotates (`glow-spin` keyframes).

---

## 5. Motion & interaction study

All motion is layered, GPU-friendly (`transform`/`opacity` only), and gated
behind two media queries: `prefers-reduced-motion` and `pointer: fine`.

| Effect | Mechanism | Purpose |
|---|---|---|
| Hero spotlight | CSS vars `--mx/--my` from `pointermove`, radial-gradient | Cursor feels like a light source |
| 3D card tilt | `--rx/--ry` rotateX/Y + `perspective()` | Cards respond physically to the pointer |
| Parallax layers | Glow drifts `-30px`, text drifts `+14px` opposite | Depth inside a flat card |
| Pointer sheen | Diagonal white gradient positioned by `--px` | Premium "glass" sweep |
| Velocity skew | Pointer speed → `--skew` ±2.2°, rAF decay ×0.9 | Carousel leans into fast movement |
| Magnetic buttons | Translate toward cursor, max 6px | Tactile micro-interaction |
| Scroll reveal | `IntersectionObserver` + staggered `transition-delay` | Content enters with intent |
| Count-up stats | rAF easing `1-(1-p)³`, parses `<40ms`/`-62%`/`4.9/5` | Numbers feel earned |
| Marquee | CSS `translateX(-50%)` loop, pause on hover | Ambient motion between sections |
| Loader | Pulsing logo mark, failsafe timeout | Branded first paint |
| Custom cursor | Dot (instant) + ring (lerp 0.16) | Desktop-only delight |
| **Particle trail** | Canvas sparks, speed-scaled, theme-colored | The pointer leaves a wake |
| Hero scroll parallax | `translateY`+`scale`+fade driven by scroll | Depth on the way down |
| Universal card tilt | 3D tilt on slides, features, stats, asides | Everything leans toward you |

The guiding principle: **every animation answers the pointer or the scroll
position** — nothing loops for its own sake except the ambient glow, marquee,
and aurora, which are deliberately slow.

### The particle trail (signature effect)

An earlier attempt used three large blurred gradient blobs ("aurora")
trailing the pointer with velocity physics. It was rejected on visual
review — large soft blobs read as muddy smudges rather than light. The
replacement is a **canvas particle system** (`#fx-canvas`, fixed,
`pointer-events: none`, `z-index: 2`):

- `pointermove` emits 1–5 particles per event; **emission count scales
  with pointer speed** (eased velocity estimate, px/ms).
- Each particle inherits a fraction of pointer velocity plus jitter, then
  decays under drag with a slight upward lift — the wake bends in your
  direction of travel.
- Lifetime 0.6–1.4s, ease-in then ease-out alpha, slight growth.
- Colors are read live from the theme tokens (`--accent`, `--accent-2`,
  `--muted`), so the trail recolors instantly on theme toggle.
- `globalCompositeOperation` switches to `"lighter"` in dark mode —
  overlapping sparks additively glow — and `"source-over"` in light mode.
- A sparse "dust" emitter (~7/sec, tiny, low alpha) keeps ambient life
  when the pointer is idle.
- Particle cap (220) prevents runaway cost; loop uses real delta-time
  (`dt*60` frame units) so physics are correct at 120Hz+.

Supporting upgrades in the same pass:

- **Universal tilt** — the `--rx/--ry` 3D tilt now applies to
  `.feature-card`, `.stat`, and `.aside-card` too, not just slides.
  Hover lift moved into a separate `--lift` var so tilt and hover compose.
- **Scroll reveal fix** — `.reveal` now animates the independent CSS
  `translate` property instead of `transform`, so it no longer fights
  the tilt transform (both can animate simultaneously).
- **Hero scroll parallax** — the hero slider translates up 70px, scales
  to 0.95 and fades to 55% as you scroll one viewport down.

`prefers-reduced-motion` and coarse pointers disable the canvas entirely.

---

## 6. Bugs found & root-caused (the honest engineering log)

### Bug 1 — Slider appeared dead (two compounding errors)

**Symptom:** clicking arrows moved the track a tiny amount / backwards.

**Root cause A — sign error:** `--slide-offset` was stored as a *negative*
percentage while the CSS also applied `calc(-1 * var(--slide-offset))` —
double negation = wrong direction.

**Root cause B — the subtle one:** `translateX()` percentages resolve
against the element's **own border-box width**. The `.slider-track` is a
block-level flex container, so its width equals the *slider* width — the
slides overflow it, they don't stretch it. The original math used
`index × (100/N)%`, i.e. it moved only `1/N` of a slide (a third, for 3
slides). Measured live: expected `-344px`, got `-114.667px`.

**Fix:** compute the step from real pixels —
`slideWidth / sliderWidth × 100` — which is correct for both the
full-width hero slides *and* the fixed-width `clamp()` card slides on
`/work` and `/about`. Verified by clicking `.slider-next` in the live DOM
and reading the computed transform: exactly `-344px` per step, counter
`01 → 02 → 03`.

**Lesson:** percentage transforms are relative to the *transformed
element*, not its children. When children overflow, "100%" is not "one
slide".

### Bug 2 — `flex-basis` percentages on card slides

`.slider-grid .slider-slide { flex: 0 0 min(480px, 78%) }` — the `%`
resolved against the indefinite track width, producing unpredictable slide
sizes ("not scaled properly"). Fixed with viewport units:
`clamp(300px, 44vw, 480px)` — predictable at every viewport.

### Bug 3 — Horizontal page scroll on mobile

`.hero::before` used `inset: -10%` for bleed, extending ~41px past the
viewport → `scrollWidth 474 > innerWidth 409`. Fixed with
`overflow-x: clip` on `body` *and* `overflow: hidden` on `.hero` so the
spotlight clips at the section boundary instead of the page.

### Bug 4 — Askama `with-axum` feature doesn't exist in 0.16

`cargo add askama --features with-axum` → unrecognized feature. Solved by
rendering templates to `String` manually — simpler anyway.

### Bug 5 — Askama has no `|length` filter

`{% if related|length > 0 %}` failed to compile (`filters::length`
unresolved). Replaced with `related.len()`.

### Bug 6 — Fallback handler must be async

`Router::fallback` requires a `Handler`; a sync `fn` doesn't implement it.
Made `not_found` `async`.

### Bug 7 — Skew decay loop never reset

The rAF decay for `--skew` returned early without clearing `skewRaf`, so
once triggered it could never restart. Fixed by nulling the handle.

### Process failure acknowledged

The slider bugs shipped to the user before browser-level verification.
The fix that stuck was inspecting the live DOM via the browser tools —
computed transforms, `getBoundingClientRect()` measurements — rather than
reasoning about CSS from memory. That verification loop is now standard
practice in this project.

---

## 7. Feature inventory (what exists and why)

| Feature | Where | Notes |
|---|---|---|
| Light/dark theme | `base.html` head script + `main.js` | No-flash: theme applied before paint; `localStorage` + `prefers-color-scheme` fallback; `T` keyboard shortcut |
| Sticky glass nav | `base.html` | `backdrop-filter` blur, active-state pill per page, mobile hamburger |
| Hero carousel | `index.html` | Autoplay 7s, pause-on-hover, dots, arrows, touch swipe, velocity skew, 3D tilt, sheen, spotlight |
| Card carousels | `work.html`, `about.html`, `work_detail.html` | Same engine, fixed-width slides with peek, manual or timed autoplay |
| Case studies | `work_detail.html` + 4 routes | Real structured content: challenge, approach, measurable outcomes, related work |
| Stats band | `index.html` | Count-up animation on scroll |
| Marquee | `index.html` | Capability ticker, edge-faded, pause on hover |
| Contact form | `contact.html` | Axum `Form` POST → rendered confirmation state |
| 404 handling | `main.rs` fallback | Any unknown route or bad slug |
| Custom cursor | `base.html` + `main.js` | Fine-pointer only, lerped ring, hover states |
| Scroll progress | `base.html` | Gradient bar, rAF-throttled |
| Back-to-top | `base.html` | Appears >600px, smooth scroll |
| Preloader | `base.html` | Branded pulse, 2.5s failsafe |
| Particle trail | `base.html` + `main.js` | Speed-scaled canvas sparks, additive in dark mode |
| Accessibility | throughout | `aria-label`s, `role="tablist"`, `:focus-visible`, `prefers-reduced-motion` kills all animation |
| Responsive | `style.css` | Breakpoints at 860/640/560px, grids collapse, swipe works on touch |

---

## 8. Performance notes

- **SSR HTML**: content paints before JS parses; JS is one deferred file.
- **No webfonts**: system serif + system sans — zero font downloads.
- **GPU-only animation**: transforms and opacity exclusively; `will-change`
  applied sparingly.
- **rAF throttling**: scroll handler and cursor ring use
  `requestAnimationFrame`; pointermove handlers are passive.
- **Measured**: all routes respond in **< 1ms** server-side
  (`curl` timings: 0.5–0.8ms TTFB locally).
- **Binary**: single Rust executable; templates compiled in at build time —
  no template engine runtime cost.

---

## 9. What I'd do next (honest roadmap)

- Persist contact submissions (SQLite via `sqlx`) instead of discarding them
- Add a `/journal` section reusing the slide system for articles
- Add project filtering on `/work` (tag-based, server-rendered query params)
- `ETag`/cache headers on `/static` via `tower-http::set_header`
- RSS feed endpoint — Askama can render XML too
- Replace the fake studio with real content or wire a headless CMS
