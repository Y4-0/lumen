/* Lumen — theme toggle, sliders, pointer-reactive motion, reveals */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Theme ---------- */
  var toggle = document.getElementById("theme-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var root = document.documentElement;
      var next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      localStorage.setItem("lumen-theme", next);
    });
  }

  /* ---------- Mobile nav ---------- */
  var navToggle = document.getElementById("nav-toggle");
  var nav = document.querySelector(".nav");
  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.classList.contains("nav-link")) {
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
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

    if (!slides.length) return;

    // Track box = slider width (slides overflow it), so translateX % is
    // relative to the SLIDER. Step must be slideWidth / sliderWidth.
    function stepPct() {
      return (slides[0].getBoundingClientRect().width / slider.clientWidth) * 100;
    }

    // Dots
    slides.forEach(function (_, i) {
      var dot = document.createElement("button");
      dot.className = "slider-dot" + (i === 0 ? " is-active" : "");
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", "Slide " + (i + 1));
      dot.addEventListener("click", function () { go(i); restart(); });
      dotsWrap.appendChild(dot);
    });
    var dots = Array.prototype.slice.call(dotsWrap.children);
    var tot = slider.querySelector(".slider-count .tot");
    if (tot) tot.textContent = String(slides.length).padStart(2, "0");

    function go(i) {
      index = (i + slides.length) % slides.length;
      // Track transform is translateX(calc(-1 * --slide-offset)), so store positive %
      track.style.setProperty("--slide-offset", (index * stepPct()) + "%");
      dots.forEach(function (d, j) { d.classList.toggle("is-active", j === index); });
      var cur = slider.querySelector(".slider-count .cur");
      if (cur) cur.textContent = String(index + 1).padStart(2, "0");
    }

    function restart() {
      if (timer) clearInterval(timer);
      if (autoplay > 0) timer = setInterval(function () { go(index + 1); }, autoplay);
    }

    if (prev) prev.addEventListener("click", function () { go(index - 1); restart(); });
    if (next) next.addEventListener("click", function () { go(index + 1); restart(); });

    // Touch swipe
    var startX = null;
    track.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    track.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      startX = null;
      restart();
    }, { passive: true });

    // Pause on hover
    slider.addEventListener("mouseenter", function () { if (timer) clearInterval(timer); });
    slider.addEventListener("mouseleave", restart);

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
      });
    }

    // 2) 3D tilt + parallax on every card (slides, features, stats, asides)
    document.querySelectorAll(".slide-card, .feature-card, .stat, .aside-card").forEach(function (card) {
      var raf = null;
      card.addEventListener("pointermove", function (e) {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = null;
          var r = card.getBoundingClientRect();
          var px = (e.clientX - r.left) / r.width - 0.5;   // -0.5 .. 0.5
          var py = (e.clientY - r.top) / r.height - 0.5;
          card.style.setProperty("--rx", (-py * 9) + "deg");
          card.style.setProperty("--ry", (px * 12) + "deg");
          card.style.setProperty("--px", px.toFixed(3));
          card.style.setProperty("--py", py.toFixed(3));
          card.style.setProperty("--rs", "1.02");
        });
      });
      card.addEventListener("pointerleave", function () {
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
      var lastX = null, lastT = 0, skew = 0, skewRaf = null;

      function decay() {
        skew *= 0.9;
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
          var v = (e.clientX - lastX) / (now - lastT); // px per ms
          skew = Math.max(-2.2, Math.min(2.2, skew + v * 14));
          if (!skewRaf) decay();
        }
        lastX = e.clientX; lastT = now;
      });
      slider.addEventListener("pointerleave", function () { lastX = null; });
    });

    // 4) Magnetic buttons — gentle pull toward the cursor
    // (.slider-btn excluded: it relies on translateY(-50%) for centering)
    document.querySelectorAll(".btn, .theme-toggle").forEach(function (btn) {
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - r.left - r.width / 2) / r.width;
        var dy = (e.clientY - r.top - r.height / 2) / r.height;
        btn.style.transform = "translate(" + (dx * 6) + "px," + (dy * 6) + "px)";
      });
      btn.addEventListener("pointerleave", function () {
        btn.style.transform = "";
      });
    });
  }

  /* ---------- Scroll reveal ---------- */
  var revealEls = document.querySelectorAll(".feature-card, .stat, .aside-card");
  if ("IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("is-visible");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el, i) {
      el.classList.add("reveal");
      el.style.transitionDelay = (i % 4) * 70 + "ms";
      io.observe(el);
    });
  }

  /* ---------- Footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Loader ---------- */
  var loader = document.getElementById("loader");
  function hideLoader() { if (loader) loader.classList.add("loaded"); }
  if (document.readyState === "complete") {
    setTimeout(hideLoader, 250);
  } else {
    window.addEventListener("load", function () { setTimeout(hideLoader, 250); });
    setTimeout(hideLoader, 2500); // never trap the user
  }

  /* ---------- Scroll progress + back-to-top ---------- */
  var progress = document.getElementById("scroll-progress");
  var toTop = document.getElementById("to-top");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      if (progress) progress.style.width = (max > 0 ? (doc.scrollTop / max) * 100 : 0) + "%";
      if (toTop) toTop.classList.toggle("is-visible", doc.scrollTop > 600);

      // Hero parallax — slider drifts up and shrinks as you scroll away
      var heroSlider = document.querySelector(".hero .slider");
      if (heroSlider) {
        var p = Math.min(doc.scrollTop / window.innerHeight, 1);
        heroSlider.style.transform =
          "translateY(" + (p * 70).toFixed(1) + "px) scale(" + (1 - p * 0.05).toFixed(3) + ")";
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

  /* ---------- Custom cursor ---------- */
  if (finePointer && !reduceMotion) {
    var dot = document.querySelector(".cursor-dot");
    var ring = document.querySelector(".cursor-ring");
    var mx = -100, my = -100, rx = -100, ry = -100;
    window.addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY;
      if (dot) { dot.style.left = mx + "px"; dot.style.top = my + "px"; }
    }, { passive: true });
    (function ringLoop() {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      if (ring) { ring.style.left = rx + "px"; ring.style.top = ry + "px"; }
      requestAnimationFrame(ringLoop);
    })();
    document.querySelectorAll("a, button, .slide-card, input, textarea").forEach(function (el) {
      el.addEventListener("pointerenter", function () { if (ring) ring.classList.add("is-active"); });
      el.addEventListener("pointerleave", function () { if (ring) ring.classList.remove("is-active"); });
    });
  }

  /* ---------- Particle trail (fx canvas) ----------
     Directional sparks emitted from the pointer; speed scales count
     and velocity. Additive blending in dark mode, soft dots in light.
     A faint "dust" emitter keeps ambient life when idle. */
  var fxCanvas = document.getElementById("fx-canvas");
  if (fxCanvas && !reduceMotion) {
    var ctx = fxCanvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var parts = [];
    var mouse = { x: -999, y: -999, px: -999, py: -999, t: 0, speed: 0 };

    function fxResize() {
      fxCanvas.width = window.innerWidth * dpr;
      fxCanvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    fxResize();
    window.addEventListener("resize", fxResize);

    function cssVar(name) {
      return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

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
      mouse.speed = mouse.speed * 0.7 + (dist / dt) * 30 * 0.3; // px/ms → eased
      mouse.px = mouse.x; mouse.py = mouse.y;
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now;

      // Emit count scales with pointer speed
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
    (function fxLoop(now) {
      var dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      var dtF = dt * 60; // motion in "frame" units

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation =
        document.documentElement.dataset.theme === "dark" ? "lighter" : "source-over";

      // Ambient dust — very sparse motes rising when idle
      if (now - lastDust > 400 && parts.length < 120) {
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

      var palette = [cssVar("--accent"), cssVar("--accent-2"), cssVar("--muted")];
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.life += dt;
        if (p.life >= p.maxLife) { parts.splice(i, 1); continue; }
        p.x += p.vx * dtF; p.y += p.vy * dtF;
        var drag = Math.pow(0.985, dtF);
        p.vx *= drag; p.vy = p.vy * drag - 0.008 * dtF; // drag + slight lift
        var t = p.life / p.maxLife;
        var fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
        ctx.globalAlpha = fade * p.alpha;
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(fxLoop);
    })(performance.now());
  }

  /* ---------- Keyboard shortcut: T toggles theme ---------- */
  window.addEventListener("keydown", function (e) {
    if (e.key.toLowerCase() !== "t") return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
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
    var dur = 1400, start = null;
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
