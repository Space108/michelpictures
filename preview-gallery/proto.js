(() => {
  const grid = document.getElementById("grid");
  const tabs = document.getElementById("tabs");
  const countEl = document.getElementById("count");
  const sectionLabel = document.getElementById("section-label");
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbClose = document.getElementById("lb-close");
  const lbPrev = document.getElementById("lb-prev");
  const lbNext = document.getElementById("lb-next");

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
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
  );

  function setActiveTab(slug) {
    for (const btn of tabs.querySelectorAll(".tab")) {
      btn.classList.toggle("is-active", btn.dataset.slug === slug);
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
      card.dataset.delay = String((i % 8) * 45);
      card.dataset.index = String(i);
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", item.title || `Фото ${i + 1}`);

      const frame = document.createElement("div");
      frame.className = "card__frame";

      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = item.title || "";
      img.src = item.thumb || item.src;
      img.dataset.full = item.src;

      const edge = document.createElement("div");
      edge.className = "card__edge";

      const cap = document.createElement("div");
      cap.className = "card__caption";
      cap.textContent = item.title || `${slug} · ${String(i + 1).padStart(2, "0")}`;

      frame.append(img, edge, cap);
      card.append(frame);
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
    lb.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLb() {
    lb.classList.remove("is-open");
    lb.setAttribute("aria-hidden", "true");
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

  lbClose.addEventListener("click", closeLb);
  lbPrev.addEventListener("click", () => step(-1));
  lbNext.addEventListener("click", () => step(1));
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
      grid.innerHTML = `<p class="note">Не удалось загрузить galleries.json: ${err}</p>`;
    });
})();
