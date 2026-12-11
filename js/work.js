(() => {
  "use strict";
  const sec = document.getElementById("work");
  if (!sec || !window.EDGE_DOC) return;
  const root = document.documentElement;
  const stage = sec.querySelector(".work__stage");
  const box = sec.querySelector(".work__sheets");
  const line = sec.querySelector(".work__line");
  const keep = sec.querySelector(".work__keep");
  const tasks = [...sec.querySelectorAll(".task")];
  const bars = [...sec.querySelectorAll(".work__pager i")];
  const head = document.querySelector("#sb-s3 .sb-sec--test > .sb-stop--head");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const roomQ = matchMedia("(min-height: 600px)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (q, a, b) => clamp((q - a) / (b - a));
  const io = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const N = tasks.length;
  const LEAD = 0.04, TASK = 0.139, SWEEP = 0.62, C0 = LEAD + N * TASK;
  const CK = 0.75, cq = (a) => C0 + a * CK;
  const RUN_DESK = 4400, RUN_PHONE = 3600;
  const PW = 1e3, PH = 1414;
  const D = window.EDGE_DOC;
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const segHTML = (s) => s.map(([t, c]) => c ? `<span class="${c}">${esc(t)}</span>` : esc(t)).join("");
  const lnHTML = (l) => {
    const st = [`top:${l.y}px`];
    if (l.x != null) st.push(`left:${l.x}px`);
    if (l.ls) st.push(`letter-spacing:${l.ls}px`);
    return `<p class="ln ln--${l.kind}"${l.k ? ` data-k="${l.k}"` : ""} style="${st.join(";")}">${segHTML(l.s)}</p>`;
  };
  function pageHTML() {
    let h = `<div class="pg"><div class="pg__in" style="--rd:${D.cl[2].bot - 112}px">`;
    Object.entries(D.cl).forEach(([k, c]) => {
      h += `<i class="pg__cl" data-k="${k}" style="top:${c.top - 14}px;height:${c.bot - c.top + 22}px"></i>`;
    });
    h += D.lines.map(lnHTML).join("");
    return h + `</div><i class="pg__shade"></i><p class="pg__note">${esc(D.note)}</p></div>`;
  }
  const T = D.table;
  const OVER = { back: `<div class="ov ov--stack">${Array.from({ length: 14 }, (_, k) => `<i style="--k:${14 - k}"></i>`).join("")}</div>`, front: `<svg class="ov ov--wire" viewBox="0 0 1000 1414" width="1000" height="1414"><g class="w2"></g><g class="w6"></g></svg><div class="ov ov--tbl"><p class="ov__cap">${esc(T.cap)}</p><div class="ov__grid">${T.head.map((t) => `<span class="ov__th">${esc(t)}</span>`).join("")}` + T.rows.map((r, i) => r.map((c) => `<span class="ov__td${i ? "" : " is-ink"}">${esc(c)}</span>`).join("")).join("") + `</div></div><div class="ov ov--files">${D.files.map((f) => `<span class="ov__file"><em class="ov__ext">${esc(f.ext)}</em><span class="ov__fn">${esc(f.name).replace("_", "_<wbr>").replace(/\.(jpg|pdf|xlsx)$/, "<wbr>.$1")}</span><span class="ov__sz">${esc(f.size)}</span><b></b></span>`).join("")}</div><div class="ov ov--ask"><i class="ov__icon"></i><p class="ov__q">${esc(D.ask.title)}</p><p class="ov__btns"><span class="ov__no">${esc(D.ask.no)}</span><span class="ov__ok">${esc(D.ask.ok)}</span></p></div><div class="ov ov--rule" style="top:${D.cl[3].top - 34}px"><p class="ov__word">${esc(D.rule.word)}</p><p class="ov__rb">${esc(D.rule.body)}</p><p class="ov__rn">${esc(D.rule.note)}</p></div><div class="ov ov--sum"><p class="ov__st"><span class="ov__word">${esc(D.sum.word)}</span><span class="ov__sv">${esc(D.sum.value)}</span></p><p class="ov__sp">${esc(D.sum.parts)}</p><p class="ov__sc">${esc(D.sum.check)}</p></div>` };
  keep.innerHTML = `<p class="work__kh">${esc(D.keep[0])}</p><p class="work__kt">${esc(D.keep[1])}</p>`;
  const page = OVER.back + pageHTML() + OVER.front;
  const sheets = Array.from({ length: N + 1 }, (_, k) => {
    const el = document.createElement("div");
    el.className = "work__sheet";
    el.dataset.s = String(k);
    el.innerHTML = `<div class="work__pgw">${page}</div>`;
    box.appendChild(el);
    return el;
  });
  let on = false, ticking = false, cur = -2, W = 0, H = 0, phone = false;
  let x0 = 0, E = [0, 0], pose = null, kp = null;
  function layout() {
    W = innerWidth;
    H = innerHeight;
    phone = W < 760;
    sec.style.setProperty("--work-run", (phone ? RUN_PHONE : RUN_DESK) + "px");
    const dpr = devicePixelRatio || 1;
    const hl = head ? parseFloat(getComputedStyle(head, "::after").left) + head.getBoundingClientRect().left : W * 0.73;
    const lx = Math.round(hl * dpr) / dpr;
    sec.style.setProperty("--lx", lx + "px");
    x0 = lx + line.offsetWidth / 2;
    pose = phone ? { s: (W - 32) / PW, cx: W / 2, top: H * 0.4, rot: -2.5, tilt: 18, P: 2e3, drift: 0.26 } : { s: clamp(W * 0.53, 620, 1060) / PW, cx: W * 0.6, top: H * 0.1, rot: -4, tilt: 24, P: 2200, drift: 0.42 };
    setShift({});
    fitPose();
    const { lo, hi } = extent(0.4, 0, 0);
    const m = phone ? 4 : 50, edge = phone ? 4 : 8;
    const xa = Math.max(edge, lo - m), xb = Math.min(W - edge, hi + m);
    E = Math.abs(x0 - xa) < Math.abs(x0 - xb) ? [xa, xb] : [xb, xa];
    const M = new DOMMatrix(poseAt(C0, 0, 0));
    const P = (x, y) => {
      const p = M.transformPoint(new DOMPoint(x, y, 0, 1));
      return [p.x / p.w, p.y / p.w];
    };
    const f3 = sheets[1].querySelector('.pg__cl[data-k="3"]');
    const fy0 = parseFloat(f3.style.top), fy1 = fy0 + parseFloat(f3.style.height), fcy = (fy0 + fy1) / 2;
    const c = P(500, fcy), l = P(112, fcy), r = P(888, fcy), t = P(500, fy0), b = P(500, fy1);
    kp = { ax: c[0], ay: c[1], kw: Math.hypot(r[0] - l[0], r[1] - l[1]), kh: Math.hypot(b[0] - t[0], b[1] - t[1]), rot0: Math.atan2(r[1] - l[1], r[0] - l[0]) * 180 / Math.PI };
    keep.style.setProperty("--kh", kp.kh.toFixed(1) + "px");
    if (!phone) setShift(cardShift());
    wires();
    fitLines();
    pullUp();
  }
  const PULL_K = 0.16;
  function pageTop(pr) {
    const el = sheets[0], pg = el.querySelector(".pg");
    box.style.setProperty("--pose", poseAt(0, pr, 0));
    const d = el.style.display;
    el.style.display = "block";
    const t = pg.getBoundingClientRect().top - box.getBoundingClientRect().top;
    el.style.display = d;
    return t;
  }
  function pullUp() {
    sec.style.marginTop = "";
    const s2 = head && head.closest(".sb-sec--test"), title = head && head.querySelector(".sb-sec__title");
    if (phone || !s2 || !s2.classList.contains("is-scene") || !title) return;
    const tb = (parseFloat(getComputedStyle(head).top) || 0) + title.getBoundingClientRect().bottom - head.getBoundingClientRect().top;
    let pull = 0;
    for (let i = 0; i < 3; i++) pull = Math.max(0, Math.round(pageTop(clamp((H - pull - tb) / H)) - tb + PULL_K * H));
    box.style.removeProperty("--pose");
    lastPull = { tb: Math.round(tb), off: Math.round(pageTop(clamp((H - pull - tb) / H))), pull };
    box.style.removeProperty("--pose");
    if (pull) sec.style.marginTop = -pull + "px";
  }
  let lastPull = null;
  const meas = sheets[1];
  function pagePos(e) {
    const pgw = meas.querySelector(".work__pgw");
    let x = 0, y = 0, n = e;
    while (n && n !== pgw) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
    }
    return { x, y, w: e.offsetWidth, h: e.offsetHeight };
  }
  function measuring(fn) {
    const was = meas.style.display;
    meas.style.display = "block";
    const ov = [...meas.querySelectorAll(".ov:not(.ov--stack)")];
    const DISP = { "ov--files": "flex", "ov--wire": "block", "ov--tbl": "block" };
    ov.forEach((e) => {
      e.dataset.d = e.style.display;
      e.style.display = DISP[e.classList[1]] || "grid";
    });
    try {
      return fn();
    } finally {
      ov.forEach((e) => {
        e.style.display = e.dataset.d;
        delete e.dataset.d;
      });
      meas.style.display = was;
    }
  }
  const CARDS = [[".ov--tbl", 2], [".ov--files", 4], [".ov--ask", 4], [".ov--rule", 5], [".ov--sum", 6]];
  let shift = {};
  function setShift(sh) {
    shift = sh;
    CARDS.forEach(([sel]) => sheets.forEach((el) => {
      el.querySelector(sel).style.translate = shift[sel] ? `${-shift[sel]}px 0` : "";
    }));
  }
  function cardShift() {
    const out = {};
    measuring(() => CARDS.forEach(([sel, k]) => {
      const e = meas.querySelector(sel);
      let p = pagePos(e);
      if (sel === ".ov--files") {
        const cs = [...e.children].map(pagePos), xl = Math.min(...cs.map((c) => c.x));
        p = { x: xl, y: p.y, w: Math.max(...cs.map((c) => c.x + c.w)) - xl, h: Math.max(...cs.map((c) => c.h)) };
      }
      const M = new DOMMatrix(poseAt(0.04 + (k - 0.19) * TASK, 0, 0));
      const X = (x, y) => {
        const q = M.transformPoint(new DOMPoint(x, y, 0, 1));
        return q.x / q.w;
      };
      let d = 0;
      for (let i = 0; i < 3; i++) {
        const right = Math.max(X(p.x + p.w - d, p.y), X(p.x + p.w - d, p.y + p.h));
        if (i === 0 && right <= W) break;
        const s = X(p.x + p.w - d, p.y + p.h) - X(p.x + p.w - d - 1, p.y + p.h);
        d += (right - (W - 24)) / s;
      }
      if (d > 0.5) out[sel] = +d.toFixed(1);
    }));
    return out;
  }
  function wires() {
    const g = measuring(() => {
      const fd = [...meas.querySelectorAll(".pg .fd")].map(pagePos), nm = [...meas.querySelectorAll(".pg .nm")].map(pagePos);
      const tb = meas.querySelector(".ov--tbl"), tp = pagePos(tb), dt = shift[".ov--tbl"] || 0;
      const col = [...tb.querySelectorAll(".ov__th")].map((e) => {
        const p = pagePos(e);
        return { l: p.x - dt, r: p.x - dt + p.w, c: p.x - dt + p.w / 2 };
      });
      const sm = pagePos(meas.querySelector(".ov--sum")), ds = shift[".ov--sum"] || 0;
      const pt = (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`;
      const F = 9;
      const hits = (x, y0, self) => fd.some((q) => q !== self && q.y + q.h > y0 && x > q.x - F && x < q.x + q.w + F);
      const w2 = [[fd[2], col[0]], [fd[1], col[1]], [fd[0], col[2]]].map(([p, c]) => {
        const a = Math.max(p.x + 10, c.l + 12), b = Math.min(p.x + p.w - 10, c.r - 12);
        if (a <= b) {
          const x2 = Math.min(b, Math.max(a, c.c)), y2 = p.y + p.h + 6;
          if (!hits(x2, y2, p)) return `<path d="M${x2.toFixed(1)} ${y2.toFixed(1)}V${tp.y}"/>` + pt(x2, y2);
        }
        const x = p.x + p.w + 8, y = p.y + p.h / 2, tx2 = Math.min(c.r - 12, Math.max(c.c, x + 24));
        return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}H${tx2.toFixed(1)}V${tp.y}"/>` + pt(x, y);
      }).join("");
      const L = sm.x - ds, tx = [];
      for (let i = nm.length - 1; i >= 0; i--) {
        const p = nm[i], x = p.x + p.w - 12;
        tx[i] = Math.min(L + sm.w - 12, Math.max(x + 24, L + [sm.w - 22, sm.w - 130, sm.w - 230][i], i < nm.length - 1 ? tx[i + 1] + 30 : -1e9));
      }
      const w6 = nm.map((p, i) => {
        const x = p.x + p.w - 12, y0 = p.y + p.h - 2 + 1.2, gy = p.y - 3 + 37;
        return `<path d="M${x.toFixed(1)} ${y0.toFixed(1)}V${gy.toFixed(1)}H${tx[i].toFixed(1)}V${sm.y}"/>` + pt(x, y0);
      }).join("");
      return { w2, w6 };
    });
    sheets.forEach((el) => {
      el.querySelector(".ov--wire .w2").innerHTML = g.w2;
      el.querySelector(".ov--wire .w6").innerHTML = g.w6;
    });
  }
  let fit = 0;
  function fitLines() {
    fit = 0;
    measuring(() => {
      const rg = document.createRange();
      const lns = [...meas.querySelectorAll(".pg .ln")];
      lns.forEach((e, i) => {
        sheets.forEach((el) => {
          el.querySelectorAll(".pg .ln")[i].style.transform = "";
        });
        if (!/ln--(para|line|head)/.test(e.className)) return;
        rg.selectNodeContents(e);
        const ls = parseFloat(e.style.letterSpacing) || 0, x = e.offsetLeft;
        const w = e.offsetWidth - ls;
        if (x + w > 888 + 2) {
          fit++;
          const t = `scaleX(${((888 - x) / w).toFixed(4)})`;
          sheets.forEach((el) => {
            const n = el.querySelectorAll(".pg .ln")[i];
            n.style.transformOrigin = "0 0";
            n.style.transform = t;
          });
        }
      });
    });
  }
  function textBox() {
    const rg = document.createRange();
    let right = 0;
    sec.querySelectorAll(".task__name, .task__say").forEach((e) => {
      rg.selectNodeContents(e);
      right = Math.max(right, rg.getBoundingClientRect().right);
    });
    return { right, bottom: sec.querySelector(".work__list").getBoundingClientRect().bottom };
  }
  function extent(q, pr, away) {
    box.style.setProperty("--pose", poseAt(q, pr, away));
    sheets.forEach((el) => {
      el.style.display = "block";
      el.style.clipPath = "none";
    });
    let lo = Infinity, hi = -Infinity, top = Infinity;
    box.querySelectorAll(".pg, .ov--stack i, .ov--tbl, .ov--ask, .ov__file, .ov--rule, .ov--sum").forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.width) {
        lo = Math.min(lo, r.left);
        hi = Math.max(hi, r.right);
        top = Math.min(top, r.top);
      }
    });
    sheets.forEach((el) => {
      el.style.display = "";
      el.style.clipPath = "";
    });
    return { lo, hi, top };
  }
  function fitPose() {
    const t = textBox(), gap = phone ? 18 : 64;
    for (let i = 0; i < 2; i++) {
      if (phone) {
        const e = extent(C0, 0, 0), need = t.bottom + gap - e.top;
        if (need > 0) pose.top += need;
      } else {
        const lo = Math.min(extent(0, 0, 0).lo, extent(C0, 0, 0).lo);
        pose.cx += t.right + gap - lo;
      }
    }
  }
  function poseAt(q, pr, away) {
    const ph = PH * pose.s;
    const cy = pose.top + ph / 2 - ph * pose.drift * seg(q, 0, C0) + pr * H * 0.14 - away * H * 1.1;
    const rot = pose.rot - pr * 5 + away * 6;
    const tilt = pose.tilt + pr * 10 - away * 10;
    const sc = pose.s * (1 + pr * 0.05 - away * 0.3);
    return `translate3d(${pose.cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) perspective(${pose.P}px) rotateX(${tilt.toFixed(2)}deg) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)}) translate(${-PW / 2}px, ${-PH / 2}px)`;
  }
  const SM = window.sbSmooth;
  function progress() {
    const r = sec.getBoundingClientRect(), top = r.top + (SM ? SM.off() : 0);
    return { q: clamp(-top / Math.max(1, r.height - innerHeight)), pr: clamp(top / innerHeight) };
  }
  const ss = (t) => t * t * (3 - 2 * t);
  const fastIn = (m) => 1 - Math.pow(1 - m, 3) * (1 + 3 * m);
  const slowIn = (m) => m * m * m * (4 - 3 * m);
  const sine = (t) => (1 - Math.cos(Math.PI * t)) / 2;
  const sweep = (q, k) => sine(seg(q, LEAD + (k - 1) * TASK, LEAD + (k - 1 + SWEEP) * TASK));
  function lineX(q) {
    if (q < LEAD) return lerp(x0, E[0], sine(q / LEAD));
    if (q < C0) {
      const j = Math.min(N - 1, Math.floor((q - LEAD) / TASK));
      return lerp(E[j % 2], E[(j + 1) % 2], sweep(q, j + 1));
    }
    return lerp(E[N % 2], x0, sine(seg(q, C0, cq(0.05))));
  }
  function render(q, pr) {
    const x = lineX(q);
    line.style.setProperty("--dx", (x - x0).toFixed(1) + "px");
    let lg = 0;
    for (let k = 1; k <= N; k++) {
      const s = sweep(q, k);
      if (s > 0 && s < 1) lg = Math.sin(Math.PI * s);
    }
    lg = Math.max(lg, 0.8 * Math.sin(Math.PI * seg(q, cq(0.12), cq(0.18))));
    line.style.setProperty("--lg", lg.toFixed(3));
    let top = 0;
    for (let k = 1; k <= N; k++) if (sweep(q, k) >= 1) top = k;
    const next = top < N ? sweep(q, top + 1) : 0;
    const leftward = top < N && E[(top + 1) % 2] < E[top % 2];
    const R = `inset(0 0 0 ${x.toFixed(1)}px)`, L = `inset(0 ${(W - x).toFixed(1)}px 0 0)`;
    sheets.forEach((el, k) => {
      const vis = k === top || k === top + 1 && next > 0;
      el.classList.toggle("is-vis", vis);
      el.style.clipPath = !vis || next <= 0 ? "" : k === top + 1 ? leftward ? R : L : leftward ? L : R;
    });
    const away = io(seg(q, cq(0.02), cq(0.13)));
    box.style.setProperty("--pose", poseAt(q, pr, away));
    box.style.opacity = (1 - ss(seg(away, 0.4, 1))).toFixed(3);
    sec.classList.toggle("is-away", away > 0.02);
    const lift = io(seg(q, cq(0.01), cq(0.05))), move = io(seg(q, cq(0.05), cq(0.1))), merge = seg(q, cq(0.09), cq(0.14));
    if (lift > 0) {
      const { ax, ay, kw, kh, rot0 } = kp;
      const lw = line.offsetWidth, side = x0 > ax ? 1 : -1;
      const sx = lerp(1 + 0.04 * lift, lw / kw, fastIn(merge)), sy = lerp(1 + 0.04 * lift, H * 0.7 / kh, slowIn(merge));
      const edge = lerp(ax + side * kw * (1 + 0.04 * lift) / 2, x0 + side * lw / 2, move);
      const kx = edge - side * kw * sx / 2, ky = lerp(ay, H * 0.46, move);
      keep.classList.toggle("is-r", side > 0);
      keep.style.width = kw.toFixed(1) + "px";
      keep.style.height = kh.toFixed(1) + "px";
      keep.style.transform = `translate3d(${(kx - kw / 2).toFixed(1)}px, ${(ky - kh / 2).toFixed(1)}px, 0) rotate(${lerp(rot0, 0, move).toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      keep.style.opacity = (lift * (1 - ss(seg(q, cq(0.135), cq(0.16))))).toFixed(3);
      keep.style.setProperty("--kb", (1 - ss(seg(merge, 0, 0.35))).toFixed(3));
      keep.style.setProperty("--kl", lift.toFixed(3));
      keep.style.setProperty("--ko", ss(merge).toFixed(3));
    } else keep.style.opacity = 0;
    const show = q >= cq(0.09) ? -1 : clamp(Math.floor((q - LEAD) / TASK), 0, N - 1);
    if (show !== cur) {
      cur = show;
      tasks.forEach((t, i) => {
        t.classList.toggle("is-cur", i === show);
        t.classList.toggle("is-past", show < 0 || i < show);
      });
      sec.classList.toggle("is-close", show < 0);
    }
    bars.forEach((b, i) => b.style.setProperty("--p", seg(q, LEAD + i * TASK, LEAD + (i + 1) * TASK).toFixed(3)));
  }
  function update() {
    ticking = false;
    if (on) {
      const p = progress();
      render(p.q, p.pr);
    }
  }
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  function mode() {
    const want = !reduce.matches && roomQ.matches && root.classList.contains("sb-motion");
    if (want !== on) {
      on = want;
      sec.classList.toggle("is-scene", on);
      if (!on) {
        tasks.forEach((t) => t.classList.remove("is-cur", "is-past"));
        sec.classList.remove("is-close", "is-away");
        sheets.forEach((el) => {
          el.classList.remove("is-vis");
          el.style.clipPath = "";
        });
        box.style.removeProperty("--pose");
        box.style.opacity = "";
        keep.removeAttribute("style");
        line.style.removeProperty("--dx");
        line.style.removeProperty("--lg");
        sec.style.marginTop = "";
      }
      cur = -2;
    }
    if (on) {
      layout();
      update();
    }
  }
  new IntersectionObserver((es) => sec.classList.toggle("is-live", es[0].isIntersecting)).observe(sec);
  if (SM) SM.on(update);
  else addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(mode)));
  reduce.addEventListener("change", mode);
  roomQ.addEventListener("change", mode);
  addEventListener("load", mode);
  if (document.fonts) document.fonts.ready.then(mode);
  mode();
  window.edgeWork = { state: () => ({ on, q: progress().q, cur, x0, E, kp, top: sheets.findIndex((el) => el.classList.contains("is-vis")), photo: null, shift, fit, pull: -(parseFloat(sec.style.marginTop) || 0), pullInfo: lastPull }), go: (q) => {
    const top = sec.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + q * (sec.offsetHeight - innerHeight));
    if (SM) SM.snap();
  } };
})();
