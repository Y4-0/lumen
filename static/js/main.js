/* Lumen — theme toggle, sliders, pointer-reactive motion, reveals, live telemetry */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Theme ---------- */
  var toggle = document.getElementById("theme-toggle");
  function syncThemeAria() {
    if (!toggle) return;
    var isDark = document.documentElement.dataset.theme === "dark";
    toggle.setAttribute("aria-pressed", String(isDark));
    toggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  }
  syncThemeAria();

  if (toggle) {
    toggle.addEventListener("click", function () {
      var root = document.documentElement;
      var next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("lumen-theme", next); } catch (_) {}
      syncThemeAria();
      window.dispatchEvent(new CustomEvent("lumen:theme-change", { detail: { theme: next } }));
    });
  }

  /* ---------- Mobile nav ---------- */
  var navToggle = document.getElementById("nav-toggle");
  var nav = document.querySelector(".nav");
  function closeNav() {
    if (!nav || !navToggle) return;
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  }
  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.classList.contains("nav-link")) closeNav();
    });
    document.addEventListener("click", function (e) {
      if (!nav.classList.contains("is-open")) return;
      if (!nav.contains(e.target) && !navToggle.contains(e.target)) closeNav();
    });
    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        closeNav();
        navToggle.focus();
      }
    });
  }

  /* ---------- Sliders ---------- */
  document.querySelectorAll(".slider").forEach(function (slider) {
    var track = slider.querySelector(".slider-track");
    var slides = Array.prototype.slice.call(slider.querySelectorAll(".slider-slide"));
    var dotsWrap = slider.querySelector(".slider-dots");
    var prev = slider.querySelector(".slider-prev");
    var next = slider.querySelector(".slider-next");
    var autoplay = parseInt(slider.dataset.autoplay || "0", 10);
    var index = 0;
    var timer = null;
    var resizeTimer = null;

    if (!track || !slides.length) return;

    function stepPct() {
      var w = slider.clientWidth;
      if (!w) return 0;
      return (slides[0].getBoundingClientRect().width / w) * 100;
    }

    function applyOffset(instant) {
      if (instant) track.classList.add("is-resizing");
      track.style.setProperty("--slide-offset", (index * stepPct()) + "%");
      if (instant) {
        // Force style flush so transition stays disabled only for the resize frame.
        void track.offsetWidth;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          track.classList.remove("is-resizing");
        }, 60);
      }
    }

    // Dots
    var dots = [];
    if (dotsWrap) {
      dotsWrap.innerHTML = "";
      slides.forEach(function (_, i) {
        var dot = document.createElement("button");
        dot.className = "slider-dot" + (i === 0 ? " is-active" : "");
        dot.type = "button";
        dot.setAttribute("role", "tab");
        dot.setAttribute("aria-selected", i === 0 ? "true" : "false");
        dot.setAttribute("tabindex", i === 0 ? "0" : "-1");
        dot.setAttribute("aria-label", "Slide " + (i + 1) + " of " + slides.length);
        dot.addEventListener("click", function () { go(i); restart(); });
        dotsWrap.appendChild(dot);
      });
      dots = Array.prototype.slice.call(dotsWrap.children);
    }

    var tot = slider.querySelector(".slider-count .tot");
    if (tot) tot.textContent = String(slides.length).padStart(2, "0");

    function go(i) {
      index = (i + slides.length) % slides.length;
      applyOffset(false);
      dots.forEach(function (d, j) {
        var active = j === index;
        d.classList.toggle("is-active", active);
        d.setAttribute("aria-selected", String(active));
        d.setAttribute("tabindex", active ? "0" : "-1");
      });
      var cur = slider.querySelector(".slider-count .cur");
      if (cur) cur.textContent = String(index + 1).padStart(2, "0");
    }

    function stopAutoplay() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function restart() {
      stopAutoplay();
      if (autoplay > 0 && !reduceMotion) {
        timer = setInterval(function () {
          if (!document.hidden) go(index + 1);
        }, autoplay);
      }
    }

    if (prev) prev.addEventListener("click", function () { go(index - 1); restart(); });
    if (next) next.addEventListener("click", function () { go(index + 1); restart(); });

    // Keyboard navigation when focused inside the carousel
    slider.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
        restart();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(index + 1);
        restart();
      } else if (e.key === "Home") {
        e.preventDefault();
        go(0);
        restart();
      } else if (e.key === "End") {
        e.preventDefault();
        go(slides.length - 1);
        restart();
      }
    });

    // Keep track aligned on window / container resize
    var resizeRaf = null;
    function onResize() {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () {
        resizeRaf = null;
        applyOffset(true);
      });
    }
    window.addEventListener("resize", onResize, { passive: true });
    if ("ResizeObserver" in window) {
      new ResizeObserver(onResize).observe(slider);
    }

    // Touch swipe
    var startX = null;
    track.addEventListener("touchstart", function (e) {
      startX = e.touches[0].clientX;
      stopAutoplay();
    }, { passive: true });
    track.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      startX = null;
      restart();
    }, { passive: true });

    // Pause on hover or keyboard focus
    slider.addEventListener("mouseenter", stopAutoplay);
    slider.addEventListener("mouseleave", restart);
    slider.addEventListener("focusin", stopAutoplay);
    slider.addEventListener("focusout", function (e) {
      if (!slider.contains(e.relatedTarget)) restart();
    });

    go(0);
    restart();
  });

  /* ---------- Pointer-reactive motion ---------- */
  if (finePointer && !reduceMotion) {

    // 1) Hero spotlight follows the cursor
    var hero = document.querySelector(".hero");
    if (hero) {
      hero.addEventListener("pointermove", function (e) {
        var r = hero.getBoundingClientRect();
        hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
        hero.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
      }, { passive: true });
    }

    // 2) 3D tilt + parallax on every card (slides, features, stats, asides)
    document.querySelectorAll(".slide-card, .feature-card, .stat, .aside-card").forEach(function (card) {
      var raf = null;
      card.addEventListener("pointermove", function (e) {
        if (raf) return;
        var cx = e.clientX, cy = e.clientY;
        raf = requestAnimationFrame(function () {
          raf = null;
          var r = card.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var px = (cx - r.left) / r.width - 0.5;
          var py = (cy - r.top) / r.height - 0.5;
          card.style.setProperty("--rx", (-py * 9) + "deg");
          card.style.setProperty("--ry", (px * 12) + "deg");
          card.style.setProperty("--px", px.toFixed(3));
          card.style.setProperty("--py", py.toFixed(3));
          card.style.setProperty("--rs", "1.02");
        });
      }, { passive: true });
      card.addEventListener("pointerleave", function () {
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--px", "0");
        card.style.setProperty("--py", "0");
        card.style.setProperty("--rs", "1");
      });
    });

    // 3) Velocity skew — fast pointer movement leans the carousel slightly
    document.querySelectorAll(".slider").forEach(function (slider) {
      var track = slider.querySelector(".slider-track");
      if (!track) return;
      var lastX = null, lastT = 0, skew = 0, skewRaf = null;

      function decay() {
        skew *= 0.88;
        if (Math.abs(skew) < 0.02) {
          skew = 0;
          track.style.setProperty("--skew", "0deg");
          skewRaf = null;
          return;
        }
        track.style.setProperty("--skew", skew.toFixed(2) + "deg");
        skewRaf = requestAnimationFrame(decay);
      }

      slider.addEventListener("pointermove", function (e) {
        var now = performance.now();
        if (lastX !== null && now - lastT > 8) {
          var v = (e.clientX - lastX) / (now - lastT);
          skew = Math.max(-2.2, Math.min(2.2, skew + v * 14));
          if (!skewRaf) decay();
        }
        lastX = e.clientX; lastT = now;
      }, { passive: true });
      slider.addEventListener("pointerleave", function () { lastX = null; });
    });

    // 4) Magnetic buttons — gentle pull toward the cursor
    document.querySelectorAll(".btn, .theme-toggle").forEach(function (btn) {
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - r.left - r.width / 2) / r.width;
        var dy = (e.clientY - r.top - r.height / 2) / r.height;
        btn.style.transform = "translate3d(" + (dx * 6).toFixed(1) + "px," + (dy * 6).toFixed(1) + "px, 0)";
      }, { passive: true });
      btn.addEventListener("pointerleave", function () {
        btn.style.transform = "";
      });
    });
  }

  /* ---------- Scroll reveal ---------- */
  var revealEls = document.querySelectorAll(".feature-card, .stat, .aside-card, .engine-card");
  if ("IntersectionObserver" in window && revealEls.length && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("is-visible");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el, i) {
      el.classList.add("reveal");
      el.style.transitionDelay = (i % 4) * 60 + "ms";
      io.observe(el);
    });
  }

  /* ---------- Footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Loader ---------- */
  var loader = document.getElementById("loader");
  function hideLoader() { if (loader) loader.classList.add("loaded"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hideLoader, { once: true });
  } else {
    hideLoader();
  }
  setTimeout(hideLoader, 1500);

  /* ---------- Scroll progress + back-to-top ---------- */
  var progress = document.getElementById("scroll-progress");
  var toTop = document.getElementById("to-top");
  var heroSlider = document.querySelector(".hero .slider");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      if (progress) progress.style.width = (max > 0 ? (doc.scrollTop / max) * 100 : 0) + "%";
      if (toTop) {
        var showTop = doc.scrollTop > 500;
        toTop.classList.toggle("is-visible", showTop);
        toTop.setAttribute("aria-hidden", String(!showTop));
        toTop.setAttribute("tabindex", showTop ? "0" : "-1");
      }

      if (heroSlider && !reduceMotion) {
        var p = Math.min(doc.scrollTop / Math.max(window.innerHeight, 1), 1);
        heroSlider.style.transform =
          "translate3d(0," + (p * 70).toFixed(1) + "px,0) scale(" + (1 - p * 0.05).toFixed(3) + ")";
        heroSlider.style.opacity = (1 - p * 0.45).toFixed(2);
      }
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /* ---------- Custom cursor (GPU transform, pauses when idle) ---------- */
  if (finePointer && !reduceMotion) {
    var dot = document.querySelector(".cursor-dot");
    var ring = document.querySelector(".cursor-ring");
    var mx = -100, my = -100, rx = -100, ry = -100;
    var ringRaf = null;

    function setPos(el, x, y) {
      el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) translate(-50%,-50%)";
    }

    function ringLoop() {
      var dx = mx - rx;
      var dy = my - ry;
      rx += dx * 0.18;
      ry += dy * 0.18;
      if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
        rx = mx;
        ry = my;
        if (ring) setPos(ring, rx, ry);
        ringRaf = null;
        return;
      }
      if (ring) setPos(ring, rx, ry);
      ringRaf = requestAnimationFrame(ringLoop);
    }

    window.addEventListener("pointermove", function (e) {
      mx = e.clientX;
      my = e.clientY;
      if (dot) setPos(dot, mx, my);
      if (ring && !ringRaf) ringRaf = requestAnimationFrame(ringLoop);
    }, { passive: true });

    document.querySelectorAll("a, button, .slide-card, input, textarea").forEach(function (el) {
      el.addEventListener("pointerenter", function () { if (ring) ring.classList.add("is-active"); });
      el.addEventListener("pointerleave", function () { if (ring) ring.classList.remove("is-active"); });
    });
  }

  /* ---------- Particle trail (fx canvas, desktop fine-pointer only) ---------- */
  var fxCanvas = document.getElementById("fx-canvas");
  if (fxCanvas && finePointer && !reduceMotion) {
    var ctx = fxCanvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var parts = [];
    var mouse = { x: -999, y: -999, px: -999, py: -999, t: 0, speed: 0 };
    var palette = ["#5147d6", "#e8552f", "#7a7c92"];
    var isDark = document.documentElement.dataset.theme === "dark";

    function cssVar(name) {
      return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function refreshThemeCache() {
      isDark = document.documentElement.dataset.theme === "dark";
      palette = [
        cssVar("--accent") || "#5147d6",
        cssVar("--accent-2") || "#e8552f",
        cssVar("--muted") || "#7a7c92"
      ];
    }
    refreshThemeCache();
    window.addEventListener("lumen:theme-change", refreshThemeCache);

    function fxResize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      fxCanvas.width = window.innerWidth * dpr;
      fxCanvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    fxResize();
    window.addEventListener("resize", fxResize, { passive: true });

    function spawn(x, y, vx, vy, life, size, alpha) {
      parts.push({
        x: x, y: y, vx: vx, vy: vy,
        life: 0, maxLife: life,
        size: size, alpha: alpha
      });
    }

    window.addEventListener("pointermove", function (e) {
      var now = performance.now();
      var dt = Math.max(now - mouse.t, 1);
      var dx = e.clientX - mouse.px, dy = e.clientY - mouse.py;
      var dist = Math.hypot(dx, dy);
      mouse.speed = mouse.speed * 0.7 + (dist / dt) * 30 * 0.3;
      mouse.px = mouse.x; mouse.py = mouse.y;
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now;

      if (parts.length > 140) return;
      var count = Math.min(3, mouse.speed > 1.2 ? 2 : 1);
      for (var i = 0; i < count; i++) {
        var spread = 0.6;
        spawn(
          mouse.x + (Math.random() - 0.5) * 6,
          mouse.y + (Math.random() - 0.5) * 6,
          dx / dt * 4 * Math.random() + (Math.random() - 0.5) * spread,
          dy / dt * 4 * Math.random() + (Math.random() - 0.5) * spread - 0.1,
          0.5 + Math.random() * 0.6,
          1 + Math.random() * 1.8,
          0.3 + Math.random() * 0.25
        );
      }
    }, { passive: true });

    var lastDust = 0;
    var lastT = performance.now();
    var fxRaf = null;

    function fxLoop(now) {
      if (document.hidden) {
        fxRaf = null;
        return;
      }
      var dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      var dtF = dt * 60;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";

      if (now - lastDust > 420 && parts.length < 110) {
        lastDust = now;
        spawn(
          Math.random() * window.innerWidth,
          window.innerHeight + 8,
          (Math.random() - 0.5) * 0.2,
          -0.2 - Math.random() * 0.3,
          5 + Math.random() * 3,
          0.7 + Math.random() * 1.1,
          0.06 + Math.random() * 0.08
        );
      }

      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.life += dt;
        if (p.life >= p.maxLife) { parts.splice(i, 1); continue; }
        p.x += p.vx * dtF; p.y += p.vy * dtF;
        var drag = Math.pow(0.985, dtF);
        p.vx *= drag; p.vy = p.vy * drag - 0.008 * dtF;
        var t = p.life / p.maxLife;
        var fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
        ctx.globalAlpha = fade * p.alpha;
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      fxRaf = requestAnimationFrame(fxLoop);
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && !fxRaf) {
        lastT = performance.now();
        fxRaf = requestAnimationFrame(fxLoop);
      }
    });
    fxRaf = requestAnimationFrame(fxLoop);
  }

  /* ---------- Contact form submit guard ---------- */
  var contactForm = document.querySelector(".contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function () {
      var btn = contactForm.querySelector('button[type="submit"]');
      if (btn && !btn.disabled) {
        btn.disabled = true;
        var sending = btn.getAttribute("data-sending");
        if (sending) btn.textContent = sending;
      }
    });
  }

  /* ---------- Live Rust SSR timing readout ---------- */
  function formatMs(ms) {
    if (ms < 1) return (ms * 1000).toFixed(0) + " µs";
    return ms.toFixed(2) + " ms";
  }

  function readServerTiming() {
    if (!window.performance || !performance.getEntriesByType) return;
    var navEntry = performance.getEntriesByType("navigation")[0];
    if (!navEntry) return;
    var serverTiming = navEntry.serverTiming || [];
    var appEntry = serverTiming.find(function (t) { return t.name === "app"; });
    var footerPill = document.getElementById("live-rtt");
    var specTiming = document.getElementById("ssr-timing");
    if (appEntry && typeof appEntry.duration === "number") {
      var label = "SSR · " + formatMs(appEntry.duration);
      if (footerPill) { footerPill.textContent = label; footerPill.hidden = false; }
      if (specTiming) { specTiming.textContent = formatMs(appEntry.duration) + " (server)"; }
    }
  }
  readServerTiming();

  var pingBtn = document.getElementById("ping-btn");
  var pingReadout = document.getElementById("ping-readout");
  if (pingBtn && pingReadout && window.fetch) {
    pingBtn.addEventListener("click", function () {
      pingBtn.disabled = true;
      var t0 = performance.now();
      fetch("/healthz", { cache: "no-store" })
        .then(function (res) {
          var rtt = performance.now() - t0;
          var serverUs = res.headers.get("x-response-time-us");
          var serverPart = serverUs ? " · server " + Number(serverUs) + " µs" : "";
          pingReadout.textContent = res.ok
            ? "200 OK · RTT " + rtt.toFixed(1) + " ms" + serverPart
            : "HTTP " + res.status;
          var specTiming = document.getElementById("ssr-timing");
          if (specTiming && serverUs) specTiming.textContent = Number(serverUs) + " µs (live)";
        })
        .catch(function () {
          pingReadout.textContent = "Unable to reach /healthz";
        })
        .finally(function () {
          pingBtn.disabled = false;
        });
    });
  }

  /* ---------- Keyboard shortcut: T toggles theme ---------- */
  window.addEventListener("keydown", function (e) {
    if (e.key.toLowerCase() !== "t" || e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (toggle) toggle.click();
  });

  /* ---------- Count-up stats ---------- */
  var statEls = document.querySelectorAll(".stat-value");
  function animateCount(el) {
    var raw = el.textContent.trim();
    var m = raw.match(/^([<+]?)(-?\d*\.?\d+)(.*)$/);
    if (!m) return;
    var prefix = m[1], target = parseFloat(m[2]), suffix = m[3];
    if (isNaN(target)) return;
    var decimals = (m[2].split(".")[1] || "").length;
    var dur = 1200, start = null;
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var v = target * eased;
      el.textContent = prefix + (decimals ? v.toFixed(decimals) : Math.round(v)) + suffix;
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = raw;
    }
    if (reduceMotion) return;
    requestAnimationFrame(frame);
  }
  if ("IntersectionObserver" in window && statEls.length) {
    var statIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          animateCount(en.target);
          statIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.4 });
    statEls.forEach(function (el) { statIO.observe(el); });
  }
})();
