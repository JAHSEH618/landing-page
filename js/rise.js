(() => {
  "use strict";
  const N = 62;
  let f0 = "";
  const nn = (i) => String(i).padStart(2, "0");
  const url = (w, i) => {
    if (i === 0) return f0 || `img/fins-r3-${w}.jpg`;
    if (w === 1920) return `img/s5/rise-1920-${nn(i)}.jpg`;
    if (w === 3840 && i === N - 1) return `img/s5/rise-3840-${nn(i)}.jpg`;
    return `img/1211/s5/rise-2880-${nn(i)}.jpg`;
  };
  const KEEP = 3;
  const PARALLEL = 3;
  const P_FIN = 0.8;
  const BOTTOM = 0.12;
  const CAP_GAP = 0.02;
  const COL = 0.37;
  const NEAR_MARGIN = "150% 0px 150% 0px";
  const FW = 3840, FH = 2160, EDGE_K = 0.2425, EDGE_X0 = 390;
  const SH_PAD = 4;
  const SH_TAIL = 32;
  const SH_IN = 80;
  const SH_BELOW = 8;
  const SH_OUT = 2;
  const root = document.documentElement;
  const apply = document.getElementById("apply");
  const box = apply && apply.querySelector(".apply__rise");
  const frame = box && box.querySelector(".apply__frame");
  const inner = apply && apply.querySelector(".sb-apply__inner");
  const title = apply && apply.querySelector(".sb-apply__title");
  const go = document.getElementById("sb-apply-go");
  const finsOn = document.querySelector("#fins .sb-fins__on img");
  const cap = document.querySelector("#fins .sb-fins__cap");
  const capBox = cap && cap.closest(".sb-fins");
  if (!apply || !box || !frame || !inner || !title || !("IntersectionObserver" in window)) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const roomQ = matchMedia("(min-height: 600px)");
  const landQ = matchMedia("(min-aspect-ratio: 1/1)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let on = false, near = false, tier = 0, cur = -1, shown = -1, ticking = false;
  let run = 0, lay = null, hold = 0;
  let sh = null;
  const cache = new Map();
  let inflight = 0;
  const FIT_AR = 1.5;
  const force = /[?&]rise=force(&|$)/.test(location.search);
  const fits = () => force || innerWidth / innerHeight >= FIT_AR;
  function pickTier() {
    const src = finsOn && finsOn.currentSrc || "";
    const m = /fins-(?:dk|r3)-(1920|2880|3840)\.jpg/.exec(src);
    f0 = m ? src : "";
    if (m) return +m[1];
    const need = Math.max(innerWidth, innerHeight * 16 / 9) * (devicePixelRatio || 1);
    return need <= 1920 ? 1920 : 3840;
  }
  function wanted(c) {
    const s = new Set([0, N - 1]);
    for (let d = -KEEP; d <= KEEP; d++) {
      const i = c + d;
      if (i >= 0 && i < N) s.add(i);
    }
    return s;
  }
  function pump() {
    if (!on || !near) return;
    if (window.sbImg && !sbImg.isReady) {
      sbImg.ready.then(pump);
      return;
    }
    const c = cur < 0 ? 0 : cur, want = wanted(c);
    for (const [i, e] of cache) if (!want.has(i)) {
      cache.delete(i);
      if (!e.ok) e.img.src = "";
    }
    const order = [...want].sort((a, b) => Math.abs(a - c) - Math.abs(b - c));
    for (const i of order) {
      if (inflight >= PARALLEL) break;
      if (cache.has(i)) continue;
      const img = new Image(), e = { img, ok: false }, t = tier;
      img.decoding = "async";
      img.src = url(t, i);
      cache.set(i, e);
      inflight++;
      img.decode().then(() => {
        e.ok = true;
      }, () => {
      }).finally(() => {
        inflight--;
        if (t === tier) {
          schedule();
          pump();
        }
      });
    }
  }
  function show() {
    if (cur < 0) return;
    let k = -1;
    const ok = (i) => {
      const e = cache.get(i);
      return !!(e && e.ok);
    };
    if (shown < 0) {
      for (let d = 0; d < N && k < 0; d++) for (const i of [cur - d, cur + d]) if (ok(i)) {
        k = i;
        break;
      }
    } else {
      const step = cur >= shown ? -1 : 1;
      for (let i = cur; i !== shown; i += step) if (ok(i)) {
        k = i;
        break;
      }
    }
    if (k < 0 || k === shown) return;
    shown = k;
    frame.src = url(tier, k);
  }
  function layout() {
    const W = innerWidth, H = innerHeight, g = W >= 640 ? 64 : 24;
    run = apply.offsetHeight - H;
    const col = Math.min(COL * W - g, 760);
    apply.style.setProperty("--ri-col", col.toFixed(1) + "px");
    apply.style.removeProperty("--ri-tf");
    const fs = parseFloat(getComputedStyle(title).fontSize);
    const widest = Math.max(...[...title.querySelectorAll(".sb-nb")].map((el) => el.getBoundingClientRect().width));
    if (widest > col) apply.style.setProperty("--ri-tf", Math.floor(fs * col / widest) + "px");
    const h = inner.offsetHeight;
    const F = H - BOTTOM * H - h;
    const cb = cap && capBox ? cap.getBoundingClientRect().bottom - capBox.getBoundingClientRect().top : 0;
    const pIn = Math.min(Math.max(P_FIN - (H - F) / run, cb / run + CAP_GAP), 1 - (H - F) / run);
    apply.style.setProperty("--ri-top", F.toFixed(1) + "px");
    apply.style.setProperty("--ri-m", (pIn * run).toFixed(1) + "px");
    apply.style.scrollMarginTop = -run + "px";
    hold = clamp(cb / run, 0, 0.9);
    let edge = 0;
    if (cap) {
      const s = Math.max(W / FW, H / FH), ox = (W - FW * s) / 2, oy = (H - FH * s) / 2;
      const right = Math.max(...[...cap.querySelectorAll(".sb-nb")].map((el) => el.getBoundingClientRect().right));
      edge = Math.max(0, EDGE_K * ((right - ox) / s - EDGE_X0) * s + oy);
    }
    lay = { W, H, run, col, h, F, pIn, pFin: pIn + (H - F) / run, capOut: cb / run, hold, edge };
    const was = f0, t = pickTier();
    if (t !== tier || f0 !== was) {
      tier = t;
      cache.clear();
      shown = -1;
      pump();
    }
  }
  const SM = window.sbSmooth;
  function render() {
    ticking = false;
    if (!on) return;
    const top = apply.getBoundingClientRect().top;
    const p = clamp(-(top + (SM ? SM.off() : 0)) / Math.max(1, run));
    const c = Math.round(clamp((p - hold) / (1 - hold)) * (N - 1));
    if (c !== cur) {
      cur = c;
      pump();
    }
    show();
    shade(clamp(-top / Math.max(1, run)));
  }
  function shade(p) {
    let v = null;
    if (cap && lay && p > 0 && p < hold) {
      const r = cap.getBoundingClientRect(), full = lay.edge + SH_PAD;
      const e = Math.min(full, r.bottom + SH_BELOW);
      const t = Math.min(SH_TAIL, e);
      const o = Math.min(clamp((full + SH_TAIL + SH_IN - r.top) / SH_IN), clamp(r.bottom / SH_OUT));
      if (e > 0 && o > 0) v = [e, t, o];
    }
    if (v) {
      apply.style.setProperty("--ri-sh-e", v[0].toFixed(1) + "px");
      apply.style.setProperty("--ri-sh-t", v[1].toFixed(1) + "px");
      apply.style.setProperty("--ri-sh-o", v[2].toFixed(3));
    }
    if (!!v !== !!sh) apply.classList.toggle("is-shade", !!v);
    sh = v;
  }
  function schedule() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(render);
    }
  }
  const endY = () => on ? apply.getBoundingClientRect().top + scrollY + run : null;
  function mode() {
    const want = root.classList.contains("sb-motion") && !reduce.matches && roomQ.matches && landQ.matches && innerWidth >= 760 && fits();
    if (want !== on) {
      on = want;
      apply.classList.toggle("is-rise", on);
      if (!on) {
        ["--ri-col", "--ri-tf", "--ri-top", "--ri-m", "--ri-sh-e", "--ri-sh-t", "--ri-sh-o"].forEach((k) => apply.style.removeProperty(k));
        apply.classList.remove("is-shade");
        sh = null;
        apply.style.scrollMarginTop = "";
        cache.clear();
        shown = -1;
        cur = -1;
        tier = 0;
        frame.removeAttribute("src");
      }
    }
    if (on) {
      layout();
      render();
    }
  }
  new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) {
      near = true;
      pump();
      schedule();
    }
  }, { rootMargin: NEAR_MARGIN }).observe(apply);
  function toEnd() {
    const y = endY();
    if (y != null) {
      scrollTo({ top: y, behavior: "auto" });
      if (SM) SM.snap();
    }
  }
  addEventListener("hashchange", () => {
    if (location.hash === "#apply") requestAnimationFrame(toEnd);
  });
  let viaTab = false;
  addEventListener("keydown", (e) => {
    if (e.key === "Tab") viaTab = true;
  }, true);
  addEventListener("pointerdown", () => {
    viaTab = false;
  }, true);
  if (go) go.addEventListener("focus", () => {
    const k = viaTab;
    viaTab = false;
    if (k && on) requestAnimationFrame(toEnd);
  });
  if (SM) SM.on(render);
  else addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(mode)));
  [reduce, roomQ, landQ].forEach((q) => q.addEventListener("change", mode));
  if (finsOn) finsOn.addEventListener("load", () => {
    if (on) layout();
  });
  if (document.fonts) document.fonts.ready.then(() => {
    if (on) layout();
  });
  new MutationObserver(mode).observe(root, { attributes: true, attributeFilter: ["class"] });
  addEventListener("load", () => {
    mode();
    if (on && location.hash === "#apply") toEnd();
  });
  mode();
  window.edgeRise = { endY, state: () => ({ on, near, tier, cur, shown, lay, shade: sh, cached: [...cache].map(([i, e]) => i + (e.ok ? "" : "…")), src: frame.currentSrc.split("/").pop() }), go: (p) => {
    const y = endY();
    if (y != null) {
      scrollTo(0, y - run + p * run);
      if (SM) SM.snap();
    }
  } };
})();
