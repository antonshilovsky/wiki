(() => {
  function initPortfolio() {
    const gallery = document.querySelector("[data-dashboards]");
    if (!gallery || gallery.hasAttribute("data-ready")) return;
    const track = gallery.querySelector(".pf-track");
    const slides = Array.from(track.querySelectorAll(".pf-slide"));
    const dots = Array.from(gallery.querySelectorAll("[data-index]"));
    const name = gallery.querySelector(".pf-caption-row [data-name]");
    const count = gallery.querySelector("[data-count]");
    const pad = n => String(n).padStart(2, "0");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active = -1;
    let requested = null;
    let settle;

    function sync() {
      if (!track.clientWidth) return;
      const n = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
      if (n === active) return;
      active = n;
      name.textContent = slides[n].dataset.name;
      count.textContent = pad(n + 1) + " / " + pad(slides.length);
      dots.forEach((dot, i) => dot.setAttribute("aria-pressed", String(n === i)));
      slides.forEach((slide, i) => {
        slide.querySelector("a").tabIndex = n === i ? 0 : -1;
      });
    }
    function go(index) {
      requested = (index + slides.length) % slides.length;
      const target = requested * track.clientWidth;
      const wrap = Math.abs(requested - active) > 1;
      track.scrollTo({left: target, behavior: reduced.matches || wrap ? "instant" : "smooth"});
      clearTimeout(settle);
      settle = setTimeout(() => { requested = null; sync(); }, 600);
    }
    gallery.querySelectorAll("[data-move]").forEach(button => {
      button.addEventListener("click", () => go((requested ?? active) + Number(button.dataset.move)));
    });
    dots.forEach((dot, i) => dot.addEventListener("click", () => go(i)));
    gallery.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const from = requested ?? active;
      const to = {ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: slides.length - 1}[event.key];
      if (to === undefined) return;
      event.preventDefault();
      if (event.target.closest(".pf-slide")) track.focus({preventScroll:true});
      go(to);
    });
    track.addEventListener("scroll", sync, {passive:true});
    track.addEventListener("pointerdown", () => { requested = null; }, {passive:true});
    track.addEventListener("scrollend", () => { requested = null; sync(); });
    gallery.setAttribute("data-ready", "");
    sync();

    const demo = document.querySelector(".pf-demo");
    const open = document.querySelector("[data-demo]");
    if (!demo?.showModal || !open) return;
    const video = demo.querySelector("video");
    open.addEventListener("click", event => {
      event.preventDefault();
      demo.showModal();
      video.play().catch(() => { /* Native controls remain available. */ });
    });
    demo.querySelector("[data-demo-close]").addEventListener("click", () => demo.close());
    demo.addEventListener("click", event => { if (event.target === demo) demo.close(); });
    demo.addEventListener("close", () => video.pause());
  }

  // Material replaces the article when navigating without a full reload.
  if (typeof document$ !== "undefined") document$.subscribe(initPortfolio);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPortfolio);
  else initPortfolio();
})();
