(() => {
  "use strict";
  const BUSY_MS = 800;
  const SEND_URL = "/api/apply";
  const SEND_MAX_MS = 15e3;
  const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
  const LOCAL_NO_API = [404, 405, 501];
  const CLOSE_MAX_MS = 450;
  const FIELD_PAD = 16;
  const NEAR_MARGIN = "150% 0px 150% 0px";
  const root = document.documentElement;
  const section = document.getElementById("apply");
  const fig = section && section.querySelector(".sb-apply__fig");
  let showFig = () => {
  };
  if (fig) {
    showFig = () => {
      const ns = fig.querySelector("noscript");
      if (!ns || fig.querySelector("picture")) return;
      const tpl = document.createElement("template");
      tpl.innerHTML = ns.textContent;
      fig.append(tpl.content);
      const src = fig.querySelector("picture > source[media]");
      const im = fig.querySelector("picture > img");
      if (src && im && im.dataset.altWide && window.matchMedia) {
        const crop = im.alt, mq = matchMedia(src.media);
        const setAlt = () => {
          im.alt = mq.matches ? im.dataset.altWide : crop;
        };
        setAlt();
        if (mq.addEventListener) mq.addEventListener("change", setAlt);
        else if (mq.addListener) mq.addListener(setAlt);
      }
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          showFig();
        }
      }, { rootMargin: NEAR_MARGIN });
      io.observe(section);
    } else {
      showFig();
    }
  }
  const go = document.getElementById("sb-apply-go");
  const dlg = document.getElementById("sb-ap");
  if (!go || !dlg || typeof dlg.showModal !== "function") return;
  const form = dlg.querySelector(".sb-ap__form");
  const fields = Array.from(form.querySelectorAll(".sb-ap__input"));
  const submit = form.querySelector(".sb-ap__submit");
  const title = dlg.querySelector(".sb-ap__title");
  const done = dlg.querySelector(".sb-ap__done");
  const doneBtn = done.querySelector(".sb-ap__close");
  const fail = document.getElementById("sb-ap-fail");
  const honey = form.querySelector('input[name="website"]');
  const reduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const vv = window.visualViewport || null;
  let busyTimer = 0;
  let sendSeq = 0;
  let sendCtl = null;
  let applyId = "";
  const newId = () => window.crypto && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
  let closeTimer = 0;
  let closing = false;
  let downOutside = false;
  let simKb = null;
  const animated = () => root.classList.contains("sb-motion") && !reduce.matches;
  go.setAttribute("role", "button");
  go.setAttribute("aria-haspopup", "dialog");
  go.setAttribute("aria-controls", dlg.id);
  go.addEventListener("click", (e) => {
    e.preventDefault();
    open();
  });
  go.addEventListener("keydown", (e) => {
    if (e.key === " ") e.preventDefault();
  });
  go.addEventListener("keyup", (e) => {
    if (e.key === " ") {
      e.preventDefault();
      open();
    }
  });
  const heroGo = document.querySelector('#sb-go a[href="#apply"]');
  if (heroGo) {
    let viaTab = false;
    window.addEventListener("keydown", (e) => {
      if (e.key === "Tab") viaTab = true;
    }, true);
    window.addEventListener("pointerdown", () => {
      viaTab = false;
    }, true);
    heroGo.addEventListener("focus", () => {
      const key = viaTab;
      viaTab = false;
      if (key && heroGo.matches(":focus-visible") && window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: "auto" });
        if (window.sbSmooth) sbSmooth.snap();
      }
    });
    heroGo.setAttribute("aria-haspopup", "dialog");
    heroGo.setAttribute("aria-controls", dlg.id);
    heroGo.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      showFig();
      const y = window.edgeGlow && window.edgeGlow.applyGoY ? window.edgeGlow.applyGoY() : null;
      if (y != null) window.scrollTo({ top: y, behavior: "auto" });
      else go.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
      if (window.sbSmooth) sbSmooth.snap();
      open();
    });
  }
  function open() {
    if (dlg.open) return;
    reset();
    root.setAttribute("data-sb-ap-open", "");
    dlg.showModal();
    fields[0].focus();
    watchViewport(true);
  }
  function requestClose() {
    if (!dlg.open || closing) return;
    if (!animated()) {
      dlg.close();
      return;
    }
    closing = true;
    dlg.classList.add("is-closing");
    closeTimer = setTimeout(() => dlg.close(), CLOSE_MAX_MS);
  }
  dlg.addEventListener("animationend", (e) => {
    if (closing && e.target === dlg && /^sb-ap-(drop|sink)$/.test(e.animationName)) dlg.close();
  });
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    requestClose();
  });
  dlg.addEventListener("close", () => {
    clearTimeout(closeTimer);
    closeTimer = 0;
    closing = false;
    dlg.classList.remove("is-closing");
    root.removeAttribute("data-sb-ap-open");
    watchViewport(false);
    reset();
    go.focus({ preventScroll: true });
  });
  dlg.querySelectorAll("[data-ap-close]").forEach((b) => b.addEventListener("click", requestClose));
  const outside = (e) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dlg.addEventListener("pointerdown", (e) => {
    downOutside = e.target === dlg && outside(e);
  });
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg && downOutside && outside(e)) requestClose();
    downOutside = false;
  });
  dlg.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const list = Array.from(dlg.querySelectorAll('button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])')).filter((el) => !el.disabled && el.getClientRects().length > 0);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    const a = document.activeElement;
    if (e.shiftKey && (a === first || !dlg.contains(a))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (a === last || !dlg.contains(a))) {
      e.preventDefault();
      first.focus();
    }
  });
  function mark(field, bad) {
    const err = document.getElementById(field.id + "-err");
    if (bad) {
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", err.id);
      err.hidden = false;
    } else {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
      err.hidden = true;
    }
  }
  fields.forEach((f) => f.addEventListener("input", () => {
    if (f.getAttribute("aria-invalid") === "true" && f.value.trim() !== "") mark(f, false);
  }));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (submit.classList.contains("is-busy")) return;
    if (fail) fail.hidden = true;
    let first = null;
    fields.forEach((f) => {
      const empty = f.value.trim() === "";
      mark(f, empty);
      if (empty && !first) first = f;
    });
    if (first) {
      first.focus();
      return;
    }
    submit.classList.add("is-busy");
    submit.setAttribute("aria-disabled", "true");
    form.setAttribute("aria-busy", "true");
    send();
  });
  async function send() {
    const seq = ++sendSeq;
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    sendCtl = ctl;
    const body = { id: applyId, website: honey ? honey.value : "" };
    fields.forEach((f) => {
      body[f.name] = f.value;
    });
    const minWait = new Promise((r) => {
      busyTimer = setTimeout(r, BUSY_MS);
    });
    let stopTimer = 0;
    if (ctl) stopTimer = setTimeout(() => ctl.abort(), SEND_MAX_MS);
    let result = "fail";
    try {
      const res = await window.fetch(SEND_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin", signal: ctl ? ctl.signal : void 0 });
      if (res.ok) result = "ok";
      else if (LOCAL_HOSTS.includes(location.hostname) && LOCAL_NO_API.includes(res.status)) result = "local";
    } catch (err) {
      result = "fail";
    }
    clearTimeout(stopTimer);
    await minWait;
    if (seq !== sendSeq) return;
    sendCtl = null;
    if (result === "local") console.warn("本地没有 /api/apply，按演示处理，没有发送");
    if (result === "fail") showFail();
    else showDone();
  }
  function showFail() {
    busyTimer = 0;
    submit.classList.remove("is-busy");
    submit.removeAttribute("aria-disabled");
    form.removeAttribute("aria-busy");
    if (fail) fail.hidden = false;
  }
  function showDone() {
    busyTimer = 0;
    submit.classList.remove("is-busy");
    submit.removeAttribute("aria-disabled");
    form.removeAttribute("aria-busy");
    dlg.style.minHeight = dlg.getBoundingClientRect().height + "px";
    dlg.classList.add("is-done");
    title.hidden = true;
    form.hidden = true;
    done.hidden = false;
    dlg.scrollTop = 0;
    doneBtn.focus();
  }
  function reset() {
    clearTimeout(busyTimer);
    busyTimer = 0;
    sendSeq++;
    applyId = newId();
    if (sendCtl) {
      sendCtl.abort();
      sendCtl = null;
    }
    if (fail) fail.hidden = true;
    form.reset();
    fields.forEach((f) => mark(f, false));
    submit.classList.remove("is-busy");
    submit.removeAttribute("aria-disabled");
    form.removeAttribute("aria-busy");
    title.hidden = false;
    form.hidden = false;
    done.hidden = true;
    dlg.classList.remove("is-done");
    dlg.style.minHeight = "";
    dlg.scrollTop = 0;
  }
  function viewport() {
    if (simKb != null) return { h: innerHeight - simKb, top: 0 };
    if (!vv) return null;
    return { h: vv.height, top: vv.offsetTop };
  }
  function fitViewport() {
    const v = viewport();
    if (!v) return;
    const kb = Math.max(0, innerHeight - v.h - v.top);
    if (kb < 1 && v.top < 1) {
      ["--ap-kb", "--ap-top", "--ap-vh"].forEach((p) => dlg.style.removeProperty(p));
    } else {
      dlg.style.setProperty("--ap-kb", kb + "px");
      dlg.style.setProperty("--ap-top", Math.max(0, v.top) + "px");
      dlg.style.setProperty("--ap-vh", v.h + "px");
    }
    keepFieldVisible();
  }
  function keepFieldVisible() {
    const a = document.activeElement;
    if (!a || !dlg.contains(a) || !a.matches("input, textarea")) return;
    const r = a.getBoundingClientRect();
    const d = dlg.getBoundingClientRect();
    if (r.bottom > d.bottom - FIELD_PAD) dlg.scrollTop += r.bottom - (d.bottom - FIELD_PAD);
    else if (r.top < d.top + FIELD_PAD) dlg.scrollTop -= d.top + FIELD_PAD - r.top;
  }
  function watchViewport(on) {
    if (vv) {
      const m = on ? "addEventListener" : "removeEventListener";
      vv[m]("resize", fitViewport);
      vv[m]("scroll", fitViewport);
    }
    if (on) fitViewport();
    else ["--ap-kb", "--ap-top", "--ap-vh"].forEach((p) => dlg.style.removeProperty(p));
  }
  dlg.addEventListener("focusin", () => {
    if (dlg.style.getPropertyValue("--ap-kb")) keepFieldVisible();
  });
  window.sbApply = { state() {
    const a = document.activeElement;
    return { open: dlg.open, view: done.hidden ? "form" : "done", busy: submit.classList.contains("is-busy"), failed: fail ? !fail.hidden : false, id: applyId, invalid: fields.filter((f) => f.getAttribute("aria-invalid") === "true").map((f) => f.id), active: a ? a.id || a.className || a.tagName : null, locked: root.hasAttribute("data-sb-ap-open"), scrollY: window.scrollY, kb: dlg.style.getPropertyValue("--ap-kb") || "0px" };
  }, kb(px) {
    simKb = px ? Number(px) : null;
    if (dlg.open) fitViewport();
    return this.state();
  } };
})();
