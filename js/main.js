/* =========================================================
   STRONGFIT PERÚ — Interacciones y animaciones
   Vanilla JS, sin dependencias.
   ========================================================= */
(() => {
  "use strict";

  /* ---------- CONFIGURACIÓN (edita aquí) ---------- */
  const CONFIG = {
    // Número de WhatsApp con código de país, sin + ni espacios
    whatsapp: "51919471476",
    // Opcional: URL que recibe los leads del formulario en JSON
    // (Formspree, Google Apps Script, Make, Zapier...). Vacío = solo WhatsApp.
    formEndpoint: "",
    // Pon true cuando subas fotos reales a assets/img/fotos/
    // (los nombres de archivo están en el atributo data-img de cada tarjeta)
    fotos: false,
  };

  /* ---------- Utilidades ---------- */
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };
  const waUrl = (msg) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* sin storage */ } },
  };

  const ICON_ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg>';
  const ICON_WA = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-wa"/></svg>';

  /* =========================================================
     WHATSAPP: todos los enlaces .js-wa
     ========================================================= */
  function initWhatsApp() {
    $$(".js-wa").forEach((a) => {
      a.href = waUrl(a.dataset.waMsg || "Hola Strongfit 👋");
      a.target = "_blank";
      a.rel = "noopener";
    });
  }

  /* =========================================================
     PRELOADER
     ========================================================= */
  function initPreloader(onDone) {
    const pre = $("#preloader");
    const fill = $("#preloaderFill");
    const count = $("#preloaderCount");
    const MIN = reduceMotion ? 0 : 1500;
    const start = performance.now();
    let loaded = document.readyState === "complete";
    let progress = 0;
    let finished = false;

    window.addEventListener("load", () => (loaded = true));
    setTimeout(() => (loaded = true), 5000); // por si algún recurso tarda demasiado

    const finish = () => {
      if (finished) return;
      finished = true;
      document.body.classList.remove("is-loading");
      document.body.classList.add("is-loaded");
      onDone();
      setTimeout(() => pre.classList.add("is-gone"), 1500);
    };

    const tick = (now) => {
      const elapsed = now - start;
      const ready = loaded && elapsed >= MIN;
      const target = ready ? 100 : Math.min(88, (elapsed / Math.max(MIN, 1)) * 88);
      progress = lerp(progress, target, ready ? 0.2 : 0.09);
      if (ready && progress > 99.4) progress = 100;
      count.textContent = Math.round(progress);
      fill.style.setProperty("--p", progress + "%");
      if (progress >= 100) return finish();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* =========================================================
     TEXTO: división por palabras + scramble
     ========================================================= */
  function splitWords(el) {
    let idx = 0;
    let lastInner = null; // última palabra añadida (para pegar signos como "?" o ".")
    const frag = document.createDocumentFragment();
    const addWord = (word, wrapper) => {
      // Si no hubo espacio antes (ej. "objetivo" + "?"), se pega a la palabra anterior
      if (lastInner && !wrapper) {
        lastInner.appendChild(document.createTextNode(word));
        return;
      }
      const w = document.createElement("span");
      w.className = "w";
      const inner = document.createElement("span");
      inner.style.setProperty("--i", idx++);
      if (wrapper) {
        const clone = wrapper.cloneNode(false);
        clone.textContent = word;
        inner.appendChild(clone);
      } else {
        inner.textContent = word;
      }
      w.appendChild(inner);
      frag.appendChild(w);
      lastInner = inner;
    };
    const addText = (text, wrapper) => {
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(" "));
          lastInner = null;
        } else {
          addWord(part, wrapper);
          if (wrapper) lastInner = frag.lastChild.firstChild;
        }
      });
    };
    [...el.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) addText(node.textContent);
      else if (node.nodeName === "BR") {
        frag.appendChild(document.createElement("br"));
        lastInner = null;
      } else if (node.nodeType === Node.ELEMENT_NODE) addText(node.textContent, node);
    });
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    el.textContent = "";
    el.appendChild(frag);
  }

  function scramble(el) {
    const text = el.dataset.text || el.textContent;
    if (reduceMotion) return (el.textContent = text);
    const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=/";
    const queue = [...text].map((ch, i) => ({ ch, end: 12 + i * 1.2 + Math.random() * 10 }));
    let frame = 0;
    const step = () => {
      let out = "";
      let done = 0;
      for (const q of queue) {
        if (frame >= q.end || q.ch === " " || q.ch === "·") {
          out += q.ch;
          done++;
        } else {
          out += glyphs[(Math.random() * glyphs.length) | 0];
        }
      }
      el.textContent = out;
      frame++;
      if (done < queue.length) requestAnimationFrame(step);
    };
    step();
  }

  /* =========================================================
     REVEAL ON SCROLL + CONTADORES
     ========================================================= */
  function initReveal() {
    $$(".reveal[data-delay]").forEach((el) => el.style.setProperty("--d", el.dataset.delay));

    if (!("IntersectionObserver" in window)) {
      $$(".reveal, .split").forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    $$(".reveal, .split").forEach((el) => io.observe(el));
  }

  function animateCount(el) {
    const end = Number(el.dataset.count);
    const pre = el.dataset.prefix || "";
    const suf = el.dataset.suffix || "";
    if (reduceMotion) return (el.textContent = pre + end + suf);
    const dur = 2000;
    const t0 = performance.now();
    const step = (now) => {
      const t = clamp((now - t0) / dur, 0, 1);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      el.textContent = pre + Math.round(end * eased) + suf;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function initCounters() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          animateCount(e.target);
          io.unobserve(e.target);
        });
      },
      { threshold: 0.6 }
    );
    $$("[data-count]").forEach((el) => io.observe(el));
  }

  /* =========================================================
     BRASAS (canvas del hero)
     ========================================================= */
  function initEmbers() {
    const canvas = $("#embers");
    if (!canvas || reduceMotion) return;
    const hero = $(".hero");
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let particles = [];
    let raf = 0;
    let running = false;
    const mouse = { x: -9999, y: -9999 };

    // Sprite de brillo pre-renderizado (mucho más eficiente que shadowBlur)
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const sctx = sprite.getContext("2d");
    const g = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,230,190,1)");
    g.addColorStop(0.18, "rgba(255,150,60,0.95)");
    g.addColorStop(0.45, "rgba(255,90,20,0.28)");
    g.addColorStop(1, "rgba(255,90,20,0)");
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 64, 64);

    const spawn = (initial) => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : h * (0.55 + Math.random() * 0.5),
      r: Math.random() * 2.2 + 0.5,
      vy: -(Math.random() * 0.8 + 0.25),
      vx: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2,
      flick: Math.random() * 0.05 + 0.015,
      life: 0,
      max: Math.random() * 420 + 260,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(clamp((w * h) / 13000, 28, 120));
      while (particles.length < target) particles.push(spawn(true));
      particles.length = target;
    };

    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life++;
        p.phase += p.flick;
        p.x += p.vx + Math.sin(p.phase) * 0.35;
        p.y += p.vy;

        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 16900) {
          const d = Math.sqrt(d2) || 1;
          const f = (130 - d) / 130;
          p.x += (dx / d) * f * 3.2;
          p.y += (dy / d) * f * 3.2;
        }

        if (p.y < -30 || p.life > p.max) {
          particles[i] = spawn(false);
          continue;
        }
        const fade = Math.min(p.life / 50, 1, (p.max - p.life) / 80);
        ctx.globalAlpha = clamp(fade, 0, 1) * (0.55 + Math.sin(p.phase * 3) * 0.35);
        const s = p.r * 9;
        ctx.drawImage(sprite, p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    window.addEventListener("resize", debounce(resize, 150));
    hero.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    hero.addEventListener("pointerleave", () => (mouse.x = mouse.y = -9999));
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(canvas);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  }

  /* =========================================================
     PARALLAX DEL LOGO EN EL HERO (mouse)
     ========================================================= */
  function initHeroParallax() {
    if (!finePointer || reduceMotion) return;
    const hero = $(".hero");
    const logo = $(".hero__logo");
    const chips = $$(".hero__chip");
    let tx = 0, ty = 0, cx = 0, cy = 0;
    let visible = true;

    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);
    hero.addEventListener("pointermove", (e) => {
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
    });
    hero.addEventListener("pointerleave", () => (tx = ty = 0));

    const loop = () => {
      if (visible) {
        cx = lerp(cx, tx, 0.07);
        cy = lerp(cy, ty, 0.07);
        logo.style.transform = `translate3d(${cx * -26}px, ${cy * -20}px, 0) rotateY(${cx * 16}deg) rotateX(${cy * -12}deg)`;
        chips.forEach((c) => {
          const d = Number(c.dataset.depth) || 20;
          c.style.transform = `translate3d(${cx * d}px, ${cy * d}px, 0)`;
        });
      }
      requestAnimationFrame(loop);
    };
    loop();
  }

  /* =========================================================
     CURSOR PERSONALIZADO
     ========================================================= */
  function initCursor() {
    if (!finePointer || reduceMotion) return;
    const cur = $(".cursor");
    const dot = $(".cursor__dot");
    const ring = $(".cursor__ring");
    document.documentElement.classList.add("has-cursor");
    let mx = -100, my = -100, rx = -100, ry = -100;

    window.addEventListener(
      "pointermove",
      (e) => {
        mx = e.clientX;
        my = e.clientY;
        dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
        cur.classList.add("is-visible");
      },
      { passive: true }
    );
    document.documentElement.addEventListener("mouseleave", () => cur.classList.remove("is-visible"));
    document.addEventListener("pointerover", (e) => {
      const t = e.target;
      cur.classList.toggle("is-text", !!t.closest("input, select, textarea, iframe"));
      cur.classList.toggle("is-hover", !!t.closest("a, button, label, summary, [data-tilt], .goal"));
    });

    const loop = () => {
      rx = lerp(rx, mx, 0.2);
      ry = lerp(ry, my, 0.2);
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();
  }

  /* =========================================================
     BOTONES MAGNÉTICOS + TARJETAS 3D
     ========================================================= */
  function initMagnetic() {
    if (!finePointer || reduceMotion) return;
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.22}px, ${y * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  function initTilt() {
    if (!finePointer || reduceMotion) return;
    $$("[data-tilt]").forEach((el) => {
      const max = el.classList.contains("plan") ? 5 : 9;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", `${px * 100}%`);
        el.style.setProperty("--my", `${py * 100}%`);
        el.style.transition = "transform .15s ease-out, border-color .4s, box-shadow .5s, opacity .45s, scale .45s";
        el.style.transform = `perspective(1000px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateY(-6px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transition = "";
        el.style.transform = "";
      });
    });
  }

  /* =========================================================
     NAV: estado al hacer scroll, menú móvil, enlace activo
     ========================================================= */
  function initMenu() {
    const burger = $("#burger");
    const menu = $("#mobileMenu");
    const toggle = (open) => {
      document.body.classList.toggle("menu-open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      menu.setAttribute("aria-hidden", String(!open));
      document.body.style.overflow = open ? "hidden" : "";
      if (open) $("#nav").classList.remove("is-hidden");
    };
    burger.addEventListener("click", () => toggle(!document.body.classList.contains("menu-open")));
    $$("a", menu).forEach((a) => a.addEventListener("click", () => toggle(false)));
    window.addEventListener("keydown", (e) => e.key === "Escape" && toggle(false));
    window.addEventListener("resize", debounce(() => innerWidth > 980 && toggle(false), 150));
  }

  function initActiveLinks() {
    const links = $$(".nav__links a");
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          links.forEach((l) => l.classList.remove("is-active"));
          map.get(e.target.id)?.classList.add("is-active");
        });
      },
      { rootMargin: "-50% 0px -50% 0px" }
    );
    $$("main section[id]").forEach((s) => io.observe(s));
  }

  /* =========================================================
     SCROLL: progreso, nav, parallax, texto horizontal, CTA flotantes
     ========================================================= */
  function initScroll() {
    const bar = $("#scrollProgress");
    const nav = $("#nav");
    const waFloat = $("#waFloat");
    const mobileBar = $("#mobileBar");
    const speedEls = $$("[data-speed]");
    const rows = $$("[data-hscroll]");
    let lastY = scrollY;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

      nav.classList.toggle("is-scrolled", y > 40);
      if (!document.body.classList.contains("menu-open")) {
        const delta = y - lastY;
        if (Math.abs(delta) > 4) nav.classList.toggle("is-hidden", delta > 0 && y > 700);
      }
      lastY = y;

      const showCta = y > innerHeight * 0.55;
      waFloat.classList.toggle("is-visible", showCta);
      mobileBar.classList.toggle("is-visible", showCta);

      if (reduceMotion) return;
      speedEls.forEach((el) => {
        el.style.transform = `translate3d(0, ${y * Number(el.dataset.speed)}px, 0)`;
      });
      rows.forEach((row) => {
        const r = row.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const p = clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1);
        const travel = Math.min(row.scrollWidth - innerWidth, innerWidth * 0.7);
        const x = Number(row.dataset.hscroll) < 0 ? -p * travel : -travel + p * travel;
        row.style.transform = `translate3d(${x}px, 0, 0)`;
      });
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  /* =========================================================
     POR QUÉ: elemento activo + medidor
     ========================================================= */
  function initWhy() {
    const items = $$(".why__item");
    const num = $("#whyNum");
    const bar = $("#whyBar");
    const setActive = (idx) => {
      items.forEach((it, i) => it.classList.toggle("is-active", i === idx));
      num.textContent = String(idx + 1).padStart(2, "0");
      bar.style.transform = `scaleX(${(idx + 1) / items.length})`;
    };
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(items.indexOf(e.target));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    items.forEach((it) => io.observe(it));
    setActive(0);
  }

  /* =========================================================
     DISCIPLINAS: filtros + fotos opcionales
     ========================================================= */
  function initFilters() {
    const btns = $$(".filter");
    const pill = $(".filters__pill");
    const cards = $$("#cards .card");

    const movePill = (btn) => {
      pill.style.width = btn.offsetWidth + "px";
      pill.style.height = btn.offsetHeight + "px";
      pill.style.top = btn.offsetTop + "px";
      pill.style.transform = `translateX(${btn.offsetLeft}px)`;
    };

    btns.forEach((btn) =>
      btn.addEventListener("click", () => {
        btns.forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });
        movePill(btn);
        const f = btn.dataset.filter;
        cards.forEach((card) => {
          const show = f === "all" || card.dataset.cat === f || card.dataset.cat === "always";
          clearTimeout(card._t);
          if (show) {
            const wasHidden = card.classList.contains("is-hidden");
            card.classList.remove("is-hidden");
            if (wasHidden) {
              card.classList.add("is-hiding");
              void card.offsetWidth; // fuerza reflow para animar la entrada
            }
            card.classList.remove("is-hiding");
          } else {
            card.classList.add("is-hiding");
            card._t = setTimeout(() => card.classList.add("is-hidden"), 380);
          }
        });
      })
    );

    const active = () => $(".filter.is-active");
    requestAnimationFrame(() => movePill(active()));
    document.fonts?.ready.then(() => movePill(active()));
    window.addEventListener("resize", debounce(() => movePill(active()), 100));

    if (CONFIG.fotos) {
      $$("[data-img]").forEach((card) => {
        const img = new Image();
        img.onload = () => {
          $(".card__media", card).style.backgroundImage = `url("${card.dataset.img}")`;
          card.classList.add("has-img");
        };
        img.src = card.dataset.img;
      });
    }
  }

  /* =========================================================
     QUIZ DE OBJETIVO
     ========================================================= */
  const GOALS = {
    peso: {
      form: "Bajar de peso",
      title: "Quema grasa sin aburrirte",
      text: "Combina entrenamiento de alta intensidad con cardio divertido. Así quemas más calorías y mantienes la motivación cada semana.",
      recs: ["Crossfuncional", "Full Body", "Zumba", "Baile Fit", "Afrofitdance"],
    },
    musculo: {
      form: "Ganar músculo",
      title: "Construye un físico fuerte",
      text: "Nuestras 4 salas de musculación y las rutinas de fuerza son tu mejor aliado para ganar masa muscular de forma progresiva.",
      recs: ["Musculación", "Fit Fuerza Especial", "Full Body"],
    },
    tonificar: {
      form: "Tonificar",
      title: "Define y moldea tu figura",
      text: "Trabajo localizado, core y fuerza para tonificar cada zona de tu cuerpo y ver cambios reales en el espejo.",
      recs: ["Ex Local", "Pilates", "Full Body", "Musculación"],
    },
    rendimiento: {
      form: "Mejorar rendimiento",
      title: "Lleva tu potencia al máximo",
      text: "Resistencia, explosividad y fuerza funcional para rendir más en el deporte y en tu día a día.",
      recs: ["Crossfuncional", "Fight Training", "Fit Fuerza Especial"],
    },
    bienestar: {
      form: "Bienestar y flexibilidad",
      title: "Cuerpo flexible, mente en calma",
      text: "Libera el estrés, mejora tu postura y gana flexibilidad conectando cuerpo y mente.",
      recs: ["Yoga", "Pilates", "Baile Fit"],
    },
  };

  function setFormGoal(goal) {
    const obj = $("#f-objetivo");
    const disc = $("#f-disciplina");
    obj.value = goal.form;
    obj.classList.add("has-value");
    obj.closest(".field").classList.remove("is-invalid");
    const first = [...disc.options].find((o) => o.text === goal.recs[0]);
    if (first) disc.value = first.value || first.text;
  }

  function initQuiz() {
    const btns = $$(".goal");
    const box = $("#quizResult");
    btns.forEach((btn) =>
      btn.addEventListener("click", () => {
        btns.forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-checked", String(on));
        });
        const g = GOALS[btn.dataset.goal];
        const msg = `Hola Strongfit 👋 Mi objetivo es ${g.form.toLowerCase()}. ¿Qué plan me recomiendan?`;
        box.innerHTML = `
          <div class="quiz__panel">
            <div>
              <p class="kicker">Tu combo ideal</p>
              <h3>${g.title}</h3>
              <p>${g.text}</p>
              <div class="quiz__actions">
                <a href="#inscripcion" class="btn btn--primary js-goal-start"><span>Quiero empezar</span>${ICON_ARROW}</a>
                <a href="${waUrl(msg)}" target="_blank" rel="noopener" class="btn btn--wa">${ICON_WA}<span>Consultar</span></a>
              </div>
            </div>
            <ul class="quiz__recs">
              ${g.recs.map((r, i) => `<li class="quiz__rec" style="--i:${i}"><span>${i + 1}</span>${r}</li>`).join("")}
            </ul>
          </div>`;
        $(".js-goal-start", box).addEventListener("click", () => setFormGoal(g));
      })
    );
  }

  /* =========================================================
     FAQ con animación suave
     ========================================================= */
  function initFaq() {
    const items = $$(".faq__item");
    const ease = "cubic-bezier(.22,1,.36,1)";
    const close = (d) => {
      const a = $(".faq__a", d);
      if (reduceMotion) return (d.open = false);
      const anim = a.animate([{ height: a.scrollHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 380, easing: ease });
      anim.onfinish = () => (d.open = false);
    };
    const open = (d) => {
      d.open = true;
      if (reduceMotion) return;
      const a = $(".faq__a", d);
      a.animate([{ height: "0px", opacity: 0 }, { height: a.scrollHeight + "px", opacity: 1 }], { duration: 480, easing: ease });
    };
    items.forEach((d) => {
      $("summary", d).addEventListener("click", (e) => {
        e.preventDefault();
        if (d.open) return close(d);
        items.forEach((o) => o !== d && o.open && close(o));
        open(d);
      });
    });
  }

  /* =========================================================
     FORMULARIO → WhatsApp (+ endpoint opcional)
     ========================================================= */
  function confetti(x, y) {
    if (reduceMotion) return;
    const colors = ["#ff5a14", "#ffb347", "#e74c10", "#ffffff", "#ff8a3d"];
    for (let i = 0; i < 80; i++) {
      const el = document.createElement("i");
      el.className = "confetti";
      el.style.background = colors[i % colors.length];
      document.body.appendChild(el);
      const ang = Math.random() * Math.PI * 2;
      const vel = 160 + Math.random() * 320;
      const dx = Math.cos(ang) * vel;
      const dy = Math.sin(ang) * vel - 260;
      const rot = Math.random() * 900 - 450;
      el.animate(
        [
          { transform: `translate(${x}px, ${y}px) rotate(0deg) scale(1)`, opacity: 1 },
          { transform: `translate(${x + dx * 0.7}px, ${y + dy * 0.8}px) rotate(${rot * 0.5}deg) scale(1)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${x + dx}px, ${y + dy + 700}px) rotate(${rot}deg) scale(0.6)`, opacity: 0 },
        ],
        { duration: 1600 + Math.random() * 1000, easing: "cubic-bezier(.25,.6,.35,1)" }
      ).onfinish = () => el.remove();
    }
  }

  function initForm() {
    const form = $("#leadForm");
    if (!form) return;
    const fieldsBox = $("#formFields");
    const success = $("#formSuccess");
    const nombre = $("#f-nombre");
    const cel = $("#f-cel");
    const obj = $("#f-objetivo");
    const disc = $("#f-disciplina");

    $$("select", form).forEach((s) =>
      s.addEventListener("change", () => {
        s.classList.toggle("has-value", !!s.value);
        s.closest(".field").classList.remove("is-invalid");
      })
    );
    cel.addEventListener("input", () => (cel.value = cel.value.replace(/\D/g, "").slice(0, 11)));
    [nombre, cel].forEach((i) => i.addEventListener("input", () => i.closest(".field").classList.remove("is-invalid")));

    const normPhone = (v) => {
      let d = v.replace(/\D/g, "");
      if (d.length === 11 && d.startsWith("51")) d = d.slice(2);
      return d;
    };
    const flag = (input, bad) => {
      const f = input.closest(".field");
      f.classList.remove("is-invalid");
      if (bad) {
        void f.offsetWidth;
        f.classList.add("is-invalid");
      }
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const phone = normPhone(cel.value);
      const checks = [
        [nombre, nombre.value.trim().length < 2],
        [cel, !/^9\d{8}$/.test(phone)],
        [obj, !obj.value],
      ];
      checks.forEach(([i, bad]) => flag(i, bad));
      const firstBad = checks.find(([, bad]) => bad);
      if (firstBad) return firstBad[0].focus();

      const data = {
        nombre: nombre.value.trim(),
        celular: phone,
        objetivo: obj.value,
        disciplina: disc.value || "Quiero asesoría",
        horario: $('input[name="horario"]:checked', form)?.value || "Sin preferencia",
      };
      const msg =
        `Hola Strongfit 👋 Quiero inscribirme.\n\n` +
        `• Nombre: ${data.nombre}\n` +
        `• Celular: ${data.celular}\n` +
        `• Objetivo: ${data.objetivo}\n` +
        `• Disciplina: ${data.disciplina}\n` +
        `• Horario preferido: ${data.horario}\n\n` +
        `(Enviado desde la web)`;
      const url = waUrl(msg);

      // Se abre dentro del evento de envío para que el navegador no lo bloquee
      window.open(url, "_blank", "noopener");

      if (CONFIG.formEndpoint) {
        fetch(CONFIG.formEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ ...data, fecha: new Date().toISOString(), origen: "web" }),
        }).catch(() => {});
      }

      const r = form.getBoundingClientRect();
      fieldsBox.hidden = true;
      success.hidden = false;
      $("#successName").textContent = data.nombre.split(/\s+/)[0];
      const waBtn = $("#successWa");
      waBtn.href = url;
      waBtn.target = "_blank";
      waBtn.rel = "noopener";
      confetti(r.left + r.width / 2, r.top + Math.min(r.height / 2, innerHeight / 2));
    });
  }

  /* =========================================================
     BURBUJA DE WHATSAPP
     ========================================================= */
  function initWaBubble() {
    const bubble = $("#waBubble");
    if (!bubble || store.get("sf-bubble")) return;
    setTimeout(() => bubble.classList.add("is-visible"), 9000);
    $("#waClose").addEventListener("click", () => {
      bubble.classList.remove("is-visible");
      store.set("sf-bubble", "1");
    });
  }

  /* =========================================================
     ARRANQUE
     ========================================================= */
  $("#year").textContent = new Date().getFullYear();
  $$(".split").forEach(splitWords);
  initWhatsApp();
  initMenu();
  initCursor();
  initMagnetic();
  initTilt();
  initFilters();
  initQuiz();
  initFaq();
  initForm();
  initScroll();
  initWhy();
  initActiveLinks();
  initEmbers();
  initHeroParallax();
  initWaBubble();

  initPreloader(() => {
    initReveal();
    initCounters();
    setTimeout(() => $$(".js-scramble").forEach(scramble), 500);
  });
})();
