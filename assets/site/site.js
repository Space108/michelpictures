(() => {
  const $ = (id) => document.getElementById(id);
  const TITLES = { kino: "За кадром", fotosessii: "Фотосессии", reportage: "Репортаж" };
  let data = null;
  let list = []; // текущий набор кадров для lightbox
  let lbIndex = 0;
  let heroIdx = 0;
  let heroTimer = null;
  let heroSlides = [];

  const viewHome = $("view-home");
  const viewList = $("view-list");
  const jgrid = $("jgrid");

  /* ---------- helpers ---------- */
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const title = (s) => (s || "").toLowerCase().replace(/(^|[\s.«"(-])([а-яёa-z])/g, (m, a, b) => a + b.toUpperCase());

  /* ---------- hero ---------- */
  // «Объявлен мёртвым» / «Старая гвардия» — убраны по фидбеку;
  // «Зелёный фургон» в слайдере даже с 2 кадрами; «Право на правду» — в приоритете.
  const HERO_SKIP = new Set(["ОБЪЯВЛЕН МЁРТВЫМ", "СТАРАЯ ГВАРДИЯ. ОГНЕННЫЙ СЛЕД"]);
  const HERO_FIRST = ["ПРАВО НА ПРАВДУ", "ЗЕЛЁНЫЙ ФУРГОН. СОВСЕМ ДРУГАЯ ИСТОРИЯ"];

  function buildHero() {
    const byFilm = new Map(data.projects.map((p) => [p.film, p]));
    const first = HERO_FIRST.map((f) => byFilm.get(f)).filter((p) => p && p.items.length && p.year);
    const rest = data.projects.filter(
      (p) => p.year && p.items.length >= 3 && !HERO_SKIP.has(p.film) && !HERO_FIRST.includes(p.film)
    );
    const projs = [...first, ...rest].slice(0, 8);
    const box = $("hero-slides");
    const dots = $("hero-dots");
    box.innerHTML = "";
    dots.innerHTML = "";
    heroSlides = projs;
    projs.forEach((p, i) => {
      const img = document.createElement("img");
      img.src = p.cover;
      img.alt = p.film;
      img.loading = i === 0 ? "eager" : "lazy";
      box.append(img);
      const d = document.createElement("button");
      d.type = "button";
      d.setAttribute("aria-label", "Слайд " + (i + 1));
      d.addEventListener("click", () => { showHero(i); restartHero(); });
      dots.append(d);
    });
    showHero(0);
    restartHero();
  }

  function showHero(i) {
    heroIdx = (i + heroSlides.length) % heroSlides.length;
    const imgs = $("hero-slides").children;
    const dots = $("hero-dots").children;
    for (let k = 0; k < imgs.length; k++) {
      imgs[k].classList.toggle("is-on", k === heroIdx);
      dots[k].classList.toggle("is-on", k === heroIdx);
    }
    const p = heroSlides[heroIdx];
    $("hero-year").textContent = p.year;
    $("hero-title").textContent = p.film;
  }

  function restartHero() {
    clearInterval(heroTimer);
    heroTimer = setInterval(() => showHero(heroIdx + 1), 6000);
  }

  /* ---------- rail / duo (карусель по кругу) ---------- */
  let railSetW = 0;
  let railBusy = false;
  let suppressCardClick = false;

  function projectItems(p) {
    const bySrc = new Map(data.galleries.kino.items.map((x) => [x.src, x]));
    return p.items.map((s) => bySrc.get(s)).filter(Boolean);
  }

  function openProject(pi, withLb) {
    const p = data.projects[Number(pi)];
    if (!p) return;
    const route = "p/" + pi;
    // hashchange бывает async — сразу render + lightbox
    if (location.hash.slice(1) !== route) location.hash = route;
    render(route);
    if (withLb) {
      const items = projectItems(p);
      if (items.length) {
        list = items;
        openLb(0);
      }
    }
  }

  function makePcard(p) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pcard";
    b.dataset.pi = String(data.projects.indexOf(p));
    const n = p.items.length;
    const ending = n % 10 === 1 && n % 100 !== 11 ? "кадр" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "кадра" : "кадров";
    b.innerHTML =
      `<img src="${esc(p.thumb)}" alt="" loading="lazy" />` +
      `<span class="pcard__t"><span class="pcard__y">${esc(p.year || "")}</span>` +
      `<span class="pcard__n">${esc(p.film)}</span><span class="pcard__c">${n} ${ending}</span></span>`;
    b.addEventListener("click", () => {
      if (suppressCardClick) { suppressCardClick = false; return; }
      openProject(b.dataset.pi, true);
    });
    return b;
  }

  function measureRailSet() {
    const rail = $("rail");
    const cards = rail.querySelectorAll(".pcard");
    if (cards.length < 2) return 0;
    // ширина одного набора = offset от 0-го копии 2-го набора
    const n = data.projects.filter((p) => p.items.length).length;
    if (!n) return 0;
    return cards[n].offsetLeft - cards[0].offsetLeft;
  }

  function snapRailLoop() {
    const rail = $("rail");
    if (!railSetW) return;
    if (rail.scrollLeft < railSetW * 0.5) {
      rail.scrollLeft += railSetW;
    } else if (rail.scrollLeft > railSetW * 1.5) {
      rail.scrollLeft -= railSetW;
    }
  }

  function railStep(dir) {
    const rail = $("rail");
    const card = rail.querySelector(".pcard");
    if (!card) return;
    const step = card.getBoundingClientRect().width + 16;
    railBusy = true;
    rail.scrollBy({ left: dir * step, behavior: "smooth" });
    setTimeout(() => { snapRailLoop(); railBusy = false; }, 420);
  }

  function buildRail() {
    const rail = $("rail");
    rail.innerHTML = "";
    const projs = data.projects.filter((p) => p.items.length);
    $("proj-count").textContent = String(projs.length);
    // три копии подряд → крутим бесконечно
    for (let copy = 0; copy < 3; copy++) {
      projs.forEach((p) => rail.append(makePcard(p)));
    }
    requestAnimationFrame(() => {
      railSetW = measureRailSet();
      if (railSetW) rail.scrollLeft = railSetW;
    });
  }

  function buildDuo() {
    const duo = $("duo");
    duo.innerHTML = "";
    ["fotosessii", "reportage"].forEach((slug) => {
      const g = data.galleries[slug];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dcard";
      b.innerHTML = `<img src="${esc(g.items[0].src)}" alt="" loading="lazy" /><span>${TITLES[slug]}<small>${g.count} кадров</small></span>`;
      b.addEventListener("click", () => go(slug));
      duo.append(b);
    });
  }

  /* ---------- justified grid ---------- */
  function layoutJustified() {
    const items = list;
    const cs = getComputedStyle(jgrid);
    const W = Math.floor(jgrid.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    if (!items.length || W < 100) return;
    const gap = W < 600 ? 6 : 10;
    const target = W < 600 ? 150 : W < 1100 ? 220 : 270;
    jgrid.innerHTML = "";
    let row = [];
    let sum = 0;
    const flush = (last) => {
      if (!row.length) return;
      const gaps = gap * (row.length - 1);
      let h = (W - gaps) / sum;
      if (last && h > target * 1.35) h = target;
      const el = document.createElement("div");
      el.className = "jrow";
      row.forEach(({ it, i, r }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "jitem";
        b.style.width = Math.floor(h * r) + "px";
        b.style.height = Math.floor(h) + "px";
        b.setAttribute("aria-label", it.film || it.title || "Фото " + (i + 1));
        const img = document.createElement("img");
        img.src = it.thumb;
        img.alt = it.film || it.title || "";
        img.loading = i < 12 ? "eager" : "lazy";
        img.decoding = "async";
        b.append(img);
        b.addEventListener("click", () => openLb(i));
        el.append(b);
        io.observe(b);
        setTimeout(() => b.classList.add("is-in"), 1200 + (i % 20) * 30);
      });
      jgrid.append(el);
      row = [];
      sum = 0;
    };
    items.forEach((it, i) => {
      const r = Math.max(0.3, it.w / it.h);
      row.push({ it, i, r });
      sum += r;
      if (sum * target + gap * (row.length - 1) >= W) flush(false);
    });
    flush(true);
  }

  const io = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
    { rootMargin: "0px 0px -4% 0px" }
  );

  // ширина меняется и от окна, и от появления скроллбара — следим за самим контейнером
  let rz;
  let lastW = 0;
  new ResizeObserver(() => {
    if (viewList.hidden) return;
    const w = jgrid.clientWidth;
    if (w === lastW) return;
    lastW = w;
    clearTimeout(rz);
    rz = setTimeout(layoutJustified, 80);
  }).observe(jgrid);

  /* ---------- views ---------- */
  function setActive(slug) {
    document.querySelectorAll("#side-nav [data-view]").forEach((a) => a.classList.toggle("is-active", a.dataset.view === slug));
  }

  function showHome() {
    viewList.hidden = true;
    viewHome.hidden = false;
    setActive("home");
    restartHero();
    requestAnimationFrame(() => {
      railSetW = measureRailSet();
      const rail = $("rail");
      if (railSetW && (rail.scrollLeft < railSetW * 0.4 || rail.scrollLeft > railSetW * 1.6)) {
        rail.scrollLeft = railSetW;
      }
    });
  }

  function showList(kicker, name, items, link) {
    clearInterval(heroTimer);
    viewHome.hidden = true;
    viewList.hidden = false;
    list = items;
    $("list-kicker").textContent = kicker;
    $("list-title").textContent = name;
    $("list-count").textContent = String(items.length);
    const a = $("list-link");
    if (link) { a.href = link; a.hidden = false; } else a.hidden = true;
    layoutJustified();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function go(route) {
    if (location.hash.slice(1) !== route) location.hash = route;
    else render(route);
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
    const g = data.galleries[route];
    if (!g) return showHome();
    setActive(route);
    let items = g.items;
    if (route === "kino") {
      const by = new Map(g.items.map((x) => [x.src, x]));
      items = [];
      data.projects.forEach((p) => p.items.forEach((s) => by.get(s) && items.push(by.get(s))));
    }
    showList("Раздел", TITLES[route], items, "");
  }

  window.addEventListener("hashchange", () => render(location.hash.slice(1)));

  /* ---------- lightbox ---------- */
  const lb = $("lb");
  const lbImg = $("lb-img");
  function paint() {
    const it = list[lbIndex];
    if (!it) return;
    lbImg.src = it.src;
    lbImg.alt = it.film || it.title || "";
    let cap = "";
    if (it.film) cap += `<b>${esc(title(it.film))}</b>` + (it.year ? `<em>·</em>${esc(it.year)}` : "");
    if (it.who) cap += (cap ? `<em>·</em>` : "") + esc(it.who);
    if (it.link) cap += `<a href="${esc(it.link)}" target="_blank" rel="noopener">О фильме ↗</a>`;
    $("lb-cap").innerHTML = cap;
    $("lb-count").textContent = lbIndex + 1 + " / " + list.length;
    const n = list[(lbIndex + 1) % list.length];
    if (n) new Image().src = n.src;
  }
  function openLb(i) { lbIndex = i; paint(); lb.classList.add("is-open"); document.body.style.overflow = "hidden"; }
  function closeLb() { lb.classList.remove("is-open"); document.body.style.overflow = ""; }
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
  let sx = 0;
  lb.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  });

  /* ---------- nav ---------- */
  $("side-nav").addEventListener("click", (e) => {
    const a = e.target.closest("[data-view]");
    if (!a) return;
    e.preventDefault();
    $("side-nav").classList.remove("is-open");
    go(a.dataset.view);
  });
  document.querySelector(".side__logo").addEventListener("click", (e) => { e.preventDefault(); go("home"); });
  $("burger").onclick = () => $("side-nav").classList.toggle("is-open");
  $("back").onclick = () => history.length > 1 ? history.back() : go("home");
  $("hero-open").onclick = () => {
    const p = heroSlides[heroIdx];
    openProject(data.projects.indexOf(p), true);
  };
  $("hero-prev").onclick = () => { showHero(heroIdx - 1); restartHero(); };
  $("hero-next").onclick = () => { showHero(heroIdx + 1); restartHero(); };
  $("projects-open").onclick = () => go("kino");
  $("rail-prev").onclick = () => railStep(-1);
  $("rail-next").onclick = () => railStep(1);

  const railEl = $("rail");
  const railWrap = document.querySelector(".rail-wrap");
  railEl.addEventListener("scroll", () => {
    if (railBusy || !railSetW) return;
    snapRailLoop();
  }, { passive: true });

  // колесо мыши над лентой → горизонтальная карусель (по карточке)
  let wheelLock = 0;
  const onRailWheel = (e) => {
    if (viewHome.hidden) return;
    const dy = e.deltaY;
    const dx = e.deltaX;
    if (Math.abs(dy) < 1 && Math.abs(dx) < 1) return;
    e.preventDefault();
    e.stopPropagation();
    let delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    if (e.deltaMode === 1) delta *= 40;
    if (e.deltaMode === 2) delta *= railEl.clientWidth;
    const now = Date.now();
    if (now - wheelLock < 260) return;
    wheelLock = now;
    railStep(delta > 0 ? 1 : -1);
  };
  railWrap.addEventListener("wheel", onRailWheel, { passive: false });
  railEl.addEventListener("wheel", onRailWheel, { passive: false });

  // drag ленты с порогом — клик по карточке не глотается
  let railDragX = 0;
  let railDragLeft = 0;
  let railDragging = false;
  let railMoved = false;
  const DRAG_THRESHOLD = 8;
  railEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest && e.target.closest(".rail-nav")) return;
    railDragging = true;
    railMoved = false;
    railDragX = e.clientX;
    railDragLeft = railEl.scrollLeft;
  });
  railEl.addEventListener("pointermove", (e) => {
    if (!railDragging) return;
    const dx = e.clientX - railDragX;
    if (!railMoved && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!railMoved) {
      railMoved = true;
      try { railEl.setPointerCapture(e.pointerId); } catch (_) {}
    }
    railEl.scrollLeft = railDragLeft - dx;
  });
  const endDrag = () => {
    if (!railDragging) return;
    suppressCardClick = railMoved;
    railDragging = false;
    if (railMoved) snapRailLoop();
  };
  railEl.addEventListener("pointerup", endDrag);
  railEl.addEventListener("pointercancel", endDrag);

  const dataUrl = (() => {
    const scriptSrc = document.currentScript && document.currentScript.src;
    if (!scriptSrc) return "assets/site/data.json";
    const u = new URL("data.json", scriptSrc);
    const v = new URL(scriptSrc).searchParams.get("v");
    if (v) u.searchParams.set("v", v);
    return u.href;
  })();

  fetch(dataUrl)
    .then((r) => r.json())
    .then((j) => {
      data = j;
      buildHero();
      buildRail();
      buildDuo();
      render(location.hash.slice(1) || "home");
    })
    .catch((e) => { document.getElementById("stage").innerHTML = `<p style="padding:2rem">data.json: ${e}</p>`; });
})();
