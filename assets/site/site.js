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
  function buildHero() {
    const projs = data.projects.filter((p) => p.items.length >= 3 && p.year).slice(0, 8);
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

  /* ---------- rail / duo ---------- */
  function buildRail() {
    const rail = $("rail");
    rail.innerHTML = "";
    const projs = data.projects.filter((p) => p.items.length);
    $("proj-count").textContent = String(projs.length);
    projs.forEach((p, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pcard";
      b.innerHTML =
        `<img src="${esc(p.thumb)}" alt="" loading="lazy" />` +
        `<span class="pcard__t"><span class="pcard__y">${esc(p.year || "")}</span>` +
        `<span class="pcard__n">${esc(p.film)}</span><span class="pcard__c">${p.items.length} кадров</span></span>`;
      b.addEventListener("click", () => go("p/" + data.projects.indexOf(p)));
      rail.append(b);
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
      const byThumb = new Map(data.galleries.kino.items.map((x) => [x.src, x]));
      const items = p.items.map((s) => byThumb.get(s)).filter(Boolean);
      setActive("kino");
      return showList(p.year ? "Проект · " + p.year : "Проект", p.film, items, p.link);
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
    go(a.dataset.view === "home" ? "home" : a.dataset.view === "kino" ? "home" : a.dataset.view);
    if (a.dataset.view === "kino") setTimeout(() => $("rail").scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  });
  document.querySelector(".side__logo").addEventListener("click", (e) => { e.preventDefault(); go("home"); });
  $("burger").onclick = () => $("side-nav").classList.toggle("is-open");
  $("back").onclick = () => history.length > 1 ? history.back() : go("home");
  $("hero-open").onclick = () => { const p = heroSlides[heroIdx]; go("p/" + data.projects.indexOf(p)); };
  $("hero-prev").onclick = () => { showHero(heroIdx - 1); restartHero(); };
  $("hero-next").onclick = () => { showHero(heroIdx + 1); restartHero(); };

  const dataUrl = document.currentScript && document.currentScript.src
    ? new URL("data.json", document.currentScript.src).href
    : "assets/site/data.json";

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
