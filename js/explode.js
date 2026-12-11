(() => {
  "use strict";
  const DIR = "img/xp/";
  const FADE = [0, 0.1];
  const SHUT = [0, 0.035];
  const OPEN = [0.065, 0.1];
  const SCRUB = [0.42, 0.92];
  const INTAKE_IN = [0.1, 0.18];
  const EXHAUST_IN = [0.14, 0.24];
  const HEAT_OUT = [0.38, 0.44];
  const P_FULL = 0.3;
  const CAP_XP = [0.84, 0.88];
  const TAG_IN = 0.84, TAG_STEP = 8e-3, TAG_FADE = 0.02;
  const TAGS = { shell: { at: [776, 455], side: "r", edge: 935 }, thermal: { at: [710, 680], side: "r", edge: 790 }, board: { at: [490, 828], side: "l", edge: 350 }, ssd1: { at: [485, 987], side: "l", edge: 420 }, base: { at: [715, 1314], side: "r", edge: 900 } };
  const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
  const TALL = 0.92;
  const DPR_MAX = 2;
  const BIG_FROM = 1100;
  const BIG_MIN_VW = 768;
  const NEAR_MARGIN = "150% 0px 150% 0px";
  const PARALLEL = 3;
  const DEFAULT_META = { frames: 65, sizes: [[1200, 1600], [800, 1067]], contentBox1200: { x0: 268, y0: 195, x1: 924, y1: 1465 }, rendered: [] };
  const root = document.documentElement;
  const wrap = document.getElementById("sb-xp");
  const stage = document.getElementById("sb-xp-stage");
  const canvas = document.getElementById("sb-xp-canvas");
  const scene = stage && stage.querySelector(".sb-scene");
  const place = wrap && wrap.closest("section");
  const still = wrap && wrap.querySelector(".sb-xp__still");
  if (!wrap || !stage || !canvas || !scene || !place || !still || !("IntersectionObserver" in window)) return;
  const ctx = canvas.getContext && canvas.getContext("2d");
  const fxCanvas = document.getElementById("sb-xp-fx");
  const heatFig = wrap.querySelector(".sb-xp__heat");
  const heatMode = new URLSearchParams(location.search).get("heat");
  const frozen = heatMode === "full" || heatMode === "debug";
  const kit = () => window.sbHeatKit || null;
  const cap = stage.querySelector(".sb-xp__cap");
  const ledeAir = cap && cap.querySelector(".sb-xp__lede--air"), ledeXp = cap && cap.querySelector(".sb-xp__lede--xp");
  const names = wrap.querySelector(".sb-xp__names");
  if (cap) {
    for (const box of wrap.querySelectorAll(".sb-xp__plate-cap[data-from]")) {
      const src = cap.querySelector(".sb-xp__lede--" + box.dataset.from);
      if (src && !box.firstElementChild) for (const n of src.children) box.appendChild(n.cloneNode(true));
    }
    const plateBox = still.querySelector(".sb-xp__tags--plate");
    for (const t of cap.querySelectorAll(".sb-xp__tag[data-part]")) {
      if (plateBox && !plateBox.querySelector('[data-part="' + t.dataset.part + '"]')) plateBox.appendChild(t.cloneNode(true));
      const n = t.querySelector(".sb-xp__tag-name");
      if (names && n && names.children.length < 5) {
        const sp = document.createElement("span");
        sp.textContent = n.textContent;
        names.appendChild(sp);
      }
    }
  }
  const stageTags = cap ? [...cap.querySelectorAll(".sb-xp__tag[data-part]")] : [];
  const plateTags = [...still.querySelectorAll(".sb-xp__tag[data-part]")];
  for (const el of stageTags.concat(plateTags)) {
    const T = TAGS[el.dataset.part];
    if (!T) continue;
    el.dataset.side = T.side;
    el.style.setProperty("--ax", (T.at[0] / 1200).toFixed(4));
    el.style.setProperty("--ay", (T.at[1] / 1600).toFixed(4));
    el.style.setProperty("--edge", (T.edge / 1200).toFixed(4));
  }
  const capCache = new Map();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ramp = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
  const cssPx = (name) => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
  let meta = DEFAULT_META;
  let metaState = "idle";
  let on = false;
  let failed = !ctx;
  let near = false;
  let lay = null;
  let running = false, rafId = 0;
  let lastP = -1, dirty = false;
  let drawn = -1, drawnSet = 0;
  let lastOpacity = "";
  const sceneImg = scene.querySelector("img");
  let inView = false;
  let hv = null, heatKey = "", layoutVer = 0, heatLoading = false, lastT = 0;
  const hstats = { n: 0, dt: 0, draw: 0, last: 0 };
  const sets = new Map();
  const last = () => meta.frames - 1;
  const frameAt = (p) => Math.round(ease(ramp(p, SCRUB)) * last());
  function coarseToFine(n) {
    const out = [0, n], seen = new Set(out);
    let spans = [[0, n]];
    while (spans.length) {
      const next = [];
      for (const [a, b] of spans) {
        if (b - a < 2) continue;
        const m = a + b >> 1;
        if (!seen.has(m)) {
          seen.add(m);
          out.push(m);
        }
        next.push([a, m], [m, b]);
      }
      spans = next;
    }
    return out;
  }
  function setOf(width) {
    let s = sets.get(width);
    if (!s) {
      s = { got: new Map(), queue: [], inflight: 0, errors: 0, started: false };
      sets.set(width, s);
    }
    return s;
  }
  function nearest(got, target) {
    if (got.has(target)) return target;
    for (let d = 1; d <= last(); d++) {
      if (got.has(target - d)) return target - d;
      if (got.has(target + d)) return target + d;
    }
    return -1;
  }
  const FDIR = "img/1211/xp/";
  function url(width, i) {
    return FDIR + "xp-" + width + "-" + String(i).padStart(3, "0") + ".jpg";
  }
  function queueSet(width) {
    const s = setOf(width);
    if (s.started) return;
    s.started = true;
    const have = new Set(meta.rendered);
    s.queue = coarseToFine(last()).filter((i) => have.has(i));
    pump(width);
  }
  function pump(width) {
    const s = setOf(width);
    while (s.inflight < PARALLEL && s.queue.length) {
      const i = s.queue.shift();
      s.inflight++;
      const img = new Image();
      img.decoding = "async";
      img.src = url(width, i);
      img.decode().then(() => {
        s.got.set(i, img);
        dirty = true;
      }, () => {
        s.errors++;
      }).then(() => {
        s.inflight--;
        if (!s.queue.length && !s.inflight && !s.got.size && s.errors) {
          failed = true;
          apply();
          return;
        }
        pump(width);
      });
    }
  }
  function startLoad() {
    if (!on || !near) return;
    if (window.sbImg && !sbImg.isReady) {
      sbImg.ready.then(startLoad);
      return;
    }
    startHeat();
    if (metaState === "idle") {
      metaState = "loading";
      fetch(DIR + "xp.json", { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then((m) => {
        if (!m || !Array.isArray(m.rendered) || !m.rendered.length) throw new Error("xp.json 里没有 rendered");
        meta = Object.assign({}, DEFAULT_META, m);
        metaState = "ok";
        if (!on) return;
        layout();
        wrap.classList.add("is-near");
        queueSet(lay.set);
        startHeat();
        dirty = true;
      }).catch(() => {
        metaState = "fail";
        failed = true;
        apply();
      });
      return;
    }
    if (metaState === "ok") {
      wrap.classList.add("is-near");
      queueSet(lay.set);
      startHeat();
    }
  }
  function layout() {
    const SH = stage.clientHeight, VW = stage.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    const snap = (v) => Math.round(v * dpr) / dpr;
    const [FW, FH] = meta.sizes[0];
    const box = meta.contentBox1200;
    const reach = Math.max(0.5 - box.x0 / FW, (box.x1 + 1) / FW - 0.5);
    const g = cssPx("--gutter");
    let h = TALL * SH;
    const wMax = (VW / 2 - g) / reach;
    if (h * FW / FH > wMax) h = wMax * FH / FW;
    h = snap(h);
    const w = snap(h * FW / FH);
    const x = snap((VW - w) / 2), y = snap((SH - h) / 2);
    const k = Math.min(dpr, DPR_MAX);
    const cw = Math.round(w * k), ch = Math.round(h * k);
    const set = ch >= BIG_FROM && VW >= BIG_MIN_VW ? meta.sizes[0][0] : meta.sizes[1][0];
    stage.style.setProperty("--xp-w", w + "px");
    stage.style.setProperty("--xp-h", h + "px");
    stage.style.setProperty("--xp-x", x + "px");
    stage.style.setProperty("--xp-y", y + "px");
    stage.style.setProperty("--xp-cl", snap(x + box.x0 / FW * w) + "px");
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      drawn = -1;
    }
    lay = { SH, VW, w, h, x, y, cw, ch, set, k, gutter: g, pin: wrap.offsetHeight - SH };
    layoutHeat();
    fitTags(stageTags, stage, g);
  }
  function fitTags(list, ref, pad) {
    if (!list.length) return false;
    const host = list[0].parentElement;
    host.classList.remove("is-tight");
    for (const el of list) el.classList.remove("is-cut");
    const box = ref.getBoundingClientRect();
    if (!box.width) return false;
    const bad = () => {
      const rs = [];
      for (const el of list) {
        const t = el.querySelector(".sb-xp__tag-text");
        if (!t || !t.offsetParent) continue;
        const r = t.getBoundingClientRect();
        if (r.left - box.left < pad || r.right - box.left > box.width - pad) return true;
        for (const q of rs) if (r.top < q.bottom + 4 && q.top < r.bottom + 4 && r.left < q.right && q.left < r.right) return true;
        rs.push(r);
      }
      return false;
    };
    if (!bad()) return false;
    host.classList.add("is-tight");
    if (!bad()) return false;
    for (const el of list) el.classList.add("is-cut");
    return true;
  }
  function fitPlate() {
    const cut = fitTags(plateTags, still, 4);
    if (names) names.classList.toggle("is-on", cut);
  }
  function setOp(el, v) {
    if (!el) return;
    const o = String(+v.toFixed(3));
    if (capCache.get(el) !== o) {
      capCache.set(el, o);
      el.style.opacity = o;
    }
  }
  function captions(p) {
    const air = sramp(p, INTAKE_IN) * (1 - sramp(p, HEAT_OUT));
    setOp(ledeAir, air);
    setOp(ledeXp, sramp(p, CAP_XP));
    stageTags.forEach((el, i) => setOp(el, sramp(p, [TAG_IN + i * TAG_STEP, TAG_IN + i * TAG_STEP + TAG_FADE])));
  }
  function layoutHeat() {
    const K = kit();
    if (!K || !fxCanvas || !lay) return;
    if (!hv) hv = K.view(fxCanvas);
    K.layout(hv, { fw: Math.round(lay.VW * lay.k), fh: Math.round(lay.SH * lay.k), k: lay.k, x: lay.x, y: lay.y, w: lay.w, h: lay.h });
    layoutVer++;
    heatKey = "";
  }
  function startHeat() {
    const K = kit();
    if (!K || heatMode === "off" || heatLoading || K.ready) {
      if (K && K.ready) {
        layoutHeat();
        dirty = true;
      }
      return;
    }
    heatLoading = true;
    K.load().then(() => {
      layoutHeat();
      dirty = true;
      if (!on && near) showHeatStill();
    }, () => {
    });
  }
  function scrolled() {
    if (!lay || lay.pin <= 0) return 0;
    return clamp(-(wrap.getBoundingClientRect().top + (SM ? SM.off() : 0)) / lay.pin, 0, 1);
  }
  const SM = window.sbSmooth;
  const sramp = (p, r) => {
    const t = ramp(p, r);
    return t * t * (3 - 2 * t);
  };
  function progress() {
    return frozen ? P_FULL : scrolled();
  }
  function heatAt(p) {
    const out = 1 - ramp(p, HEAT_OUT);
    return { intake: +(ramp(p, INTAKE_IN) * out).toFixed(4), exhaust: +(ramp(p, EXHAUST_IN) * out).toFixed(4) };
  }
  function render(p) {
    if (lay) {
      const target = frameAt(p);
      let set = lay.set, f = nearest(setOf(set).got, target);
      if (f < 0) for (const [wid, s] of sets) {
        if (wid === set) continue;
        const g = nearest(s.got, target);
        if (g >= 0) {
          set = wid;
          f = g;
          break;
        }
      }
      if (f >= 0 && !(f === drawn && set === drawnSet)) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(setOf(set).got.get(f), 0, 0, lay.cw, lay.ch);
        drawn = f;
        drawnSet = set;
      }
    }
    const shut = drawn < 0 ? 0 : +sramp(p, SHUT).toFixed(4), open = drawn < 0 ? 0 : +sramp(p, OPEN).toFixed(4);
    const o = shut + "/" + open;
    if (o !== lastOpacity) {
      lastOpacity = o;
      if (sceneImg) sceneImg.style.opacity = String(+(1 - shut).toFixed(4));
      scene.style.opacity = String(+(1 - open).toFixed(4));
      canvas.style.opacity = drawn < 0 ? "0" : "1";
    }
    captions(p);
  }
  function heatFrame(ts) {
    const K = kit();
    if (!hv || !K) return;
    const H = heatAt(lastP);
    if (heatMode === "debug") {
      const key = "debug:" + layoutVer + ":" + drawn;
      if (key !== heatKey) {
        heatKey = key;
        if (drawn === 0) K.debug(hv);
        else K.clear(hv);
      }
      return;
    }
    if (heatMode === "off" || !K.ready || drawn !== 0 || H.intake <= 0 && H.exhaust <= 0) {
      if (!hv.clear) K.clear(hv);
      heatKey = "";
      hstats.last = 0;
      return;
    }
    const t = frozen ? K.FIXED_T : ts / 1e3;
    if (frozen) {
      const key = [t, H.intake, H.exhaust, layoutVer].join();
      if (key === heatKey) return;
      heatKey = key;
    }
    const t0 = performance.now();
    K.draw(hv, t, H.intake, H.exhaust);
    lastT = t;
    if (hstats.last) {
      hstats.n++;
      hstats.dt += ts - hstats.last;
      hstats.draw += performance.now() - t0;
    }
    hstats.last = ts;
  }
  function tick(ts) {
    rafId = 0;
    if (!running) return;
    if (SM) SM.sync(ts);
    const p = progress();
    if (p !== lastP || dirty) {
      lastP = p;
      dirty = false;
      render(p);
    }
    heatFrame(ts);
    rafId = requestAnimationFrame(tick);
  }
  function start() {
    if (!running && !document.hidden) {
      running = true;
      hstats.last = 0;
      rafId = requestAnimationFrame(tick);
    }
  }
  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    hstats.last = 0;
  }
  const ioRun = new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting;
    if (!on) return;
    lastP = progress();
    render(lastP);
    if (inView) start();
    else stop();
  });
  const ioNear = new IntersectionObserver((entries) => {
    if (!entries[entries.length - 1].isIntersecting) return;
    near = true;
    ioNear.disconnect();
    if (on) startLoad();
    else {
      showStill();
      showHeatStill();
    }
  }, { rootMargin: NEAR_MARGIN });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else if (on && inView) start();
  });
  document.addEventListener("sb-heat-kit", () => {
    if (on) {
      layoutHeat();
      if (near) startHeat();
    } else if (near) showHeatStill();
  });
  let stillShown = false;
  function showStill() {
    if (stillShown) return;
    const ns = still.querySelector("noscript");
    if (!ns) return;
    stillShown = true;
    const tpl = document.createElement("template");
    tpl.innerHTML = ns.textContent;
    still.append(tpl.content);
    fitPlate();
  }
  const plate = { imgs: new Map(), view: null, shown: false };
  function showHeatStill() {
    if (!heatFig || on || !root.classList.contains("sb-static")) return;
    const K = kit();
    if (!K) return;
    plate.shown = true;
    if (heatMode !== "off" && !K.ready) {
      if (K.metaState === "fail") {
        heatFig.classList.add("is-failed");
        return;
      }
      K.load().then(drawPlate, () => heatFig.classList.add("is-failed"));
    }
    drawPlate();
  }
  function drawPlate() {
    const K = kit();
    if (!plate.shown || !K || !root.classList.contains("sb-static")) return;
    const base = heatFig.querySelector(".sb-xp__heat-base"), fx = heatFig.querySelector(".sb-xp__heat-fx");
    const W = heatFig.clientWidth, H = heatFig.clientHeight;
    if (!base || !fx || !W || !H) return;
    const k = Math.min(window.devicePixelRatio || 1, DPR_MAX), cw = Math.round(W * k), ch = Math.round(H * k);
    const set = ch >= BIG_FROM && window.innerWidth >= BIG_MIN_VW ? meta.sizes[0][0] : meta.sizes[1][0];
    let im = plate.imgs.get(set);
    if (!im) {
      im = { img: new Image(), state: "loading" };
      plate.imgs.set(set, im);
      im.img.decoding = "async";
      im.img.src = url(set, 0);
      im.img.decode().then(() => {
        im.state = "ok";
        drawPlate();
      }, () => {
        im.state = "fail";
        heatFig.classList.add("is-failed");
      });
      return;
    }
    if (im.state !== "ok") return;
    if (heatMode !== "off" && !K.ready) return;
    const [FW, FH] = meta.sizes[0], sc = Math.max(W / FW, H / FH), w = FW * sc, h = FH * sc, x = (W - w) / 2, y = (H - h) / 2;
    if (base.width !== cw || base.height !== ch) {
      base.width = cw;
      base.height = ch;
    }
    const bc = base.getContext("2d");
    bc.imageSmoothingEnabled = true;
    bc.imageSmoothingQuality = "high";
    bc.clearRect(0, 0, cw, ch);
    bc.drawImage(im.img, x * k, y * k, w * k, h * k);
    if (!plate.view) plate.view = K.view(fx);
    K.layout(plate.view, { fw: cw, fh: ch, k, x, y, w, h });
    if (heatMode === "off") K.clear(plate.view);
    else if (heatMode === "debug") K.debug(plate.view);
    else K.draw(plate.view, K.FIXED_T, 1, 1);
    heatFig.classList.add("is-drawn");
  }
  function apply() {
    const want = root.classList.contains("sb-motion") && !failed;
    if (want === on) return;
    on = want;
    if (on) {
      wrap.classList.add("is-on");
      layout();
      lastP = progress();
      render(lastP);
      ioRun.observe(wrap);
      if (near) startLoad();
    } else {
      stop();
      ioRun.unobserve(wrap);
      wrap.classList.remove("is-on", "is-near");
      scene.style.opacity = "";
      canvas.style.opacity = "";
      lastOpacity = "";
      capCache.clear();
      if (sceneImg) sceneImg.style.opacity = "";
      if (hv && kit()) kit().clear(hv);
      heatKey = "";
      if (near) {
        showStill();
        showHeatStill();
      }
    }
  }
  let pending = 0;
  function schedule() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      if (!on) {
        drawPlate();
        fitPlate();
        return;
      }
      layout();
      if (near && metaState === "ok") queueSet(lay.set);
      lastP = progress();
      render(lastP);
    });
  }
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", schedule);
  window.addEventListener("orientationchange", schedule);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) schedule();
  });
  window.sbXp = { state() {
    const p = progress();
    const frame = frameAt(p);
    const cur = lay ? setOf(lay.set).got : new Map();
    const out = { on, failed, metaState, p, frame, expected: nearest(cur, frame), drawn, drawnSet, set: lay && lay.set, loaded: [...cur.keys()].sort((a, b) => a - b), rendered: meta.rendered, night: scene.style.opacity === "" ? 1 : +scene.style.opacity, deskImg: !sceneImg || sceneImg.style.opacity === "" ? 1 : +sceneImg.style.opacity, desk: +((!sceneImg || sceneImg.style.opacity === "" ? 1 : +sceneImg.style.opacity) * (scene.style.opacity === "" ? 1 : +scene.style.opacity)).toFixed(4), box0: +((canvas.style.opacity === "" ? 1 : +canvas.style.opacity) * (1 - (scene.style.opacity === "" ? 1 : +scene.style.opacity))).toFixed(4), canvasOpacity: canvas.style.opacity === "" ? 1 : +canvas.style.opacity, scrolled: scrolled(), heatMode, running, caps: { air: ledeAir ? +(ledeAir.style.opacity || 0) : null, xp: ledeXp ? +(ledeXp.style.opacity || 0) : null, tags: stageTags.map((el) => [el.dataset.part, +(el.style.opacity || 0), el.classList.contains("is-cut")]), plate: plateTags.map((el) => [el.dataset.part, el.classList.contains("is-cut")]), tight: [stageTags.length && stageTags[0].parentElement.classList.contains("is-tight"), plateTags.length && plateTags[0].parentElement.classList.contains("is-tight")], lede: [ledeAir, ledeXp].map((el) => {
      const r = el && el.getBoundingClientRect();
      return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null;
    }) } };
    if (lay) {
      const c = canvas.getBoundingClientRect(), [FW, FH] = meta.sizes[0], b = meta.contentBox1200;
      Object.assign(out, { pin: lay.pin, gutter: lay.gutter, canvasPx: [canvas.width, canvas.height], canvas: { left: c.left, top: c.top, width: c.width, height: c.height }, content: { left: c.left + b.x0 / FW * c.width, right: c.left + (b.x1 + 1) / FW * c.width, top: c.top + b.y0 / FH * c.height, bottom: c.top + (b.y1 + 1) / FH * c.height } });
    }
    return out;
  }, setProgress(p) {
    if (!on || !lay) return null;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + clamp(+p, 0, 1) * lay.pin);
    if (SM) SM.snap();
    lastP = progress();
    render(lastP);
    heatFrame(performance.now());
    return lastP;
  }, frameAt, timeline: { FADE, SHUT, OPEN, SCRUB, INTAKE_IN, EXHAUST_IN, HEAT_OUT, P_FULL, CAP_XP, TAG_IN, TAG_STEP, TAG_FADE }, TAGS };
  window.sbHeat = { state() {
    const p = progress(), H = heatAt(p), K = kit();
    return { mode: heatMode, p, intake: H.intake, exhaust: H.exhaust, drawnFrame: drawn, running, inView, kit: K ? K.metaState : "missing", t: +lastT.toFixed(3), heatFrames: hstats.n, alive: hv ? hv.alive : null, strokes: hv ? hv.strokes : null, fxPx: fxCanvas ? [fxCanvas.width, fxCanvas.height] : null, camErr: hv && hv.camErr != null ? +hv.camErr.toFixed(2) : null, plate: heatFig ? { shown: plate.shown, drawn: heatFig.classList.contains("is-drawn"), failed: heatFig.classList.contains("is-failed") } : null };
  }, at: heatAt, stats(reset) {
    const out = { frames: hstats.n, avgInterval: hstats.n ? +(hstats.dt / hstats.n).toFixed(2) : null, avgDraw: hstats.n ? +(hstats.draw / hstats.n).toFixed(3) : null };
    if (reset) {
      hstats.n = 0;
      hstats.dt = 0;
      hstats.draw = 0;
      hstats.last = 0;
    }
    return out;
  }, bench(n = 20, readback = false) {
    const K = kit();
    if (!hv || !K || !K.ready) return null;
    const c = fxCanvas.getContext("2d"), ts = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      K.draw(hv, 3 + i * 0.37, 1, 1);
      if (readback) c.getImageData(0, 0, 1, 1);
      ts.push(+(performance.now() - t0).toFixed(2));
    }
    heatKey = "";
    const s = [...ts].sort((a, b) => a - b);
    return { n, readback, ms: ts, median: s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2, min: s[0], max: s[s.length - 1] };
  }, count(n, t0, dt) {
    const K = kit();
    return hv && K ? K.count(hv, n, t0, dt) : null;
  }, pixelCheck(t, pad) {
    const K = kit();
    if (!hv || !K) return null;
    const r = K.pixelCheck(hv, t, pad);
    heatKey = "";
    dirty = true;
    return r;
  }, platePixelCheck(t, pad) {
    const K = kit();
    if (!plate.view || !K) return null;
    const r = K.pixelCheck(plate.view, t, pad);
    drawPlate();
    return r;
  } };
  ioNear.observe(place);
  apply();
})();
