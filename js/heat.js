(() => {
  "use strict";
  const JSON_URL = "img/heat/heat.json";
  const FIXED_T = 11.6;
  const EDGE_FADE = 0.08;
  const LED_HALF = 4;
  const LED_CLEAR = 24;
  const LED_SOFT = 16;
  const BUCKETS = 8;
  const PTS = 32;
  const STOPS = 8;
  const SHOW_LEN = [80, 110];
  const COLD = { floor: { derive: 8, spread: 34, start: [0, 0.35], extend: 0.7 }, vents: { derive: 8, spread: 22, start: [0, 0.35], extend: 0.5 }, shape: 1.4, fadeIn: 0.3, far: 0.12, pow: 2, sheet: { rgb: "40,100,255", width: 0.5, peak: 0.36 }, flow: { rgb: "80,140,255", width: 0.8, peak: 0.75, per: 2, travel: [1.5, 2.3], idle: [0, 0.5], v0: 0.4, tail: [120, 260], segs: 6 }, glow: { core: "205,228,255", halo: "45,105,255", coreR: 14, haloR: 58, coreA: 0.11, haloA: 0.05, wave: 0.18, period: 3.6 } };
  const CAM = { dir: [700, 560, 1040], dist: 2900, look: [0, 222, 0], fov: 12.8, size: [1200, 1600] };
  const BACK = { n: 96, x: [-74, 74], y: [37, 57], z0: -102.5, run: [120, 190], far: [140, 320], rise: [90, 250], fan: [1.7, 2.3], jx: 22, end: [0.5, 1], decay: 1.15, sheet: { warm: "255,238,224", grey: "208,210,214", grey0: 0.12, grey1: 0.6, width: 0.5, peak: 0.16 }, flow: { width: 0.7, peak: 0.36, per: 2, travel: [2.6, 3.8], idle: [0.2, 0.9], ease: 2.2, tail: [150, 280], segs: 6 }, glow: { rgb: "255,236,222", r: 28, a: 0.1, n: 24, x: [-86, 86], y: 68, z: -110, wave: 0.15, period: 4.4 } };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const span = ([a, b], t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function rnd(a, b, c) {
    let h = a * 374761393 + b * 668265263 + c * 2246822519 | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const project = (() => {
    const n3 = (v) => {
      const l = Math.hypot(v[0], v[1], v[2]);
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const d = n3(CAM.dir), eye = CAM.look.map((c, i) => c + d[i] * CAM.dist);
    const f = n3(sub(CAM.look, eye)), r = n3(cross(f, [0, 1, 0])), u = cross(r, f);
    const [W, H] = CAM.size, t = Math.tan(CAM.fov * Math.PI / 360), asp = W / H;
    return (p) => {
      const v = sub(p, eye), z = dot(v, f);
      return [(dot(v, r) / (z * t * asp) + 1) / 2 * W, (1 - dot(v, u) / (z * t)) / 2 * H];
    };
  })();
  const bez3 = (a, b, c, d, t) => {
    const m = 1 - t;
    return [0, 1, 2].map((i) => m * m * m * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * c[i] + t * t * t * d[i]);
  };
  function phase(t, travel, period, off) {
    const f = ((t + off) % period + period) % period;
    return f < travel ? f / travel : -1;
  }
  let meta = null, metaState = "idle", metaP = null;
  function load() {
    if (metaP) return metaP;
    metaState = "loading";
    metaP = fetch(JSON_URL, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then((m) => {
      if (!m || !Array.isArray(m.size) || !Array.isArray(m.floor) || !m.led) throw new Error("heat.json 缺项");
      meta = Object.assign({ vents: [], back: [], body: [] }, m);
      metaState = "ok";
      return meta;
    }).catch((e) => {
      metaState = "fail";
      throw e;
    });
    return metaP;
  }
  function view(canvas) {
    return { cv: canvas, ctx: canvas.getContext("2d"), lay: null, geo: null, clear: true, alive: { cold: 0, back: 0 }, strokes: { cold: 0, back: 0 } };
  }
  function layout(v, lay) {
    if (v.cv.width !== lay.fw || v.cv.height !== lay.fh) {
      v.cv.width = lay.fw;
      v.cv.height = lay.fh;
      v.clear = true;
    }
    const old = v.lay;
    v.lay = Object.assign({}, lay);
    if (meta && (!v.geo || !old || old.x !== lay.x || old.y !== lay.y || old.w !== lay.w || old.h !== lay.h || old.k !== lay.k || old.fw !== lay.fw || old.fh !== lay.fh)) build(v);
  }
  function ensure(v) {
    if (meta && v.lay && !v.geo) build(v);
    return !!v.geo;
  }
  function edgeAt(v, x, y) {
    const { fw, fh } = v.lay, ex = EDGE_FADE * fw, ey = EDGE_FADE * fh;
    return smooth(0, ex, x) * smooth(0, ex, fw - x) * smooth(0, ey, y) * smooth(0, ey, fh - y);
  }
  function ledGap(L, x, y) {
    return Math.hypot(Math.max(L.x0 - x, 0, x - L.x1), Math.max(L.y0 - y, 0, y - L.y1));
  }
  function param(pts) {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, L, len: L[L.length - 1] || 1 };
  }
  function extend(pts, ext) {
    if (!ext || pts.length < 3) return pts;
    const P = param(pts), [ax, ay] = pts[0], [bx, by] = pts[2], d = Math.hypot(ax - bx, ay - by) || 1;
    const ux = (ax - bx) / d, uy = (ay - by) / d, add = P.len * ext, n = 6, out = [];
    for (let i = n; i >= 1; i--) out.push([ax + ux * add * (i / n), ay + uy * add * (i / n)]);
    return out.concat(pts);
  }
  function sample(P, f) {
    const d = clamp(f, 0, 1) * P.len, { pts, L } = P;
    let i = 1;
    while (i < pts.length - 1 && L[i] < d) i++;
    const a = pts[i - 1], b = pts[i], seg = L[i] - L[i - 1] || 1, t = clamp((d - L[i - 1]) / seg, 0, 1);
    const tx = (b[0] - a[0]) / seg, ty = (b[1] - a[1]) / seg;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -ty, tx];
  }
  function build(v) {
    const { x, y, w, h, k } = v.lay, [FW, FH] = meta.size;
    const s = w / FW * k;
    const X = (sx) => (x + sx / FW * w) * k, Y = (sy) => (y + sy / FH * h) * k;
    const body = new Path2D(), clip = new Path2D();
    clip.rect(0, 0, v.lay.fw, v.lay.fh);
    (meta.body || []).forEach((p, i) => {
      const px = X(p[0]), py = Y(p[1]);
      if (i) {
        body.lineTo(px, py);
        clip.lineTo(px, py);
      } else {
        body.moveTo(px, py);
        clip.moveTo(px, py);
      }
    });
    body.closePath();
    clip.closePath();
    const led = { x0: X(meta.led.x - LED_HALF), x1: X(meta.led.x + LED_HALF), y0: Y(meta.led.y0), y1: Y(meta.led.y1) };
    const ledW = (px, py) => smooth(LED_CLEAR * k, (LED_CLEAR + LED_SOFT) * k, ledGap(led, px, py));
    const strand = (P, f0, f1, off, prof) => {
      const xs = new Float32Array(PTS), ys = new Float32Array(PTS), L = new Float32Array(PTS), fs = new Float32Array(PTS), pr = new Float32Array(PTS), wt = new Float32Array(PTS);
      for (let q = 0; q < PTS; q++) {
        const f = f0 + (f1 - f0) * (q / (PTS - 1)), [sx, sy, nx, ny] = sample(P, f), o = off(f);
        xs[q] = X(sx + nx * o);
        ys[q] = Y(sy + ny * o);
        fs[q] = f;
        pr[q] = prof(f);
        if (q) L[q] = L[q - 1] + Math.hypot(xs[q] - xs[q - 1], ys[q] - ys[q - 1]);
        wt[q] = pr[q] * edgeAt(v, xs[q], ys[q]) * ledW(xs[q], ys[q]);
      }
      return { xs, ys, L, len: L[PTS - 1] || 1, fs, pr, wt, start: 0 };
    };
    const cold = [], back = [], holes = [];
    const groups = [["floor", COLD.floor, 0], ["vents", COLD.vents, 1]];
    for (const [g, cfg, gi] of groups) {
      (meta[g] || []).forEach((pts0, pi) => {
        const pts = extend(pts0, cfg.extend || 0), P = param(pts), end = pts[pts.length - 1];
        holes.push([X(end[0]), Y(end[1])]);
        for (let j = 0; j < cfg.derive; j++) {
          const id = gi * 1e3 + pi * 8 + j;
          const r = cfg.derive > 1 ? (2 * j / (cfg.derive - 1) - 1) * (0.55 + 0.45 * rnd(id, 1, 7)) : 0;
          const f0 = span(cfg.start, rnd(id, 2, 7));
          const fi = f0 + COLD.fadeIn * (1 - f0);
          const S = strand(P, f0, 1, (f) => cfg.spread * r * Math.pow(1 - f, COLD.shape), (f) => smooth(f0, fi, f) * (COLD.far + (1 - COLD.far) * Math.pow(f, COLD.pow)));
          S.id = id;
          S.g = g;
          cold.push(S);
        }
      });
    }
    const sc = [meta.size[0] / CAM.size[0], meta.size[1] / CAM.size[1]];
    const proj = (p) => {
      const q = project(p);
      return [q[0] * sc[0], q[1] * sc[1]];
    };
    for (let i = 0; i < BACK.n; i++) {
      const id = 2e3 + i, R = (k2) => rnd(id, k2, 11);
      const x0 = span(BACK.x, (i + R(1)) / BACK.n), y0 = span(BACK.y, R(2)), z0 = BACK.z0;
      const run = span(BACK.run, R(3)), far = span(BACK.far, R(4)), rise = span(BACK.rise, R(5)), fan = span(BACK.fan, R(6)), jx = BACK.jx * (2 * R(7) - 1);
      const a = [x0, y0, z0], b = [x0 * 1.03, y0 + 2, z0 - run];
      const c2 = [x0 * (1 + (fan - 1) * 0.45) + jx * 0.4, y0 + rise * 0.3, z0 - run - far * 0.55], d = [x0 * fan + jx, y0 + rise, z0 - run - far];
      const pts = [];
      for (let q = 0; q <= 48; q++) pts.push(proj(bez3(a, b, c2, d, q / 48)));
      const e1 = span(BACK.end, R(8));
      const S = strand(param(pts), 0, e1, () => 0, (f) => Math.pow(clamp(1 - f / e1, 0, 1), BACK.decay));
      S.id = id;
      S.g = "back";
      back.push(S);
    }
    const backGlow = [];
    for (let i = 0; i < BACK.glow.n; i++) {
      const q = proj([span(BACK.glow.x, i / (BACK.glow.n - 1)), BACK.glow.y, BACK.glow.z]);
      backGlow.push([X(q[0]), Y(q[1])]);
    }
    const c = v.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const S of back) {
      let q = 0;
      while (q < PTS - 1 && c.isPointInPath(body, S.xs[q], S.ys[q])) q++;
      S.start = S.L[q];
    }
    c.restore();
    v.geo = { s, X, Y, body, clip, led, cold, back, holes, backGlow };
    v.geo.sheetCold = sheet(v, cold, COLD.sheet, null);
    v.geo.sheetBack = sheetBack(v, back, BACK.sheet, clip);
    v.geo.glow = glow(v, holes);
    v.geo.glowBack = glowBack(v, backGlow, clip);
    v.geo.backGrad = backGrad(v, back);
    v.camErr = meta.grille ? Math.max(...[[-63, 58], [63, 58], [63, 36], [-63, 36]].map(([gx, gy], i) => {
      const q = proj([gx, gy, -102]);
      return Math.hypot(q[0] - meta.grille[i][0], q[1] - meta.grille[i][1]);
    })) : null;
  }
  function offscreen(v, x0, y0, x1, y1) {
    const { fw, fh } = v.lay;
    const bx = Math.max(0, Math.floor(x0)), by = Math.max(0, Math.floor(y0));
    const bw = Math.max(1, Math.min(fw, Math.ceil(x1)) - bx), bh = Math.max(1, Math.min(fh, Math.ceil(y1)) - by);
    const cv = document.createElement("canvas");
    cv.width = bw;
    cv.height = bh;
    const ctx = cv.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, -bx, -by);
    return { cv, ctx, x: bx, y: by };
  }
  function mask(v, o) {
    const { k } = v.lay, L = v.geo.led, ctx = o.ctx, { fw, fh } = v.lay;
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const n = 8, r = (i) => {
      const u = clamp((i - 0.5) / n, 0, 1);
      return u * u * (3 - 2 * u);
    };
    ctx.fillStyle = "#000";
    for (let i = n; i >= 0; i--) {
      const pad = (LED_CLEAR + LED_SOFT * i / n) * k;
      ctx.globalAlpha = i === 0 ? 1 : i === n ? 1 - r(n) : 1 - r(i) / r(i + 1);
      ctx.fillRect(L.x0 - pad, L.y0 - pad, L.x1 - L.x0 + 2 * pad, L.y1 - L.y0 + 2 * pad);
    }
    const band = (x0, y0, x1, y1, gx0, gy0, gx1, gy1) => {
      const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        g.addColorStop(t, "rgba(0,0,0," + (1 - t * t * (3 - 2 * t)).toFixed(4) + ")");
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    const ex = EDGE_FADE * fw, ey = EDGE_FADE * fh;
    band(0, 0, ex, fh, 0, 0, ex, 0);
    band(fw - ex, 0, fw, fh, fw, 0, fw - ex, 0);
    band(0, 0, fw, ey, 0, 0, 0, ey);
    band(0, fh - ey, fw, fh, 0, fh, 0, fh - ey);
    ctx.restore();
  }
  function sheet(v, list, cfg, clipPath) {
    if (!list.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const S of list) for (let q = 0; q < PTS; q++) {
      x0 = Math.min(x0, S.xs[q]);
      x1 = Math.max(x1, S.xs[q]);
      y0 = Math.min(y0, S.ys[q]);
      y1 = Math.max(y1, S.ys[q]);
    }
    const pad = 4 * v.lay.k, o = offscreen(v, x0 - pad, y0 - pad, x1 + pad, y1 + pad), ctx = o.ctx;
    ctx.save();
    if (clipPath) ctx.clip(clipPath, "evenodd");
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = cfg.width * v.lay.k;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const S of list) {
      const ax = S.xs[0], ay = S.ys[0], bx = S.xs[PTS - 1], by = S.ys[PTS - 1];
      const cl2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay) || 1;
      const g = ctx.createLinearGradient(ax, ay, bx, by);
      let lastT = -1;
      for (let i = 0; i < STOPS; i++) {
        const q = Math.round(i / (STOPS - 1) * (PTS - 1));
        let t = ((S.xs[q] - ax) * (bx - ax) + (S.ys[q] - ay) * (by - ay)) / cl2;
        t = clamp(t, lastT + 1e-4, 1);
        lastT = t;
        g.addColorStop(clamp(t, 0, 1), "rgba(" + cfg.rgb + "," + (cfg.peak * S.pr[q]).toFixed(4) + ")");
      }
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      for (let q = 1; q < PTS; q++) ctx.lineTo(S.xs[q], S.ys[q]);
      ctx.stroke();
    }
    ctx.restore();
    return o;
  }
  function glow(v, holes) {
    if (!holes.length) return null;
    const G = COLD.glow, s = v.geo.s, R = G.haloR * s;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [hx, hy] of holes) {
      x0 = Math.min(x0, hx);
      x1 = Math.max(x1, hx);
      y0 = Math.min(y0, hy);
      y1 = Math.max(y1, hy);
    }
    const o = offscreen(v, x0 - R, y0 - R, x1 + R, y1 + R), ctx = o.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [hx, hy] of holes) {
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, R), cr = G.coreR / G.haloR;
      g.addColorStop(0, "rgba(" + G.core + "," + G.coreA + ")");
      g.addColorStop(cr, "rgba(" + G.core + "," + (G.coreA * 0.35).toFixed(4) + ")");
      g.addColorStop(Math.min(0.99, cr * 2.2), "rgba(" + G.halo + "," + G.haloA + ")");
      g.addColorStop(1, "rgba(" + G.halo + ",0)");
      ctx.fillStyle = g;
      ctx.fillRect(hx - R, hy - R, 2 * R, 2 * R);
    }
    ctx.restore();
    return o;
  }
  function sheetBack(v, list, cfg, clipPath) {
    if (!list.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const S of list) for (let q = 0; q < PTS; q++) {
      x0 = Math.min(x0, S.xs[q]);
      x1 = Math.max(x1, S.xs[q]);
      y0 = Math.min(y0, S.ys[q]);
      y1 = Math.max(y1, S.ys[q]);
    }
    const pad = 4 * v.lay.k, o = offscreen(v, x0 - pad, y0 - pad, x1 + pad, y1 + pad), ctx = o.ctx;
    const W = cfg.warm.split(",").map(Number), Gy = cfg.grey.split(",").map(Number);
    ctx.save();
    if (clipPath) ctx.clip(clipPath, "evenodd");
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = cfg.width * v.lay.k;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const S of list) {
      const ax = S.xs[0], ay = S.ys[0], bx = S.xs[PTS - 1], by = S.ys[PTS - 1];
      const cl2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay) || 1;
      const g = ctx.createLinearGradient(ax, ay, bx, by);
      let lastT = -1;
      for (let i = 0; i < STOPS; i++) {
        const q = Math.round(i / (STOPS - 1) * (PTS - 1));
        let t = ((S.xs[q] - ax) * (bx - ax) + (S.ys[q] - ay) * (by - ay)) / cl2;
        t = clamp(t, lastT + 1e-4, 1);
        lastT = t;
        const m = smooth(cfg.grey0, cfg.grey1, S.fs[q]), rgb = W.map((w, c) => Math.round(w + (Gy[c] - w) * m)).join(",");
        g.addColorStop(clamp(t, 0, 1), "rgba(" + rgb + "," + (cfg.peak * S.pr[q]).toFixed(4) + ")");
      }
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      for (let q = 1; q < PTS; q++) ctx.lineTo(S.xs[q], S.ys[q]);
      ctx.stroke();
    }
    ctx.restore();
    return o;
  }
  function glowBack(v, pts, clipPath) {
    if (!pts.length) return null;
    const G = BACK.glow, R = G.r * v.geo.s;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [hx, hy] of pts) {
      x0 = Math.min(x0, hx);
      x1 = Math.max(x1, hx);
      y0 = Math.min(y0, hy);
      y1 = Math.max(y1, hy);
    }
    const o = offscreen(v, x0 - R, y0 - R, x1 + R, y1 + R), ctx = o.ctx;
    ctx.save();
    ctx.clip(clipPath, "evenodd");
    ctx.globalCompositeOperation = "lighter";
    for (const [hx, hy] of pts) {
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, R);
      g.addColorStop(0, "rgba(" + G.rgb + "," + G.a + ")");
      g.addColorStop(0.45, "rgba(" + G.rgb + "," + (G.a * 0.4).toFixed(4) + ")");
      g.addColorStop(1, "rgba(" + G.rgb + ",0)");
      ctx.fillStyle = g;
      ctx.fillRect(hx - R, hy - R, 2 * R, 2 * R);
    }
    ctx.restore();
    return o;
  }
  function backGrad(v, list) {
    if (!list.length) return null;
    let ax = 0, ay = 0, bx = 0, by = 0;
    for (const S of list) {
      const q = Math.min(PTS - 1, Math.round(PTS * 0.12));
      ax += S.xs[q];
      ay += S.ys[q];
      bx += S.xs[PTS - 1];
      by += S.ys[PTS - 1];
    }
    const n = list.length, C = BACK.sheet;
    const g = v.ctx.createLinearGradient(ax / n, ay / n, bx / n, by / n);
    g.addColorStop(0, "rgb(" + C.warm + ")");
    g.addColorStop(0.3, "rgb(" + C.warm + ")");
    g.addColorStop(0.85, "rgb(" + C.grey + ")");
    g.addColorStop(1, "rgb(" + C.grey + ")");
    return g;
  }
  function pointAt(S, d, out) {
    const L = S.L;
    let lo = 0, hi = PTS - 1;
    if (d <= 0) {
      out[0] = S.xs[0];
      out[1] = S.ys[0];
      out[2] = S.wt[0];
      return 0;
    }
    if (d >= L[hi]) {
      out[0] = S.xs[hi];
      out[1] = S.ys[hi];
      out[2] = S.wt[hi];
      return hi - 1;
    }
    while (hi - lo > 1) {
      const m = lo + hi >> 1;
      if (L[m] <= d) lo = m;
      else hi = m;
    }
    const t = (d - L[lo]) / (L[hi] - L[lo] || 1);
    out[0] = S.xs[lo] + (S.xs[hi] - S.xs[lo]) * t;
    out[1] = S.ys[lo] + (S.ys[hi] - S.ys[lo]) * t;
    out[2] = S.wt[lo] + (S.wt[hi] - S.wt[lo]) * t;
    return lo;
  }
  const pA = [0, 0, 0], pB = [0, 0, 0], pM = [0, 0, 0];
  function addSeg(path, S, a0, a1) {
    const i0 = pointAt(S, a0, pA);
    pointAt(S, a1, pB);
    path.moveTo(pA[0], pA[1]);
    for (let q = i0 + 1; q < PTS && S.L[q] < a1; q++) path.lineTo(S.xs[q], S.ys[q]);
    path.lineTo(pB[0], pB[1]);
  }
  function flow(v, list, cfg, t, gain, kind) {
    const G = v.geo, s = G.s, F = cfg.flow, amax = F.peak;
    const paths = [];
    for (let b = 0; b < BUCKETS; b++) paths.push(null);
    let alive = 0;
    for (const S of list) {
      const travel = span(F.travel, rnd(S.id, 6, 3)), period = travel + span(F.idle, rnd(S.id, 7, 3));
      for (let j = 0; j < F.per; j++) {
        const off = (j / F.per + 0.12 * rnd(S.id, 3, j)) * period + 5 * rnd(S.id, 4, 3);
        const u = phase(t, travel, period, off);
        if (u < 0) continue;
        let sPos, speed;
        if (kind === "cold") {
          const v0 = F.v0;
          sPos = v0 * u + (1 - v0) * u * u;
          speed = (v0 + 2 * (1 - v0) * u - v0) / (2 - 2 * v0);
        } else {
          const e = F.ease;
          sPos = 1 - Math.pow(1 - u, e);
          speed = Math.pow(1 - u, e - 1);
        }
        const tail = span(F.tail, clamp(speed, 0, 1)) * s;
        const head = sPos * (S.len + tail);
        const lo = Math.max(S.start, head - tail), hi = Math.min(S.len, head);
        const vis = hi - lo;
        if (vis <= 0.5) continue;
        const show = smooth(SHOW_LEN[0] * s, SHOW_LEN[1] * s, vis);
        if (show <= 0) continue;
        const a = gain * show * span([0.75, 1], rnd(S.id, 5, j));
        const seg = tail / F.segs;
        let drew = false;
        for (let q = 0; q < F.segs; q++) {
          const a0 = Math.max(lo, head - tail + q * seg), a1 = Math.min(hi, head - tail + (q + 1) * seg);
          if (a1 - a0 < 0.5) continue;
          pointAt(S, (a0 + a1) / 2, pM);
          const al = a * Math.pow((q + 1) / F.segs, 1.3) * pM[2];
          if (al < 4e-3) continue;
          const b = Math.min(BUCKETS - 1, Math.floor(al / amax * BUCKETS));
          if (!paths[b]) paths[b] = new Path2D();
          addSeg(paths[b], S, a0, a1);
          drew = true;
        }
        if (drew) alive++;
      }
    }
    const c = v.ctx;
    c.strokeStyle = "rgb(" + F.rgb + ")";
    c.lineWidth = F.width * v.lay.k;
    let n = 0;
    for (let b = 0; b < BUCKETS; b++) {
      if (!paths[b]) continue;
      c.globalAlpha = Math.min(1, (b + 1) / BUCKETS * amax);
      c.stroke(paths[b]);
      n++;
    }
    c.globalAlpha = 1;
    return { alive, strokes: n };
  }
  function flowBack(v, list, cfg, t, gain) {
    const G = v.geo, s = G.s, F = cfg.flow, amax = F.peak;
    const paths = [];
    for (let b = 0; b < BUCKETS; b++) paths.push(null);
    let alive = 0;
    for (const S of list) {
      const travel = span(F.travel, rnd(S.id, 6, 3)), period = travel + span(F.idle, rnd(S.id, 7, 3));
      for (let j = 0; j < F.per; j++) {
        const off = (j / F.per + 0.12 * rnd(S.id, 3, j)) * period + 5 * rnd(S.id, 4, 3);
        const u = phase(t, travel, period, off);
        if (u < 0) continue;
        const e = F.ease, sPos = 1 - Math.pow(1 - u, e), speed = Math.pow(1 - u, e - 1);
        const tail = span(F.tail, clamp(speed, 0, 1)) * s;
        const head = sPos * (S.len + tail);
        const lo = Math.max(S.start, head - tail), hi = Math.min(S.len, head);
        const vis = hi - lo;
        if (vis <= 0.5) continue;
        const show = smooth(SHOW_LEN[0] * s, SHOW_LEN[1] * s, vis);
        if (show <= 0) continue;
        const a = gain * show * span([0.75, 1], rnd(S.id, 5, j));
        const seg = tail / F.segs;
        let drew = false;
        for (let q = 0; q < F.segs; q++) {
          const a0 = Math.max(lo, head - tail + q * seg), a1 = Math.min(hi, head - tail + (q + 1) * seg);
          if (a1 - a0 < 0.5) continue;
          pointAt(S, (a0 + a1) / 2, pM);
          const al = a * Math.pow((q + 1) / F.segs, 1.3) * pM[2];
          if (al < 4e-3) continue;
          const b = Math.min(BUCKETS - 1, Math.floor(al / amax * BUCKETS));
          if (!paths[b]) paths[b] = new Path2D();
          addSeg(paths[b], S, a0, a1);
          drew = true;
        }
        if (drew) alive++;
      }
    }
    const c = v.ctx;
    c.strokeStyle = G.backGrad || "rgb(" + cfg.sheet.warm + ")";
    c.lineWidth = F.width * v.lay.k;
    let n = 0;
    for (let b = 0; b < BUCKETS; b++) {
      if (!paths[b]) continue;
      c.globalAlpha = Math.min(1, (b + 1) / BUCKETS * amax);
      c.stroke(paths[b]);
      n++;
    }
    c.globalAlpha = 1;
    return { alive, strokes: n };
  }
  function draw(v, t, intake, exhaust) {
    if (!v.lay) return false;
    const c = v.ctx, { fw, fh } = v.lay;
    if (!ensure(v) || intake <= 0 && exhaust <= 0) {
      if (!v.clear) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1;
        c.clearRect(0, 0, fw, fh);
        v.clear = true;
      }
      v.alive = { cold: 0, back: 0 };
      v.strokes = { cold: 0, back: 0 };
      return false;
    }
    const G = v.geo;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, fw, fh);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "butt";
    c.lineJoin = "round";
    const alive = { cold: 0, back: 0 }, strokes = { cold: 0, back: 0 };
    if (intake > 0) {
      if (G.sheetCold) {
        c.globalAlpha = intake;
        c.drawImage(G.sheetCold.cv, G.sheetCold.x, G.sheetCold.y);
      }
      if (G.glow) {
        const W = COLD.glow;
        c.globalAlpha = intake * (1 - W.wave + W.wave * (0.5 + 0.5 * Math.sin(2 * Math.PI * t / W.period)));
        c.drawImage(G.glow.cv, G.glow.x, G.glow.y);
      }
      const r = flow(v, G.cold, COLD, t, intake, "cold");
      alive.cold = r.alive;
      strokes.cold = r.strokes;
    }
    if (exhaust > 0) {
      c.save();
      c.clip(G.clip, "evenodd");
      if (G.sheetBack) {
        c.globalAlpha = exhaust;
        c.drawImage(G.sheetBack.cv, G.sheetBack.x, G.sheetBack.y);
      }
      if (G.glowBack) {
        const W = BACK.glow;
        c.globalAlpha = exhaust * (1 - W.wave + W.wave * (0.5 + 0.5 * Math.sin(2 * Math.PI * t / W.period)));
        c.drawImage(G.glowBack.cv, G.glowBack.x, G.glowBack.y);
      }
      const r = flowBack(v, G.back, BACK, t, exhaust);
      alive.back = r.alive;
      strokes.back = r.strokes;
      c.restore();
    }
    c.globalAlpha = 1;
    mask(v, { ctx: c });
    c.globalCompositeOperation = "source-over";
    v.clear = false;
    v.alive = alive;
    v.strokes = strokes;
    return true;
  }
  function debug(v) {
    if (!ensure(v)) return;
    const c = v.ctx, G = v.geo, { fw, fh, k } = v.lay;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, fw, fh);
    const line = (pts, color) => {
      c.strokeStyle = color;
      c.beginPath();
      pts.forEach((p, i) => i ? c.lineTo(G.X(p[0]), G.Y(p[1])) : c.moveTo(G.X(p[0]), G.Y(p[1])));
      c.stroke();
    };
    c.lineWidth = 1 * k;
    (meta.floor || []).forEach((p) => line(p, "rgba(90,160,255,0.9)"));
    (meta.vents || []).forEach((p) => line(p, "rgba(90,240,170,0.9)"));
    c.save();
    c.clip(G.clip, "evenodd");
    c.strokeStyle = "rgba(255,110,200,0.9)";
    G.back.forEach((S) => {
      c.beginPath();
      c.moveTo(S.xs[0], S.ys[0]);
      for (let q = 1; q < PTS; q++) c.lineTo(S.xs[q], S.ys[q]);
      c.stroke();
    });
    c.restore();
    c.lineWidth = 1.5 * k;
    c.strokeStyle = "rgba(255,230,0,0.95)";
    c.stroke(G.body);
    const L = G.led;
    c.strokeStyle = "rgba(255,40,40,0.95)";
    c.strokeRect(L.x0, L.y0, L.x1 - L.x0, L.y1 - L.y0);
    c.setLineDash([4 * k, 4 * k]);
    const pad = LED_CLEAR * k;
    c.strokeRect(L.x0 - pad, L.y0 - pad, L.x1 - L.x0 + 2 * pad, L.y1 - L.y0 + 2 * pad);
    c.setLineDash([]);
    v.clear = false;
  }
  function clear(v) {
    if (!v.lay) return;
    const c = v.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, v.lay.fw, v.lay.fh);
    v.clear = true;
    v.alive = { cold: 0, back: 0 };
    v.strokes = { cold: 0, back: 0 };
  }
  function pixelCheck(v, t = FIXED_T, pad = 20) {
    if (!ensure(v)) return null;
    const { fw, fh, k } = v.lay, G = v.geo, c = v.ctx;
    const m = document.createElement("canvas");
    m.width = fw;
    m.height = fh;
    const mc = m.getContext("2d", { willReadFrequently: true });
    mc.fillStyle = "#fff";
    mc.fill(G.body);
    const mk = mc.getImageData(0, 0, fw, fh).data;
    const L = G.led;
    const maxIn = (q) => {
      const x0 = Math.max(0, Math.floor(L.x0 - q)), y0 = Math.max(0, Math.floor(L.y0 - q));
      const d = c.getImageData(x0, y0, Math.min(fw, Math.ceil(L.x1 + q)) - x0, Math.min(fh, Math.ceil(L.y1 + q)) - y0).data;
      let mx = 0;
      for (let i = 3; i < d.length; i += 4) mx = Math.max(mx, d[i]);
      return mx;
    };
    draw(v, t, 1, 0);
    const coldNear = maxIn(pad * k);
    draw(v, t, 0, 1);
    const a = c.getImageData(0, 0, fw, fh).data;
    let inBody = 0, outBody = 0;
    for (let i = 3; i < a.length; i += 4) if (a[i]) {
      if (mk[i] === 255) inBody++;
      else outBody++;
    }
    const backNear = maxIn(pad * k);
    draw(v, t, 1, 1);
    const allOn = maxIn(0);
    return { t, ledPadCssPx: pad, coldMaxAlphaNearLed: coldNear, backMaxAlphaNearLed: backNear, allMaxAlphaOnLed: allOn, backPixelsInBody: inBody, backPixelsOutside: outBody };
  }
  function count(v, n = 600, t0 = 0, dt = 0.05) {
    if (!ensure(v)) return null;
    const G = v.geo, out = { cold: { maxAlive: 0, maxStrokes: 0 }, back: { maxAlive: 0, maxStrokes: 0 } };
    const c = v.ctx;
    c.save();
    const real = c.stroke, realDraw = c.drawImage;
    c.stroke = () => {
    };
    c.drawImage = () => {
    };
    try {
      for (let i = 0; i < n; i++) {
        const t = t0 + i * dt;
        const a = flow(v, G.cold, COLD, t, 1, "cold"), b = flowBack(v, G.back, BACK, t, 1);
        out.cold.maxAlive = Math.max(out.cold.maxAlive, a.alive);
        out.cold.maxStrokes = Math.max(out.cold.maxStrokes, a.strokes);
        out.back.maxAlive = Math.max(out.back.maxAlive, b.alive);
        out.back.maxStrokes = Math.max(out.back.maxStrokes, b.strokes);
      }
    } finally {
      c.stroke = real;
      c.drawImage = realDraw;
      c.restore();
    }
    out.strands = { cold: G.cold.length, back: G.back.length };
    return out;
  }
  window.sbHeatKit = { FIXED_T, load, view, layout, draw, debug, clear, pixelCheck, count, get metaState() {
    return metaState;
  }, get ready() {
    return metaState === "ok";
  } };
  document.dispatchEvent(new Event("sb-heat-kit"));
})();
