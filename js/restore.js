(() => {
  "use strict";
  if (!("scrollRestoration" in history)) return;
  const root = document.documentElement;
  const KEY = "sb-pos:" + location.pathname + location.search;
  const SETTLE_MS = 1500;
  const SETTLE_STEP = 100;
  history.scrollRestoration = "manual";
  const SECS = ["sb-wrap", "sb-s3", "work", "agents", "sb-xp", "fins", "apply"];
  const docTop = (el) => el.getBoundingClientRect().top + scrollY;
  function where(y) {
    let hit = null;
    SECS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || !el.offsetHeight) return;
      const t = docTop(el);
      if (y >= t && y < t + el.offsetHeight) hit = { id, f: (y - t) / el.offsetHeight };
    });
    return hit;
  }
  function save() {
    try {
      const max = root.scrollHeight - innerHeight;
      sessionStorage.setItem(KEY, JSON.stringify({ y: scrollY, sh: root.scrollHeight, w: innerWidth, h: innerHeight, r: max > 0 ? scrollY / max : 0, at: where(scrollY) }));
    } catch (e) {
    }
  }
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
  });
  const nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  const type = nav ? nav.type : "";
  if (type !== "reload" && type !== "back_forward") return;
  if (/[?&](p|ag)=/.test(location.search)) return;
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
  } catch (e) {
    saved = null;
  }
  if (!saved || !Number.isFinite(saved.y)) return;
  function target() {
    const max = Math.max(0, root.scrollHeight - innerHeight);
    let y;
    if (saved.w === innerWidth && saved.h === innerHeight && saved.sh === root.scrollHeight) {
      y = saved.y;
    } else {
      const el = saved.at && document.getElementById(saved.at.id);
      y = el && el.offsetHeight ? docTop(el) + saved.at.f * el.offsetHeight : saved.r * max;
    }
    return Math.round(Math.min(max, Math.max(0, y)));
  }
  let user = false;
  const stop = () => {
    user = true;
  };
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => addEventListener(t, stop, { capture: true, passive: true, once: true }));
  const put = () => {
    if (user) return;
    const y = target();
    if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
    if (window.sbSmooth) sbSmooth.snap();
  };
  function settle() {
    put();
    let n = 0;
    const tick = () => {
      if (user || (n += SETTLE_STEP) > SETTLE_MS) return;
      put();
      setTimeout(tick, SETTLE_STEP);
    };
    setTimeout(tick, SETTLE_STEP);
    if (document.fonts) document.fonts.ready.then(put);
  }
  if (document.readyState === "complete") settle();
  else addEventListener("load", settle, { once: true });
})();
