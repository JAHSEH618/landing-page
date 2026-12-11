(() => {
  "use strict";
  const MARGIN = "200% 0px 200% 0px";
  const WAIT_MAX = 8e3;
  const root = document.documentElement;
  const imgs = [];
  for (const ns of document.querySelectorAll("noscript[data-pic]")) {
    const t = document.createElement("template");
    t.innerHTML = ns.textContent;
    for (const el of t.content.querySelectorAll("img, source")) {
      for (const a of ["srcset", "src"]) if (el.hasAttribute(a)) {
        el.setAttribute("data-" + a, el.getAttribute(a));
        el.removeAttribute(a);
      }
      if (el.tagName === "IMG") {
        el.removeAttribute("loading");
        imgs.push(el);
      }
    }
    ns.replaceWith(t.content);
  }
  const t0 = performance.now();
  let isReady = false, readyAt = -1;
  const loaded = new Set();
  function load(img) {
    if (!img || loaded.has(img)) return;
    loaded.add(img);
    const pic = img.parentElement && img.parentElement.tagName === "PICTURE" ? img.parentElement : null;
    if (pic) for (const s of pic.querySelectorAll("source[data-srcset]")) s.srcset = s.dataset.srcset;
    if (img.dataset.srcset) img.srcset = img.dataset.srcset;
    if (img.dataset.src) img.src = img.dataset.src;
    if (img.decode && (img.src || img.srcset)) img.decode().catch(() => {
    });
  }
  const dec = (im) => {
    if (!im) return Promise.resolve();
    const p = im.decode ? im.decode() : new Promise((r) => {
      if (im.complete) r();
      else im.addEventListener("load", r, { once: true });
    });
    return p.catch(() => {
    });
  };
  let open;
  const ready = new Promise((r) => {
    open = () => {
      if (!isReady) {
        isReady = true;
        readyAt = Math.round(performance.now() - t0);
        r();
      }
    };
  });
  setTimeout(open, WAIT_MAX);
  addEventListener("DOMContentLoaded", async () => {
    const hero = document.querySelector(".sb-photo__hero img");
    await dec(hero);
    const near = document.getElementById("sb-near-live");
    if (near && scrollY < innerHeight && root.classList.contains("sb-motion") && window.sbStage && sbStage.loadNear) {
      sbStage.loadNear();
      await dec(near);
    }
    open();
  }, { once: true });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) {
        io.unobserve(e.target);
        load(e.target);
      }
    }), { rootMargin: MARGIN });
    ready.then(() => imgs.forEach((im) => {
      if (!loaded.has(im)) io.observe(im);
    }));
  } else {
    ready.then(() => imgs.forEach(load));
  }
  window.sbImg = { ready, get isReady() {
    return isReady;
  }, load: (el) => ready.then(() => {
    (el && el.tagName === "IMG" ? [el] : imgs.filter((im) => el && el.contains(im))).forEach(load);
  }), state: () => ({ isReady, readyAt, total: imgs.length, loaded: imgs.filter((im) => loaded.has(im)).map((im) => (im.currentSrc || im.dataset.src || "").split("/").pop()) }) };
})();
