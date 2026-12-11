(() => {
  "use strict";
  const GEOM = { src: { w: 3840, h: 2160 }, bar: { x0: 2598, x1: 2625.7, y0: 893.6, y1: 1354.9 }, box: { x0: 768, x1: 3072, y0: 661.3, y1: 1458.7 }, ground: 1498.4, shadow: 1544, face: { x0: 768, x1: 3072, y0: 720.7, y1: 1458.7 }, base: 1456, near: { x0: 1874, x1: 3350, y0: 386, y1: 1862, density: 3 } };
  const TUNE = { desk: { S: 3, barX: 0.73, boxMin: 0.7, boxFloor: 0.5, boxMax: 1.1, groundAt: 0.9, bigMax: 0.2, leftOut: 0.1 }, phone: { S: 6, barX: [0.4, 0.65], boxMin: 1.1, devMax: 1.5 }, barMax: 0.72, barEnd: 0.4, heroOut: [0, 0.2], zoomEnd: 0.54, nearIn: [0.3, 0.45], bandIn: [0.54, 0.57], veil: [0.57, 0.66], narrow: [0.66, 0.75], draw0: 0.75 };
  const DESK_Q = "(min-width: 60rem) and (min-height: 520px) and (max-height: 1500px) and (hover: hover) and (pointer: fine)";
  const REDUCE_Q = "(prefers-reduced-motion: reduce)";
  const SHORT_Q = "(max-height: 499.98px)";
  const BAND_BOX = 100;
  const SRC = GEOM.src;
  const B = rect(GEOM.bar.x0, GEOM.bar.x1, GEOM.bar.y0, GEOM.bar.y1);
  const BOX = rect(GEOM.box.x0, GEOM.box.x1, GEOM.box.y0, GEOM.box.y1);
  const FACE = rect(GEOM.face.x0, GEOM.face.x1, GEOM.face.y0, GEOM.face.y1);
  const NEAR = rect(GEOM.near.x0, GEOM.near.x1, GEOM.near.y0, GEOM.near.y1);
  const TALL = GEOM.ground - BOX.y0;
  function rect(x0, x1, y0, y1) {
    return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const el = { wrap: $("sb-wrap"), stage: $("sb-stage"), frame: $("sb-frame"), photo: $("sb-photo"), nearLive: $("sb-near-live"), veil: $("sb-veil"), hero: $("sb-hero"), big: $("sb-big"), go: $("sb-go"), band: $("sb-band"), bandSignal: $("sb-band-signal"), bandLine: $("sb-band-line"), slot: $("sb-slot"), slotLine: $("sb-slot-line"), near: $("sb-near"), nearLayer: $("sb-near-layer"), nearUnder: $("sb-near-under"), nearImg: $("sb-near-img"), s3: $("sb-s3"), probe: $("sb-probe") };
  if (!el.wrap || !el.stage || !el.photo || !el.hero) return;
  if (!root.classList.contains("sb-motion") && !root.classList.contains("sb-static")) return;
  const bandGroups = [el.bandLine, el.bandSignal].map((g) => [...g.children]);
  const stop1 = el.s3 && el.s3.querySelector(".sb-stop");
  const mqDesk = matchMedia(DESK_Q);
  const mqReduce = matchMedia(REDUCE_Q);
  const mqShort = matchMedia(SHORT_Q);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ramp = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
  const cssPx = (name) => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
  const last = new WeakMap();
  function put(node, prop, value) {
    let m = last.get(node);
    if (!m) {
      m = {};
      last.set(node, m);
    }
    if (m[prop] === value) return;
    m[prop] = value;
    node.style[prop] = value;
  }
  const nearBox = { left: NEAR.x0 + "px", top: NEAR.y0 + "px", width: NEAR.w + "px", height: NEAR.h + "px" };
  for (const layer of [el.photo, el.nearLayer]) {
    if (!layer) continue;
    layer.style.width = SRC.w + "px";
    layer.style.height = SRC.h + "px";
  }
  Object.assign(el.nearLive.style, nearBox);
  if (el.nearImg) Object.assign(el.nearImg.style, nearBox);
  const q = new URLSearchParams(location.search);
  let motion = root.classList.contains("sb-motion");
  let lay = null;
  let forced = null;
  let running = false;
  let rafId = 0;
  let lastP = -1;
  let nearRequested = false;
  if (q.has("p")) {
    const v = parseFloat(q.get("p"));
    if (Number.isFinite(v)) forced = clamp(v, 0, 1);
  }
  const wantMotion = () => !(mqReduce.matches || mqShort.matches || q.has("static"));
  function fitHero(VW, SH, desk, cap) {
    el.big.style.fontSize = "";
    const out = { size: parseFloat(getComputedStyle(el.big).fontSize) };
    if (desk) {
      const floor = cssPx("--display-hero-size");
      const target = TUNE.desk.barX * VW - cssPx("--space-4");
      const hi = Math.max(floor, Math.min(TUNE.desk.bigMax * SH, cap === void 0 ? Infinity : cap));
      for (let i = 0; i < 2; i++) {
        const r = textRect(el.big);
        out.size = clamp(Math.floor(out.size * (target - r.left) / (r.right - r.left) * 10) / 10, floor, hi);
        el.big.style.fontSize = out.size + "px";
      }
    }
    const top0 = el.hero.getBoundingClientRect().top - el.hero.offsetTop;
    out.bigBottom = el.big.getBoundingClientRect().bottom - top0;
    out.bottom = Math.max(...[...el.hero.children].map((n) => n.getBoundingClientRect().bottom)) - top0;
    return out;
  }
  function deskFit(VW, SH, heroBottom) {
    const T = TUNE.desk, sp4 = cssPx("--space-4");
    const span = GEOM.shadow - BOX.y0;
    const top0 = heroBottom + sp4;
    const sFit = Math.min((T.groundAt * SH - top0) / TALL, (SH - sp4 - top0) / span);
    const sMin = T.boxMin * VW / BOX.w;
    const bottomForMin = Math.min(T.groundAt * SH - TALL * sMin, SH - sp4 - span * sMin) - sp4;
    return { sFit, sMin, bottomForMin };
  }
  function heroAndFrame(VW, SH, LH, desk, grow) {
    let hero = fitHero(VW, SH, desk);
    if (desk) {
      const f = deskFit(VW, SH, hero.bottom);
      if (f.sFit < f.sMin) {
        hero = Object.assign(fitHero(VW, SH, desk, hero.size - (hero.bottom - f.bottomForMin)), { shrunk: true });
      }
    }
    const F = frame0(VW, SH, LH, desk, hero.bottom, grow);
    hero.besideBox = desk && F.boxTop - hero.bigBottom < cssPx("--space-4");
    return { hero, F };
  }
  function textRect(node) {
    const r = document.createRange();
    r.selectNodeContents(node);
    return r.getBoundingClientRect();
  }
  const safeLeft = () => el.probe ? parseFloat(getComputedStyle(el.probe).paddingLeft) || 0 : 0;
  const safeRight = () => el.probe ? parseFloat(getComputedStyle(el.probe).paddingRight) || 0 : 0;
  function frame0(VW, SH, LH, desk, heroBottom, grow) {
    const sp1 = cssPx("--space-1"), sp3 = cssPx("--space-3"), sp4 = cssPx("--space-4"), sp5 = cssPx("--space-5");
    const stroke = cssPx("--stroke-line");
    const span = GEOM.shadow - BOX.y0;
    let H = SH, s0, x, boxTop;
    const top0 = heroBottom + sp4;
    if (desk) {
      const T2 = TUNE.desk;
      const { sFit } = deskFit(VW, SH, heroBottom);
      s0 = clamp(sFit, T2.boxFloor * VW / BOX.w, T2.boxMax * VW / BOX.w);
      x = T2.barX * VW;
      const lx = x - stroke / 2;
      x += Math.round(lx) - lx;
      const left = x - (B.cx - BOX.x0) * s0;
      if (left < sp5 && left > -T2.leftOut * BOX.w * s0) s0 = (x - sp5) / (B.cx - BOX.x0);
      const groundY = Math.min(T2.groundAt * SH, SH - sp4 - (GEOM.shadow - GEOM.ground) * s0);
      boxTop = Math.max(groundY - TALL * s0, top0);
      if (grow) H = Math.max(SH, boxTop + span * s0 + sp4);
    } else {
      const T2 = TUNE.phone;
      const gapMin = sp4;
      const right = BOX.x1 - B.cx;
      const edge = VW - safeRight() - sp3;
      const [xMin, xMax] = T2.barX.map((f) => f * VW);
      const sFill = (SH - sp4 - heroBottom - gapMin) / span;
      const sRight = (edge - xMin) / right;
      s0 = Math.min(sFill, sRight);
      const short = mqShort.matches;
      if (short) {
        s0 = Math.min(s0, (SH - sp4 - heroBottom - gapMin) / (B.y1 - BOX.y0));
      } else {
        s0 = Math.max(s0, T2.boxMin * VW / BOX.w);
      }
      s0 = Math.min(s0, T2.devMax / (window.devicePixelRatio || 1));
      x = clamp(edge - right * s0, xMin, xMax);
      boxTop = SH - sp4 - span * s0;
      if (short || boxTop < heroBottom + gapMin) {
        boxTop = heroBottom + gapMin;
        if (grow) H = Math.max(SH, boxTop + span * s0 + sp4);
      }
    }
    const P0 = { x, y: boxTop + (B.cy - BOX.y0) * s0 };
    const P1x = desk ? x : Math.max(sp3, safeLeft() + sp1) + stroke / 2;
    const T = desk ? TUNE.desk : TUNE.phone;
    let S = Math.min(T.S, TUNE.barMax * SH / (B.h * s0));
    if (!desk) S = Math.min(S, 2 * P1x / (B.w * s0));
    S = Math.max(1.01, S);
    const sk = s0 * S, barH = B.h * sk;
    const P1 = { x: P1x, y: Math.max(TUNE.barEnd * SH, sp5 + barH / 2, LH ? LH - (GEOM.base - B.cy) * sk : 0) };
    P1.y += Math.ceil(P1.y - barH / 2) - (P1.y - barH / 2);
    return { s0, P0, P1, S, stroke, boxTop, H, top0 };
  }
  const EASE_FROM = 0.45;
  function zoomS(p) {
    const s = Math.min(p, TUNE.zoomEnd) / TUNE.zoomEnd, s1 = EASE_FROM / TUNE.zoomEnd;
    if (s <= s1) return s;
    const u = (s - s1) / (1 - s1);
    return s1 + (1 - s1) * (u + 3 * u * u - 5 * u * u * u + 2 * u * u * u * u);
  }
  function camera(L, p) {
    const k = Math.pow(L.S, zoomS(p));
    const t = (k - 1) / (L.S - 1);
    const x = L.P0.x + (L.P1.x - L.P0.x) * t;
    const y = L.P0.y + (L.P1.y - L.P0.y) * t;
    const sk = L.s0 * k;
    const left = x - B.cx * sk;
    const top = y - B.cy * sk;
    return { k, x, y, sk, left, top, right: left + SRC.w * sk, bottom: top + SRC.h * sk };
  }
  function layoutMotion() {
    const VW = el.stage.clientWidth;
    const SH = el.stage.clientHeight;
    const LH = el.frame.clientHeight;
    const pin = el.wrap.offsetHeight - SH;
    const desk = mqDesk.matches;
    const { hero, F } = heroAndFrame(VW, SH, LH, desk, false);
    const L = Object.assign({ VW, SH, LH, pin, desk, hero, heroShift: cssPx("--space-6") }, F);
    const sk = L.s0 * L.S;
    L.bar1 = { left: L.P1.x + (B.x0 - B.cx) * sk, top: L.P1.y + (B.y0 - B.cy) * sk, width: B.w * sk, height: B.h * sk };
    L.lineX = L.P1.x - L.stroke / 2;
    root.style.setProperty("--sb-line-x", L.lineX + "px");
    const wTop = el.wrap.getBoundingClientRect().top;
    const dot = getComputedStyle(stop1, "::before");
    L.dotY = stop1.getBoundingClientRect().top - wTop + parseFloat(dot.top) + parseFloat(dot.height) / 2;
    L.titleBottom = stop1.querySelector(".sb-sec__title").getBoundingClientRect().bottom - wTop;
    L.meet = clamp((L.titleBottom - SH) / pin, TUNE.draw0 + 0.01, 1);
    L.meetY = L.dotY - L.meet * pin;
    L.slotTop = L.bar1.top + L.bar1.height - L.stroke;
    L.slotH = Math.max(1, L.meetY - L.slotTop);
    el.slot.style.top = L.slotTop + "px";
    el.slot.style.height = L.slotH + "px";
    if (window.sbSmooth) sbSmooth.edge("stage", [wTop + scrollY + L.meet * pin]);
    return L;
  }
  function layoutStatic() {
    const VW = el.stage.clientWidth;
    const SVH = el.probe.clientHeight;
    const desk = mqDesk.matches;
    const { hero, F } = heroAndFrame(VW, SVH, 0, desk, true);
    const L = Object.assign({ VW, SH: F.H, desk, static: true, hero }, F);
    el.stage.style.height = F.H + "px";
    el.photo.style.transform = `translate(${F.P0.x - B.cx * F.s0}px, ${F.P0.y - B.cy * F.s0}px) scale(${F.s0})`;
    const sk = F.s0 * F.S;
    const barBottom = F.P1.y + (B.y1 - B.cy) * sk;
    el.near.style.height = Math.round(barBottom) + "px";
    el.nearLayer.style.transform = `translate(${F.P1.x - B.cx * sk}px, ${F.P1.y - B.cy * sk}px) scale(${sk})`;
    L.nearBarBottom = barBottom;
    L.lineX = F.P1.x - F.stroke / 2;
    root.style.setProperty("--sb-line-x", L.lineX + "px");
    return L;
  }
  function render(p) {
    const L = lay;
    if (!L || L.static) return;
    const h = ramp(p, TUNE.heroOut);
    put(el.hero, "transform", `translateY(${-h * L.heroShift}px)`);
    put(el.hero, "opacity", String(1 - h));
    put(el.hero, "pointerEvents", h > 0.5 ? "none" : "");
    const c = camera(L, p);
    put(el.photo, "transform", `translate(${c.left}px, ${c.top}px) scale(${c.sk})`);
    put(el.nearLive, "opacity", String(ramp(p, TUNE.nearIn)));
    const v = ramp(p, TUNE.veil);
    put(el.veil, "opacity", String(v));
    put(el.photo, "opacity", v < 1 ? "1" : "0");
    const u = ramp(p, TUNE.narrow);
    put(el.bandSignal, "opacity", String(ramp(p, TUNE.bandIn) * (1 - u)));
    put(el.bandLine, "opacity", p >= TUNE.narrow[0] ? "1" : "0");
    const bw = L.bar1.width + u * (L.stroke - L.bar1.width);
    const bx = L.P1.x - bw / 2, top = L.bar1.top, bot = L.bar1.top + L.bar1.height, sc = bw / BAND_BOX;
    const tEnd = `translate(${bx}px, ${top}px) scale(${sc})`;
    const tMid = `translate(${bx}px, ${top + bw / 2}px) scale(${sc}, ${Math.max(0, bot - top - bw) / BAND_BOX})`;
    const tEnd2 = `translate(${bx}px, ${bot - bw}px) scale(${sc})`;
    for (const g of bandGroups) {
      put(g[0], "transform", tEnd);
      put(g[1], "transform", tMid);
      put(g[2], "transform", tEnd2);
    }
    const head = L.slotTop + ramp(p, [TUNE.draw0, L.meet]) * (L.meetY - L.slotTop);
    const ty = head > L.slotTop ? head - (L.slotTop + L.slotH) : -L.slotH - 2;
    put(el.slotLine, "transform", `translateY(${ty}px)`);
  }
  function progress() {
    if (forced !== null) return forced;
    if (!lay || lay.static) return 0;
    return clamp(-(el.wrap.getBoundingClientRect().top + smOff()) / lay.pin, 0, 1);
  }
  const SM = window.sbSmooth;
  const smOff = () => SM ? SM.off() : 0;
  function loadNear() {
    if (nearRequested) return;
    nearRequested = true;
    const pic = el.nearLive.parentElement;
    for (const s of pic.querySelectorAll("source[data-srcset]")) s.srcset = s.dataset.srcset;
    if (el.nearLive.dataset.srcset) el.nearLive.srcset = el.nearLive.dataset.srcset;
    el.nearLive.src = el.nearLive.dataset.src;
    const open = () => {
      if (pic.classList.contains("is-decoded")) return;
      if (motion && lastP > TUNE.nearIn[0]) pic.classList.add("is-fading");
      pic.classList.add("is-decoded");
    };
    el.nearLive.decode().then(open, open);
  }
  function tick(ts) {
    rafId = 0;
    if (!running) return;
    if (SM) SM.sync(ts);
    const p = progress();
    if (p !== lastP) {
      lastP = p;
      render(p);
      if (p > 0) loadNear();
    }
    rafId = requestAnimationFrame(tick);
  }
  function start() {
    if (!running) {
      running = true;
      rafId = requestAnimationFrame(tick);
    }
  }
  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
  const io = new IntersectionObserver((entries) => {
    const vis = entries[entries.length - 1].isIntersecting;
    if (!motion) return;
    lastP = progress();
    render(lastP);
    if (vis) start();
    else stop();
  });
  function relayout() {
    lay = motion ? layoutMotion() : layoutStatic();
    lastP = progress();
    render(lastP);
    if (motion && lastP > 0) loadNear();
  }
  let pending = 0;
  function schedule() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const want = wantMotion();
      if (want !== motion) setMotion(want);
      else relayout();
    });
  }
  function scrollToProgress(p) {
    const top = el.wrap.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + p * lay.pin);
    if (SM) SM.snap();
  }
  function clearInline() {
    const nodes = [el.hero, el.photo, el.veil, el.band, el.slot, el.stage, el.near, el.nearLayer, el.bandSignal, el.bandLine, ...bandGroups.flat(), el.slotLine, el.nearLive, el.big];
    for (const n of nodes) {
      if (!n) continue;
      for (const prop of ["transform", "opacity", "fontSize", "pointerEvents"]) n.style[prop] = "";
      if (n !== el.photo && n !== el.nearLayer && n !== el.nearLive) n.style.height = "";
      last.delete(n);
    }
  }
  function setMotion(on) {
    if (on === motion) return;
    motion = on;
    root.classList.toggle("sb-motion", on);
    root.classList.toggle("sb-static", !on);
    stop();
    clearInline();
    relayout();
    if (motion) {
      io.observe(el.wrap);
    } else {
      io.unobserve(el.wrap);
    }
  }
  mqReduce.addEventListener("change", schedule);
  mqShort.addEventListener("change", schedule);
  window.addEventListener("resize", schedule);
  window.addEventListener("orientationchange", schedule);
  mqDesk.addEventListener("change", schedule);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) relayout();
  });
  window.sbStage = { loadNear() {
    loadNear();
  }, setProgress(p) {
    forced = p === null || p === void 0 ? null : clamp(+p, 0, 1);
    if (forced !== null && lay && !lay.static) scrollToProgress(forced);
    lastP = progress();
    render(lastP);
    if (lastP > 0) loadNear();
    return lastP;
  }, geometry() {
    if (!lay) return null;
    const p = progress();
    const r = el.photo.getBoundingClientRect();
    const scale = r.width / SRC.w;
    const box = (n) => {
      const b = n.getBoundingClientRect();
      return { left: b.left, top: b.top, width: b.width, height: b.height };
    };
    const onPhoto = (R) => ({ left: r.left + R.x0 * scale, top: r.top + R.y0 * scale, width: R.w * scale, height: R.h * scale });
    const s3 = el.s3.getBoundingClientRect();
    const s3Line = parseFloat(getComputedStyle(el.s3, "::before").left);
    const bigRange = document.createRange();
    bigRange.selectNodeContents(el.big);
    const big = bigRange.getBoundingClientRect();
    const tops = new Set();
    const tw = document.createTreeWalker(el.big, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const r2 = document.createRange();
      r2.selectNodeContents(t);
      for (const q2 of r2.getClientRects()) if (q2.width > 0) tops.add(Math.round(q2.top));
    }
    const bigLines = tops.size;
    const union = (g) => {
      const rs = g.map((n) => n.getBoundingClientRect());
      const l = Math.min(...rs.map((q2) => q2.left)), t = Math.min(...rs.map((q2) => q2.top));
      const rr = Math.max(...rs.map((q2) => q2.right)), bb = Math.max(...rs.map((q2) => q2.bottom));
      return { left: l, top: t, width: rr - l, height: bb - t };
    };
    const dcs = getComputedStyle(stop1, "::before"), sr = stop1.getBoundingClientRect();
    const out = { mode: lay.desk ? "desk" : "phone", motion, p, S: lay.S, s0: lay.s0, boxVw: BOX.w * lay.s0 / lay.VW, lineX: lay.lineX, lineCenter: lay.lineX + lay.stroke / 2, s3LineX: s3.left + s3Line, s3Top: s3.top, photoBar: onPhoto(B), photoBox: onPhoto(BOX), photoFace: onPhoto(FACE), photoNear: onPhoto(NEAR), visibleSrc: { x0: -r.left / scale, x1: (lay.VW - r.left) / scale, y0: -r.top / scale, y1: (lay.SH - r.top) / scale }, photoEdges: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, heroBig: { left: big.left, top: big.top, right: big.right, bottom: big.bottom, fontSize: parseFloat(getComputedStyle(el.big).fontSize), lines: bigLines }, heroBottom: lay.hero.bottom, heroBigBottom: lay.hero.bigBottom, heroBesideBox: !!lay.hero.besideBox, heroShrunk: !!lay.hero.shrunk, boxTop0: lay.boxTop, bigToBoxTop0: lay.boxTop - lay.hero.bigBottom, barX0: lay.P0.x, bar0: { top: lay.boxTop + (B.y0 - BOX.y0) * lay.s0, bottom: lay.boxTop + (B.y1 - BOX.y0) * lay.s0 }, shadow0: lay.boxTop + (GEOM.shadow - BOX.y0) * lay.s0, devPerSrc0: lay.s0 * (window.devicePixelRatio || 1), safeLeft: safeLeft(), safeRight: safeRight(), baseY: r.top + GEOM.base * scale, heroPointer: getComputedStyle(el.hero).pointerEvents, nearDecoded: el.nearLive.parentElement.classList.contains("is-decoded"), station: { dotCx: sr.left + parseFloat(dcs.left) + parseFloat(dcs.width) / 2, dotCy: sr.top + parseFloat(dcs.top) + parseFloat(dcs.height) / 2, dotR: parseFloat(dcs.width) / 2, title: box(stop1.querySelector(".sb-sec__title")), name: box(stop1.querySelector(".sb-stop__name")) }, go: box(el.go), hero: box(el.hero) };
    if (!lay.static) {
      const c = camera(lay, p);
      Object.assign(out, { k: c.k, pin: lay.pin, stageHeight: lay.SH, frameHeight: lay.LH, heroOpacity: +getComputedStyle(el.hero).opacity, nearOpacity: +getComputedStyle(el.nearLive).opacity, veilOpacity: +getComputedStyle(el.veil).opacity, band: union(bandGroups[1]), bandLine: union(bandGroups[0]), slot: box(el.slot), slotLine: box(el.slotLine), lineHead: Math.min(el.slotLine.getBoundingClientRect().bottom, el.slot.getBoundingClientRect().bottom), meet: lay.meet, meetY: lay.meetY, bandBottomToMeet: lay.meetY - (lay.bar1.top + lay.bar1.height), bar1: lay.bar1, drawFrom: TUNE.draw0, nearLoaded: el.nearLive.complete && el.nearLive.naturalWidth > 0 });
    } else {
      Object.assign(out, { stageRect: box(el.stage), near: box(el.near), nearLayer: box(el.nearLayer), nearBarBottom: lay.nearBarBottom });
    }
    return out;
  } };
  relayout();
  if (motion) {
    if (forced !== null) {
      scrollToProgress(forced);
      lastP = progress();
      render(lastP);
      loadNear();
    }
    io.observe(el.wrap);
  }
  root.classList.add("sb-ready");
})();
