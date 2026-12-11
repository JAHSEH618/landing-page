(() => {
  "use strict";
  const root = document.documentElement;
  const sec = document.querySelector(".sb-sec--agents");
  if (!sec || typeof HTMLDialogElement !== "function" || !("showModal" in HTMLDialogElement.prototype) || typeof Element.prototype.animate !== "function") return;
  const tiles = [...sec.querySelectorAll(".sb-tile")].filter((t) => t.querySelector("template.sb-tile__demo[data-agent]"));
  if (!tiles.length) return;
  const OPEN = { damping: 0.84, response: 0.5 };
  const CLOSE = { damping: 1, response: 0.34 };
  const SETTLE_X = 5e-4, SETTLE_V = 5e-3;
  const BODY_IN = [0.55, 0.95];
  const GHOST_OUT = [0, 0.3];
  const DEMO_DELAY = 260;
  const FADE_IN = 220, FADE_OUT = 165;
  const LOOP = 7.6;
  const PH = { read: 0.05, check: 1.6, deliver: 4.3, done: 6.5, out: 6.9, gone: 7.3 };
  const AT = { read: 1.5, check: 3.85, deliver: 6.3, final: 6.85 };
  const AT_KEY = { research: { check: 4.28 }, gov: { check: 4.28 }, corp: { check: 4.28 }, law: { check: 4.28 } };
  const atOf = (step) => cur && AT_KEY[cur.key] && AT_KEY[cur.key][step] || AT[step];
  const SP_IN = { damping: 0.8, response: 0.5 };
  const SP_POP = { damping: 0.6, response: 0.32 };
  const SP_FLY = { damping: 0.86, response: 0.55 };
  const hasLinear = !!(window.CSS && CSS.supports && CSS.supports("transition-timing-function", "linear(0, 1)"));
  const cssVar = (n, fb) => getComputedStyle(root).getPropertyValue(n).trim() || fb;
  const EASE_OUT = cssVar("--ease-out", "cubic-bezier(0.23, 1, 0.32, 1)");
  const EASE_IN_OUT = cssVar("--ease-in-out", "cubic-bezier(0.65, 0, 0.35, 1)");
  const qs = new URLSearchParams(location.search);
  const debugStep = AT[qs.get("agstep")] !== void 0 ? qs.get("agstep") : null;
  function stepPos(z, w, t) {
    if (z < 1) {
      const wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
    }
    return 1 - Math.exp(-w * t) * (1 + w * t);
  }
  const settleCache = new Map();
  function settleTime(p) {
    const k = p.damping + "/" + p.response;
    if (!settleCache.has(k)) {
      const w = 2 * Math.PI / p.response;
      let last = 0;
      for (let t = 0; t < 4; t += 1 / 480) if (Math.abs(1 - stepPos(p.damping, w, t)) > 1e-3) last = t;
      settleCache.set(k, last + 1 / 480);
    }
    return settleCache.get(k);
  }
  const easeCache = new Map();
  function spring(p, dur) {
    const d = dur || settleTime(p);
    const k = p.damping + "/" + p.response + "/" + d.toFixed(3);
    if (!easeCache.has(k)) {
      if (!hasLinear) easeCache.set(k, EASE_OUT);
      else {
        const w = 2 * Math.PI / p.response, n = 40, pts = [];
        for (let i = 0; i < n; i++) pts.push(i === n - 1 ? 1 : +stepPos(p.damping, w, d * i / (n - 1)).toFixed(4));
        easeCache.set(k, "linear(" + pts.join(", ") + ")");
      }
    }
    return { ease: easeCache.get(k), dur: d };
  }
  const tween = (ease, dur) => ({ ease, dur });
  const sp = { x0: 0, v0: 0, target: 0, t0: 0, p: OPEN };
  function spAt(now) {
    const t = Math.max(0, (now - sp.t0) / 1e3), z = sp.p.damping, w = 2 * Math.PI / sp.p.response;
    const d0 = sp.x0 - sp.target, v0 = sp.v0;
    let d, v;
    if (z < 1) {
      const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * t), c = Math.cos(wd * t), s = Math.sin(wd * t);
      d = e * (d0 * c + (v0 + z * w * d0) / wd * s);
      v = e * (v0 * c - (z * w * v0 + w * w * d0) / wd * s);
    } else {
      const e = Math.exp(-w * t), b = v0 + w * d0;
      d = (d0 + b * t) * e;
      v = (v0 - w * b * t) * e;
    }
    return { x: sp.target + d, v };
  }
  function spJump(x) {
    sp.x0 = x;
    sp.v0 = 0;
    sp.target = x;
    sp.t0 = performance.now();
  }
  function spTo(target, p) {
    const now = performance.now(), s = spAt(now);
    Object.assign(sp, { x0: s.x, v0: s.v, target, p, t0: now });
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };
  const lerpRect = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: Math.max(1, lerp(a.w, b.w, t)), h: Math.max(1, lerp(a.h, b.h, t)) });
  const px = (v) => Math.round(v * 100) / 100 + "px";
  function radiusOf(el) {
    return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  }
  function corners(inner, outer, r) {
    const L = Math.abs(inner.x - outer.x) < 1.5, T3 = Math.abs(inner.y - outer.y) < 1.5;
    const R = Math.abs(inner.x + inner.w - outer.x - outer.w) < 1.5, B = Math.abs(inner.y + inner.h - outer.y - outer.h) < 1.5;
    return [T3 && L ? r : 0, T3 && R ? r : 0, B && R ? r : 0, B && L ? r : 0];
  }
  function objPos(img) {
    const v = getComputedStyle(img).objectPosition.split(/\s+/);
    const f = (s) => /%$/.test(s) ? parseFloat(s) / 100 : 0.5;
    return [f(v[0] || "50%"), f(v[1] || "50%")];
  }
  function zoomOf(img) {
    const t = getComputedStyle(img).transform;
    if (!t || t === "none") return 1;
    try {
      return new DOMMatrixReadOnly(t).a || 1;
    } catch (e) {
      return 1;
    }
  }
  function cover(box, nat, pos, zoom) {
    const s = Math.max(box.w / nat.w, box.h / nat.h), iw = nat.w * s, ih = nat.h * s;
    const x = box.x + (box.w - iw) * pos[0], y = box.y + (box.h - ih) * pos[1];
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    return { x: cx + (x - cx) * zoom, y: cy + (y - cy) * zoom, w: iw * zoom, h: ih * zoom };
  }
  const insetVp = (r, vw, vh, rad) => `inset(${px(r.y)} ${px(vw - r.x - r.w)} ${px(vh - r.y - r.h)} ${px(r.x)} round ${rad.map(px).join(" ")})`;
  const NS = "http://www.w3.org/2000/svg";
  function h(tag, attrs, kids) {
    const e = tag.startsWith("svg:") ? document.createElementNS(NS, tag.slice(4)) : document.createElement(tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (kids) {
      for (const c of kids) if (c) e.appendChild(c);
    }
    return e;
  }
  const dlg = h("dialog", { class: "sb-ag", role: "dialog", "aria-labelledby": "sb-ag-name", "aria-modal": "true" });
  const scrim = h("div", { class: "sb-ag__scrim" });
  const bg = h("div", { class: "sb-ag__bg", "aria-hidden": "true" });
  const mediaImg = h("img", { alt: "", decoding: "async" });
  const media = h("div", { class: "sb-ag__media", "aria-hidden": "true" }, [mediaImg]);
  const ghost = h("div", { class: "sb-ag__ghost", "aria-hidden": "true" });
  const picImg = h("img", { alt: "", decoding: "async" });
  const pic = h("figure", { class: "sb-ag__pic", "aria-hidden": "true" }, [picImg]);
  const nameEl = h("h2", { class: "sb-ag__name", id: "sb-ag-name" });
  const stepsEl = h("ol", { class: "sb-ag__steps" });
  const demo = h("div", { class: "sb-ag__demo", "aria-hidden": "true" });
  const body = h("div", { class: "sb-ag__body" }, [nameEl, stepsEl, demo]);
  const closeBtn = h("button", { class: "sb-ag__close", type: "button", "aria-label": "关闭" });
  closeBtn.appendChild(h("svg:svg", { viewBox: "0 0 14 14", "aria-hidden": "true" }, [h("svg:path", { d: "M1.5 1.5l11 11M12.5 1.5l-11 11" })]));
  const scroller = h("div", { class: "sb-ag__scroll" }, [pic, body]);
  const card = h("div", { class: "sb-ag__card", tabindex: "-1" }, [scroller, closeBtn]);
  dlg.append(scrim, bg, media, ghost, h("div", { class: "sb-ag__wrap" }, [card]));
  sec.appendChild(dlg);
  const items = tiles.map((tile) => {
    const tpl = tile.querySelector("template.sb-tile__demo");
    const name = tile.querySelector(".sb-tile__name");
    const label = (name ? name.textContent.replace(/\s+/g, " ").trim() : "") + "，展开演示";
    const btn = h("button", { class: "sb-tile__open", type: "button", "aria-label": label, "aria-haspopup": "dialog" });
    tile.appendChild(btn);
    const steps = [...tpl.content.querySelectorAll("li")].map((li) => {
      const b = li.querySelector("b");
      return { k: b ? b.textContent.trim() : "", v: li.textContent.replace(b ? b.textContent : "", "").trim() };
    });
    const it = { key: tpl.dataset.agent, tile, btn, name, steps, picEl: tile.querySelector(".sb-tile__img"), img: tile.querySelector(".sb-tile__img img"), text: tile.querySelector(".sb-tile__text") };
    btn.addEventListener("click", () => open(it));
    btn.addEventListener("pointerenter", () => prime(it));
    btn.addEventListener("focus", () => prime(it));
    return it;
  });
  sec.classList.add("sb-ag-on");
  sec.addEventListener("touchstart", () => {
  }, { passive: true });
  let state = "closed";
  let cur = null, reduced = false, raf = 0, G = null;
  const isReduced = () => root.classList.contains("sb-static") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  function prime(it) {
    if (state !== "closed") return;
    const src = it.img.currentSrc || it.img.src;
    if (src && picImg.getAttribute("src") !== src) picImg.src = src;
    if (src && mediaImg.getAttribute("src") !== src) mediaImg.src = src;
  }
  function fill(it) {
    nameEl.innerHTML = it.name ? it.name.innerHTML : "";
    stepsEl.replaceChildren(...it.steps.map((s) => h("li", { class: "sb-ag__step" }, [h("i", { class: "sb-ag__dot", "aria-hidden": "true" }), h("span", { class: "sb-ag__k" }, [document.createTextNode(s.k)]), h("span", { class: "sb-ag__v" }, [document.createTextNode(s.v)])])));
    prime(it);
    picImg.style.objectPosition = getComputedStyle(it.img).objectPosition;
  }
  const phoneMQ = matchMedia("(max-width: 39.99rem)");
  const fillMQ = matchMedia("(min-width: 40rem) and (min-height: 45rem)");
  function demoKind() {
    if (phoneMQ.matches) return "tall";
    const r = demo.getBoundingClientRect();
    if (r.width > 0 && r.width / VB.wide[0] < 0.615) return "tall";
    if (!fillMQ.matches) return "wide";
    return r.height > 0 && r.width / r.height < 1 ? "tall" : "wide";
  }
  function buildInto(it) {
    const kind = demoKind();
    const built2 = buildDemo(it.key, [...stepsEl.children], kind);
    demo.style.setProperty("--ag-ar", built2.W + " / " + built2.H);
    demo.replaceChildren(built2.svg);
    it.tl = built2.tl;
    it.kind = kind;
    it.dims = [built2.W, built2.H];
    fitLegend(it);
  }
  function fitLegend(it) {
    const r = demo.getBoundingClientRect();
    const s = Math.min(r.width / it.dims[0], r.height / it.dims[1]);
    if (!(s > 0)) return;
    const k = Math.min(1 / s, it.kind === "tall" ? 15 / 14 : Infinity);
    demo.style.setProperty("--ag-legend-k", k.toFixed(4));
  }
  function measure() {
    const vp = rectOf(dlg);
    const T3 = rectOf(cur.tile), Mt = rectOf(cur.picEl), C = rectOf(card);
    const P = rectOf(pic);
    const top = Math.max(P.y, C.y), bot = Math.min(P.y + P.h, C.y + C.h);
    const Mf = { x: P.x, y: top, w: P.w, h: Math.max(1, bot - top) };
    const rT = radiusOf(cur.tile), rC = radiusOf(card);
    const nat = { w: cur.img.naturalWidth || +cur.img.getAttribute("width") || 4, h: cur.img.naturalHeight || +cur.img.getAttribute("height") || 3 };
    const posT = objPos(cur.img), posC = objPos(picImg);
    const zT = zoomOf(cur.img);
    const a = cover(Mt, nat, posT, zT), b = cover(Mf, nat, posC, 1);
    const base = a.w > b.w ? a : b;
    mediaImg.style.width = px(base.w);
    mediaImg.style.height = px(base.h);
    G = { vw: vp.w, vh: vp.h, T: T3, Mt, C, Mf, rT, rC, nat, posT, posC, zT, baseW: base.w, cT: corners(Mt, T3, rT), cC: corners(Mf, C, rC) };
    const tr2 = rectOf(cur.text);
    const wrap = h("div", { class: cur.tile.className.replace(/\bis-lifted\b/, "") });
    wrap.appendChild(cur.text.cloneNode(true));
    Object.assign(wrap.style, { left: px(tr2.x), top: px(tr2.y), width: px(tr2.w) });
    ghost.replaceChildren(wrap);
    G.ghost = wrap;
    G.text = tr2;
  }
  function paint(x) {
    const xc = clamp(x, 0, 1);
    scrim.style.opacity = xc;
    const R = lerpRect(G.T, G.C, x), r = lerp(G.rT, G.rC, xc);
    bg.style.clipPath = insetVp(R, G.vw, G.vh, [r, r, r, r]);
    const M = lerpRect(G.Mt, G.Mf, x);
    media.style.clipPath = insetVp(M, G.vw, G.vh, G.cT.map((v, i) => lerp(v, G.cC[i], xc)));
    const g = cover(M, G.nat, [lerp(G.posT[0], G.posC[0], xc), lerp(G.posT[1], G.posC[1], xc)], lerp(G.zT, 1, xc));
    mediaImg.style.transform = `translate(${px(g.x)}, ${px(g.y)}) scale(${(g.w / G.baseW).toFixed(5)})`;
    ghost.style.opacity = 1 - smooth(GHOST_OUT[0], GHOST_OUT[1], x);
    G.ghost.style.transform = `translate(${px(R.x - G.T.x)}, ${px(R.y + R.h - G.T.y - G.T.h)})`;
    const o = smooth(BODY_IN[0], BODY_IN[1], x);
    body.style.opacity = o;
    closeBtn.style.opacity = o;
    card.style.clipPath = `inset(${px(R.y - G.C.y)} ${px(G.C.x + G.C.w - R.x - R.w)} ${px(G.C.y + G.C.h - R.y - R.h)} ${px(R.x - G.C.x)} round ${px(r)})`;
  }
  function clearPaint() {
    for (const el of [scrim, bg, media, ghost, body, closeBtn, card]) {
      el.style.opacity = "";
      el.style.clipPath = "";
    }
    ghost.replaceChildren();
  }
  function tick(now) {
    raf = 0;
    const s = spAt(now);
    const done = Math.abs(s.x - sp.target) < SETTLE_X && Math.abs(s.v) < SETTLE_V;
    paint(done ? sp.target : s.x);
    if (!done) {
      raf = requestAnimationFrame(tick);
      return;
    }
    if (sp.target === 1) toRest();
    else finish();
  }
  const run = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  function toRest() {
    state = "rest";
    card.classList.add("is-rest");
    dlg.classList.remove("is-morph");
    clearPaint();
  }
  function lock(on) {
    root.classList.toggle("sb-ag-lock", on);
  }
  function open(it) {
    if (state !== "closed") return;
    cur = it;
    fill(it);
    lock(true);
    dlg.showModal();
    buildInto(it);
    scroller.scrollTop = 0;
    body.scrollTop = 0;
    card.focus({ preventScroll: true });
    reduced = isReduced();
    if (reduced) {
      state = "rest";
      card.classList.add("is-rest");
      dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN, easing: EASE_OUT });
      startDemo(0);
      return;
    }
    measure();
    card.classList.remove("is-rest");
    dlg.classList.add("is-morph");
    spJump(0);
    paint(0);
    it.tile.classList.add("is-lifted");
    state = "opening";
    spTo(1, OPEN);
    run();
    startDemo(DEMO_DELAY);
  }
  function close() {
    if (state === "closed" || state === "closing" || state === "fading" || !cur) return;
    if (reduced) {
      state = "fading";
      dlg.getAnimations().forEach((a2) => a2.cancel());
      const a = dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_OUT, easing: EASE_IN_OUT, fill: "forwards" });
      a.onfinish = () => {
        a.cancel();
        finish();
      };
      return;
    }
    if (state === "rest") {
      measure();
      card.classList.remove("is-rest");
      dlg.classList.add("is-morph");
      spJump(1);
      paint(1);
    }
    state = "closing";
    spTo(0, CLOSE);
    run();
  }
  function reopen() {
    if (state !== "closing") return;
    state = "opening";
    spTo(1, OPEN);
    run();
  }
  function finish() {
    if (state === "closed") return;
    const it = cur;
    state = "closed";
    stopDemo();
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    dlg.classList.remove("is-morph");
    card.classList.remove("is-rest");
    clearPaint();
    if (dlg.open) dlg.close();
    lock(false);
    cur = null;
    if (it) {
      it.tile.classList.remove("is-lifted");
      it.btn.focus({ preventScroll: true });
    }
  }
  addEventListener("resize", () => {
    if (state === "closed" || !cur) return;
    if (demoKind() === cur.kind) {
      fitLegend(cur);
      return;
    }
    buildInto(cur);
    startDemo(0);
  });
  closeBtn.addEventListener("click", close);
  scrim.addEventListener("click", close);
  card.addEventListener("pointerdown", () => {
    if (state === "closing") reopen();
  });
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener("close", () => {
    if (state !== "closed") finish();
  });
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      e.preventDefault();
      closeBtn.focus();
    }
  });
  class TL {
    constructor() {
      this.m = new Map();
    }
    set(el, t, props, ease) {
      let a = this.m.get(el);
      if (!a) this.m.set(el, a = []);
      a.push({ t: Math.round(t * 1e4) / 1e4, props: props || {}, ease });
      return this;
    }
    to(el, t, props, s) {
      this.set(el, t, {}, s.ease);
      return this.set(el, t + s.dur, props);
    }
    jump(el, t, props, ease) {
      this.set(el, t, {});
      return this.set(el, t, props, ease);
    }
    build(D) {
      const out = [];
      for (const [el, stops] of this.m) {
        const s = stops.map((x, i) => ({ ...x, i })).sort((a, b) => a.t - b.t || a.i - b.i);
        const now = {};
        for (const st of s) for (const k in st.props) if (!(k in now)) now[k] = st.props[k];
        const kf = s.map((st) => {
          Object.assign(now, st.props);
          return { ...now, offset: clamp(st.t / D, 0, 1), easing: st.ease || "linear" };
        });
        if (kf[0].offset > 0) kf.unshift({ ...kf[0], offset: 0, easing: "linear" });
        if (kf[kf.length - 1].offset < 1) kf.push({ ...kf[kf.length - 1], offset: 1, easing: "linear" });
        out.push([el, kf]);
      }
      return out;
    }
  }
  const tr = (x, y) => `translate(${x}px, ${y}px)`;
  const T0 = tr(0, 0);
  const appear = (tl, el, t, from, s) => tl.set(el, 0, { opacity: 0, transform: from }).to(el, t, { opacity: 1, transform: T0 }, s || spring(SP_IN));
  const pop = (tl, el, t, from) => tl.set(el, 0, { opacity: 0, transform: from || "scale(0.4)" }).to(el, t, { opacity: 1, transform: "scale(1)" }, spring(SP_POP));
  const fadeIn = (tl, el, t, d) => tl.set(el, 0, { opacity: 0 }).to(el, t, { opacity: 1 }, tween(EASE_OUT, d || 0.3));
  function h_(tag, attrs, kids) {
    return h("svg:" + tag, attrs, kids);
  }
  const VB = { wide: [732, 536], tall: { research: [374, 436], gov: [374, 360], corp: [374, 430], law: [374, 382] } };
  function drawScene(key, tall) {
    const [W, H] = tall ? VB.tall[key] || VB.tall.research : VB.wide;
    const tl = new TL();
    const svg = h_("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMid meet", "aria-hidden": "true", focusable: "false" });
    const g = h_("g");
    svg.appendChild(g);
    sceneOf(key)(tl, g, tall, svg);
    return { svg, g, tl, W, H };
  }
  const built = new Set(), sceneOfSvg = new WeakMap();
  const keep = typeof WeakRef === "function" ? (o) => new WeakRef(o) : (o) => ({ deref: () => o });
  function refit() {
    if (!wCache.size) return 0;
    const old = [...wCache.entries()];
    wCache.clear();
    if (!old.some(([k, v]) => {
      const [fam, w, fs, ...rest] = k.split("|");
      return Math.abs(wOf(rest.join("|"), +fs, { w: +w, mono: fam === MONO }) - v) > 1e-3;
    })) return 0;
    let n = 0;
    for (const ref of built) {
      const svg = ref.deref(), b = svg && sceneOfSvg.get(svg);
      if (!b) {
        built.delete(ref);
        continue;
      }
      const nb = drawScene(b.key, b.tall);
      const oe = [...svg.querySelectorAll("*")], ne = [...nb.svg.querySelectorAll("*")];
      if (oe.length !== ne.length || oe.some((e, i) => e.tagName !== ne[i].tagName)) continue;
      const idx = new Map(ne.map((e, i) => [e, i]));
      ne.forEach((e, i) => {
        for (const a of e.attributes) if (oe[i].getAttribute(a.name) !== a.value) {
          oe[i].setAttribute(a.name, a.value);
          n++;
        }
      });
      const nkf = new Map(nb.tl.build(LOOP));
      for (const [e, stops] of nb.tl.m) {
        const o = oe[idx.get(e)];
        if (!o || JSON.stringify(b.tl.m.get(o)) === JSON.stringify(stops)) continue;
        b.tl.m.set(o, stops);
        o.getAnimations().forEach((a) => {
          if (a.effect && a.effect.getTiming().duration === LOOP * 1e3) a.effect.setKeyframes(nkf.get(e));
        });
        n++;
      }
    }
    return n;
  }
  if (document.fonts) {
    if (document.fonts.ready) document.fonts.ready.then(refit, () => {
    });
    if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", refit);
  }
  function buildDemo(key, stepLis, kind) {
    const tall = kind === "tall";
    const { svg, g, tl, W, H } = drawScene(key, tall);
    sceneOfSvg.set(svg, { key, tall, tl });
    built.add(keep(svg));
    tl.set(g, 0, { opacity: 1 }).to(g, PH.out, { opacity: 0 }, tween(EASE_IN_OUT, PH.gone - PH.out));
    const agv = (n, fb) => getComputedStyle(document.querySelector(".agents") || root).getPropertyValue(n).trim() || fb;
    const C = { ink: agv("--ag-ink", "#0f1114"), muted: agv("--ink-muted", "#575c63"), lineStrong: agv("--line-strong", "#878c93"), ok: cssVar("--ag-ok", "#2a6fdb") };
    const okClear = (() => {
      const m = C.ok.match(/^#([0-9a-f]{6})$/i);
      if (!m) return "rgba(42, 111, 219, 0)";
      const n = parseInt(m[1], 16);
      return `rgba(${n >> 16}, ${n >> 8 & 255}, ${n & 255}, 0)`;
    })();
    const starts = [PH.read, PH.check, PH.deliver], ends = [PH.check, PH.deliver, PH.done];
    stepLis.forEach((li, i) => {
      const dot = li.querySelector(".sb-ag__dot");
      tl.set(li, 0, { color: C.muted }).to(li, starts[i], { color: C.ink }, tween(EASE_OUT, 0.3)).to(li, PH.out, { color: C.muted }, tween(EASE_IN_OUT, PH.gone - PH.out));
      tl.set(dot, 0, { backgroundColor: okClear, borderColor: C.lineStrong, transform: "scale(1)" }).to(dot, starts[i], { backgroundColor: C.ok, borderColor: C.ok, transform: "scale(1.5)" }, spring(SP_POP)).to(dot, ends[i], { transform: "scale(1)" }, tween(EASE_OUT, 0.3)).to(dot, PH.out, { backgroundColor: okClear, borderColor: C.lineStrong }, tween(EASE_IN_OUT, PH.gone - PH.out));
    });
    return { svg, tl, W, H };
  }
  const SANS = "'Source Han Sans SC','PingFang SC','Hiragino Sans GB',sans-serif", MONO = "'SF Mono',Menlo,monospace";
  const FS = 19.5, TF = 14;
  const NOTE = "示例内容，单位与数据均为虚构";
  let K = null;
  function agK() {
    const v = cssVar;
    return { paper: v("--ag-paper", "#eef1f4"), ink: v("--ag-paper-ink", "#0e1a2a"), inkM: v("--ag-paper-muted", "#4f5f74"), pen: v("--ag-pen", "#b53d09"), fl: v("--ag-flag", "#d9450c"), flSoft: v("--ag-flag-soft", "rgba(217,69,12,0.22)"), okSoft: v("--ag-ok-soft", "rgba(245,246,248,0.08)"), win: v("--ag-win", "#161b24"), winBar: v("--ag-win-bar", "#1c222c"), winRule: v("--ag-win-rule", "#2a303a"), w: v("--ag-win-ink", "#f5f6f8"), wm: v("--ag-win-muted", "#9aa0a8"), bar: "#d8dce0", edge: "#b4bdc8", sel: "rgba(245,246,248,0.07)", th: [1, 2, 3, 4, 5, 6].map((i) => v("--ag-th-" + i, ["#1e232c", "#2a303a", "#3a414c", "#4a525e", "#6b7480", "#9aa0a8"][i - 1])) };
  }
  const xesc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  function T(x, y, s, o = {}) {
    return `<text x="${x}" y="${y}" font-family="${o.mono ? MONO : SANS}" style="font-variant-numeric: tabular-nums; white-space: pre" font-size="${o.fs || FS}" font-weight="${o.w || 400}" fill="${o.fill || K.ink}"${o.anchor ? ` text-anchor="${o.anchor}"` : ""}${o.tr ? ` transform="${o.tr}"` : ""}>${xesc(s)}</text>`;
  }
  const T2 = (x, y, a, b, fs) => `<text x="${x}" y="${y}" font-family="${SANS}" style="white-space: pre" font-size="${fs}" fill="${K.ink}"><tspan font-weight="700">${xesc(a)}</tspan><tspan>${xesc(b)}</tspan></text>`;
  function F(s, cls) {
    const e = document.createElementNS(NS, "g");
    if (cls) e.setAttribute("class", cls);
    e.innerHTML = s;
    return e;
  }
  const tickS = (x, y, col, k = 1) => `<path d="M${x} ${y} l${3.5 * k} ${3.5 * k} l${6.5 * k} ${-7 * k}" fill="none" stroke="${col}" stroke-width="${1.8 * k}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const sqS = (x, y, s = 10) => `<rect x="${x}" y="${y - s / 2}" width="${s}" height="${s}" fill="${K.fl}"/>`;
  const ulS = (x1, x2, y, col, w = 1.6) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${col}" stroke-width="${w}"/>`;
  const okCircleS = (x, y, r = 10) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="none" stroke="${K.w}" stroke-width="1.5"/><path d="M${-r * 0.45} 0.3 l${r * 0.3} ${r * 0.3} l${r * 0.6} ${-r * 0.65}" fill="none" stroke="${K.w}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const winS = (x, y, w, h2, l, r, rx = 10, bar = 28, fs = FS) => `<rect x="${x}" y="${y}" width="${w}" height="${h2}" rx="${rx}" fill="${K.win}" stroke="${K.winRule}"/><path d="M${x} ${y + bar} V${y + rx} a${rx} ${rx} 0 0 1 ${rx} ${-rx} H${x + w - rx} a${rx} ${rx} 0 0 1 ${rx} ${rx} V${y + bar} Z" fill="${K.winBar}"/>` + (l ? T(x + 14, y + bar * 0.77, l, { fill: K.wm, fs }) : "") + (r ? T(x + w - 14, y + bar * 0.77, r, { fill: K.wm, anchor: "end", fs }) : "");
  const ruleS = (x1, x2, y) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${K.winRule}"/>`;
  const PCW = { "0": 11.7, "1": 7.82, "2": 11.7, "3": 11.7, "4": 11.7, "5": 11.7, "6": 11.7, "7": 10.67, "8": 11.7, "9": 11.7, "x": 9.93, ".": 5.15, "-": 11.8, " ": 6.49, "·": 9.76, "−": 16.07, ",": 5.15 };
  const wPCW = (s, fs) => [...s].reduce((a, c) => a + (PCW[c] !== void 0 ? PCW[c] / 19.5 : 1), 0) * fs;
  const BOLD = { w: 700 };
  const wCache = new Map();
  let mText = null;
  function measurer() {
    if (mText && mText.isConnected) return mText;
    if (!document.body || typeof SVGTextContentElement !== "function") return null;
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none";
    mText = document.createElementNS(NS, "text");
    mText.setAttribute("style", "font-variant-numeric: tabular-nums; white-space: pre");
    s.appendChild(mText);
    document.body.appendChild(s);
    return mText;
  }
  function measure1(s, fs, w, fam) {
    const m = measurer();
    if (!m || !s) return 0;
    m.setAttribute("font-family", fam);
    m.setAttribute("font-size", fs);
    m.setAttribute("font-weight", w);
    m.textContent = s;
    try {
      return m.getComputedTextLength();
    } catch (e) {
      return 0;
    }
  }
  function wOf(s, fs = FS, o = {}) {
    const fam = o.mono ? MONO : SANS, w = o.w || 400, k = fam + "|" + w + "|" + fs + "|" + s;
    if (!wCache.has(k)) {
      const v = measure1(s, fs, w, fam);
      wCache.set(k, v > 0 ? v : wPCW(s, fs));
    }
    return wCache.get(k);
  }
  const add = (g, s, cls) => {
    const e = F(s, cls);
    g.appendChild(e);
    return e;
  };
  const fadeOut = (tl, el, t, d) => tl.to(el, t, { opacity: 0 }, tween(EASE_OUT, d || 0.25));
  const blink = (tl, el, t, up, hold) => tl.set(el, 0, { opacity: 0 }).to(el, t, { opacity: 1 }, tween(EASE_OUT, up)).to(el, t + up + hold, { opacity: 0 }, tween(EASE_OUT, 0.2));
  const recolor = (tl, el, t, from, to) => tl.set(el, 0, { fill: from }).to(el, t, { fill: to }, tween(EASE_OUT, 0.2));
  function flySq(tl, g, x, y, s, from, t) {
    const e = add(g, sqS(x, y, s));
    const sp2 = spring(SP_FLY);
    tl.set(e, 0, { opacity: 0, transform: tr(from[0] - x - s / 2, from[1] - y) }).jump(e, t, { opacity: 1 }, sp2.ease).set(e, t + sp2.dur, { transform: T0 });
    return e;
  }
  function noteOn(svg, W, H, tall) {
    svg.appendChild(F(T(tall ? 362 : 716, tall ? H - 8 : 527, NOTE, { fill: K.wm, anchor: "end", fs: tall ? TF : FS })));
  }
  function barsS(G2) {
    const o = [`<path d="M${G2.x0} ${G2.top} V${G2.yb} H${G2.x1}" fill="none" stroke="${K.ink}" stroke-width="${G2.sw}"/>`];
    [0, 25, 50, 75, 100].forEach((v) => o.push(`<line x1="${G2.x0 - G2.tk}" y1="${G2.yv(v)}" x2="${G2.x0}" y2="${G2.yv(v)}" stroke="${K.ink}" stroke-width="${G2.sw}"/>`, T(G2.x0 - G2.tk - 4, G2.yv(v) + G2.fs / 3, String(v), { anchor: "end", fs: G2.fs })));
    o.push(T(0, 0, "存活率（%）", { anchor: "middle", fs: G2.fs, tr: `translate(${G2.ytx} ${G2.yv(50)}) rotate(-90)` }));
    R1.CAT.forEach((c, i) => o.push(`<line x1="${G2.cx(i)}" y1="${G2.yb}" x2="${G2.cx(i)}" y2="${G2.yb + G2.tk}" stroke="${K.ink}" stroke-width="${G2.sw}"/>`, T(G2.cx(i), G2.yb + G2.xl, c, { anchor: "middle", fs: G2.fs })));
    o.push(T((G2.x0 + G2.x1) / 2, G2.yb + G2.xt, "7c 浓度（μM）", { anchor: "middle", fs: G2.fs }));
    R1.PLOT.forEach((v, i) => {
      const x = G2.cx(i) - G2.bw / 2, y = G2.yv(v), e = R1.SD[i] * G2.k;
      o.push(`<rect x="${x}" y="${y}" width="${G2.bw}" height="${G2.yb - y}" fill="${K.bar}" stroke="${K.ink}" stroke-width="${G2.sw}"/>`, `<path d="M${G2.cx(i)} ${y - e} V${y + e} M${G2.cx(i) - G2.cap} ${y - e} H${G2.cx(i) + G2.cap} M${G2.cx(i) - G2.cap} ${y + e} H${G2.cx(i) + G2.cap}" stroke="${K.ink}" stroke-width="${G2.sw * 0.85}" fill="none"/>`);
    });
    return o.join("");
  }
  const R1 = { CAT: ["0", "1", "2.5", "5", "10", "20"], PLOT: [100, 96.2, 88.7, 79.5, 62.4, 31.8], SD: [1.68, 0.85, 1.37, 1.22, 1.57, 1.08], RAW: [[98.7, 101.9, 99.4], [97.1, 95.4, 96.1], [89.9, 87.2, 89], [80.3, 78.1, 80.1], [47.2, 50.3, 48.3], [33, 30.9, 31.5]], MEAN48: 48.6, FAIL: 4, FILES: [["图1", "7c_IC50.xlsx"], ["图2", "7c_克隆形成.xlsx"], ["图3a", "7c_MTT_24h.xlsx"], ["图3b", "7c_MTT_48h.xlsx"], ["图4", "7c_流式凋亡.xlsx"], ["图5", "7c_WB灰度.xlsx"], ["图6", "7c_瘤体积.xlsx"]], SCOPE: "图 1～6，7 份原始数据" };
  const NEW = { research(tl, g, tall, svg) {
    K = agK();
    const { RAW, PLOT, FAIL } = R1;
    if (tall) {
      const X02 = 72, SPC2 = 44, BW2 = 16, YB2 = 134, KK2 = 0.9, yv2 = (v) => YB2 - KK2 * v, cx2 = (i) => X02 + SPC2 * (i + 0.5);
      const GT = { x0: X02, x1: X02 + 6 * SPC2, top: 40, yb: YB2, k: KK2, yv: yv2, cx: cx2, bw: BW2, sw: 1.1, tk: 4, fs: TF, ytx: 31, xl: 17, xt: 35, cap: 3.5 };
      const paper2 = add(g, `<rect x="12" y="10" width="350" height="196" fill="${K.paper}"/>` + T(24, 32, "b", { w: 700, fs: 16 }) + barsS(GT) + T2(24, 196, "图 3", "  7c 对 HepG2 细胞存活率的影响", TF));
      appear(tl, paper2, 0.05, tr(-16, 0));
      const TWY = 214, trow = (i) => 292 + 20 * i, REP = [236, 292, 348];
      let ds2 = winS(12, TWY, 350, 194, "7c_MTT_48h.xlsx", "", 8, 24, TF).replace(`font-family="${SANS}"`, `font-family="${MONO}"`) + T(40, TWY + 42, "浓度", { fill: K.wm, fs: TF }) + T(292, TWY + 42, "复孔存活率（%）", { fill: K.wm, anchor: "middle", fs: TF }) + T(40, TWY + 60, "μM", { fill: K.wm, fs: TF }) + ["1", "2", "3"].map((v, j) => T(REP[j], TWY + 60, v, { fill: K.wm, anchor: "end", fs: TF })).join("") + `<line x1="22" y1="${TWY + 68}" x2="352" y2="${TWY + 68}" stroke="${K.winRule}"/>`;
      RAW.forEach((r, i) => {
        ds2 += T(40, trow(i) + 5, R1.CAT[i], { fill: K.w, fs: TF }) + r.map((v, j) => T(REP[j], trow(i) + 5, v.toFixed(1), { fill: K.w, anchor: "end", fs: TF })).join("");
      });
      const data2 = add(g, ds2);
      appear(tl, data2, 0.3, tr(0, 12));
      const TT = [1.86, 2.04, 2.22, 2.4, null, 3.41];
      TT.forEach((t, i) => {
        if (t === null) return;
        const ring = add(g, `<circle cx="${cx2(i)}" cy="${yv2(PLOT[i])}" r="8" fill="none" stroke="${K.ink}" stroke-width="1.1"/>`, "ag-pop");
        pop(tl, ring, t + 0.04);
        const tk = add(data2, tickS(20, trow(i), K.w, 0.8), "ag-pop");
        pop(tl, tk, t + 0.1);
      });
      const x2 = cx2(FAIL), y02 = yv2(PLOT[FAIL]), y1 = yv2(R1.MEAN48), lx = x2 + BW2 / 2 + 11;
      const frame = add(g, `<rect x="${x2 - BW2 / 2 - 3}" y="${y02 - 7}" width="${BW2 + 6}" height="14" fill="none" stroke="${K.fl}" stroke-width="1.5"/>` + T(x2, y02 - 11, "62.4", { fill: K.pen, w: 600, anchor: "middle", fs: TF }));
      fadeIn(tl, frame, 2.66, 0.2);
      const band = add(data2, `<rect x="13" y="${trow(FAIL) - 10}" width="348" height="20" fill="${K.flSoft}"/><rect x="190" y="${trow(FAIL) - 9.5}" width="164" height="19" rx="4" fill="none" stroke="${K.fl}" stroke-width="1.4"/>` + sqS(20, trow(FAIL), 8));
      data2.insertBefore(band, data2.firstChild.nextSibling);
      fadeIn(tl, band, 2.81, 0.2);
      const mean2 = add(g, `<circle cx="${x2}" cy="${y1}" r="4" fill="${K.paper}" stroke="${K.fl}" stroke-width="1.5"/>` + T(lx, y1 + 5, "均值 48.6", { fill: K.pen, fs: TF }));
      fadeIn(tl, mean2, 3.01, 0.2);
      const diff2 = add(g, T(lx, y02 + 1, "差 13.8", { fill: K.pen, w: 700, fs: TF }));
      fadeIn(tl, diff2, 3.21, 0.2);
      fadeOut(tl, data2, 4.35, 0.25);
      const list2 = add(g, `<rect x="12" y="${TWY}" width="350" height="102" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, TWY + 22, "疑点清单", { fill: K.w, w: 700, fs: TF }) + T(348, TWY + 22, "1 项", { fill: K.wm, anchor: "end", fs: TF }) + `<line x1="24" y1="${TWY + 30}" x2="350" y2="${TWY + 30}" stroke="${K.winRule}"/>`);
      appear(tl, list2, 4.4, tr(0, 12));
      flySq(tl, g, 26, TWY + 43, 8, [lx, y02 - 4], 4.55);
      [["图 3b，10 μM", 400], ["图中 62.4，三孔均值 48.6", 400], ["差 13.8 个百分点", 700]].forEach(([s, w], k) => {
        const e = add(g, T(42, TWY + 48 + 21 * k, s, { fill: K.w, w, fs: TF }));
        appear(tl, e, 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3));
      });
      const by = TWY + 110;
      const bei2 = add(g, `<rect x="12" y="${by}" width="350" height="84" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, by + 22, "备案表", { fill: K.w, w: 700, fs: TF }) + T(26, by + 48, "范围", { fill: K.wm, fs: TF }) + T(26, by + 70, "结论", { fill: K.wm, fs: TF }));
      appear(tl, bei2, 5.3, tr(0, 12));
      [[R1.SCOPE, 48, 5.55], ["疑点 1 项，待作者核对", 70, 5.7]].forEach(([s, dy, t]) => fadeIn(tl, add(g, T(66, by + dy, s, { fill: K.w, fs: TF })), t, 0.25));
      pop(tl, add(g, okCircleS(340, by + 18, 8), "ag-pop"), 5.95);
      noteOn(svg, 374, 436, true);
      return;
    }
    const X0 = 112, SPC = 44, BW = 24, YB = 322, KK = 2.1, yv = (v) => YB - KK * v, cx = (i) => X0 + SPC * (i + 0.5);
    const GW = { x0: X0, x1: X0 + 6 * SPC, top: 100, yb: YB, k: KK, yv, cx, bw: BW, sw: 1.3, tk: 5, fs: FS, ytx: 66, xl: 25, xt: 52, cap: 5 };
    const WX = 440, WY = 18, WW = 276, WH = 236, ROW0 = 106, RH = 24.5, rowC = (r) => ROW0 + RH * (r + 0.5), REPX = [578, 640, 702];
    const RING = 13, LX = cx(FAIL) + BW / 2 + 8, PE = 422;
    const paper = add(g, `<rect x="18" y="22" width="406" height="560" fill="${K.paper}"/>` + T(40, 56, "化合物 7c 的抗肿瘤活性", { fill: K.inkM }) + T(402, 56, "5", { fill: K.inkM, anchor: "end" }) + `<line x1="40" y1="70" x2="402" y2="70" stroke="${K.inkM}" stroke-width="0.8"/>` + T(40, 104, "b", { w: 700, fs: 22 }) + barsS(GW) + T2(40, 410, "图 3", "  7c 对 HepG2 细胞存活率的影响", FS) + T(40, 436, "（b）MTT，48 h，3 复孔，均值 ± SD") + T(40, 482, "2.4  7c 诱导 HepG2 细胞凋亡", { w: 700 }) + T(40, 512, "流式细胞术检测显示，7c 作用 48 h 后，"));
    appear(tl, paper, 0.05, tr(-24, 0));
    let ds = winS(WX, WY, WW, WH, "", "") + T(WX + 14, WY + 21.5, "7c_MTT_48h.xlsx", { mono: 1, fill: K.wm }) + T(468, 68, "浓度", { fill: K.wm }) + T(611, 68, "复孔存活率（%）", { fill: K.wm, anchor: "middle" }) + T(468, 96, "μM", { fill: K.wm }) + ["1", "2", "3"].map((s, j) => T(REPX[j], 96, s, { fill: K.wm, anchor: "end" })).join("") + ruleS(WX + 8, WX + WW - 8, ROW0);
    const data = add(g, "");
    const bands = RAW.map((r, i) => add(data, `<rect x="${WX + 2}" y="${ROW0 + RH * i + 1}" width="${WW - 4}" height="${RH - 2}" fill="${K.okSoft}"/>`));
    const failBand = add(data, `<rect x="${WX + 2}" y="${ROW0 + RH * FAIL + 1}" width="${WW - 4}" height="${RH - 2}" fill="${K.flSoft}"/>`);
    RAW.forEach((r, i) => {
      ds += T(468, rowC(i) + 6.5, R1.CAT[i], { fill: K.w }) + r.map((v, j) => T(REPX[j], rowC(i) + 6.5, v.toFixed(1), { fill: K.w, anchor: "end" })).join("");
    });
    data.insertBefore(F(ds), data.firstChild);
    appear(tl, data, 0.3, tr(16, 0));
    const FY = 266, FROW0 = 312, FRH = 26, fbot = FROW0 + FRH * 6 + 21;
    const folder = add(g, winS(WX, FY, WW, fbot - FY, "原始数据", "7 个文件") + `<rect x="${WX + 2}" y="${FROW0 + FRH * 3 - 12}" width="${WW - 4}" height="24" fill="${K.sel}"/>` + R1.FILES.map(([fig], i) => T(468, FROW0 + FRH * i + 6.5, fig, { fill: K.w })).join(""));
    const fnames = R1.FILES.map(([, n], i) => add(folder, T(520, FROW0 + FRH * i + 6.5, n, { fill: K.wm })).firstChild);
    appear(tl, folder, 0.45, tr(16, 0));
    const FT = [1.62, 1.7, 1.78, 3.25, 3.8, 3.88, 3.96];
    FT.forEach((t, i) => {
      const cy = FROW0 + FRH * i;
      pop(tl, add(folder, i === 3 ? sqS(WX + 9, cy) : tickS(WX + 9, cy, K.w), "ag-pop"), t);
      recolor(tl, fnames[i], t, K.wm, K.w);
    });
    const PT = [1.86, 2.04, 2.22, 2.4, null, 3.41];
    PT.forEach((t, i) => {
      if (t === null) return;
      const x1 = cx(i) + RING, y1 = yv(PLOT[i]), y2 = rowC(i);
      const link = add(g, `<path d="M${x1} ${y1} C${x1 + 60} ${y1} ${WX - 60} ${y2} ${WX} ${y2}" fill="none" stroke="${K.inkM}" stroke-width="1.5" stroke-dasharray="4 4"/>`);
      blink(tl, link, t, 0.06, 0.1);
      pop(tl, add(g, `<circle cx="${cx(i)}" cy="${y1}" r="${RING}" fill="none" stroke="${K.ink}" stroke-width="1.4"/>`, "ag-pop"), t + 0.04);
      blink(tl, bands[i], t, 0.06, 0.08);
      pop(tl, add(data, tickS(WX + 9, rowC(i), K.w), "ag-pop"), t + 0.1);
    });
    tl.set(bands[FAIL], 0, { opacity: 0 });
    const x = cx(FAIL), y0 = yv(PLOT[FAIL]), ym = yv(R1.MEAN48);
    const fr = add(g, `<rect x="${x - BW / 2 - 4}" y="${y0 - 10}" width="${BW + 8}" height="20" fill="none" stroke="${K.fl}" stroke-width="1.9"/>` + T(x, y0 - 16, "62.4", { fill: K.pen, w: 600, anchor: "middle" }));
    fadeIn(tl, fr, 2.66, 0.2);
    fadeIn(tl, failBand, 2.81, 0.2);
    const cell = add(data, `<rect x="525" y="${rowC(FAIL) - 11}" width="183" height="22" rx="4" fill="none" stroke="${K.fl}" stroke-width="1.6"/>` + sqS(WX + 9, rowC(FAIL)));
    fadeIn(tl, cell, 2.81, 0.2);
    const mean = add(g, `<circle cx="${x}" cy="${ym}" r="6" fill="${K.paper}" stroke="${K.fl}" stroke-width="1.9"/>` + T(LX, ym + 7, "均值 48.6", { fill: K.pen }) + `<path d="M${WX} ${rowC(FAIL)} C${WX - 8} ${rowC(FAIL)} ${PE + 8} ${ym} ${PE} ${ym}" fill="none" stroke="${K.fl}" stroke-width="1.8" stroke-dasharray="5 3"/>`);
    fadeIn(tl, mean, 3.01, 0.2);
    const diff = add(g, `<path d="M${x} ${y0 + 10} V${ym - 6}" stroke="${K.fl}" stroke-width="1.6" stroke-dasharray="3 3"/>` + T(LX, y0 + 12, "差 13.8", { fill: K.pen, w: 700 }));
    fadeIn(tl, diff, 3.21, 0.2);
    fadeOut(tl, folder, 4.35, 0.25);
    const LY = 266, LH = 124, BY = 398, BH = 104;
    const list = add(g, `<rect x="${WX}" y="${LY}" width="${WW}" height="${LH}" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(456, LY + 26, "疑点清单", { fill: K.w, w: 700 }) + T(700, LY + 26, "1 项", { fill: K.wm, anchor: "end" }) + ruleS(WX + 14, WX + WW - 14, LY + 38));
    appear(tl, list, 4.4, tr(0, 12));
    flySq(tl, g, 457, LY + 55.5, 10, [LX + 10, y0 + 6], 4.55);
    [["图 3b，10 μM", 400], ["图中 62.4，三孔均值 48.6", 400], ["差 13.8 个百分点", 700]].forEach(([s, w], k) => appear(tl, add(g, T(474, LY + 62 + 25 * k, s, { fill: K.w, w })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
    const bei = add(g, `<rect x="${WX}" y="${BY}" width="${WW}" height="${BH}" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(456, BY + 26, "备案表", { fill: K.w, w: 700 }) + ruleS(WX + 14, WX + WW - 14, BY + 38) + T(456, BY + 62, "范围", { fill: K.wm }) + T(456, BY + 88, "结论", { fill: K.wm }));
    appear(tl, bei, 5.3, tr(0, 12));
    fadeIn(tl, add(g, T(508, BY + 62, R1.SCOPE, { fill: K.w })), 5.55, 0.25);
    fadeIn(tl, add(g, T(508, BY + 88, "疑点 1 项，待作者核对", { fill: K.w })), 5.7, 0.25);
    pop(tl, add(g, okCircleS(WX + WW - 26, BY + 20), "ag-pop"), 5.95);
    noteOn(svg, 732, 536, false);
  }, gov(tl, g, tall, svg) {
    K = agK();
    const STD = [["合法", "主体与职权"], ["", "事实与证据"], ["", "法律适用"], ["", "程序与时限"], ["相当", "裁量幅度"], ["完整", "文书要素"], ["", "卷内材料"]];
    const STD_T = [1.86, 2, 2.14, 2.46, null, 4.07, 4.14], FAIL = 4;
    if (tall) {
      const H = 360;
      const paper = add(g, `<rect x="12" y="10" width="350" height="116" fill="${K.paper}"/>` + T(24, 34, "行政处罚决定书", { w: 700, fs: 16 }) + T(350, 34, "xxxx市监处罚〔2026〕118号", { fill: K.inkM, anchor: "end", fs: TF }) + `<line x1="24" y1="44" x2="350" y2="44" stroke="${K.inkM}" stroke-width="0.7"/>` + T(24, 66, "本局决定对当事人从轻处罚。", { fs: TF }) + T(52, 88, "1．没收超过保质期的酸奶14箱；", { fs: TF }) + T(52, 110, "2．罚款80000元。", { fs: TF }));
      appear(tl, paper, 0.05, tr(-16, 0));
      const a = 52 + wOf("2．罚款", TF), b = a + wOf("80000", TF);
      fadeIn(tl, add(g, ulS(a, b, 114, K.fl, 1.8)), 2.66, 0.2);
      fadeIn(tl, add(g, ulS(24 + 8 * TF, 24 + 12 * TF, 70, K.fl, 1.5)), 2.95, 0.2);
      const pen = add(g, T(24 + 13 * TF + 18, 66, "从轻档 5～6.5 万", { fill: K.pen, fs: TF }) + T(52 + wOf("2．罚款80000元。", TF) + 16, 110, "超 1.5 万", { fill: K.pen, w: 700, fs: TF }));
      fadeIn(tl, pen, 3.25, 0.2);
      const y0 = 136, c = (i) => y0 + 24 + 8 + 19 * (i + 0.5);
      const std2 = add(g, winS(12, y0, 350, 178, "案卷评查标准", "100 分", 8, 24, TF) + STD.map(([grp, item], i) => (grp ? T(40, c(i) + 5, grp, { fill: K.wm, fs: TF }) : "") + T(110, c(i) + 5, item, { fill: K.w, fs: TF })).join(""));
      appear(tl, std2, 0.3, tr(0, 12));
      STD_T.forEach((t, i) => {
        if (t !== null) pop(tl, add(std2, tickS(20, c(i), K.w, 0.8), "ag-pop"), t);
      });
      const fb = add(std2, `<rect x="13" y="${c(FAIL) - 9.5}" width="348" height="19" fill="${K.flSoft}"/><rect x="104" y="${c(FAIL) - 9}" width="250" height="18" rx="4" fill="none" stroke="${K.fl}" stroke-width="1.4"/>` + sqS(20, c(FAIL), 8) + T(348, c(FAIL) + 5, "−2", { fill: K.w, anchor: "end", w: 700, fs: TF }));
      std2.insertBefore(fb, std2.firstChild.nextSibling);
      fadeIn(tl, fb, 4, 0.2);
      fadeOut(tl, std2, 4.35, 0.25);
      const list2 = add(g, `<rect x="12" y="${y0}" width="350" height="102" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, y0 + 22, "问题清单", { fill: K.w, w: 700, fs: TF }) + T(348, y0 + 22, "1 项", { fill: K.wm, anchor: "end", fs: TF }) + `<line x1="24" y1="${y0 + 30}" x2="350" y2="${y0 + 30}" stroke="${K.winRule}"/>`);
      appear(tl, list2, 4.4, tr(0, 12));
      flySq(tl, g, 26, y0 + 44, 8, [52 + wOf("2．罚款80000元。", TF) + 30, 104], 4.55);
      [["决定书罚款 8 万元", 400], ["从轻应在 5～6.5 万", 400], ["超出 1.5 万元", 700]].forEach(([s, w], k) => appear(tl, add(g, T(42, y0 + 48 + 21 * k, s, { fill: K.w, w, fs: TF })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
      const by2 = y0 + 110;
      const card3 = add(g, `<rect x="12" y="${by2}" width="350" height="84" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, by2 + 22, "扣分建议", { fill: K.w, w: 700, fs: TF }) + T(26, by2 + 48, "条目", { fill: K.wm, fs: TF }) + T(26, by2 + 70, "扣分", { fill: K.wm, fs: TF }));
      appear(tl, card3, 5.3, tr(0, 12));
      fadeIn(tl, add(g, T(66, by2 + 48, "相当 · 裁量幅度", { fill: K.w, fs: TF })), 5.55, 0.25);
      fadeIn(tl, add(g, T(66, by2 + 70, "2 分，本卷 98 分", { fill: K.w, fs: TF })), 5.7, 0.25);
      pop(tl, add(g, okCircleS(340, by2 + 18, 8), "ag-pop"), 5.95);
      noteOn(svg, 374, H, true);
      return;
    }
    const WX = 440, WW = 276;
    const LINES = [["当事人积极配合调查并主动提供证", 1], ["据材料，符合《关于规范市场监督管理", 0], ["行政处罚裁量权的指导意见》第十四条", 0], ["第（二）项规定的情形，本局决定对当", 0], ["事人从轻处罚。", 0], ["综上，当事人上述行为违反了《食", 1], ["品安全法》第三十四条第（十）项关于", 0], ["禁止经营超过保质期的食品的规定，依", 0], ["据《食品安全法》第一百二十四条第一", 0], ["款第（五）项的规定，决定处罚如下：", 0], ["1．没收超过保质期的酸奶14箱；", 1], ["2．罚款80000元。", 1], ["当事人应当自收到本决定书之日起", 1], ["十五日内缴纳罚没款。逾期不缴纳的，", 0]];
    const TX = 54, by = (k) => 154 + 27 * (k - 1), lx = (k) => TX + (LINES[k - 1][1] ? 2 * FS : 0);
    const span = (k, a2, b2) => {
      const s = [...LINES[k - 1][0]];
      return [lx(k) + wOf(s.slice(0, a2 - 1).join("")), lx(k) + wOf(s.slice(0, b2).join(""))];
    };
    const ROW0 = 54, RH = 24.5, rc = (i) => ROW0 + RH * (i + 0.5);
    const DIR = [["行政处罚决定书", "11-24"], ["现场笔录", "10-14"], ["立案审批表", "10-15"], ["询问笔录", "10-16"], ["证据提取单", "10-16"], ["案件调查终结报告", "11-04"], ["案件审核表", "11-06"], ["其余 6 份", "11-09～12-02"]];
    const DY = 246, DH = 240, dc = (i) => 294.25 + RH * i;
    const p1 = add(g, `<rect x="18" y="22" width="392" height="560" fill="${K.paper}"/>` + T(214, 52, "xxxx市场监督管理局", { anchor: "middle", w: 600 }) + T(214, 82, "行政处罚决定书", { anchor: "middle", w: 700, fs: 24 }) + T(214, 108, "xxxx市监处罚〔2026〕118号", { anchor: "middle" }));
    appear(tl, p1, 0.05, tr(-24, 0));
    const p2 = add(g, `<rect x="32" y="120" width="392" height="462" fill="${K.paper}" stroke="${K.edge}" stroke-width="1"/>` + LINES.map(([s], i) => T(lx(i + 1), by(i + 1), s)).join(""));
    appear(tl, p2, 0.15, tr(-18, 0));
    const std = add(g, winS(WX, 18, WW, 216, "案卷评查标准", "100 分") + [4, 5].map((i) => ruleS(WX + 12, WX + WW - 12, ROW0 + RH * i)).join(""));
    const sBand = add(std, `<rect x="${WX + 2}" y="${ROW0 + RH * FAIL + 1}" width="${WW - 4}" height="${RH - 2}" fill="${K.okSoft}"/>`);
    const sFail = add(std, `<rect x="${WX + 2}" y="${ROW0 + RH * FAIL + 1}" width="${WW - 4}" height="${RH - 2}" fill="${K.flSoft}"/>`);
    add(std, STD.map(([grp, item], i) => (grp ? T(468, rc(i) + 6.5, grp, { fill: K.wm }) : "") + T(516, rc(i) + 6.5, item, { fill: K.w })).join(""));
    appear(tl, std, 0.3, tr(16, 0));
    const dir = add(g, winS(WX, DY, WW, DH, "卷内文件目录", "13 份") + `<rect x="${WX + 2}" y="${dc(0) - 12}" width="${WW - 4}" height="24" fill="${K.sel}"/>` + DIR.map(([, d], i) => T(702, dc(i) + 6.5, d, { fill: K.wm, anchor: "end" })).join("") + T(468, dc(0) + 6.5, DIR[0][0], { fill: K.w }));
    const dnames = DIR.map(([n], i) => i ? add(dir, T(468, dc(i) + 6.5, n, { fill: K.wm })).firstChild : null);
    appear(tl, dir, 0.45, tr(16, 0));
    const DT = [4, 1.62, 1.7, 1.78, 2, 2.22, 2.3, 2.38];
    DT.forEach((t, i) => {
      pop(tl, add(dir, i ? tickS(WX + 9, dc(i), K.w) : sqS(WX + 9, dc(i)), "ag-pop"), t);
      if (i) recolor(tl, dnames[i], t, K.wm, K.w);
    });
    STD_T.forEach((t, i) => {
      if (t !== null) pop(tl, add(std, tickS(WX + 9, rc(i), K.w), "ag-pop"), t);
    });
    const inkUl = (s, t) => fadeIn(tl, add(g, s), t, 0.2);
    inkUl(ulS(126, 302, 58, K.ink, 1.3), 1.86);
    {
      const [a2, b2] = span(11, 13, 15);
      inkUl(ulS(a2, b2, by(11) + 5, K.ink, 1.3), 2);
    }
    inkUl([[7, 6, 15], [9, 9, 17], [10, 1, 6]].map(([k, a2, b2]) => {
      const [x1, x2] = span(k, a2, b2);
      return ulS(x1, x2, by(k) + 5, K.ink, 1.3);
    }).join(""), 2.14);
    {
      const [a2, b2] = span(14, 1, 4);
      inkUl(ulS(a2, b2, by(14) + 5, K.ink, 1.3), 4.07);
    }
    tl.set(sBand, 0, { opacity: 0 }).to(sBand, 2.58, { opacity: 1 }, tween(EASE_OUT, 0.18)).to(sBand, 4, { opacity: 0 }, tween(EASE_OUT, 0.2));
    {
      const [a2, b2] = span(12, 5, 9);
      fadeIn(tl, add(g, ulS(a2, b2, by(12) + 5, K.fl, 2.2)), 2.66, 0.2);
    }
    {
      const [a2, b2] = span(5, 3, 6);
      fadeIn(tl, add(g, ulS(a2, b2, by(5) + 5, K.fl, 1.9)), 2.95, 0.2);
    }
    fadeIn(tl, add(g, `<path d="M${WX} ${rc(FAIL)} C${WX - 26} ${rc(FAIL)} 404 ${by(5) - 50} 404 ${by(5) - 6}" fill="none" stroke="${K.fl}" stroke-width="1.8" stroke-dasharray="5 3"/>`), 3.1, 0.25);
    const nx = 240, n1 = "从轻档 5～6.5 万", n2 = "超 1.5 万", n2x = span(12, 1, 11)[1] + 24, r1 = nx + wOf(n1) + 6, r2 = n2x + wOf(n2, FS, BOLD) + 6;
    fadeIn(tl, add(g, T(nx, by(5), n1, { fill: K.pen }) + T(n2x, by(12), n2, { fill: K.pen, w: 700 }) + `<path d="M${r1} ${by(5) - 6} H404 V${by(12) - 6} H${r2}" fill="none" stroke="${K.fl}" stroke-width="1.6" stroke-dasharray="3 3"/>`), 3.25, 0.2);
    const fcell = add(std, sqS(WX + 9, rc(FAIL)) + T(702, rc(FAIL) + 6.5, "−2", { fill: K.w, anchor: "end", w: 700 }) + `<rect x="510" y="${rc(FAIL) - 11}" width="198" height="22" rx="4" fill="none" stroke="${K.fl}" stroke-width="1.6"/>`);
    tl.set(sFail, 0, { opacity: 0 }).to(sFail, 4, { opacity: 1 }, tween(EASE_OUT, 0.2));
    fadeIn(tl, fcell, 4, 0.2);
    fadeOut(tl, dir, 4.35, 0.25);
    const LY = 246, LHH = 124, BY = 378, BH = 104;
    const list = add(g, `<rect x="${WX}" y="${LY}" width="${WW}" height="${LHH}" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(456, LY + 26, "问题清单", { fill: K.w, w: 700 }) + T(700, LY + 26, "1 项", { fill: K.wm, anchor: "end" }) + ruleS(WX + 14, WX + WW - 14, LY + 38));
    appear(tl, list, 4.4, tr(0, 12));
    flySq(tl, g, 457, LY + 55.5, 10, [n2x + 30, by(12) - 6], 4.55);
    [["决定书罚款 8 万元", 400], ["从轻应在 5～6.5 万", 400], ["超出 1.5 万元", 700]].forEach(([s, w], k) => appear(tl, add(g, T(474, LY + 62 + 25 * k, s, { fill: K.w, w })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
    const card2 = add(g, `<rect x="${WX}" y="${BY}" width="${WW}" height="${BH}" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(456, BY + 26, "扣分建议", { fill: K.w, w: 700 }) + ruleS(WX + 14, WX + WW - 14, BY + 38) + T(456, BY + 62, "条目", { fill: K.wm }) + T(456, BY + 88, "扣分", { fill: K.wm }));
    appear(tl, card2, 5.3, tr(0, 12));
    fadeIn(tl, add(g, T(508, BY + 62, "相当 · 裁量幅度", { fill: K.w })), 5.55, 0.25);
    fadeIn(tl, add(g, T(508, BY + 88, "2 分，本卷 98 分", { fill: K.w })), 5.7, 0.25);
    pop(tl, add(g, okCircleS(WX + WW - 26, BY + 20), "ag-pop"), 5.95);
    noteOn(svg, 732, 536, false);
  }, corp(tl, g, tall, svg) {
    K = agK();
    const ITEMS = ["（一）厨房全景", "（二）燃气表及读数", "（三）灶具熄火保护", "（四）软管及两端管卡", "（五）报警器及位置", "（六）热水器及烟道", "（七）泄漏检测"];
    const FAILK = 3, IT = [1.86, 1.98, 2.1, 2.66, 2.42, 2.5, 2.58];
    function photo(k, x, y, w, h2, s) {
      const X = (f) => x + w * f, Y = (f) => y + h2 * f, st = `stroke="${K.th[4]}" stroke-width="${1.4 * s}" fill="none"`, fl = (c) => `fill="${K.th[c]}"`;
      const o = [`<rect x="${x}" y="${y}" width="${w}" height="${h2}" rx="${3 * s}" fill="${K.th[1]}"/>`, `<path d="M${x} ${Y(0.56)} H${x + w} V${y + h2 - 3 * s} a${3 * s} ${3 * s} 0 0 1 ${-3 * s} ${3 * s} H${x + 3 * s} a${3 * s} ${3 * s} 0 0 1 ${-3 * s} ${-3 * s} Z" fill="${K.th[0]}"/>`];
      if (k === 0) o.push(`<rect x="${X(0.08)}" y="${Y(0.08)}" width="${w * 0.5}" height="${h2 * 0.16}" ${fl(3)}/>`, `<rect x="${X(0.66)}" y="${Y(0.08)}" width="${w * 0.24}" height="${h2 * 0.26}" ${fl(4)}/>`, `<rect x="${X(0.06)}" y="${Y(0.42)}" width="${w * 0.88}" height="${h2 * 0.06}" ${fl(4)}/>`, `<rect x="${X(0.18)}" y="${Y(0.34)}" width="${w * 0.22}" height="${h2 * 0.08}" ${fl(3)}/>`);
      if (k === 1) o.push(`<rect x="${X(0.34)}" y="${Y(0.06)}" width="${w * 0.32}" height="${h2 * 0.46}" rx="${2 * s}" ${fl(3)}/>`, `<rect x="${X(0.39)}" y="${Y(0.14)}" width="${w * 0.22}" height="${h2 * 0.1}" ${fl(5)}/>`, `<path d="M${X(0.42)} ${Y(0.06)} V${Y(0)} M${X(0.58)} ${Y(0.06)} V${Y(0)}" ${st}/>`);
      if (k === 2) o.push(`<rect x="${X(0.12)}" y="${Y(0.3)}" width="${w * 0.76}" height="${h2 * 0.18}" rx="${2 * s}" ${fl(3)}/>`, `<circle cx="${X(0.32)}" cy="${Y(0.22)}" r="${h2 * 0.1}" ${st}/>`, `<circle cx="${X(0.68)}" cy="${Y(0.22)}" r="${h2 * 0.1}" ${st}/>`);
      if (k === 3) o.push(`<rect x="${X(0.08)}" y="${Y(0.12)}" width="${w * 0.12}" height="${h2 * 0.2}" ${fl(4)}/>`, `<path d="M${X(0.2)} ${Y(0.22)} C${X(0.45)} ${Y(0.22)} ${X(0.45)} ${Y(0.5)} ${X(0.8)} ${Y(0.44)}" stroke="${K.th[5]}" stroke-width="${2.4 * s}" fill="none"/>`, `<rect x="${X(0.2)}" y="${Y(0.16)}" width="${w * 0.04}" height="${h2 * 0.12}" ${fl(5)}/>`, `<rect x="${X(0.76)}" y="${Y(0.38)}" width="${w * 0.04}" height="${h2 * 0.12}" ${fl(5)}/>`, `<rect x="${X(0.8)}" y="${Y(0.34)}" width="${w * 0.14}" height="${h2 * 0.2}" ${fl(3)}/>`);
      if (k === 4) o.push(`<line x1="${X(0.04)}" y1="${Y(0.06)}" x2="${X(0.96)}" y2="${Y(0.06)}" ${st}/>`, `<rect x="${X(0.36)}" y="${Y(0.14)}" width="${w * 0.28}" height="${h2 * 0.2}" rx="${2.5 * s}" ${fl(4)}/>`, `<circle cx="${X(0.56)}" cy="${Y(0.24)}" r="${1.8 * s}" fill="${K.th[5]}"/>`, `<path d="M${X(0.5)} ${Y(0.34)} V${Y(0.5)}" ${st}/>`);
      if (k === 5) o.push(`<rect x="${X(0.36)}" y="${Y(0.2)}" width="${w * 0.28}" height="${h2 * 0.36}" rx="${2 * s}" ${fl(3)}/>`, `<path d="M${X(0.5)} ${Y(0.2)} V${Y(0.06)} H${X(0.82)}" stroke="${K.th[4]}" stroke-width="${3 * s}" fill="none"/>`, `<rect x="${X(0.43)}" y="${Y(0.3)}" width="${w * 0.14}" height="${h2 * 0.06}" ${fl(5)}/>`);
      if (k === 6) o.push(`<line x1="${X(0.04)}" y1="${Y(0.22)}" x2="${X(0.96)}" y2="${Y(0.22)}" stroke="${K.th[4]}" stroke-width="${3 * s}"/>`, `<rect x="${X(0.44)}" y="${Y(0.15)}" width="${w * 0.08}" height="${h2 * 0.14}" ${fl(5)}/>`, `<rect x="${X(0.6)}" y="${Y(0.34)}" width="${w * 0.12}" height="${h2 * 0.2}" rx="${1.5 * s}" ${fl(4)}/>`, `<line x1="${X(0.6)}" y1="${Y(0.36)}" x2="${X(0.52)}" y2="${Y(0.26)}" ${st}/>`);
      return o.join("");
    }
    const pTick = (x, y, k) => `<circle cx="${x}" cy="${y}" r="${7.5 * k}" fill="${K.th[1]}" stroke="${K.w}" stroke-width="${1.3 * k}"/>` + tickS(x - 4 * k / 0.75 * 0.75, y + 0.2, K.w, 0.7 * k);
    if (tall) {
      const H = 430;
      const paper2 = add(g, `<rect x="12" y="10" width="350" height="176" fill="${K.paper}"/>` + T(24, 32, "七、拍照要求", { w: 700, fs: TF }) + T(350, 32, "xxxx燃气有限公司", { fill: K.inkM, anchor: "end", fs: TF }) + `<line x1="24" y1="42" x2="350" y2="42" stroke="${K.inkM}" stroke-width="0.7"/>` + ITEMS.map((s, k) => T(40, 62 + 18.5 * k, s, { fs: TF })).join(""));
      appear(tl, paper2, 0.3, tr(-16, 0));
      IT.forEach((t, k) => pop(tl, add(g, k === FAILK ? sqS(22, 62 + 18.5 * k - 5, 8) : tickS(22, 62 + 18.5 * k - 5, K.ink, 0.8), "ag-pop"), t));
      fadeIn(tl, add(g, T(214, 62 + 18.5 * 3, "水印 11-03", { fill: K.pen, fs: TF }) + T(214, 62 + 18.5 * 4, "上门 12-05", { fill: K.pen, fs: TF }) + T(214, 62 + 18.5 * 5, "早 32 天", { fill: K.pen, w: 700, fs: TF })), 3.15, 0.2);
      const y0 = 196;
      let ps2 = winS(12, y0, 350, 154, "0708 户照片", "7 张", 8, 24, TF);
      const cellT = (k) => [18 + k % 4 * 86, y0 + 30 + Math.floor(k / 4) * 60];
      for (let k = 0; k < 7; k++) {
        const [x, y] = cellT(k);
        ps2 += photo(k, x, y, 80, 54, 0.9) + T(x + 5, y + 48, k === FAILK ? "11-03" : "12-05", { mono: 1, fill: K.w, fs: TF });
      }
      const photos2 = add(g, ps2);
      appear(tl, photos2, 0.05, tr(0, 12));
      IT.forEach((t, k) => {
        const [x, y] = cellT(k);
        pop(tl, add(photos2, k === FAILK ? sqS(x + 65, y + 10, 8) + `<rect x="${x + 2}" y="${y + 32}" width="47" height="20" rx="3" fill="none" stroke="${K.fl}" stroke-width="1.5"/>` : `<circle cx="${x + 70}" cy="${y + 10}" r="6.5" fill="${K.th[1]}" stroke="${K.w}" stroke-width="1.2"/>` + tickS(x + 66.5, y + 10.2, K.w, 0.6), "ag-pop"), t);
      });
      fadeOut(tl, photos2, 4.35, 0.25);
      const list = add(g, `<rect x="12" y="${y0}" width="350" height="102" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, y0 + 22, "漏查和假合格清单", { fill: K.w, w: 700, fs: TF }) + T(348, y0 + 22, "1 项", { fill: K.wm, anchor: "end", fs: TF }) + `<line x1="24" y1="${y0 + 30}" x2="350" y2="${y0 + 30}" stroke="${K.winRule}"/>`);
      appear(tl, list, 4.4, tr(0, 12));
      flySq(tl, g, 26, y0 + 44, 8, [214, 62 + 18.5 * 5 - 5], 4.55);
      [["0708 户，软管照片", 400], ["水印 11-03，上门 12-05", 400], ["照片早于上门 32 天", 700]].forEach(([s, w], k) => appear(tl, add(g, T(42, y0 + 48 + 21 * k, s, { fill: K.w, w, fs: TF })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
      const by = y0 + 110;
      appear(tl, add(g, `<rect x="12" y="${by}" width="350" height="84" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, by + 22, "复核记录", { fill: K.w, w: 700, fs: TF }) + T(26, by + 48, "范围", { fill: K.wm, fs: TF }) + T(26, by + 70, "结论", { fill: K.wm, fs: TF })), 5.3, tr(0, 12));
      fadeIn(tl, add(g, T(66, by + 48, "6 户，42 张照片", { fill: K.w, fs: TF })), 5.55, 0.25);
      fadeIn(tl, add(g, T(66, by + 70, "漏查 0，假合格 1 户", { fill: K.w, fs: TF })), 5.7, 0.25);
      pop(tl, add(g, okCircleS(340, by + 18, 8), "ag-pop"), 5.95);
      noteOn(svg, 374, H, true);
      return;
    }
    const WX = 440, WW = 276, iy = (k) => 194 + 27 * k, CW = 80, CH = 58, cell = (k) => [450 + k % 3 * (CW + 8), 56 + Math.floor(k / 3) * (CH + 8)];
    const HH = ["0702", "0705", "0706", "0708", "0710", "0711"], SEL = 3, qc = (i) => 316.25 + 24.5 * i;
    let ps = winS(WX, 18, WW, 238, "0708 户照片", "7 张");
    for (let k = 0; k < 7; k++) {
      const [x, y] = cell(k);
      ps += photo(k, x, y, CW, CH, 1) + T(x + 6, y + 51, k === FAILK ? "11-03" : "12-05", { mono: 1, fill: K.w });
    }
    const photos = add(g, ps);
    appear(tl, photos, 0.05, tr(16, 0));
    const paper = add(g, `<rect x="18" y="22" width="406" height="560" fill="${K.paper}"/>` + T(40, 56, "xxxx燃气有限公司  入户安检作业规范", { fill: K.inkM }) + T(402, 56, "6", { fill: K.inkM, anchor: "end" }) + `<line x1="40" y1="70" x2="402" y2="70" stroke="${K.inkM}" stroke-width="0.8"/>` + T(40, 106, "七、拍照要求", { w: 700 }) + T(79, 140, "安检人员应当在当次上门时现场拍摄") + T(40, 167, "下列照片，每张须带拍摄时间水印：") + ITEMS.map((s, k) => T(79, iy(k), s)).join("") + T(79, 383, "缺少应拍照片的，按漏查处理；照片") + T(40, 410, "不是当次拍摄，或与检查结果不符的，按") + T(40, 437, "假合格处理。") + T(40, 482, "八、隐患告知", { w: 700 }) + T(79, 509, "发现隐患的，应当场书面告知用户，"));
    appear(tl, paper, 0.3, tr(-24, 0));
    const q = add(g, winS(WX, 268, WW, 191, "3 栋 · 12-05 上门", "6 户") + `<rect x="${WX + 2}" y="${qc(SEL) - 12}" width="${WW - 4}" height="24" fill="${K.sel}"/>` + HH.map((h2, i) => T(702, qc(i) + 6.5, "7 张", { fill: K.wm, anchor: "end" })).join("") + T(468, qc(SEL) + 6.5, HH[SEL], { fill: K.w }));
    const qn = HH.map((h2, i) => i === SEL ? null : add(q, T(468, qc(i) + 6.5, h2, { fill: K.wm })).firstChild);
    appear(tl, q, 0.45, tr(16, 0));
    const QT = [1.62, 1.7, 1.78, 4, 4.07, 4.14];
    QT.forEach((t, i) => {
      pop(tl, add(q, i === SEL ? sqS(WX + 9, qc(i)) : tickS(WX + 9, qc(i), K.w), "ag-pop"), t);
      if (i !== SEL) recolor(tl, qn[i], t, K.wm, K.w);
    });
    const [fx0, fy0] = cell(0);
    const focus = add(g, `<rect x="${fx0 - 3}" y="${fy0 - 3}" width="${CW + 6}" height="${CH + 6}" rx="5" fill="none" stroke="${K.w}" stroke-width="1.5"/>`);
    tl.set(focus, 0, { opacity: 0, transform: T0 }).to(focus, IT[0] - 0.08, { opacity: 1 }, tween(EASE_OUT, 0.12));
    IT.forEach((t, k) => {
      const [x, y] = cell(k);
      if (k) tl.to(focus, k === FAILK ? 2.22 : k > FAILK ? t - 0.02 : t - 0.08, { transform: tr(x - fx0, y - fy0) }, tween(EASE_OUT, 0.08));
      pop(tl, add(g, k === FAILK ? sqS(x + CW - 16, y + 11) : pTick(x + CW - 11, y + 11, 1), "ag-pop"), t);
      pop(tl, add(g, k === FAILK ? sqS(24, iy(k) - 6.5) : tickS(24, iy(k) - 6.5, K.ink), "ag-pop"), t);
    });
    fadeOut(tl, focus, 2.7, 0.2);
    {
      const [x, y] = cell(FAILK);
      fadeIn(tl, add(g, `<rect x="${x + 2}" y="${y + 31}" width="66" height="25" rx="3" fill="none" stroke="${K.fl}" stroke-width="1.9"/>`), 2.34, 0.15);
      fadeIn(tl, add(g, `<path d="M${x} ${y + 29} C${x - 30} ${y + 29} 424 ${iy(3) - 6} 404 ${iy(3) - 6}" fill="none" stroke="${K.fl}" stroke-width="1.8" stroke-dasharray="5 3"/>`), 2.95, 0.25);
    }
    fadeIn(tl, add(g, `<path d="M294 ${iy(3) - 16} H288 V${iy(5) + 3} H294" fill="none" stroke="${K.fl}" stroke-width="1.6"/>` + T(300, iy(3), "水印 11-03", { fill: K.pen }) + T(300, iy(4), "上门 12-05", { fill: K.pen }) + T(300, iy(5), "早 32 天", { fill: K.pen, w: 700 })), 3.15, 0.2);
    fadeIn(tl, add(g, ulS(40, 40 + 6 * FS, 415, K.fl, 1.9)), 2.66, 0.2);
    fadeOut(tl, q, 4.35, 0.25);
    const LY = 268, LHH = 124, BY = 400, BH = 100;
    appear(tl, add(g, `<rect x="${WX}" y="${LY}" width="${WW}" height="${LHH}" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(456, LY + 26, "漏查和假合格清单", { fill: K.w, w: 700 }) + T(700, LY + 26, "1 项", { fill: K.wm, anchor: "end" }) + ruleS(WX + 14, WX + WW - 14, LY + 38)), 4.4, tr(0, 12));
    flySq(tl, g, 457, LY + 55.5, 10, [300 + wOf("早 32 天", FS, BOLD) + 4, iy(5) - 6], 4.55);
    [["0708 户，软管照片", 400], ["水印 11-03，上门 12-05", 400], ["照片早于上门 32 天", 700]].forEach(([s, w], k) => appear(tl, add(g, T(474, LY + 62 + 25 * k, s, { fill: K.w, w })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
    appear(tl, add(g, `<rect x="${WX}" y="${BY}" width="${WW}" height="${BH}" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(456, BY + 26, "复核记录", { fill: K.w, w: 700 }) + ruleS(WX + 14, WX + WW - 14, BY + 38) + T(456, BY + 62, "范围", { fill: K.wm }) + T(456, BY + 87, "结论", { fill: K.wm })), 5.3, tr(0, 12));
    fadeIn(tl, add(g, T(508, BY + 62, "6 户，42 张照片", { fill: K.w })), 5.55, 0.25);
    fadeIn(tl, add(g, T(508, BY + 87, "漏查 0，假合格 1 户", { fill: K.w })), 5.7, 0.25);
    pop(tl, add(g, okCircleS(WX + WW - 26, BY + 20), "ag-pop"), 5.95);
    noteOn(svg, 732, 536, false);
  }, law(tl, g, tall, svg) {
    K = agK();
    const TPL = ["一、合同约定", "二、履行情况", "三、欠款金额", "四、催告经过", "五、付款要求"];
    const P = ["一、合同总价 860,000 元", "二、设备已验收合格", "三、尚欠货款 344,000 元", "四、9 月 5 日已发函催款", "五、收函后 7 日内付清"];
    const SRC = ["合同 5.1", null, "对账单", "邮件 09-05", "模板"];
    const MAT = [0, null, 1, 2, null];
    const FILES = [["采购合同.pdf", "第 5 页"], ["对账单.xlsx", "尚欠 344,000"], ["催款邮件.eml", "09-05"]];
    const FT = [1.62, 1.7, 1.78];
    const ST = [1.92, 2.08, 2.24, 2.4, 2.56];
    const SD = 0.08;
    const FAIL = 1, FT_FAIL = 2.66;
    const NOTE1 = "材料里没有验收记录", NOTE2 = "待律师确认";
    const LIST = [["二、设备已验收合格", 400], ["三份材料里都没有验收记录", 400], ["待律师确认，其余 3 处有出处", 700]];
    if (tall) {
      const H = 382, y0 = 158, trow = (i) => y0 + 64 + 19 * i;
      const L51 = "5.1  合同总价人民币 860,000 元（含税）。", L52 = "5.2  买方应在设备验收合格后 30 日内", L52a = "5.2  买方应在设备", L52b = "验收合格后 30 日内";
      const paper2 = add(g, `<rect x="12" y="10" width="350" height="138" fill="${K.paper}"/>` + T(24, 32, "采购合同", { w: 700, fs: 16 }) + T(350, 32, "第 5 页", { fill: K.inkM, anchor: "end", fs: TF }) + `<line x1="24" y1="42" x2="350" y2="42" stroke="${K.inkM}" stroke-width="0.7"/>` + T(24, 62, L51, { fs: TF }) + T(24, 84, L52, { fs: TF }) + T(24, 106, "付清全部货款。", { fs: TF }));
      appear(tl, paper2, 0.45, tr(16, 0));
      const cwin2 = add(g, winS(12, y0, 350, 166, "律师函_初稿.docx", "模板 催告函", 8, 24, TF).replace(`font-family="${SANS}"`, `font-family="${MONO}"`) + T(40, y0 + 42, "段落", { fill: K.wm, fs: TF }) + T(348, y0 + 42, "出处", { fill: K.wm, anchor: "end", fs: TF }) + `<line x1="22" y1="${y0 + 50}" x2="352" y2="${y0 + 50}" stroke="${K.winRule}"/>`);
      const failBand2 = add(cwin2, `<rect x="13" y="${trow(FAIL) - 10}" width="348" height="19" fill="${K.flSoft}"/>`);
      const tpl2 = TPL.map((s, i) => add(cwin2, T(40, trow(i) + 5, s, { fill: K.wm, fs: TF })));
      tpl2.forEach((e) => tl.set(e, 0, { opacity: 1 }));
      appear(tl, cwin2, 0.3, tr(0, 12));
      const a51 = 24 + wOf("5.1  合同总价人民币 ", TF);
      ST.forEach((t, i) => {
        fadeOut(tl, tpl2[i], t, 0.12);
        appear(tl, add(cwin2, T(40, trow(i) + 5, P[i], { fill: K.w, fs: TF })), t, tr(-6, 0), tween(EASE_OUT, 0.22));
        if (!SRC[i]) return;
        appear(tl, add(cwin2, T(348, trow(i) + 5, SRC[i], { fill: MAT[i] === null ? K.wm : K.w, anchor: "end", fs: TF })), t + SD, tr(6, 0), tween(EASE_OUT, 0.22));
        if (MAT[i] !== null) pop(tl, add(cwin2, tickS(20, trow(i), K.w, 0.8), "ag-pop"), t + SD);
      });
      fadeIn(tl, add(g, ulS(a51, a51 + wOf("860,000", TF), 66, K.ink, 1.1)), ST[0] + SD, 0.2);
      tl.set(failBand2, 0, { opacity: 0 }).to(failBand2, FT_FAIL, { opacity: 1 }, tween(EASE_OUT, 0.2));
      const cw2 = wOf(NOTE2, TF, BOLD);
      fadeIn(tl, add(cwin2, sqS(20, trow(FAIL), 8) + T(348, trow(FAIL) + 5, NOTE2, { fill: K.w, w: 700, anchor: "end", fs: TF }) + `<rect x="${348 - cw2 - 6}" y="${trow(FAIL) - 9}" width="${cw2 + 12}" height="18" rx="4" fill="none" stroke="${K.fl}" stroke-width="1.4"/>`), FT_FAIL, 0.2);
      const u0 = 24 + wOf(L52a, TF);
      fadeIn(tl, add(g, ulS(u0, u0 + wOf(L52b, TF), 88, K.fl, 1.8)), 2.95, 0.2);
      const n1w = wOf(NOTE1 + "，", TF);
      fadeIn(tl, add(g, T(24, 128, NOTE1 + "，", { fill: K.pen, fs: TF }) + T(24 + n1w, 128, NOTE2, { fill: K.pen, w: 700, fs: TF })), 3.25, 0.2);
      fadeOut(tl, cwin2, 4.35, 0.25);
      const list = add(g, `<rect x="12" y="${y0}" width="350" height="102" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, y0 + 22, "出处清单", { fill: K.w, w: 700, fs: TF }) + T(348, y0 + 22, "事实 4 处", { fill: K.wm, anchor: "end", fs: TF }) + `<line x1="24" y1="${y0 + 30}" x2="350" y2="${y0 + 30}" stroke="${K.winRule}"/>`);
      appear(tl, list, 4.4, tr(0, 12));
      flySq(tl, g, 26, y0 + 44, 8, [24 + n1w + cw2 + 6, 124], 4.55);
      LIST.forEach(([s, w], k) => appear(tl, add(g, T(42, y0 + 48 + 21 * k, s, { fill: K.w, w, fs: TF })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
      const by = y0 + 110;
      appear(tl, add(g, `<rect x="12" y="${by}" width="350" height="84" rx="8" fill="${K.win}" stroke="${K.winRule}"/>` + T(26, by + 22, "律师函初稿", { fill: K.w, w: 700, fs: TF }) + T(26, by + 48, "段落", { fill: K.wm, fs: TF }) + T(26, by + 70, "状态", { fill: K.wm, fs: TF })), 5.3, tr(0, 12));
      fadeIn(tl, add(g, T(66, by + 48, "5 段，照催告函模板", { fill: K.w, fs: TF })), 5.55, 0.25);
      fadeIn(tl, add(g, T(66, by + 70, "等律师改定", { fill: K.w, fs: TF })), 5.7, 0.25);
      pop(tl, add(g, okCircleS(340, by + 18, 8), "ag-pop"), 5.95);
      noteOn(svg, 374, H, true);
      return;
    }
    const WX = 18, WW = 412, RX = WX + WW;
    const mc = (i) => 50 + 24.5 * (i + 0.5);
    const R0 = 200, rc = (i) => R0 + 24.5 * (i + 0.5), CX2 = RX - 14, TX = 46;
    const PR = 698, PX = 462, ly = (k) => 168 + 27 * k;
    const PL = ["5.1  合同总价人民币", "860,000 元（含税）。", "5.2  买方应在设备", "验收合格后 30 日内", "付清全部货款。", "5.3  逾期付款的，每日", "按未付金额的万分之五", "支付违约金。"];
    const KEY = 3;
    const mwin = add(g, winS(WX, 18, WW, 110, "材料", "3 份"));
    const mb = FILES.map((_, i) => add(mwin, `<rect x="${WX + 2}" y="${50 + 24.5 * i + 1}" width="${WW - 4}" height="22.5" fill="${K.okSoft}"/>`));
    const mnames = FILES.map(([n], i) => add(mwin, T(TX, mc(i) + 6.5, n, { fill: K.wm })).firstChild);
    add(mwin, FILES.map(([, c], i) => T(CX2, mc(i) + 6.5, c, { fill: K.wm, anchor: "end" })).join(""));
    appear(tl, mwin, 0.05, tr(-16, 0));
    const cwin = add(g, winS(WX, 138, WW, 226, "", "模板 催告函") + T(WX + 14, 159.5, "律师函_初稿.docx", { mono: 1, fill: K.wm }) + T(TX, 190, "段落", { fill: K.wm }) + T(CX2, 190, "出处", { fill: K.wm, anchor: "end" }) + ruleS(WX + 8, RX - 8, R0));
    const failBand = add(cwin, `<rect x="${WX + 2}" y="${R0 + 24.5 * FAIL + 1}" width="${WW - 4}" height="22.5" fill="${K.flSoft}"/>`);
    const tpl = TPL.map((s, i) => add(cwin, T(TX, rc(i) + 6.5, s, { fill: K.wm })));
    tpl.forEach((e) => tl.set(e, 0, { opacity: 1 }));
    appear(tl, cwin, 0.3, tr(-16, 0));
    const paper = add(g, `<rect x="446" y="22" width="268" height="560" fill="${K.paper}"/>` + T(PX, 52, "采购合同", { fill: K.inkM }) + T(PR, 52, "5", { fill: K.inkM, anchor: "end" }) + `<line x1="${PX}" y1="66" x2="${PR}" y2="66" stroke="${K.inkM}" stroke-width="0.8"/>` + T(PX, 104, "第五条  付款", { w: 700, fs: 24 }) + PL.map((s, k) => T(PX, ly(k), s)).join(""));
    appear(tl, paper, 0.45, tr(24, 0));
    FT.forEach((t, i) => {
      pop(tl, add(mwin, tickS(WX + 9, mc(i), K.w), "ag-pop"), t);
      recolor(tl, mnames[i], t, K.wm, K.w);
    });
    const caret = add(cwin, `<rect x="${TX + wOf(P[0]) + 4}" y="${rc(0) - 10}" width="2" height="20" fill="${K.w}"/>`);
    tl.set(caret, 0, { opacity: 0, transform: T0 }).to(caret, ST[0] - 0.04, { opacity: 1 }, tween(EASE_OUT, 0.06));
    ST.forEach((t, i) => {
      if (i) tl.to(caret, t - 0.04, { transform: tr(wOf(P[i]) - wOf(P[0]), 24.5 * i) }, tween(EASE_OUT, 0.08));
      fadeOut(tl, tpl[i], t, 0.12);
      appear(tl, add(cwin, T(TX, rc(i) + 6.5, P[i], { fill: K.w })), t, tr(-8, 0), tween(EASE_OUT, 0.22));
      if (!SRC[i]) return;
      appear(tl, add(cwin, T(CX2, rc(i) + 6.5, SRC[i], { fill: MAT[i] === null ? K.wm : K.w, anchor: "end" })), t + SD, tr(8, 0), tween(EASE_OUT, 0.22));
      if (MAT[i] === null) return;
      pop(tl, add(cwin, tickS(WX + 9, rc(i), K.w), "ag-pop"), t + SD);
      blink(tl, mb[MAT[i]], t + SD, 0.06, 0.1);
    });
    fadeOut(tl, caret, 2.62, 0.12);
    fadeIn(tl, add(g, ulS(PX, PX + wOf("860,000"), ly(1) + 5, K.ink, 1.3)), ST[0] + SD, 0.2);
    tl.set(failBand, 0, { opacity: 0 }).to(failBand, FT_FAIL, { opacity: 1 }, tween(EASE_OUT, 0.2));
    const cw = wOf(NOTE2, FS, BOLD);
    fadeIn(tl, add(cwin, sqS(WX + 9, rc(FAIL)) + T(CX2, rc(FAIL) + 6.5, NOTE2, { fill: K.w, w: 700, anchor: "end" }) + `<rect x="${CX2 - cw - 7}" y="${rc(FAIL) - 11}" width="${cw + 15}" height="22" rx="4" fill="none" stroke="${K.fl}" stroke-width="1.6"/>`), FT_FAIL, 0.2);
    const ke = PX + wOf(PL[KEY]);
    fadeIn(tl, add(g, ulS(PX, ke, ly(KEY) + 5, K.fl, 2.2)), 2.95, 0.2);
    const N1Y = 396, N2Y = 424;
    fadeIn(tl, add(g, T(PR, N1Y, NOTE1, { fill: K.pen, anchor: "end" }) + T(PR, N2Y, NOTE2, { fill: K.pen, w: 700, anchor: "end" }) + `<path d="M${ke + 6} ${ly(KEY) - 6} H${PR + 10} V${N2Y - 6} H${PR + 4}" fill="none" stroke="${K.fl}" stroke-width="1.6" stroke-dasharray="3 3"/>`), 3.25, 0.2);
    const LY = 374;
    appear(tl, add(g, `<rect x="${WX}" y="${LY}" width="${WW}" height="124" rx="10" fill="${K.win}" stroke="${K.winRule}"/>` + T(WX + 16, LY + 26, "出处清单", { fill: K.w, w: 700 }) + T(CX2, LY + 26, "事实 4 处", { fill: K.wm, anchor: "end" }) + ruleS(WX + 14, RX - 14, LY + 38)), 4.4, tr(0, 12));
    flySq(tl, g, WX + 17, LY + 55.5, 10, [PR - cw - 12, N2Y - 6], 4.55);
    LIST.forEach(([s, w], k) => appear(tl, add(g, T(WX + 34, LY + 62 + 25 * k, s, { fill: K.w, w })), 4.8 + 0.12 * k, tr(-6, 0), tween(EASE_OUT, 0.3)));
    fadeIn(tl, add(cwin, ruleS(WX + 8, RX - 8, 330) + T(TX, 352, "初稿", { fill: K.wm })), 5.3, 0.25);
    fadeIn(tl, add(cwin, T(96, 352, "5 段，等律师改定", { fill: K.w })), 5.55, 0.25);
    pop(tl, add(g, okCircleS(RX - 26, 347), "ag-pop"), 5.95);
    svg.appendChild(F(T(WX, 527, NOTE, { fill: K.wm })));
  } };
  const sceneOf = (key) => NEW[key] || NEW.research;
  let anims = [], frozen = false, demoSeen = true, io = null;
  function startDemo(delay) {
    stopDemo();
    if (!cur || !cur.tl) return;
    anims = cur.tl.build(LOOP).map(([el, kf]) => el.animate(kf, { duration: LOOP * 1e3, iterations: Infinity, fill: "both" }));
    const stopAt = reduced ? AT.final : debugStep ? atOf(debugStep) : null;
    if (stopAt !== null) {
      freezeAt(stopAt);
      return;
    }
    frozen = false;
    const st = document.timeline.currentTime + delay;
    anims.forEach((a) => {
      a.startTime = st;
    });
    demoSeen = true;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => {
        demoSeen = es[es.length - 1].isIntersecting;
        gate();
      });
      io.observe(demo);
    }
    gate();
  }
  function freezeAt(t) {
    frozen = true;
    anims.forEach((a) => {
      a.pause();
      a.currentTime = t * 1e3;
    });
  }
  function stopDemo() {
    anims.forEach((a) => a.cancel());
    anims = [];
    if (io) {
      io.disconnect();
      io = null;
    }
  }
  function gate() {
    if (frozen || !anims.length) return;
    const go = !document.hidden && demoSeen;
    anims.forEach((a) => {
      if (go && a.playState === "paused") a.play();
      else if (!go && a.playState === "running") a.pause();
    });
  }
  document.addEventListener("visibilitychange", gate);
  function byKey(k) {
    return items.find((it) => it.key === k) || null;
  }
  window.sbAgents = { open(k) {
    const it = byKey(k);
    if (it) open(it);
    return !!it;
  }, close() {
    close();
  }, freeze(step) {
    if (!anims.length) return false;
    if (step === null || step === void 0) {
      frozen = false;
      const t = anims[0].currentTime || 0;
      anims.forEach((a) => {
        a.startTime = document.timeline.currentTime - t;
      });
      gate();
      return true;
    }
    if (AT[step] === void 0) return false;
    freezeAt(atOf(step));
    return true;
  }, state() {
    const now = performance.now();
    return { state, key: cur && cur.key, kind: cur && cur.kind, x: +spAt(now).x.toFixed(4), raf: !!raf, reduced, demo: anims.length, demoRunning: anims.filter((a) => a.playState === "running").length, pageRunning: document.getAnimations().filter((a) => a.playState === "running").length };
  }, peek(x) {
    if (state !== "rest" || reduced) return false;
    if (x === null || x === void 0) {
      dlg.classList.remove("is-morph");
      card.classList.add("is-rest");
      clearPaint();
      return true;
    }
    measure();
    card.classList.remove("is-rest");
    dlg.classList.add("is-morph");
    paint(x);
    return true;
  }, times: { LOOP, PH, AT, AT_KEY }, refit() {
    return refit();
  }, scene(k, kind) {
    const it = byKey(k);
    if (!it) return null;
    const ol = h("ol", { class: "sb-ag__steps" }, it.steps.map((s) => h("li", { class: "sb-ag__step" }, [h("i", { class: "sb-ag__dot", "aria-hidden": "true" }), h("span", { class: "sb-ag__k" }, [document.createTextNode(s.k)]), h("span", { class: "sb-ag__v" }, [document.createTextNode(s.v)])])));
    const built2 = buildDemo(k, [...ol.children], kind || "wide");
    return { steps: ol, svg: built2.svg, W: built2.W, H: built2.H, loop: LOOP, keyframes: built2.tl.build(LOOP) };
  } };
  const auto = byKey(qs.get("ag"));
  if (auto) {
    const go = () => {
      auto.tile.scrollIntoView({ block: "center" });
      const d = auto.img.decode ? auto.img.decode().catch(() => {
      }) : Promise.resolve();
      d.then(() => requestAnimationFrame(() => open(auto)));
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  }
})();
