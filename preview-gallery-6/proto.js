(() => {
  const $ = (id) => document.getElementById(id);
  const TITLES = { kino: "За кадром", fotosessii: "Фотосессии", reportage: "Репортаж" };
  let data = null;
  let list = [];
  let lbIndex = 0;
  let heroIdx = 0;
  let heroTimer = null;
  let heroSlides = [];
  let suppressCardClick = false;

  const viewHome = $("view-home");
  const viewList = $("view-list");
  const viewSections = $("view-sections");
  const viewAbout = $("view-about");
  const jgrid = $("jgrid");
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const title = (s) => (s || "").toLowerCase().replace(/(^|[\s.«"(-])([а-яёa-z])/g, (m, a, b) => a + b.toUpperCase());
  const HERO_SKIP = new Set(["ОБЪЯВЛЕН МЁРТВЫМ", "СТАРАЯ ГВАРДИЯ. ОГНЕННЫЙ СЛЕД"]);
  const HERO_FIRST = ["ПРАВО НА ПРАВДУ", "ЗЕЛЁНЫЙ ФУРГОН. СОВСЕМ ДРУГАЯ ИСТОРИЯ"];

  if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("is-touch");

  const cursor = $("cursor");
  let cx = 0, cy = 0, tx = 0, ty = 0;
  window.addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    cursor.classList.toggle("is-hot", !!e.target.closest("a, button, .pcard, .dcard, .jitem"));
  }, { passive: true });
  (function loop() {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    requestAnimationFrame(loop);
  })();

  document.querySelectorAll(".magnetic").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`;
    });
    btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
  });

  function withVT(fn) {
    if (document.startViewTransition) return document.startViewTransition(fn);
    fn();
  }

  function projectItems(p) {
    const bySrc = new Map(data.galleries.kino.items.map((x) => [x.src, x]));
    return p.items.map((s) => bySrc.get(s)).filter(Boolean);
  }

  function openProject(pi, withLb) {
    const p = data.projects[Number(pi)];
    if (!p) return;
    const route = "p/" + pi;
    withVT(() => {
      if (location.hash.slice(1) !== route) location.hash = route;
      render(route);
    });
    if (withLb) {
      const items = projectItems(p);
      if (items.length) { list = items; openLb(0); }
    }
  }

  function buildHero() {
    const byFilm = new Map(data.projects.map((p) => [p.film, p]));
    const first = HERO_FIRST.map((f) => byFilm.get(f)).filter((p) => p && p.items.length && p.year);
    const rest = data.projects.filter(
      (p) => p.year && p.items.length >= 3 && !HERO_SKIP.has(p.film) && !HERO_FIRST.includes(p.film)
    );
    heroSlides = [...first, ...rest].slice(0, 8);
    const box = $("hero-slides");
    const dots = $("hero-dots");
    box.innerHTML = "";
    dots.innerHTML = "";
    heroSlides.forEach((p, i) => {
      const img = document.createElement("img");
      img.src = "../" + p.cover;
      img.alt = p.film;
      img.loading = i === 0 ? "eager" : "lazy";
      box.append(img);
      const d = document.createElement("button");
      d.type = "button";
      d.setAttribute("aria-label", "Слайд " + (i + 1));
      d.addEventListener("click", () => { showHero(i); restartHero(); });
      dots.append(d);
    });
    const tick = $("ticker");
    const names = data.projects.filter((p) => p.items.length).map((p) => `<span><b>${esc(p.year || "—")}</b> ${esc(p.film)}</span>`);
    tick.innerHTML = names.join("") + names.join("");
    showHero(0, true);
    restartHero();
  }

  function showHero(i, instant) {
    const next = (i + heroSlides.length) % heroSlides.length;
    const imgs = [...$("hero-slides").children];
    const dots = [...$("hero-dots").children];
    if (!instant && imgs[heroIdx]) {
      imgs[heroIdx].classList.add("is-out");
      imgs[heroIdx].classList.remove("is-on");
      setTimeout(() => imgs[heroIdx] && imgs[heroIdx].classList.remove("is-out"), 900);
      const flash = $("hero-flash");
      flash.classList.add("is-on");
      setTimeout(() => flash.classList.remove("is-on"), 280);
    }
    heroIdx = next;
    imgs.forEach((el, k) => {
      if (k === heroIdx) el.classList.add("is-on");
      else if (!el.classList.contains("is-out")) el.classList.remove("is-on");
    });
    dots.forEach((el, k) => el.classList.toggle("is-on", k === heroIdx));
    const p = heroSlides[heroIdx];
    $("hero-year").textContent = p.year;
    $("hero-title").textContent = p.film;
  }

  function restartHero() {
    clearInterval(heroTimer);
    heroTimer = setInterval(() => showHero(heroIdx + 1), 6500);
  }

  const hero = $("hero");
  const orbit = $("hero-orbit");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    orbit.style.setProperty("--ox", 55 + ((e.clientX - r.left) / r.width) * 28 + "%");
    orbit.style.setProperty("--oy", 25 + ((e.clientY - r.top) / r.height) * 35 + "%");
  });

  function makePcard(p) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pcard";
    b.dataset.pi = String(data.projects.indexOf(p));
    const n = p.items.length;
    const ending = n % 10 === 1 && n % 100 !== 11 ? "кадр" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "кадра" : "кадров";
    b.innerHTML =
      `<img src="../${esc(p.thumb)}" alt="" loading="lazy" />` +
      `<span class="pcard__t"><span class="pcard__y">${esc(p.year || "")}</span>` +
      `<span class="pcard__n">${esc(p.film)}</span><span class="pcard__c">${n} ${ending}</span></span>`;
    b.addEventListener("click", () => {
      if (suppressCardClick) { suppressCardClick = false; return; }
      openProject(b.dataset.pi, true);
    });
    return b;
  }

  function buildCredits(projs) {
    const ol = $("credits-list");
    ol.innerHTML = "";
    projs.forEach((p) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.pi = String(data.projects.indexOf(p));
      b.innerHTML = `<em>${esc(p.year || "—")}</em><b>${esc(p.film)}</b>`;
      b.addEventListener("click", () => {
        scrollRailTo(Number(b.dataset.pi));
        openProject(b.dataset.pi, false);
      });
      b.addEventListener("mouseenter", () => scrollRailTo(Number(b.dataset.pi), true));
      li.append(b);
      ol.append(li);
    });
  }

  function buildRail() {
    const rail = $("rail");
    rail.innerHTML = "";
    const projs = data.projects.filter((p) => p.items.length);
    $("proj-count").textContent = String(projs.length);
    buildCredits(projs);
    // 3× для бесконечной карусели
    for (let c = 0; c < 3; c++) projs.forEach((p) => rail.append(makePcard(p)));
    requestAnimationFrame(() => {
      const n = projs.length;
      const cards = rail.querySelectorAll(".pcard");
      if (cards[n]) {
        const left = cards[n].offsetLeft - 48;
        $("shelf").scrollLeft = left;
      }
      updateShelfFocus();
      updateRailBar();
    });
  }

  const shelf = $("shelf");
  const railEl = $("rail");

  function measureSetW() {
    const cards = railEl.querySelectorAll(".pcard");
    const n = data.projects.filter((p) => p.items.length).length;
    if (!n || cards.length < n + 1) return 0;
    return cards[n].offsetLeft - cards[0].offsetLeft;
  }

  function snapRailLoop() {
    const setW = measureSetW();
    if (!setW) return;
    if (shelf.scrollLeft < setW * 0.45) shelf.scrollLeft += setW;
    else if (shelf.scrollLeft > setW * 1.55) shelf.scrollLeft -= setW;
  }

  function updateShelfFocus() {
    const cards = [...railEl.querySelectorAll(".pcard")];
    if (!cards.length) return;
    const mid = shelf.getBoundingClientRect().left + shelf.clientWidth / 2;
    let best = null; let bestDist = Infinity;
    cards.forEach((c) => {
      const r = c.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bestDist) { bestDist = d; best = c; }
      c.classList.remove("is-focus");
    });
    if (best) {
      best.classList.add("is-focus");
      const pi = best.dataset.pi;
      document.querySelectorAll("#credits-list button").forEach((b) => b.classList.toggle("is-on", b.dataset.pi === pi));
    }
  }

  function updateRailBar() {
    const max = shelf.scrollWidth - shelf.clientWidth;
    const p = max > 0 ? shelf.scrollLeft / max : 0;
    $("rail-bar").style.width = Math.max(12, Math.min(100, p * 100)) + "%";
  }

  function railStep(dir) {
    const card = railEl.querySelector(".pcard");
    if (!card) return;
    const step = card.getBoundingClientRect().width + 18;
    shelf.scrollBy({ left: dir * step, behavior: "smooth" });
    setTimeout(() => { snapRailLoop(); updateShelfFocus(); updateRailBar(); }, 420);
  }

  function scrollRailTo(pi, softOnly) {
    const cards = [...railEl.querySelectorAll(`.pcard[data-pi="${pi}"]`)];
    if (!cards.length) return;
    const mid = shelf.getBoundingClientRect().left + shelf.clientWidth / 2;
    let best = cards[0]; let bestDist = Infinity;
    cards.forEach((c) => {
      const r = c.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bestDist) { bestDist = d; best = c; }
    });
    // предпочитаем средний набор
    const midCopy = cards[Math.min(1, cards.length - 1)] || best;
    const target = softOnly ? best : midCopy;
    const left = target.offsetLeft - (shelf.clientWidth - target.offsetWidth) / 2;
    shelf.scrollTo({ left, behavior: "smooth" });
    setTimeout(() => { updateShelfFocus(); updateRailBar(); }, 400);
  }

  shelf.addEventListener("scroll", () => {
    snapRailLoop();
    updateShelfFocus();
    updateRailBar();
  }, { passive: true });

  let wheelLock = 0;
  shelf.addEventListener("wheel", (e) => {
    if (viewHome.hidden) return;
    if (Math.abs(e.deltaY) < 1 && Math.abs(e.deltaX) < 1) return;
    e.preventDefault();
    const now = Date.now();
    if (now - wheelLock < 240) return;
    wheelLock = now;
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    railStep(delta > 0 ? 1 : -1);
  }, { passive: false });

  let dragX = 0, dragLeft = 0, dragging = false, moved = false;
  shelf.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging = true; moved = false; dragX = e.clientX; dragLeft = shelf.scrollLeft;
  });
  shelf.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragX;
    if (!moved && Math.abs(dx) < 8) return;
    if (!moved) { moved = true; try { shelf.setPointerCapture(e.pointerId); } catch (_) {} }
    shelf.scrollLeft = dragLeft - dx;
  });
  const endDrag = () => {
    if (!dragging) return;
    suppressCardClick = moved;
    dragging = false;
    if (moved) { snapRailLoop(); updateShelfFocus(); }
  };
  shelf.addEventListener("pointerup", endDrag);
  shelf.addEventListener("pointercancel", endDrag);

  $("rail-prev").onclick = () => railStep(-1);
  $("rail-next").onclick = () => railStep(1);

  function buildDuo() {
    const duo = $("duo");
    duo.innerHTML = "";
    ["fotosessii", "reportage"].forEach((slug) => {
      const g = data.galleries[slug];
      const cover = g.cover || (g.items[0] && g.items[0].src) || "";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dcard";
      b.dataset.slug = slug;
      b.innerHTML = `<img src="../${esc(cover)}" alt="" loading="lazy" /><span>${TITLES[slug]}<small>${g.count} КАДРОВ</small></span>`;
      b.addEventListener("click", () => go(slug));
      duo.append(b);
    });
  }

  /* ---- общая justified-раскладка: ряды с ритмом высоты, без обрезки лиц ---- */
  let layouts = [];

  function layoutRows(container, entries, opts) {
    opts = opts || {};
    const cs = getComputedStyle(container);
    const W = Math.floor(container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    if (!entries.length || W < 100) return;
    const gap = W < 600 ? 6 : 10;
    const scale = W < 600 ? 0.55 : W < 1100 ? 0.82 : 1;
    const targets = (opts.targets || [270]).map((t) => t * scale);
    container.innerHTML = "";
    let row = []; let sum = 0; let rowIdx = 0;
    const targetNow = () => targets[rowIdx % targets.length];
    const flush = (last) => {
      if (!row.length) return;
      const target = targetNow();
      const gaps = gap * (row.length - 1);
      let h = (W - gaps) / sum;
      if (last && h > target * 1.35) h = target;
      const el = document.createElement("div");
      el.className = "jrow";
      row.forEach(({ it, i, r, k }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "jitem";
        b.style.width = Math.floor(h * r) + "px";
        b.style.height = Math.floor(h) + "px";
        const img = document.createElement("img");
        img.src = "../" + it.thumb;
        img.alt = it.film || it.title || "";
        img.loading = k < 12 ? "eager" : "lazy";
        b.append(img);
        if (opts.numbers) {
          const n = document.createElement("span");
          n.className = "jitem__n";
          n.textContent = String(k + 1).padStart(2, "0");
          b.append(n);
        }
        b.addEventListener("click", () => opts.onOpen && opts.onOpen(i));
        el.append(b);
        io.observe(b);
        if (k < 18) setTimeout(() => b.classList.add("is-in"), 700 + k * 30);
      });
      container.append(el);
      row = []; sum = 0; rowIdx++;
    };
    entries.forEach(({ it, i }, k) => {
      const r = Math.max(0.3, it.w / it.h);
      row.push({ it, i, r, k });
      sum += r;
      if (sum * targetNow() + gap * (row.length - 1) >= W) flush(false);
    });
    flush(true);
  }

  function runLayouts() { layouts.forEach((l) => layoutRows(l.el, l.entries, l.opts)); }

  const io = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
    { rootMargin: "0px 0px -4% 0px" }
  );
  let rz, lastW = 0;
  new ResizeObserver(() => {
    if (viewHome.hidden === false || !layouts.length) return;
    const w = $("stage").clientWidth;
    if (w === lastW) return;
    lastW = w;
    clearTimeout(rz);
    rz = setTimeout(runLayouts, 80);
  }).observe($("stage"));

  /* ---- киношный rail: хлопушка, HUD, таймкод, перфорация, превью ---- */
  const SCENES = {
    home: { n: 1, name: "Главная", f: "f/2.8", s: "1/50", i: "800" },
    kino: { n: 2, name: "За кадром", f: "f/1.8", s: "1/48", i: "1600" },
    fotosessii: { n: 3, name: "Фотосессии", f: "f/1.4", s: "1/250", i: "100" },
    reportage: { n: 4, name: "Репортаж", f: "f/4", s: "1/125", i: "400" },
    about: { n: 5, name: "Обо мне", f: "f/2", s: "1/50", i: "640" },
  };
  const pad2 = (n) => String(n).padStart(2, "0");
  const frameWord = (n) => (n % 10 === 1 && n % 100 !== 11 ? "кадр" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "кадра" : "кадров");
  const railNav = $("railnav");

  function railSync(slug) {
    const sc = SCENES[slug] || SCENES.home;
    $("hud-f").textContent = sc.f;
    $("hud-s").textContent = sc.s;
    $("hud-i").textContent = sc.i;
    const hud = $("hud");
    hud.classList.add("is-tick");
    setTimeout(() => hud.classList.remove("is-tick"), 450);
  }

  // таймкод + живая перфорация от скролла
  let perfT = 0, perfC = 0;
  (function perfLoop() {
    perfC += (perfT - perfC) * 0.14;
    railNav.style.setProperty("--perf-y", (-perfC % 22).toFixed(2) + "px");
    requestAnimationFrame(perfLoop);
  })();
  function syncTimecode() {
    const y = window.scrollY;
    perfT = y * 0.6;
    const fr = Math.round(y * 0.8);
    const ff = fr % 24;
    const sec = Math.floor(fr / 24);
    $("tc").innerHTML = `<i class="tc__h">${pad2(Math.floor(sec / 3600))}:</i>${pad2(Math.floor(sec / 60) % 60)}:${pad2(sec % 60)}:${pad2(ff)}`;
  }

  // превью-кадры у пунктов меню
  const peek = $("peek");
  let peekTimer = null;
  function pickThumbs(items, ks) {
    const L = items.length;
    return ks.map((k) => items[Math.min(L - 1, Math.floor(L * k))]).map((it) => it.thumb || it.src);
  }
  function peekInfo(view) {
    if (!data) return null;
    const g = data.galleries;
    const projs = data.projects.filter((p) => p.items.length && p.thumb);
    if (view === "home") {
      const t = pickThumbs(projs.map((p) => ({ thumb: p.thumb })), [0.05, 0.4, 0.75]);
      return { main: t[0], a: t[1], b: t[2], k: "Главная", t: `${projs.length} проектов` };
    }
    if (view === "about") {
      return { brand: true };
    }
    const gal = g[view];
    if (!gal) return null;
    const t = pickThumbs(gal.items, [0.1, 0.45, 0.8]);
    return {
      main: gal.cover || t[0], a: t[1], b: t[2],
      k: SCENES[view].name, t: `${gal.items.length} ${frameWord(gal.items.length)}`,
    };
  }
  function showPeek(a) {
    if (document.body.classList.contains("is-touch")) return;
    const info = peekInfo(a.dataset.view);
    if (!info) return;
    const brand = !!info.brand;
    peek.classList.toggle("is-brand", brand);
    const brandEl = $("peek-brand");
    if (brandEl) brandEl.hidden = !brand;
    if (!brand) {
      $("peek-main").src = "../" + info.main;
      $("peek-a").src = "../" + info.a;
      $("peek-b").src = "../" + info.b;
      $("peek-k").textContent = info.k;
      $("peek-t").textContent = info.t;
    }
    const r = a.getBoundingClientRect();
    const railRight = railNav.getBoundingClientRect().right;
    peek.classList.add("is-on");
    const pw = peek.offsetWidth || 280;
    const h = peek.offsetHeight || 180;
    peek.style.left = Math.max(12, Math.min(railRight + 14, window.innerWidth - pw - 12)) + "px";
    peek.style.top = Math.max(12, Math.min(window.innerHeight - h - 12, r.top - 12)) + "px";
  }
  function hidePeek() { clearTimeout(peekTimer); peek.classList.remove("is-on"); }
  document.querySelectorAll("#side-nav a").forEach((a) => {
    const on = () => {
      if (document.body.classList.contains("is-touch")) return;
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => showPeek(a), peek.classList.contains("is-on") ? 0 : 120);
    };
    a.addEventListener("mouseenter", on);
    a.addEventListener("focus", on);
    a.addEventListener("click", hidePeek);
  });
  railNav.addEventListener("mouseleave", hidePeek);
  railNav.addEventListener("focusout", hidePeek);

  function setActive(slug) {
    document.querySelectorAll("#side-nav [data-view]").forEach((a) => a.classList.toggle("is-active", a.dataset.view === slug));
    railSync(slug);
  }

  function setView(name) {
    if (name !== "home") clearInterval(heroTimer);
    viewHome.hidden = name !== "home";
    viewList.hidden = name !== "list";
    viewSections.hidden = name !== "sections";
    viewAbout.hidden = name !== "about";
    if (name === "home" || name === "about") layouts = [];
  }

  function showHome() {
    setView("home");
    setActive("home");
    restartHero();
    requestAnimationFrame(() => { updateShelfFocus(); updateRailBar(); });
  }

  function showList(kicker, name, items, link, editorial) {
    setView("list");
    list = items;
    $("list-kicker").textContent = kicker;
    $("list-title").textContent = name;
    $("list-count").textContent = String(items.length);
    const a = $("list-link");
    if (link) { a.href = link; a.hidden = false; } else a.hidden = true;
    jgrid.classList.toggle("jgrid--ed", !!editorial);
    layouts = [{
      el: jgrid,
      entries: items.map((it, i) => ({ it, i })),
      opts: {
        targets: editorial ? [520, 210, 360, 200, 450, 230] : [270],
        numbers: !!editorial,
        onOpen: (i) => { list = items; openLb(i); },
      },
    }];
    runLayouts();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---- За кадром: секции по фильмам ---- */
  let secObs = null;

  function showKino() {
    setView("sections");
    setActive("kino");
    const box = $("sections");
    const chips = $("sec-chips");
    box.innerHTML = "";
    chips.innerHTML = "";
    layouts = [];
    if (secObs) secObs.disconnect();
    const projs = data.projects.filter((p) => p.items.length);
    let total = 0;
    projs.forEach((p, idx) => {
      const items = projectItems(p);
      if (!items.length) return;
      total += items.length;
      const leadAt = items.findIndex((it) => it.w / it.h > 1.3);
      const sec = document.createElement("section");
      sec.className = "sec";
      sec.id = "sec-" + idx;
      const n = items.length;
      const ending = n % 10 === 1 && n % 100 !== 11 ? "кадр" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "кадра" : "кадров";
      sec.innerHTML =
        `<header class="sec__head">` +
        (p.year ? `<span class="sec__year" aria-hidden="true">${esc(p.year)}</span>` : "") +
        `<div class="sec__meta"><p class="sec__k">${p.year ? "Проект · " + esc(p.year) : "Подборка"} · ${n} ${ending}</p>` +
        `<h2 class="sec__t">${esc(p.film)}</h2>` +
        (p.link ? `<a class="sec__link" href="${esc(p.link)}" target="_blank" rel="noopener">О фильме ↗</a>` : "") +
        `</div></header>`;
      if (leadAt >= 0) {
        const it = items[leadAt];
        const lead = document.createElement("button");
        lead.type = "button";
        lead.className = "sec__lead";
        lead.style.setProperty("--ar", `${it.w} / ${it.h}`);
        lead.innerHTML = `<img src="../${esc(it.src)}" alt="${esc(it.film || "")}" loading="lazy" />`;
        lead.addEventListener("click", () => { list = items; openLb(leadAt); });
        sec.append(lead);
      }
      const grid = document.createElement("div");
      grid.className = "sec__grid";
      sec.append(grid);
      box.append(sec);
      const entries = items.map((it, i) => ({ it, i })).filter((e) => e.i !== leadAt);
      if (entries.length) {
        layouts.push({
          el: grid, entries,
          opts: { targets: [300, 220, 260], onOpen: (i) => { list = items; openLb(i); } },
        });
      }
      const chip = document.createElement("button");
      chip.type = "button";
      chip.dataset.sec = sec.id;
      chip.innerHTML = `<b>${esc(p.year || "★")}</b>${esc(title(p.film))}`;
      chip.addEventListener("click", () => sec.scrollIntoView({ behavior: "smooth", block: "start" }));
      chips.append(chip);
    });
    $("sec-count").textContent = String(total);
    $("sec-films").textContent = String(projs.length);
    window.scrollTo({ top: 0 });
    runLayouts();
    secObs = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        chips.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.sec === e.target.id));
        const on = chips.querySelector("button.is-on");
        if (on) chips.scrollTo({ left: on.offsetLeft - 80, behavior: "smooth" });
      });
    }, { rootMargin: "-25% 0px -65% 0px" });
    box.querySelectorAll(".sec").forEach((s) => secObs.observe(s));
  }

  /* ---- Обо мне: журнал ---- */
  const ABOUT_FILMS = [
    ["2011", "Право на правду", "http://www.kino-teatr.ru/kino/movie/ros/95867/annot"],
    ["2012", "Подстава", "http://www.kino-teatr.ru/kino/movie/ros/98748/annot"],
    ["2012", "Личная жизнь следователя Савельева", "http://www.kino-teatr.ru/kino/movie/post/95846/series/"],
    ["2013", "Операция «Кукловод»", "http://www.kino-teatr.ru/kino/movie/ros/102235/annot"],
    ["2014", "Дед Мазаев и Зайцевы", "http://www.kino-teatr.ru/kino/movie/ros/ser/111154/annot"],
    ["2015", "Другой майор Соколов", "http://www.kino-teatr.ru/kino/movie/ros/108137/annot"],
    ["2015", "Аргентина", "http://www.kino-teatr.ru/kino/movie/ros/ser/112645/annot"],
    ["2016", "Опекун", "http://www.kino-teatr.ru/kino/movie/ros/116287/titr"],
    ["2017", "Цена молчания", "https://www.kino-teatr.ru/kino/movie/ros/127309/annot/"],
    ["2017", "Незнакомка в зеркале", "https://www.kino-teatr.ru/kino/movie/ros/127659/annot/"],
    ["2018", "Операция валькирия сериал", "https://www.kino-teatr.ru/kino/movie/ros/130013/annot/"],
    ["2019", "Старая гвардия", "https://www.kino-teatr.ru/kino/movie/ros/133301/annot/"],
    ["2019", "Убийства по пятницам-2", "https://www.kino-teatr.ru/kino/movie/ros/135284/annot/"],
    ["2020", "Актеры затонувшего театра фильм", "https://www.kino-teatr.ru/kino/movie/ros/143801/titr/"],
    ["2020", "Объявлен мёртвым", "https://www.kino-teatr.ru/kino/movie/ros/ser/142455/annot/"],
    ["2020", "Кто поймал букет невесты", "https://www.kino-teatr.ru/kino/movie/ros/143459/annot/"],
    ["2020", "Я знаю твои секреты-3. Хамелеон", "https://www.kino-teatr.ru/kino/movie/ros/141577/annot/"],
    ["2020", "Я знаю твои секреты-4. Римский палач", "https://www.kino-teatr.ru/kino/movie/ros/142405/annot/"],
    ["2021", "Я знаю твои секреты-5. Гладиатор", "https://www.kino-teatr.ru/kino/movie/ros/148286/annot/"],
    ["2021", "Я знаю твои секреты-6. Автоледи", "https://www.kino-teatr.ru/kino/movie/ros/148026/annot/"],
    ["2022", "Я знаю твои секреты-7. Дыхание смерти", "https://www.kino-teatr.ru/kino/movie/ros/153826/annot/"],
    ["2022", "Я знаю твои секреты-8. Белый рыцарь", "https://www.kino-teatr.ru/kino/movie/ros/159051/annot/"],
    ["2022", "Я знаю твои секреты-9. Галатея", "https://www.kino-teatr.ru/kino/movie/ros/159504/annot/"],
    ["2023", "Я знаю твои секреты-10. Ребус для Нины", "https://www.kino-teatr.ru/kino/movie/ros/160887/annot/"],
    ["2022", "Тихие воды", "https://www.kino-teatr.ru/kino/movie/ros/151934/annot/"],
    ["2022", "Расправляя крылья фильм", "https://www.kino-teatr.ru/kino/movie/ros/149576/annot/"],
    ["2022", "Пианистка", "https://www.kino-teatr.ru/kino/movie/ros/150883/annot/"],
    ["2023", "Эффект домино", "https://www.kino-teatr.ru/kino/movie/ros/157554/annot/"],
  ];
  let aboutBuilt = false;

  function showAbout() {
    setView("about");
    setActive("about");
    if (!aboutBuilt) {
      aboutBuilt = true;
      const ol = $("about-films");
      ABOUT_FILMS.forEach(([y, t, url]) => {
        const li = document.createElement("li");
        li.innerHTML = `<a href="${esc(url)}" target="_blank" rel="noopener"><em>${esc(y)}</em><b>${esc(t)}</b></a>`;
        ol.append(li);
      });
      const track = $("about-strip-track");
      const thumbs = data.projects.filter((p) => p.items.length && p.thumb).map((p) => p.thumb);
      const html = thumbs.map((s) => `<img src="../${esc(s)}" alt="" loading="lazy" />`).join("");
      track.innerHTML = html + html;
    }
    window.scrollTo({ top: 0 });
  }
  function go(route) {
    withVT(() => {
      if (location.hash.slice(1) !== route) location.hash = route;
      else render(route);
    });
  }
  function render(route) {
    if (!data) return;
    route = route || "home";
    if (route === "home") return showHome();
    if (route.startsWith("p/")) {
      const p = data.projects[Number(route.slice(2))];
      if (!p) return showHome();
      setActive("kino");
      return showList(p.year ? "Проект · " + p.year : "Проект", p.film, projectItems(p), p.link);
    }
    if (route === "kino") return showKino();
    if (route === "about") return showAbout();
    const g = data.galleries[route];
    if (!g) return showHome();
    setActive(route);
    showList("Раздел", TITLES[route], g.items, "", true);
  }
  window.addEventListener("hashchange", () => render(location.hash.slice(1)));

  const lb = $("lb");
  const lbImg = $("lb-img");
  function paint() {
    const it = list[lbIndex];
    if (!it) return;
    lbImg.src = "../" + it.src;
    lbImg.alt = it.film || it.title || "";
    let cap = "";
    if (it.film) cap += `<b>${esc(title(it.film))}</b>` + (it.year ? `<em>·</em>${esc(it.year)}` : "");
    if (it.who) cap += (cap ? `<em>·</em>` : "") + esc(it.who);
    $("lb-cap").innerHTML = cap;
    $("lb-count").textContent = lbIndex + 1 + " / " + list.length;
  }
  function openLb(i) { lbIndex = i; paint(); lb.classList.add("is-open"); lb.setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden"; }
  function closeLb() { lb.classList.remove("is-open"); lb.setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; }
  function step(d) { lbIndex = (lbIndex + d + list.length) % list.length; paint(); }
  $("lb-close").onclick = closeLb;
  $("lb-prev").onclick = () => step(-1);
  $("lb-next").onclick = () => step(1);
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  window.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  $("side-nav").addEventListener("click", (e) => {
    const a = e.target.closest("[data-view]");
    if (!a) return;
    e.preventDefault();
    $("railnav").classList.remove("is-open");
    go(a.dataset.view);
  });
  document.querySelector(".railnav__brand").addEventListener("click", (e) => { e.preventDefault(); go("home"); });
  $("burger").onclick = () => $("railnav").classList.toggle("is-open");
  $("back").onclick = () => history.length > 1 ? history.back() : go("home");
  $("hero-open").onclick = () => openProject(data.projects.indexOf(heroSlides[heroIdx]), true);
  $("hero-prev").onclick = () => { showHero(heroIdx - 1); restartHero(); };
  $("hero-next").onclick = () => { showHero(heroIdx + 1); restartHero(); };
  $("projects-jump").onclick = () => {
    $("projects-block").scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const meter = $("scroll-meter");
  const totop = $("totop");
  function syncScrollUi() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    meter.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0).toFixed(1) + "%";
    totop.classList.toggle("is-on", window.scrollY > 420);
    syncTimecode();
  }
  window.addEventListener("scroll", syncScrollUi, { passive: true });
  totop.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  syncScrollUi();

  fetch("../assets/site/data.json?v=preview6c")
    .then((r) => r.json())
    .then((j) => {
      data = j;
      buildHero();
      buildRail();
      buildDuo();
      render(location.hash.slice(1) || "home");
    })
    .catch((e) => { $("stage").innerHTML = `<p style="padding:2rem">data.json: ${e}</p>`; });
})();
