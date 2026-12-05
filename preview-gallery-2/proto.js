(() => {
  const grid = document.getElementById("grid");
  const tabs = document.getElementById("tabs");
  const countEl = document.getElementById("count");
  const sectionLabel = document.getElementById("section-label");
  const room = document.getElementById("room");
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const sideNav = document.getElementById("side-nav");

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
    { rootMargin: "0px 0px -10% 0px", threshold: 0.08 }
  );

  function setActiveTab(slug) {
    for (const btn of tabs.querySelectorAll(".tab")) {
      btn.classList.toggle("is-active", btn.dataset.slug === slug);
    }
    if (sideNav) {
      for (const a of sideNav.querySelectorAll("[data-slug]")) {
        a.classList.toggle("is-active", a.dataset.slug === slug);
      }
    }
  }

  function render(slug) {
    const gal = data.galleries[slug];
    if (!gal) return;
    current = gal.items.filter((x) => x.local !== false);
    countEl.textContent = String(current.length);
    if (sectionLabel) sectionLabel.textContent = slug;
    setActiveTab(slug);
    grid.innerHTML = "";

    current.forEach((item, i) => {
      const card = document.createElement("article");
      card.className = "card";
      card.dataset.delay = String(80 + (i % 9) * 55);
      card.dataset.index = String(i);
      card.tabIndex = 0;
      card.setAttribute("role", "button");

      // depth layer variation
      const z = ((i % 5) - 2) * 18;
      card.style.setProperty("--z", `${z}px`);

      const plate = document.createElement("div");
      plate.className = "card__plate";

      const frame = document.createElement("div");
      frame.className = "card__frame";

      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = item.title || "";
      img.src = item.thumb || item.src;

      const shine = document.createElement("div");
      shine.className = "card__shine";

      const meta = document.createElement("div");
      meta.className = "card__meta";
      meta.textContent = item.title || `Take ${String(i + 1).padStart(2, "0")}`;

      frame.append(img);
      plate.append(frame, shine, meta);
      card.append(plate);
      grid.append(card);
      observer.observe(card);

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

  tabs.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".tab");
    if (!btn) return;
    render(btn.dataset.slug);
  });

  if (sideNav) {
    sideNav.addEventListener("click", (ev) => {
      const a = ev.target.closest("[data-slug]");
      if (!a) return;
      ev.preventDefault();
      render(a.dataset.slug);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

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

  // 3D parallax room
  let raf = 0;
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;

  function tick() {
    curX += (targetX - curX) * 0.06;
    curY += (targetY - curY) * 0.06;
    if (room && window.matchMedia("(min-width: 861px)").matches) {
      room.style.transform = `rotateX(${8 + curY * 4}deg) rotateY(${-6 + curX * 7}deg)`;
    }
    raf = requestAnimationFrame(tick);
  }

  window.addEventListener(
    "pointermove",
    (ev) => {
      const nx = (ev.clientX / window.innerWidth) * 2 - 1;
      const ny = (ev.clientY / window.innerHeight) * 2 - 1;
      targetX = nx;
      targetY = -ny;
    },
    { passive: true }
  );

  room.classList.add("is-ready");
  raf = requestAnimationFrame(tick);

  fetch("./galleries.json")
    .then((r) => r.json())
    .then((json) => {
      data = json;
      render("fotosessii");
    })
    .catch((err) => {
      grid.innerHTML = `<p class="note">Не удалось загрузить galleries.json: ${err}</p>`;
    });
})();
