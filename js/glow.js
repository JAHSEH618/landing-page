(() => {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const roomQ = matchMedia("(min-height: 600px)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const out3 = (t) => 1 - Math.pow(1 - t, 3);
  const place = document.querySelector(".sb-sec--place");
  const head = place && place.querySelector(".sb-head");
  const xp = document.getElementById("sb-xp");
  const stage = xp && xp.querySelector(".sb-xp__stage");
  const fins = document.getElementById("fins");
  const finsFig = fins && fins.querySelector(".sb-fins");
  const finsImgs = finsFig ? [...finsFig.querySelectorAll(".sb-fins__off img, .sb-fins__on img")] : [];
  const extImg = finsFig && finsFig.querySelector(".sb-fins__ext img");
  const EXT_ROWS = 2672 / 2160;
  const FZ0 = 1.08;
  let ext = 0;
  const apply = document.getElementById("apply");
  const agentsSec = document.getElementById("agents");
  const placeLine = place && place.querySelector(".place__line");
  const finsLine = finsFig && finsFig.querySelector(".fins__line");
  const DR0 = 0.04, DR1 = 0.42, DR_OFF = 0.405;
  const io = (t) => t * t * (3 - 2 * t);
  const seg = (v, a, b) => clamp((v - a) / (b - a));
  const RW4_K = 0.1;
  let on = false, ticking = false, lit = false, lineOn = false, done = false, out = false;
  const slot = { gx: 0, gy: 0, x: 0, y: 0 };
  function finsFrame() {
    const img = finsImgs.find((i) => i.naturalWidth);
    if (!finsFig.dataset.bar) return;
    const portrait = img ? /-p-\d+\.jpg/.test(img.currentSrc || img.src) : !matchMedia("(min-aspect-ratio: 1/1)").matches;
    const W = finsFig.clientWidth, H = finsFig.clientHeight, nw = portrait ? 1620 : 3840, nh = 2160;
    const s = Math.max(W / nw, H / nh), dw = nw * s, dh = nh * s;
    const ds = finsFig.dataset, bar = portrait && ds.barP || ds.bar, slotD = portrait && ds.slotP || ds.slot;
    const [cx, y0, y1] = bar.split(/\s+/).map(Number), cy = (y0 + y1) / 2;
    const tx = W * (W < 760 ? 0.76 : 0.6), ty = H * 0.55;
    const px = !portrait ? 0.5 : dw > W + 0.5 ? clamp((cx * dw - tx) / (dw - W)) : 0.5;
    const py = !portrait ? 0.5 : dh > H + 0.5 ? clamp((cy * dh - ty) / (dh - H)) : 0.5;
    const pos = (px * 100).toFixed(2) + "% " + (py * 100).toFixed(2) + "%";
    finsImgs.forEach((i) => {
      i.style.objectPosition = pos;
    });
    slot.gx = (W - dw) * px + cx * dw;
    slot.gy = (H - dh) * py + cy * dh;
    finsFig.style.setProperty("--gcx", slot.gx.toFixed(1) + "px");
    finsFig.style.setProperty("--gcy", slot.gy.toFixed(1) + "px");
    const [sx, sy] = (slotD || `${cx} ${y0}`).split(/\s+/).map(Number);
    slot.x = (W - dw) * px + sx * dw;
    slot.y = (H - dh) * py + sy * dh;
    const useExt = !portrait && !!extImg && fins.classList.contains("is-scene");
    if (useExt) {
      const fx = (W - dw) * px, fy = (H - dh) * py, top = fy - dh;
      finsFig.style.setProperty("--fxl", fx.toFixed(2) + "px");
      finsFig.style.setProperty("--fxt", top.toFixed(2) + "px");
      finsFig.style.setProperty("--fxw", dw.toFixed(2) + "px");
      finsFig.style.setProperty("--fxh", (dh * EXT_ROWS).toFixed(2) + "px");
      ext = Math.max(0, Math.round(-(slot.gy + FZ0 * (top - slot.gy))));
    } else ext = 0;
    fins.style.setProperty("--fins-ext", ext + "px");
    fins.classList.toggle("has-ext", useExt);
  }
  const gate = () => !!(finsLine && agentsSec && agentsSec.classList.contains("is-scene") && xp && xp.classList.contains("is-on") && place.classList.contains("is-anim") && fins.classList.contains("is-scene"));
  function layout() {
    lineOn = gate();
    if (lineOn) {
      place.style.setProperty("--plx", agentsSec && agentsSec.style.getPropertyValue("--lx") || "73%");
      place.style.setProperty("--plh", Math.round(xp.offsetTop + innerHeight * 0.5) + "px");
    }
    if (fins) fins.style.setProperty("--fins-run", (lineOn ? 800 : innerWidth < 760 ? 440 : 500) + "px");
    finsFrame();
    if (fins && window.sbSmooth) sbSmooth.edge("fins", [fins.getBoundingClientRect().top + scrollY + fins.offsetHeight - innerHeight]);
  }
  function setLit(v) {
    lit = v;
    fins.classList.toggle("is-lit", v);
  }
  const SM = window.sbSmooth;
  const smOff = () => SM ? SM.off() : 0;
  function render() {
    if (gate() !== lineOn) layout();
    const W = innerWidth, H = innerHeight, g = W >= 640 ? 64 : 24, off = smOff();
    if (stage && xp.classList.contains("is-on")) {
      const k = out3(clamp((xp.getBoundingClientRect().top + off) / (H * 0.9)));
      stage.style.setProperty("--cy", (k * H * 0.1).toFixed(1) + "px");
      stage.style.setProperty("--cx", (k * g).toFixed(1) + "px");
      stage.style.setProperty("--cr", (k * 32).toFixed(1) + "px");
      const s = io(clamp(k / RW4_K));
      stage.style.setProperty("--rw4-s", s.toFixed(4));
      if (lineOn && placeLine) {
        const fh = Math.min(Math.max(64, 0.12 * H), 128, 0.12 * H);
        const end = xp.getBoundingClientRect().top + k * H * 0.1 + fh * s - place.getBoundingClientRect().top;
        place.style.setProperty("--plh", Math.max(0, end).toFixed(1) + "px");
      }
    }
    if (fins) {
      const r = fins.getBoundingClientRect();
      const p = clamp((-(r.top + off) - ext) / Math.max(1, r.height - ext - H)), fz = 1 + 0.08 * (1 - p);
      fins.style.setProperty("--fz", fz.toFixed(4));
      if (lineOn) {
        const x = slot.gx + fz * (slot.x - slot.gx), y = slot.gy + fz * (slot.y - slot.gy);
        finsFig.style.setProperty("--flx", x.toFixed(1) + "px");
        const dl = io(seg(p, DR0, DR1)) * y;
        finsFig.style.setProperty("--fly", (y + ext).toFixed(1) + "px");
        finsFig.style.setProperty("--fld", (dl > 0 ? dl + ext : 0).toFixed(1) + "px");
        if (!lit && p >= DR1) setLit(true);
        else if (lit && p < DR_OFF) setLit(false);
      } else if (!lit && p >= 0.2) setLit(true);
      else if (lit && p < 0.1) setLit(false);
      const o = r.top <= H - r.height + 0.5;
      if (o !== out) {
        out = o;
        fins.classList.toggle("is-out", o);
      }
      const band = Math.min(140, Math.max(72, 0.12 * H));
      fins.style.setProperty("--rw3-q", Math.sqrt(clamp((H - r.height - r.top) / band)).toFixed(4));
      const d = !!(apply && apply.classList.contains("is-rise")) && o;
      if (d !== done) {
        done = d;
        fins.classList.toggle("is-done", d);
      }
    }
  }
  function update() {
    ticking = false;
    if (on) render();
  }
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  function clearAll() {
    const mine = { stage: ["--cx", "--cy", "--cr", "--rw4-s"], fins: ["--fins-run", "--fz", "--fins-ext", "--rw3-q"], place: ["--plx", "--plh"], fig: ["--gcx", "--gcy", "--flx", "--fly", "--fld", "--fxl", "--fxt", "--fxw", "--fxh"] };
    [[stage, mine.stage], [fins, mine.fins], [place, mine.place], [finsFig, mine.fig]].forEach(([el, ks]) => {
      if (el) ks.forEach((k) => el.style.removeProperty(k));
    });
    lineOn = false;
    if (fins) {
      done = false;
      out = false;
      fins.classList.remove("is-done", "is-out", "has-ext");
    }
    ext = 0;
    finsImgs.forEach((i) => {
      i.style.objectPosition = "";
    });
    if (fins) setLit(false);
  }
  function mode() {
    const want = !reduce.matches && roomQ.matches && root.classList.contains("sb-motion");
    if (want !== on) {
      on = want;
      if (place) place.classList.toggle("is-anim", on);
      if (fins) fins.classList.toggle("is-scene", on);
      if (apply) apply.classList.toggle("is-anim", on);
      if (!on) clearAll();
    }
    if (on) {
      layout();
      update();
    }
  }
  if ("IntersectionObserver" in window && fins) new IntersectionObserver((es) => es.forEach((e) => fins.classList.toggle("is-live", e.isIntersecting))).observe(fins);
  finsImgs.forEach((i) => i.addEventListener("load", () => {
    if (on) finsFrame();
  }));
  if (SM) SM.on(update);
  else addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(mode)));
  reduce.addEventListener("change", mode);
  roomQ.addEventListener("change", mode);
  addEventListener("load", mode);
  if (document.fonts) document.fonts.ready.then(mode);
  mode();
  window.edgeGlow = { state: () => ({ on, lit, lineOn, done, ext, fz: fins && fins.style.getPropertyValue("--fz"), line: finsFig && ["--flx", "--fly", "--fld"].map((k) => finsFig.style.getPropertyValue(k)), place: place && ["--plx", "--plh"].map((k) => place.style.getPropertyValue(k)), imgs: finsImgs.map((i) => [i.currentSrc.split("/").pop(), i.naturalWidth, i.style.objectPosition]) }), go: (p) => {
    const top = fins.getBoundingClientRect().top + scrollY + ext;
    scrollTo(0, top + p * (fins.offsetHeight - ext - innerHeight));
    if (SM) SM.snap();
  }, applyGoY: () => window.edgeRise && window.edgeRise.endY ? window.edgeRise.endY() : null };
})();
