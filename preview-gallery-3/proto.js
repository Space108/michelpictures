(() => {
  const grid = document.getElementById("grid");
  const sideNav = document.getElementById("side-nav");
  const countEl = document.getElementById("count");
  const titleEl = document.getElementById("section-title");
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");

  const TITLES = {
    fotosessii: "Фотосессии",
    reportage: "Репортаж",
    kino: "За кадром",
  };

  let data = null;
  let current = [];
  let index = 0;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        const delay = Number(el.dataset.delay || 0);
        window.setTimeout(() => el.classList.add("is-in"), delay);
        observer.unobserve(el);
      }
    },
    { rootMargin: "0px 0px -5% 0px", threshold: 0.05 }
  );

  function setActive(slug) {
    for (const a of sideNav.querySelectorAll("[data-slug]")) {
      a.classList.toggle("is-active", a.dataset.slug === slug);
    }
  }

  function render(slug) {
    const gal = data.galleries[slug];
    if (!gal) return;
    current = gal.items.filter((x) => x.local !== false);
    countEl.textContent = String(current.length);
    titleEl.textContent = TITLES[slug] || slug;
    setActive(slug);
    grid.innerHTML = "";

    current.forEach((item, i) => {
      const card = document.createElement("article");
      card.className = "card";
      card.dataset.delay = String((i % 9) * 40);
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", item.title || `Фото ${i + 1}`);

      const frame = document.createElement("div");
      frame.className = "card__frame";

      const img = document.createElement("img");
      img.loading = i < 6 ? "eager" : "lazy";
      img.decoding = "async";
      img.alt = item.title || "";
      img.src = item.thumb || item.src;

      const edge = document.createElement("div");
      edge.className = "card__edge";

      frame.append(img);
      card.append(frame, edge);
      grid.append(card);
      observer.observe(card);

      // fallback: если observer не сработал — всё равно показать
      window.setTimeout(() => card.classList.add("is-in"), 900 + i * 20);

      const open = () => openLb(i);
      card.addEventListener("click", open);
      card.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          open();
        }
      });
    });
  }

  function openLb(i) {
    index = i;
    const item = current[index];
    if (!item) return;
    lbImg.src = item.src;
    lbImg.alt = item.title || "";
    lb.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function closeLb() {
    lb.classList.remove("is-open");
    document.body.style.overflow = "";
    lbImg.removeAttribute("src");
  }

  function step(delta) {
    if (!current.length) return;
    index = (index + delta + current.length) % current.length;
    const item = current[index];
    lbImg.src = item.src;
    lbImg.alt = item.title || "";
  }

  sideNav.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-slug]");
    if (!a) return;
    ev.preventDefault();
    render(a.dataset.slug);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("lb-close").addEventListener("click", closeLb);
  document.getElementById("lb-prev").addEventListener("click", () => step(-1));
  document.getElementById("lb-next").addEventListener("click", () => step(1));
  lb.addEventListener("click", (ev) => {
    if (ev.target === lb) closeLb();
  });
  window.addEventListener("keydown", (ev) => {
    if (!lb.classList.contains("is-open")) return;
    if (ev.key === "Escape") closeLb();
    if (ev.key === "ArrowLeft") step(-1);
    if (ev.key === "ArrowRight") step(1);
  });

  fetch("./galleries.json")
    .then((r) => r.json())
    .then((json) => {
      data = json;
      render("fotosessii");
    })
    .catch((err) => {
      grid.innerHTML = `<p style="color:#ccc">Не загрузился galleries.json: ${err}</p>`;
    });
})();
