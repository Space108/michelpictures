(() => {
  const $ = (id) => document.getElementById(id);
  const TITLES = { kino: "За кадром", fotosessii: "Фотосессии", reportage: "Репортаж" };
  let data = null;
  let route = "kino";
  let list = [];
  let idx = 0;
  let mode = "show"; // show | grid
  let autoTimer = null;
  let barTimer = null;
  let wheelLock = 0;

  const show = $("show");
  const gridview = $("gridview");
  const jgrid = $("jgrid");
  const imgEl = $("show-img");
  const credits = $("credits");

  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nice = (s) => (s || "").toLowerCase().replace(/(^|[\s.«"(-])([а-яёa-z])/g, (m, a, b) => a + b.toUpperCase());

  /* ---------- list for route ---------- */
  function buildList(r) {
    const g = data.galleries[r];
    if (!g) return [];
    if (r !== "kino") return g.items.slice();
    // кино — по проектам (год), чтобы титры шли подряд
    const by = new Map(g.items.map((x) => [x.src, x]));
    const out = [];
    data.projects.forEach((p) => p.items.forEach((s) => by.get(s) && out.push(by.get(s))));
    return out;
  }

  /* ---------- show ---------- */
  function paint(i, instant) {
    idx = (i + list.length) % list.length;
    const it = list[idx];
    if (!it) return;
    imgEl.classList.remove("is-on");
    credits.classList.add("is-out");
    const delay = instant ? 0 : 160;
    setTimeout(() => {
      const pre = new Image();
      pre.onload = pre.onerror = () => {
        imgEl.src = it.src;
        imgEl.alt = it.film || it.title || "";
        $("show-bg").style.backgroundImage = `url("${it.thumb || it.src}")`;
        requestAnimationFrame(() => imgEl.classList.add("is-on"));
        $("c-year").textContent = it.year || (route === "kino" ? "" : TITLES[route].toUpperCase());
        $("c-title").textContent = it.film ? nice(it.film) : route === "kino" ? "" : "";
        $("c-who").textContent = it.who || "";
        const a = $("c-link");
        if (it.link) { a.href = it.link; a.hidden = false; } else a.hidden = true;
        credits.classList.remove("is-out");
      };
      pre.src = it.src;
    }, delay);
    $("cnt-now").textContent = String(idx + 1);
    $("cnt-all").textContent = String(list.length);
    $("bar-fill").style.width = ((idx + 1) / list.length) * 100 + "%";
    const nx = list[(idx + 1) % list.length];
    if (nx) new Image().src = nx.src;
  }

  const step = (d) => { paint(idx + d); if (autoTimer) startAuto(); };

  function startAuto() {
    clearInterval(autoTimer);
    autoTimer = setInterval(() => paint(idx + 1), 4500);
    $("play-btn").classList.add("is-on");
    $("play-btn").textContent = "❚❚ Пауза";
  }
  function stopAuto() {
    clearInterval(autoTimer);
    autoTimer = null;
    $("play-btn").classList.remove("is-on");
    $("play-btn").textContent = "▶ Автопоказ";
  }

  /* ---------- grid ---------- */
  const io = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
    { rootMargin: "0px 0px -4% 0px" }
  );

  function layoutGrid() {
    const cs = getComputedStyle(jgrid);
    const W = Math.floor(jgrid.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    if (!list.length || W < 100) return;
    const gap = W < 600 ? 5 : 8;
    const target = W < 600 ? 150 : W < 1100 ? 220 : 270;
    jgrid.innerHTML = "";
    let row = [];
    let sum = 0;
    const flush = (last) => {
      if (!row.length) return;
      let h = (W - gap * (row.length - 1)) / sum;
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
        b.addEventListener("click", () => { idx = i; setMode("show", true); });
        el.append(b);
        io.observe(b);
        setTimeout(() => b.classList.add("is-in"), 1200 + (i % 20) * 30);
      });
      jgrid.append(el);
      row = [];
      sum = 0;
    };
    list.forEach((it, i) => {
      const r = Math.max(0.3, it.w / it.h);
      row.push({ it, i, r });
      sum += r;
      if (sum * target + gap * (row.length - 1) >= W) flush(false);
    });
    flush(true);
  }

  let rz, lastW = 0;
  new ResizeObserver(() => {
    if (mode !== "grid") return;
    const w = jgrid.clientWidth;
    if (w === lastW) return;
    lastW = w;
    clearTimeout(rz);
    rz = setTimeout(layoutGrid, 80);
  }).observe(jgrid);

  /* ---------- mode / route ---------- */
  function setMode(m, instant) {
    mode = m;
    const grid = m === "grid";
    document.body.classList.toggle("mode-grid", grid);
    show.hidden = grid;
    gridview.hidden = !grid;
    const b = $("mode-btn");
    b.textContent = grid ? "▢ Показ" : "▦ Сетка";
    b.setAttribute("aria-pressed", String(grid));
    if (grid) {
      stopAuto();
      $("g-title").textContent = TITLES[route];
      $("g-count").textContent = String(list.length);
      lastW = 0;
      layoutGrid();
      window.scrollTo(0, 0);
    } else {
      paint(idx, instant);
    }
  }

  function setRoute(r) {
    route = data.galleries[r] ? r : "kino";
    list = buildList(route);
    idx = 0;
    document.querySelectorAll("#menu [data-route]").forEach((a) => a.classList.toggle("is-active", a.dataset.route === route));
    $("menu").classList.remove("is-open");
    setMode(mode, true);
  }

  /* ---------- events ---------- */
  $("mode-btn").onclick = () => setMode(mode === "show" ? "grid" : "show", true);
  $("s-prev").onclick = () => step(-1);
  $("s-next").onclick = () => step(1);
  $("play-btn").onclick = () => (autoTimer ? stopAuto() : startAuto());
  $("burger").onclick = () => $("menu").classList.toggle("is-open");
  window.addEventListener("hashchange", () => setRoute(location.hash.slice(1)));
  document.querySelectorAll("[data-route]").forEach((a) => a.addEventListener("click", () => { mode === "grid" && setMode("show", true); }));

  window.addEventListener("keydown", (e) => {
    if (mode !== "show") { if (e.key === "Escape") setMode("show", true); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowDown") step(1);
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") step(-1);
    if (e.key === " ") { e.preventDefault(); autoTimer ? stopAuto() : startAuto(); }
    if (e.key === "g" || e.key === "Escape") setMode("grid", true);
  });
  show.addEventListener("wheel", (e) => {
    if (mode !== "show") return;
    const now = Date.now();
    if (now - wheelLock < 650 || Math.abs(e.deltaY) < 12) return;
    wheelLock = now;
    step(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  let sx = 0, sy = 0;
  show.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  show.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });

  fetch("./data.json")
    .then((r) => r.json())
    .then((j) => { data = j; setRoute(location.hash.slice(1) || "kino"); })
    .catch((e) => { document.body.innerHTML = `<p style="padding:2rem;color:#fff">data.json: ${e}</p>`; });
})();
