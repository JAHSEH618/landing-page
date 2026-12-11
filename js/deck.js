(() => {
  "use strict";
  const sec = document.getElementById("agents");
  if (!sec) return;
  const root = document.documentElement;
  const stage = sec.querySelector(".agents__stage");
  const head = sec.querySelector(".agents__head");
  const line = sec.querySelector(".agents__line");
  const scan = sec.querySelector(".agents__scan");
  const tiles = [...sec.querySelectorAll(".agents__ring > .sb-tile")];
  const pics = tiles.map((t) => t.querySelector(".sb-tile__img"));
  const texts = tiles.map((t) => t.querySelector(".sb-tile__text"));
  const keys = tiles.map((t) => (t.querySelector("template.sb-tile__demo") || { dataset: {} }).dataset.agent);
  const bars = [...sec.querySelectorAll(".agents__pager i")];
  const N = tiles.length;
  const s3head = document.querySelector("#sb-s3 .sb-sec--test > .sb-stop--head");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const roomQ = matchMedia("(min-height: 600px)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (q, a, b) => clamp((q - a) / (b - a));
  const io = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const PX = { pre: 170, open: 230, wait: 20, glide: 290, hold: 2600, out: 300, park: 120, back: 300, shut: 300, fold: 330 };
  const M = (() => {
    const m = { ag: [] };
    let p = PX.pre;
    m.O0 = p;
    p += PX.open;
    m.O1 = p;
    p += PX.wait;
    m.G0 = p;
    p += PX.glide;
    m.G1 = p;
    for (let k = 0; k < N; k++) {
      const g = { k, a: k ? m.ag[k - 1].edge : m.G0, h0: p, h1: p + PX.hold };
      p = g.h1;
      if (k < N - 1) {
        g.out = p;
        p += PX.out;
        g.edge = p;
        p += PX.park;
        g.back = p;
        p += PX.back;
      }
      m.ag.push(g);
    }
    m.C0 = p;
    p += PX.shut;
    m.C1 = p;
    p += PX.fold;
    m.C2 = p;
    m.RUN = p;
    return m;
  })();
  const RUN = M.RUN;
  const HEAD_IN = 0.2;
  const SPLIT = 0.56;
  const PAGER = 26, GAP_TEXT = 32, GAP_PLATE = 24, COL_GAP = 48;
  const WIN = new Map([["research", {}], ["gov", { up: true }], ["corp", { right: true }], ["law", { up: true, right: true }]]);
  const GAP_WIN = 24;
  const WIN_UP = 8, GAP_UP = GAP_WIN - WIN_UP;
  const LINE_GAP = 48;
  const STEP_RAMP = 0.6;
  let STEP_AT = [1.6, 4.3];
  let on = false, ticking = false, L = null, curKey = "", live = false, lastAgent = -1;
  let work = null, jobs = [], VB = [732, 536], raf = 0, lastNow = 0;
  const imgs = pics.map((pc) => pc.querySelector("img"));
  const SETTLE = [1.5, 4.28, 6.85];
  const LOOP_FROM = [null, 1.45, 4.28];
  const MAP = [[0, 1.5], [0.1, 1.5], [0.48, 4.28], [0.56, 4.28], [0.9, 6.85], [1, 6.85]];
  const IDLE = 260, REST = 1600, FADE = 500, TAU = 0.16;
  function mapT(u) {
    for (let i = 1; i < MAP.length; i++) if (u <= MAP[i][0]) return lerp(MAP[i - 1][1], MAP[i][1], seg(u, MAP[i - 1][0], MAP[i][0]));
    return MAP[MAP.length - 1][1];
  }
  const PUSH = 0.1, PUSH_M = 24;
  const BOX = { research: [0.76, 0.113, 0.942, 0.435], gov: [0.187, 0.425, 0.558, 0.735], corp: [0.187, 0.42, 0.558, 0.737], law: [0.263, 0.504, 0.568, 0.785] };
  const pushMax = [], orgs = [];
  const HAND = ["sweep", "match", "push"];
  const MATCH = { in: 0.2, s0: 0.12, s1: 0.88 };
  const SLIDE = { in: 0.35, s0: 0.1, s1: 0.9 };
  const SWEEP = { in: 0.2 };
  const CAM = { research: [[0, 14, 78, 416], [0.55, 14, 78, 416], [1.35, 0, 0, 732], [2.56, 0, 0, 732], [2.81, 0, 0, 732], [3.8, 0, 0, 732], [4.15, 0, 0, 732], [4.4, 0, 0, 732], [4.7, 426, 262, 330], [5.95, 426, 262, 330], [6.45, 0, 0, 732]], gov: [[0, 0, 0, 732], [0.55, 0, 0, 732], [1.35, 0, 0, 732], [2.7, 0, 0, 732], [2.95, 0, 0, 732], [3.7, 0, 0, 732], [4, 0, 0, 732], [4.4, 0, 0, 732], [4.7, 426, 240, 345], [5.95, 426, 240, 345], [6.45, 0, 0, 732]], corp: [[0, 428, 8, 330], [0.55, 428, 8, 330], [1.35, 0, 0, 732], [2.7, 0, 0, 732], [2.95, 0, 0, 732], [3.7, 0, 0, 732], [4, 0, 0, 732], [4.4, 0, 0, 732], [4.7, 426, 262, 331], [5.95, 426, 262, 331], [6.45, 0, 0, 732]], law: [[0, 0, 0, 732], [1.55, 0, 0, 732], [1.85, 0, 14, 440], [2.8, 0, 14, 440], [3.15, 296, 136, 418, "pan"], [3.75, 296, 136, 418], [4.05, 0, 0, 732], [4.4, 0, 0, 732], [4.7, -24, 168, 460], [5.95, -24, 168, 460], [6.45, 0, 0, 732]] };
  const ez = io;
  const pan = (u, a = 0.2) => {
    const v = 1 / (1 - a);
    return u < a ? 0.5 * v * u * u / a : u > 1 - a ? 1 - 0.5 * v * (1 - u) * (1 - u) / a : v * (u - a / 2);
  };
  function cam(key, t) {
    const K = CAM[key] || CAM.corp;
    let a = K[0], b = K[0];
    for (let i = 0; i < K.length; i++) if (t >= K[i][0]) {
      a = K[i];
      b = K[i + 1] || K[i];
    }
    const u = b[0] > a[0] ? (b[4] === "pan" ? pan : ez)(clamp((t - a[0]) / (b[0] - a[0]))) : 0;
    const w = lerp(a[3], b[3], u);
    return `${lerp(a[1], b[1], u).toFixed(2)} ${lerp(a[2], b[2], u).toFixed(2)} ${w.toFixed(2)} ${(w * VB[1] / VB[0]).toFixed(2)}`;
  }
  function measureLine() {
    const W = root.clientWidth;
    const dpr = devicePixelRatio || 1;
    const hl = s3head ? parseFloat(getComputedStyle(s3head, "::after").left) + s3head.getBoundingClientRect().left : W * 0.73;
    return Math.round(hl * dpr) / dpr;
  }
  function build() {
    if (work) return true;
    const S = window.sbAgents && typeof sbAgents.scene === "function" ? keys.map((k) => k ? sbAgents.scene(k, "wide") : null) : [];
    if (S.length !== N || S.some((A) => !A || !A.svg || !A.keyframes || !A.keyframes.length)) return false;
    const Z = keys.map((k) => sbAgents.scene(k, "wide"));
    if (Z.some((A) => !A || !A.svg)) return false;
    VB = [S[0].W, S[0].H];
    const PHT = sbAgents.times && sbAgents.times.PH;
    if (PHT) STEP_AT = [PHT.check, PHT.deliver];
    work = document.createElement("div");
    work.className = "agents__work";
    jobs = S.map((A, k) => {
      const plate = document.createElement("div");
      plate.className = "agents__plate";
      plate.setAttribute("aria-hidden", "true");
      Z[k].svg.classList.add("agents__snap");
      Z[k].svg.style.opacity = "0";
      plate.append(Z[k].svg, A.svg);
      const snapAnims = Z[k].keyframes.filter(([e]) => Z[k].svg.contains(e)).map(([e, kf]) => {
        const a = e.animate(kf, { duration: A.loop * 1e3, iterations: Infinity, fill: "both" });
        a.pause();
        a.currentTime = 0;
        return a;
      });
      const el = document.createElement("div");
      el.className = "agents__job";
      const win = WIN.has(keys[k]), arr = WIN.get(keys[k]) || {};
      if (win) {
        const w = document.createElement("div"), bar = document.createElement("div");
        w.className = "agents__win";
        bar.className = "agents__bar";
        bar.append(A.steps);
        w.append(bar, plate);
        el.classList.add("is-win");
        el.append(w);
        tiles[k].classList.add("is-win");
        el.classList.toggle("is-win-up", !!arr.up);
        tiles[k].classList.toggle("is-win-up", !!arr.up);
        el.classList.toggle("is-win-r", !!arr.right);
        tiles[k].classList.toggle("is-win-r", !!arr.right);
      } else el.append(A.steps, plate);
      work.appendChild(el);
      const anims = A.keyframes.map(([e, kf]) => {
        const a = e.animate(kf, { duration: A.loop * 1e3, iterations: Infinity, fill: "both" });
        a.pause();
        a.currentTime = 0;
        return a;
      });
      const j = { k, key: keys[k], el, steps: A.steps, plate, svg: A.svg, snap: Z[k].svg, anims, snapAnims, t: 0, want: 0, wantAt: 0, mode: "play", to: SETTLE[0], goal: 0, lead: 0, settled: 0, go: false, fade: null, fresh: true, win, arr, lis: win ? [...A.steps.children] : null, lam: -1, lamT: 0, lamSnap: true, floor: 0 };
      setT(j, 0);
      return j;
    });
    stage.insertBefore(work, line);
    return true;
  }
  function layout() {
    const W = root.clientWidth;
    const H = stage.clientHeight || innerHeight;
    sec.style.setProperty("--agents-run", RUN + "px");
    const lx = measureLine();
    sec.style.setProperty("--lx", lx + "px");
    const x0 = lx + line.offsetWidth / 2, hw = line.offsetWidth / 2;
    const gut = parseFloat(getComputedStyle(sec).getPropertyValue("--gutter")) || 64;
    const S = Math.round(W * SPLIT);
    const colw = Math.max(240, S - gut - COL_GAP);
    sec.style.setProperty("--sx", S + "px");
    sec.style.setProperty("--colw", colw + "px");
    sec.style.removeProperty("--wk-steps");
    let th = 0, sh = 0;
    const wj = jobs.filter((j) => j.win);
    const cls = (on2) => wj.forEach((j) => {
      ["is-win", "is-win-up", "is-win-r"].forEach((c) => {
        const v = on2 && (c === "is-win" || (c === "is-win-up" ? j.arr.up : j.arr.right));
        j.el.classList.toggle(c, !!v);
        tiles[j.k].classList.toggle(c, !!v);
      });
    });
    cls(false);
    jobs.forEach((j) => {
      th = Math.max(th, texts[j.k].offsetHeight);
      sh = Math.max(sh, j.steps.offsetHeight);
    });
    cls(true);
    const minT = clamp(H * 0.07, 40, 80);
    const room = H - 2 * minT - PAGER - th - GAP_TEXT - sh - GAP_PLATE;
    const s = Math.max(0.2, Math.min(colw / VB[0], room / VB[1]));
    const pw = Math.round(VB[0] * s), ph = Math.round(VB[1] * s);
    const T = Math.max(minT, Math.round((H - (PAGER + th + GAP_TEXT + sh + GAP_PLATE + ph)) / 2));
    sec.style.setProperty("--wk-t", T + "px");
    sec.style.setProperty("--wk-name", T + PAGER + "px");
    sec.style.setProperty("--wk-top", T + PAGER + th + GAP_TEXT + "px");
    sec.style.setProperty("--wk-steps", sh + "px");
    sec.style.setProperty("--wk-gap", GAP_PLATE + "px");
    sec.style.setProperty("--pw", pw + "px");
    sec.style.setProperty("--phh", ph + "px");
    jobs.forEach((j) => {
      if (!j.win) j.plate.style.setProperty("--ag-legend-k", (1 / s).toFixed(4));
    });
    const wkTop = T + PAGER + th + GAP_TEXT, bottom = wkTop + sh + GAP_PLATE + ph;
    const bar = Math.round(clamp(H * 0.058, 44, 56));
    const wmax = Math.min(colw, S - hw - LINE_GAP - gut);
    jobs.forEach((j) => {
      if (!j.win) return;
      const tile = tiles[j.k], tx = texts[j.k];
      let pw1 = wmax, ph1 = 0, s1 = 1, wt = 0;
      const up = !!j.arr.up;
      let t1 = 0;
      for (let i = 0; i < 2; i++) {
        tile.style.setProperty("--win-w", pw1 + "px");
        t1 = tx.offsetHeight;
        wt = up ? T + PAGER + WIN_UP : T + PAGER + t1 + GAP_WIN;
        s1 = Math.max(0.2, Math.min(wmax / VB[0], ((up ? bottom - t1 - GAP_UP : bottom) - wt - bar) / VB[1]));
        const nw = Math.round(VB[0] * s1);
        ph1 = Math.round(VB[1] * s1);
        if (nw === pw1) break;
        pw1 = nw;
        tile.style.setProperty("--win-w", pw1 + "px");
        if (tx.offsetHeight === t1) break;
      }
      const wx = j.arr.right ? wmax - pw1 : 0;
      j.el.style.setProperty("--win-dy", wt - wkTop + "px");
      j.el.style.setProperty("--win-x", wx + "px");
      tile.style.setProperty("--win-x", wx + "px");
      if (up) tile.style.setProperty("--win-ty", wt + bar + ph1 + GAP_UP + "px");
      else tile.style.removeProperty("--win-ty");
      j.el.style.setProperty("--win-w", pw1 + "px");
      j.el.style.setProperty("--win-h", ph1 + "px");
      j.el.style.setProperty("--win-bar", bar + "px");
      if (j.barH !== bar) {
        const v = j.lam;
        j.barH = bar;
        j.lam = -1;
        drawStep(j, v < 0 ? j.lamT || 0 : v);
      }
      j.plate.style.setProperty("--ag-legend-k", (1 / s1).toFixed(4));
      j.geo = { top: wt, x: wx, w: pw1, h: ph1 + bar, s: s1, bottom };
    });
    const tw = W - S, tH = H;
    imgs.forEach((im, k) => {
      const b = BOX[keys[k]];
      if (!b) {
        pushMax[k] = 0;
        orgs[k] = "";
        return;
      }
      const nw = im.naturalWidth || 16, nh = im.naturalHeight || 9;
      const sc = Math.max(tw / nw, tH / nh), Wr = nw * sc, Hr = nh * sc;
      const op = getComputedStyle(im).objectPosition.split(" ").map((v) => v.endsWith("%") ? parseFloat(v) / 100 : 0.5);
      const ox = (tw - Wr) * op[0], oy = (tH - Hr) * (op[1] === void 0 ? 0.5 : op[1]);
      const x02 = ox + b[0] * Wr, y0 = oy + b[1] * Hr, x1 = ox + b[2] * Wr, y1 = oy + b[3] * Hr;
      const ax = (a0, a1, len) => {
        const lo = Math.min(PUSH_M, a0), hi = Math.max(len - PUSH_M, a1);
        return { a0, a1, lo, hi, c: (a0 + a1) / 2, r: (hi - lo) / (a1 - a0) };
      };
      const X = ax(x02, x1, tw), Y = ax(y0, y1, tH);
      const sc1 = clamp(Math.min(X.r, Y.r), 1, 1 + PUSH);
      const org = (A) => sc1 > 1.0005 ? clamp(A.c, (sc1 * A.a1 - A.hi) / (sc1 - 1), (sc1 * A.a0 - A.lo) / (sc1 - 1)) : A.c;
      pushMax[k] = sc1 - 1;
      orgs[k] = `${org(X).toFixed(1)}px ${org(Y).toFixed(1)}px`;
      im.style.transformOrigin = orgs[k];
      im.dataset.org = orgs[k];
      delete im.dataset.push;
    });
    L = { W, H, x0, S, E: W - hw, pw, ph, s };
    if (SM) SM.edge("deck", [sec.getBoundingClientRect().top + scrollY + sec.offsetHeight - innerHeight]);
  }
  function phase(p) {
    if (p < M.O0) return { ph: "pre" };
    if (p < M.O1) return { ph: "open", t: seg(p, M.O0, M.O1) };
    if (p < M.G0) return { ph: "wait" };
    if (p < M.G1) return { ph: "glide", k: 0, t: seg(p, M.G0, M.G1) };
    for (const g of M.ag) {
      if (p < g.h0) return { ph: "back", k: g.k, t: seg(p, M.ag[g.k - 1].back, g.h0) };
      if (p < g.h1) return { ph: "hold", k: g.k };
      if (g.out === void 0) break;
      if (p < g.edge) return { ph: "out", k: g.k, t: seg(p, g.out, g.edge) };
      if (p < g.back) return { ph: "park", k: g.k + 1 };
    }
    if (p < M.C1) return { ph: "shut", k: N - 1, t: seg(p, M.C0, M.C1) };
    if (p < M.C2) return { ph: "fold", k: N - 1, t: seg(p, M.C1, M.C2) };
    return { ph: "done" };
  }
  const clip = (l, r) => `inset(0 ${(L.W - r).toFixed(1)}px 0 ${(l - L.S).toFixed(1)}px)`;
  function handoff(p) {
    for (let k = 0; k < N - 1; k++) {
      const g = M.ag[k];
      if (p >= g.out && p < M.ag[k + 1].h0) return { k, u: seg(p, g.out, M.ag[k + 1].h0), kind: HAND[k] || "sweep" };
    }
    return null;
  }
  const SM = window.sbSmooth;
  const dispTop = () => sec.getBoundingClientRect().top + (SM ? SM.off() : 0);
  function render() {
    if (!L) return;
    const r = sec.getBoundingClientRect(), rt = r.top + (SM ? SM.off() : 0);
    const q = clamp(-rt / Math.max(1, r.height - innerHeight));
    const p = q * RUN;
    const f = phase(p), t = f.t === void 0 ? 0 : io(f.t);
    const { W, x0, S, E } = L;
    let x = x0;
    if (f.ph === "glide") x = lerp(x0, S, t);
    else if (f.ph === "hold") x = S;
    else if (f.ph === "out") x = lerp(S, E, t);
    else if (f.ph === "park") x = E;
    else if (f.ph === "back") x = lerp(E, S, t);
    else if (f.ph === "shut") x = lerp(S, x0, t);
    const hf = handoff(p), match = !!hf && hf.kind === "match", push = !!hf && hf.kind === "push";
    if (match || push) x = S;
    line.style.setProperty("--dx", (x - x0).toFixed(1) + "px");
    const sp = match ? seg(hf.u, MATCH.s0, MATCH.s1) : 0, yb = lerp(L.H + 4, -4, pan(sp));
    if (scan) {
      const onS = match && sp > 0 && sp < 1;
      scan.classList.toggle("is-on", onS);
      if (onS) scan.style.setProperty("--sy", yb.toFixed(1) + "px");
    }
    const st = tiles.map(() => null);
    if (f.ph === "open") st[0] = [x0, lerp(x0, W, t)];
    else if (f.ph === "wait" || f.ph === "glide") st[0] = [x, W];
    else if (f.ph === "hold") st[f.k] = "none";
    else if (f.ph === "out" || f.ph === "back" || f.ph === "shut") st[f.k] = [x, W];
    else if (f.ph === "fold") st[f.k] = [x0, lerp(W, x0, t)];
    if (match) {
      st.fill(null);
      st[hf.k] = "none";
      st[hf.k + 1] = sp >= 1 ? "none" : sp > 0 ? "scan" : null;
    }
    const pd = push ? pan(seg(hf.u, SLIDE.s0, SLIDE.s1)) : 0, pw = L.W - S;
    if (push) {
      st.fill(null);
      st[hf.k] = pd < 1 ? "old" : null;
      st[hf.k + 1] = pd > 0 ? "new" : null;
    }
    tiles.forEach((tl, k) => {
      let s = st[k];
      if (Array.isArray(s) && s[1] - s[0] < 0.5) s = null;
      tl.classList.toggle("is-vis", s !== null);
      const tx = s === "old" ? -pw * pd : s === "new" ? pw * (1 - pd) : 0;
      pics[k].style.clipPath = Array.isArray(s) ? clip(s[0], s[1]) : s === "scan" ? `inset(${Math.max(0, yb).toFixed(1)}px 0 0 0)` : s === "old" ? `inset(0 0 0 ${(-tx).toFixed(1)}px)` : "";
      const tt = tx ? `translate3d(${tx.toFixed(1)}px, 0, 0)` : "";
      if (pics[k].style.transform !== tt) pics[k].style.transform = tt;
    });
    const early = f.ph === "pre" || f.ph === "open" || f.ph === "wait";
    let c = f.ph === "glide" || f.ph === "hold" || f.ph === "park" || f.ph === "back" ? f.k : -1;
    let past = f.ph === "out" ? f.k + 1 : c >= 0 ? c : early ? 0 : N;
    if (match) {
      c = hf.u >= MATCH.in ? hf.k + 1 : -1;
      past = hf.k + 1;
    }
    if (push) {
      c = hf.u >= SLIDE.in ? hf.k + 1 : -1;
      past = hf.k + 1;
    }
    if (hf && hf.kind === "sweep" && f.ph === "out" && hf.u >= SWEEP.in) c = hf.k + 1;
    const hs = early ? rt > innerHeight * HEAD_IN ? 0 : 1 : 2;
    const key = c + ":" + past + ":" + hs;
    if (key !== curKey) {
      curKey = key;
      head.classList.toggle("is-in", hs === 1);
      head.classList.toggle("is-out", hs === 2);
      tiles.forEach((tl, k) => {
        tl.classList.toggle("is-cur", k === c);
        tl.classList.toggle("is-past", k < past);
      });
      jobs.forEach((j) => j.el.classList.toggle("is-on", j.k === c));
      sec.classList.toggle("is-agent", !early && f.ph !== "shut" && f.ph !== "fold" && f.ph !== "done");
      if (c >= 0 && c !== lastAgent) {
        jobs.forEach((j) => {
          if (j.k !== c) rewind(j);
        });
        lastAgent = c;
      }
      gate();
    }
    if (c >= 0 && jobs[c]) {
      const j = jobs[c];
      if (f.ph === "hold") {
        const g = M.ag[c];
        const pRaw = clamp(-r.top / Math.max(1, r.height - innerHeight)) * RUN;
        const w = mapT(seg(pRaw, g.h0, g.h1));
        if (j.fresh) {
          j.fresh = false;
          j.want = w;
          j.goal = w;
          j.lead = 0;
          j.mode = "play";
          j.lamSnap = true;
          setT(j, w);
          j.to = zoneEnd(w);
        } else if (Math.abs(w - j.want) > 1e-4) {
          const dW = w - j.want;
          if (j.mode !== "follow") j.lead = Math.max(0, j.t - j.want);
          j.lead = Math.max(0, j.lead - 0.5 * Math.abs(dW));
          j.want = w;
          j.goal = Math.min(SETTLE[SETTLE.length - 1], w + j.lead);
          j.wantAt = performance.now();
          j.mode = "follow";
          if (j.floor && j.goal <= SETTLE[j.floor - 1] + 1e-3) {
            j.floor = 0;
            if (j.win) stepView(j, j.t);
          }
        }
      } else {
        j.fresh = false;
        if (j.mode === "follow") {
          j.mode = "play";
          j.to = SETTLE[0];
        }
        j.want = Math.min(j.t, SETTLE[0]);
        j.goal = j.want;
        j.lead = 0;
      }
      if (j.go && !raf) raf = requestAnimationFrame(tick);
    }
    imgs.forEach((im, k) => {
      const g = M.ag[k];
      if (!g) return;
      let v = 1 + (pushMax[k] || 0) * seg(p, g.h0, g.h1), o = orgs[k] || "";
      if (match && (k === hf.k || k === hf.k + 1)) {
        v = 1 + (pushMax[hf.k] || 0) * (1 - io(hf.u));
        o = orgs[hf.k] || "";
      }
      const vs = v.toFixed(4);
      if (im.dataset.push !== vs) {
        im.dataset.push = vs;
        im.style.transform = `scale(${vs})`;
      }
      if (im.dataset.org !== o) {
        im.dataset.org = o;
        im.style.transformOrigin = o;
      }
    });
    bars.forEach((b, k) => {
      const g = M.ag[k];
      if (g) b.style.setProperty("--p", seg(p, g.a, g.h1).toFixed(3));
    });
  }
  function setT(j, t) {
    j.t = t;
    const ms = t * 1e3;
    j.anims.forEach((a) => {
      a.currentTime = ms;
    });
    j.svg.setAttribute("viewBox", cam(j.key, t));
    if (j.win) stepView(j, t);
  }
  const ss = (x) => x * x * (3 - 2 * x);
  const LAM_V = 7.2;
  function stepView(j, t) {
    let v = 0;
    STEP_AT.forEach((a) => {
      v += ss(clamp((t - a) / STEP_RAMP));
    });
    const z = j.floor;
    if (z) {
      const from = LOOP_FROM[z];
      if (v >= z || t < from - STEP_RAMP) j.floor = 0;
      else v = Math.max(v, z - 1 + ss(clamp((t - from + STEP_RAMP) / STEP_RAMP)));
    }
    j.lamT = v;
    if (!j.go || j.lamSnap || j.lam < 0) {
      j.lamSnap = false;
      drawStep(j, v);
    }
  }
  function drawStep(j, v) {
    if (Math.abs(v - j.lam) < 1e-4) return;
    j.lam = v;
    const dy = j.barH || 40;
    j.lis.forEach((li, i) => {
      const d = v - i, o = clamp(1 - Math.abs(d));
      li.style.opacity = o.toFixed(3);
      li.style.transform = `translate3d(0, ${(-d * dy).toFixed(2)}px, 0)`;
      li.style.visibility = o > 0 ? "" : "hidden";
    });
  }
  function gate() {
    const free = on && live && !document.hidden && !root.classList.contains("sb-ag-lock");
    let any = false;
    jobs.forEach((j) => {
      const go = free && j.el.classList.contains("is-on");
      if (go !== j.go) {
        j.go = go;
        if (j.fade) {
          if (go) j.fade.play();
          else j.fade.pause();
        }
      }
      if (go) any = true;
    });
    if (any && !raf) {
      lastNow = 0;
      raf = requestAnimationFrame(tick);
    }
  }
  const zoneEnd = (t) => SETTLE.find((x) => x >= t - 1e-3) || SETTLE[SETTLE.length - 1];
  function startLoop(j, z) {
    const from = LOOP_FROM[z];
    j.snapAnims.forEach((a) => {
      a.currentTime = from * 1e3;
    });
    j.snap.setAttribute("viewBox", cam(j.key, from));
    j.snap.style.opacity = "1";
    j.fade = j.svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: "ease-in-out", fill: "forwards" });
    j.fade.onfinish = () => {
      j.floor = z;
      setT(j, from);
      if (j.fade) {
        j.fade.cancel();
        j.fade = null;
      }
      j.snap.style.opacity = "0";
      j.settled = 0;
      if (j.mode !== "follow" || Math.abs(j.goal - SETTLE[z]) < 1e-3) {
        j.mode = "play";
        j.to = SETTLE[z];
      }
    };
  }
  let ticks = 0;
  function tick(now) {
    raf = 0;
    ticks++;
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1e3) : 1 / 60;
    lastNow = now;
    let any = false;
    jobs.forEach((j) => {
      if (!j.go) return;
      any = true;
      if (j.win && Math.abs(j.lamT - j.lam) > 1e-4) drawStep(j, j.lam + clamp(j.lamT - j.lam, -LAM_V * dt, LAM_V * dt));
      if (j.fade) return;
      if (j.mode === "follow") {
        const d = j.goal - j.t;
        if (Math.abs(d) > 4e-3) {
          j.settled = 0;
          setT(j, j.t + clamp(d * (1 - Math.exp(-dt / TAU)), -2 * dt, 4 * dt));
          return;
        } else if (Math.abs(d) > 1e-5) setT(j, j.goal);
        if (j.mode === "follow") {
          if (now - j.wantAt < IDLE) return;
          j.mode = "play";
          j.to = zoneEnd(j.t);
        }
      }
      if (j.t < j.to - 1e-4) {
        j.settled = 0;
        setT(j, Math.min(j.to, j.t + dt));
        return;
      }
      const z = SETTLE.findIndex((x) => Math.abs(x - j.t) < 1e-3);
      if (z < 0 || LOOP_FROM[z] === null) return;
      j.settled += dt * 1e3;
      if (j.settled >= REST) startLoop(j, z);
    });
    if (any) raf = requestAnimationFrame(tick);
    else lastNow = 0;
  }
  function rewind(j) {
    if (j.fade) {
      j.fade.onfinish = null;
      j.fade.cancel();
      j.fade = null;
    }
    j.snap.style.opacity = "0";
    j.go = false;
    j.want = 0;
    j.goal = 0;
    j.lead = 0;
    j.mode = "play";
    j.to = SETTLE[0];
    j.settled = 0;
    j.fresh = true;
    j.floor = 0;
    j.lamSnap = true;
    setT(j, 0);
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
  function clearInline() {
    tiles.forEach((tl, k) => {
      tl.classList.remove("is-vis", "is-cur", "is-past");
      pics[k].style.clipPath = "";
      pics[k].style.opacity = "";
      pics[k].style.transform = "";
    });
    imgs.forEach((im) => {
      im.style.transform = "";
      im.style.transformOrigin = "";
      delete im.dataset.push;
      delete im.dataset.org;
    });
    head.classList.remove("is-in", "is-out");
    sec.classList.remove("is-agent");
    line.style.removeProperty("--dx");
    if (scan) {
      scan.classList.remove("is-on");
      scan.style.removeProperty("--sy");
    }
    jobs.forEach((j) => {
      j.el.classList.remove("is-on");
      rewind(j);
    });
    lastAgent = -1;
  }
  function mode() {
    const W = root.clientWidth;
    const want = !reduce.matches && roomQ.matches && root.classList.contains("sb-motion") && W >= 760 && (() => {
      const lx = measureLine();
      return W - lx < lx;
    })() && build();
    if (want !== on) {
      on = want;
      sec.classList.toggle("is-scene", on);
      if (!on) clearInline();
      curKey = "";
    }
    if (on) {
      layout();
      curKey = "";
      update();
    }
  }
  new IntersectionObserver((es) => {
    live = es[0].isIntersecting;
    sec.classList.toggle("is-live", live);
    if (!live) {
      jobs.forEach(rewind);
      lastAgent = -1;
    }
    gate();
  }).observe(sec);
  const prime = new IntersectionObserver((es) => {
    if (!es[0].isIntersecting) return;
    prime.disconnect();
    if (window.sbImg) {
      sbImg.load(sec);
      return;
    }
    pics.forEach((pc) => {
      const im = pc.querySelector("img");
      im.loading = "eager";
      if (im.decode) im.decode().catch(() => {
      });
    });
  }, { rootMargin: "200% 0px" });
  prime.observe(sec);
  if (SM) SM.on(update);
  else addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", gate);
  new MutationObserver(gate).observe(root, { attributes: true, attributeFilter: ["class"] });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(mode)));
  reduce.addEventListener("change", mode);
  roomQ.addEventListener("change", mode);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mode);
  else mode();
  addEventListener("load", mode);
  if (document.fonts) document.fonts.ready.then(mode);
  const marks = {};
  ["O0", "O1", "G0", "G1", "C0", "C1", "C2"].forEach((n) => {
    marks[n] = +(M[n] / RUN).toFixed(4);
  });
  marks.ag = M.ag.map((g) => {
    const o = {};
    Object.keys(g).forEach((n) => {
      o[n] = n === "k" ? g.k : +(g[n] / RUN).toFixed(4);
    });
    return o;
  });
  window.edgeDeck = { marks, RUN, cam: CAM, state: () => {
    const r = sec.getBoundingClientRect();
    const q = clamp(-dispTop() / Math.max(1, r.height - innerHeight));
    const f = phase(q * RUN);
    const j = jobs.find((x) => x.el.classList.contains("is-on"));
    return { on, q, phase: f.ph, k: f.k, key: curKey, L, demo: j ? { k: j.k, t: +j.t.toFixed(2), mode: j.mode, want: +j.want.toFixed(2), goal: +j.goal.toFixed(2), to: j.to, fade: !!j.fade, settled: Math.round(j.settled), go: j.go, ticks, vb: j.svg.getAttribute("viewBox"), lam: j.win ? +j.lam.toFixed(3) : void 0, lamT: j.win ? +j.lamT.toFixed(3) : void 0, floor: j.win ? j.floor : void 0, win: j.geo } : null, others: jobs.filter((x) => x !== j).map((x) => ({ k: x.k, t: +((x.anims[0].currentTime || 0) / 1e3).toFixed(2), play: x.anims[0].playState })) };
  }, go: (q) => {
    const top = sec.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + q * (sec.offsetHeight - innerHeight));
    if (SM) SM.snap();
  }, goPx: (p) => {
    const top = sec.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + p * (sec.offsetHeight - innerHeight) / RUN);
    if (SM) SM.snap();
  } };
})();
