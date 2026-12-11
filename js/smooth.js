(() => {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const TAU = 0.12;
  const W = 2 / TAU;
  const LAG_MAX = 360;
  const EDGE_K = 0.4;
  const CATCH = 2400;
  const SNAP_K = 0.9;
  const GAP = 40;
  const DT_MAX = 50;
  const clamp = (v2, a, b) => Math.min(b, Math.max(a, v2));
  let y = scrollY, v = 0, raw = scrollY, last = 0, frame = -1, raf = 0, idle = true;
  const subs = [];
  const edges = new Map();
  const OFF = /[?&]smooth=0(&|$)/.test(location.search);
  const enabled = () => !OFF && !reduce.matches && fine.matches && root.classList.contains("sb-motion");
  function lagCap(t) {
    let cap = LAG_MAX;
    for (const ys of edges.values()) for (const e of ys) cap = Math.min(cap, EDGE_K * Math.abs(t - e));
    return cap;
  }
  function snap() {
    raw = y = scrollY;
    v = 0;
  }
  function step(ts) {
    if (ts === frame) return;
    const t = scrollY;
    const gap = last ? ts - last : Infinity;
    frame = ts;
    last = ts;
    if (!enabled() || Math.abs(t - raw) > SNAP_K * innerHeight) {
      raw = y = t;
      v = 0;
      return;
    }
    raw = t;
    if (y === t && v === 0) return;
    const dt = (idle && gap > GAP ? 1e3 / 60 : Math.min(gap, DT_MAX)) / 1e3;
    const e0 = y - t, c = v + W * e0, E = Math.exp(-W * dt);
    let e = (e0 + c * dt) * E;
    v = (v - W * c * dt) * E;
    const cap = lagCap(t);
    if (Math.abs(e) > cap) e = Math.sign(e) * Math.max(cap, Math.abs(e) - CATCH * dt);
    if (Math.abs(e) < 0.25 && Math.abs(v) < 4) {
      e = 0;
      v = 0;
    }
    y = t + e;
  }
  function tick(ts) {
    raf = 0;
    step(ts);
    for (const fn of subs) fn();
    if (y !== scrollY || v !== 0) {
      idle = false;
      raf = requestAnimationFrame(tick);
    } else idle = true;
  }
  function wake() {
    if (!raf) raf = requestAnimationFrame(tick);
  }
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", () => {
    snap();
    wake();
  });
  addEventListener("hashchange", () => {
    snap();
    wake();
  });
  addEventListener("pageshow", () => {
    snap();
    wake();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      snap();
      wake();
    }
  });
  reduce.addEventListener("change", () => {
    snap();
    wake();
  });
  fine.addEventListener("change", () => {
    snap();
    wake();
  });
  window.sbSmooth = { TAU, off: () => enabled() ? scrollY - y : 0, y: () => enabled() ? y : scrollY, sync: step, on: (fn) => {
    subs.push(fn);
  }, snap: () => {
    snap();
    wake();
  }, edge: (name, ys) => {
    edges.set(name, ys.filter(Number.isFinite));
  }, frame: (ts) => {
    step(ts);
    for (const fn of subs) fn();
  }, state: () => ({ y, raw: scrollY, v: +v.toFixed(1), lag: +(scrollY - y).toFixed(2), running: !!raf, edges: Object.fromEntries(edges) }) };
})();
