(() => {
  const sec = document.querySelector("#sb-s3 .sb-sec--test");
  const blast = document.getElementById("blast");
  if (!sec || !blast) return;
  const root = document.documentElement;
  const head = sec.querySelector(".sb-stop--head");
  const tiles = [...blast.querySelectorAll(".tile")];
  const claims = [...blast.querySelectorAll(".claim")];
  const bars = [...blast.querySelectorAll(".blast__pager i")];
  const flash = blast.querySelector(".blast__flash");
  const rings = [...blast.querySelectorAll(".blast__ring")];
  const core = blast.querySelector(".blast__core");
  const sparkBox = blast.querySelector(".blast__sparks");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const roomQ = matchMedia("(min-height: 600px)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (q, a, b) => clamp((q - a) / (b - a));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const io = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const DET = 0.07, STAG = 6e-3, FLY = 0.13;
  const T = [0.3, 0.5], ALL = 0.68, MORPH = 0.07;
  const CST = 6e-3, CDUR = 0.05, DROP = [0.775, 0.85], PIN_END = 0.86;
  let END = 0.9;
  const DESK = { all: [[0.8, 0.17, 1, 1], [0.93, 0.31, 1, 1], [0.62, 0.64, 1, 1], [0.91, 0.62, 1, 1], [0.77, 0.42, 1, 1], [0.56, 0.86, 1, 1], [0.76, 0.84, 1, 1], [0.93, 0.85, 1, 1]], a: [[0.68, 0.64, 1.8, 1], [0.95, 0.1, 0.5, 0], [0.57, 0.93, 0.5, 0], [0.96, 0.74, 0.5, 0], [0.88, 0.38, 1.45, 1], [0.8, 0.93, 0.5, 0], [0.86, 0.12, 0.5, 0], [0.53, 0.7, 0.5, 0]], b: [[0.6, 0.56, 1.12, 1], [0.76, 0.56, 1.12, 1], [0.92, 0.56, 1.12, 1], [0.6, 0.82, 1.12, 1], [0.76, 0.82, 1.12, 1], [0.82, 0.14, 0.5, 0], [0.92, 0.82, 1.12, 1], [0.95, 0.26, 0.5, 0]] };
  const row = (n, y, s, f, x0 = 0.12, x1 = 0.88) => Array.from({ length: n }, (_, k) => [n === 1 ? 0.5 : x0 + (x1 - x0) * k / (n - 1), y, s, f]);
  function phoneSet(front, frontScale) {
    const fi = tiles.map((t, i) => i).filter((i) => front.includes(i));
    const bi = tiles.map((t, i) => i).filter((i) => !front.includes(i));
    let fp;
    if (fi.length <= 3) fp = row(fi.length, 0.6, frontScale, 1, 0.2, 0.8);
    else {
      const h = Math.ceil(fi.length / 2);
      fp = [...row(h, 0.535, frontScale, 1, 0.2, 0.8), ...row(fi.length - h, 0.665, frontScale, 1, 0.2, 0.8)];
    }
    const bp = bi.map((_, k) => [k % 2 ? 0.94 : 0.06, 0.5 + 0.075 * Math.floor(k / 2), 0.42, 0]);
    const out = [];
    fi.forEach((i, k) => {
      out[i] = fp[k];
    });
    bi.forEach((i, k) => {
      out[i] = bp[k];
    });
    return out;
  }
  const PHONE = { all: [...row(4, 0.53, 1, 1, 0.14, 0.86), ...row(4, 0.665, 1, 1, 0.14, 0.86)], a: (() => {
    const s = phoneSet([0, 4], 1.4);
    s[0] = [0.3, 0.6, 1.55, 1];
    s[4] = [0.72, 0.6, 1.3, 1];
    return s;
  })(), b: phoneSet([0, 1, 2, 3, 4, 6], 1.02) };
  const ORDER = ["a", "b"];
  const rnd = (i, k) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const fly = tiles.map((t, i) => ({ z: [520, -260, 700, 300, 620, -340, 420, 160][i], spin: (rnd(i, 1) > 0.5 ? 1 : -1) * (360 + 180 * Math.round(rnd(i, 2) * 2)), tilt: (rnd(i, 3) - 0.5) * 260, over: 1.35 + rnd(i, 4) * 0.5, swirl: (rnd(i, 5) - 0.5) * 0.9 }));
  const SPARKS = 44;
  const sparks = Array.from({ length: SPARKS }, (_, k) => {
    const el = document.createElement("i");
    const sz = 3 + rnd(k, 7) * 7;
    el.style.width = el.style.height = sz.toFixed(1) + "px";
    el.style.background = rnd(k, 8) > 0.35 ? "var(--signal)" : "#fff4ea";
    sparkBox.appendChild(el);
    const a = k / SPARKS * Math.PI * 2 + rnd(k, 9) * 0.5;
    return { el, a, d: 0.25 + rnd(k, 10) * 0.75, sz, t0: rnd(k, 11) * 0.015, len: 0.08 + rnd(k, 12) * 0.08 };
  });
  let on = false, ticking = false, cur = -2, W = 0, H = 0, desk = true, dot = null, sizes = [], base = 3e3;
  const work = document.getElementById("work");
  const counted = new Set();
  function countUp(c) {
    if (counted.has(c)) return;
    counted.add(c);
    c.querySelectorAll("b[data-to]").forEach((el) => {
      const to = +el.dataset.to, d = +el.dataset.d;
      if (reduce.matches) {
        el.textContent = to.toFixed(d);
        return;
      }
      const t0 = performance.now(), dur = 1100;
      const tick = (tn) => {
        const p = Math.min(1, (tn - t0) / dur);
        el.textContent = (to * ease(p)).toFixed(d);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  function layout() {
    W = blast.clientWidth;
    H = blast.clientHeight;
    desk = W >= 760;
    const cs = getComputedStyle(head, "::before");
    dot = { x: parseFloat(cs.left) + parseFloat(cs.width) / 2, y: parseFloat(cs.top) + parseFloat(cs.height) / 2 };
    sizes = tiles.map((t) => ({ w2: t.offsetWidth / 2, h2: t.offsetHeight / 2 }));
    const oldRun = desk ? 3e3 : 2600;
    sec.style.paddingBottom = "";
    sec.style.setProperty("--scene-run", oldRun + "px");
    const extra = sec.offsetHeight - innerHeight - oldRun;
    base = oldRun + extra;
    const pb = parseFloat(getComputedStyle(sec).paddingBottom) || 0;
    if (desk) {
      sec.style.paddingBottom = "0px";
      END = PIN_END;
    } else END = PIN_END + pb / base;
    sec.style.setProperty("--scene-run", Math.round(base * END - (desk ? extra - pb : extra)) + "px");
    sec.style.setProperty("--head-h", head.offsetHeight + "px");
  }
  const SM = window.sbSmooth;
  function progress() {
    const r = sec.getBoundingClientRect();
    return r.height - innerHeight > 0 ? clamp(-(r.top + (SM ? SM.off() : 0)) / base, -1, END) : 0;
  }
  function formation(i, q) {
    const F = desk ? DESK : PHONE;
    const keys = ["all", ...ORDER], at = [0, ...T];
    let k = 0;
    at.forEach((v, j) => {
      if (q >= v) k = j;
    });
    const to = F[keys[k]][i];
    const from = k > 0 ? F[keys[k - 1]][i] : to;
    const m = k > 0 ? io(seg(q, at[k], at[k] + MORPH)) : 1;
    const hop = Math.sin(Math.PI * m) * (desk ? 70 : 30);
    return { x: lerp(from[0], to[0], m) * W, y: lerp(from[1], to[1], m) * H - hop, s: lerp(from[2], to[2], m), f: lerp(from[3], to[3], m) };
  }
  function render(q) {
    const hr = head.getBoundingClientRect(), br = blast.getBoundingClientRect();
    const ox = hr.left - br.left + dot.x, oy = hr.top - br.top + dot.y;
    const diag = Math.hypot(W, H);
    const charge = io(seg(q, 0, DET));
    head.style.setProperty("--line-k", (1 - charge).toFixed(3));
    const boom = seg(q, DET, DET + 0.012);
    const after = seg(q, DET + 0.012, DET + 0.06);
    const absorb = io(seg(q, ALL + 0.02, ALL + (tiles.length - 1) * CST + CDUR));
    const drop = io(seg(q, DROP[0], DROP[1]));
    let coreS = q < DET ? 1 + 2.4 * charge : lerp(lerp(3.4, 0.4, ease(boom)), 1.2, ease(after));
    let heat = q < DET ? charge : 1 - 0.6 * after;
    if (q >= ALL) {
      coreS = 1.2 + 0.9 * absorb - 0.5 * ease(seg(q, DROP[0] - 0.012, DROP[0] + 0.02));
      heat = 0.4 + 0.6 * absorb - 0.3 * drop;
    }
    const tipY = lerp(oy, H + 140, drop);
    core.style.transform = `translate3d(${ox}px, ${tipY.toFixed(1)}px, 0) scale(${coreS.toFixed(3)})`;
    core.style.setProperty("--heat", heat.toFixed(3));
    core.style.opacity = q > -0.02 && drop < 1 ? 1 : 0;
    const wt = work && SM && SM.off() > 0 ? work.getBoundingClientRect().top : Infinity;
    const meet = wt < innerHeight;
    if (drop > 0 || meet) {
      let len = tipY - oy;
      if ((drop >= 1 || meet) && work) len = Math.max(len, work.getBoundingClientRect().top - (hr.top + dot.y) + 2);
      head.classList.add("is-tail");
      head.style.setProperty("--tail", len.toFixed(1) + "px");
    } else if (head.classList.contains("is-tail")) {
      head.classList.remove("is-tail");
      head.style.removeProperty("--tail");
    }
    const fl = seg(q, DET - 4e-3, DET + 6e-3) * (1 - seg(q, DET + 6e-3, DET + 0.07));
    flash.style.opacity = (0.95 * fl).toFixed(3);
    flash.style.transform = `translate3d(${ox}px, ${oy}px, 0) scale(${(0.4 + diag / 100 * ease(seg(q, DET - 4e-3, DET + 0.05))).toFixed(3)})`;
    rings.forEach((r, k2) => {
      const t = seg(q, DET + k2 * 0.012, DET + 0.11 + k2 * 0.03);
      r.style.opacity = t > 0 && t < 1 ? ((1 - t) * Math.min(1, t * 10)).toFixed(3) : 0;
      r.style.transform = `translate3d(${ox}px, ${oy}px, 0) scale(${(0.1 + diag / 85 * ease(t)).toFixed(3)})`;
    });
    sparks.forEach((s) => {
      const t = seg(q, DET + s.t0, DET + s.t0 + s.len);
      if (t <= 0 || t >= 1) {
        s.el.style.opacity = 0;
        return;
      }
      const d = s.d * diag * 0.6 * ease(t);
      const x = ox + Math.cos(s.a) * d, y = oy + Math.sin(s.a) * d + 120 * t * t;
      s.el.style.opacity = (1 - t).toFixed(3);
      s.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(s.a * 57.3).toFixed(0)}deg) scaleX(${(1 + 5 * (1 - t)).toFixed(2)})`;
    });
    const env = seg(q, DET, DET + 4e-3) * Math.pow(1 - seg(q, DET + 4e-3, DET + 0.09), 2);
    const sx = env * (desk ? 18 : 10) * Math.sin(q * 2600), sy = env * (desk ? 12 : 7) * Math.cos(q * 2100);
    const shake = env > 1e-3 ? `${sx.toFixed(1)}px ${sy.toFixed(1)}px` : "";
    head.style.translate = shake;
    blast.querySelector(".blast__tiles").style.translate = shake;
    tiles.forEach((el, i) => {
      const { w2, h2 } = sizes[i];
      const t = seg(q, DET + i * STAG, DET + i * STAG + FLY);
      const g = formation(i, Math.max(q, 0));
      el.classList.toggle("is-front", g.f > 0.5 && t >= 1);
      const tf = io(Math.min(1, Math.max(0, (g.f - 0.35) / 0.65)));
      el.style.setProperty("--tf", tf.toFixed(3));
      if (t <= 0) {
        el.style.opacity = 0;
        el.style.transform = `translate3d(${ox - w2}px, ${oy - h2}px, 0) scale(0.05)`;
        el.style.filter = "";
        return;
      }
      if (t < 1) {
        const f = fly[i], e = ease(t);
        const dx = g.x - ox, dy = g.y - oy;
        const px = ox + dx * f.over - dy * f.swirl, py = oy + dy * f.over + dx * f.swirl;
        const x = (1 - e) * (1 - e) * ox + 2 * (1 - e) * e * px + e * e * g.x;
        const y = (1 - e) * (1 - e) * oy + 2 * (1 - e) * e * py + e * e * g.y;
        const z = f.z * Math.sin(Math.PI * Math.min(1, t * 1.15));
        const sc = g.s * (0.08 + 0.92 * ease(Math.min(1, t * 1.6)));
        const blur = Math.max(0, (1 - e) * 10 - 1.5);
        el.style.opacity = Math.min(1, t * 9).toFixed(3);
        el.style.transform = `translate3d(${(x - w2).toFixed(1)}px, ${(y - h2).toFixed(1)}px, ${z.toFixed(0)}px) rotateY(${((1 - e) * f.spin).toFixed(1)}deg) rotateX(${((1 - e) * f.tilt).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        el.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "";
        return;
      }
      const c = q >= ALL ? seg(q, ALL + (tiles.length - 1 - i) * CST, ALL + (tiles.length - 1 - i) * CST + CDUR) : 0;
      if (c > 0) {
        const f = fly[i], e = c * c;
        const dx = ox - g.x, dy = oy - g.y;
        const px = g.x + dx * 0.5 + dy * f.swirl * 0.6, py = g.y + dy * 0.5 - dx * f.swirl * 0.6;
        const x = (1 - e) * (1 - e) * g.x + 2 * (1 - e) * e * px + e * e * ox;
        const y = (1 - e) * (1 - e) * g.y + 2 * (1 - e) * e * py + e * e * oy;
        const back0 = 1 - g.f;
        el.style.opacity = ((1 - 0.62 * back0) * (1 - seg(c, 0.7, 1))).toFixed(3);
        el.style.filter = `blur(${(e * 7).toFixed(1)}px)` + (back0 > 0.02 ? ` grayscale(${back0.toFixed(2)})` : "");
        el.style.transform = `translate3d(${(x - w2).toFixed(1)}px, ${(y - h2).toFixed(1)}px, 0) rotate(${(e * f.spin * 0.25).toFixed(1)}deg) scale(${(g.s * (1 - 0.93 * e)).toFixed(3)})`;
        el.style.zIndex = 30;
        el.classList.remove("is-front");
        return;
      }
      const back = 1 - g.f;
      el.style.opacity = (1 - 0.62 * back).toFixed(3);
      el.style.filter = back > 0.02 ? `grayscale(${back.toFixed(2)}) blur(${(back * 1.6).toFixed(2)}px)` : "";
      el.style.transform = `translate3d(${(g.x - w2).toFixed(1)}px, ${(g.y - h2).toFixed(1)}px, 0) scale(${g.s.toFixed(3)})`;
      el.style.zIndex = Math.round(g.s * 10 + g.f * 20);
    });
    let k = -1;
    T.forEach((v, j) => {
      if (q >= v) k = j;
    });
    if (q >= ALL) k = T.length;
    setCur(k);
    bars.forEach((b, j) => {
      const end = j < T.length - 1 ? T[j + 1] : ALL;
      b.style.setProperty("--p", seg(q, T[j], end).toFixed(3));
    });
  }
  function setCur(k) {
    if (k === cur) return;
    cur = k;
    const show = k === T.length ? -1 : k;
    claims.forEach((c, j) => {
      c.classList.toggle("is-cur", j === show);
      c.classList.toggle("is-past", k === T.length || j < show);
    });
    if (show >= 0) countUp(claims[show]);
    blast.querySelector(".blast__claims").classList.toggle("is-on", show >= 0);
  }
  function update() {
    ticking = false;
    if (on) render(progress());
  }
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  function clearInline() {
    [...tiles, core, flash, ...rings, ...sparks.map((s) => s.el)].forEach((el) => {
      el.style.transform = el.style.opacity = el.style.filter = el.style.zIndex = "";
    });
    tiles.forEach((el) => el.style.removeProperty("--tf"));
    head.style.translate = "";
    head.style.removeProperty("--line-k");
    head.classList.remove("is-tail");
    head.style.removeProperty("--tail");
    blast.querySelector(".blast__tiles").style.translate = "";
    claims.forEach((c) => {
      c.classList.remove("is-cur", "is-past");
    });
    sec.style.paddingBottom = "";
  }
  function mode() {
    const want = !reduce.matches && roomQ.matches && root.classList.contains("sb-motion");
    if (want !== on) {
      on = want;
      sec.classList.toggle("is-scene", on);
      if (!on) {
        clearInline();
        claims.forEach(countUp);
      }
      cur = -2;
    }
    if (on) {
      layout();
      update();
    }
  }
  const claimY = (j) => sec.getBoundingClientRect().top + scrollY + (T[j] + 0.08) * base;
  const goClaim = (j, jump) => {
    scrollTo({ top: claimY(j), behavior: jump ? "instant" : "smooth" });
    if (jump && SM) SM.snap();
    if (jump) setTimeout(() => {
      if (Math.abs(scrollY - claimY(j)) > 2) scrollTo({ top: claimY(j), behavior: "instant" });
      if (SM) SM.snap();
    }, 0);
  };
  let viaTab = false;
  addEventListener("keydown", (e) => {
    if (e.key === "Tab") viaTab = true;
  }, true);
  addEventListener("pointerdown", () => {
    viaTab = false;
  }, true);
  claims.forEach((c, j) => {
    c.addEventListener("click", () => {
      if (on && j !== cur) goClaim(j);
    });
    c.addEventListener("focus", () => {
      const key = viaTab;
      viaTab = false;
      if (on && key && j !== cur && c.matches(":focus-visible")) goClaim(j, true);
    });
  });
  const reveal = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && !on) countUp(e.target);
  }), { threshold: 0.3 });
  claims.forEach((c) => reveal.observe(c));
  new IntersectionObserver((es) => blast.classList.toggle("is-live", es[0].isIntersecting)).observe(blast);
  if (SM) SM.on(update);
  else addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => {
    root.classList.add("scene-measure");
    requestAnimationFrame(() => {
      root.classList.remove("scene-measure");
      mode();
    });
  });
  reduce.addEventListener("change", mode);
  roomQ.addEventListener("change", mode);
  addEventListener("load", mode);
  if (document.fonts) document.fonts.ready.then(mode);
  mode();
  window.edgeBlast = { state: () => ({ on, q: progress(), cur, W, H, desk }), go: (q) => {
    const top = sec.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + q * base);
    if (SM) SM.snap();
  } };
})();
