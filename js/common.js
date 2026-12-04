// R3 · single page. Shared helpers: DOM, tooltip, dialog, image viewer, rail, paper excerpts.
"use strict";
window.JC = (() => {
  const { P, D, asset, math, loadScript, loadStyle, adapted, refByKey, floatLabel } = JelloKit;
  const SUPP = window.JELLO_SUPP;
  const copy = window.JELLO_COPY;
  // content entry -> one or more <p> elements (multi-paragraph entries already arrive as <p>s)
  const paras = (html) => (html.startsWith("<p>") ? html : `<p>${html}</p>`);
  const formatCopy = (template, values) => template.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token);
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const noHover = matchMedia("(hover: none)");
  const touchClick = (event) => event.pointerType === "touch" || event.pointerType === "pen" ||
    (!event.pointerType && event.detail > 0 && noHover.matches);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const S = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const H = (tag, attrs = {}, html, parent) => {
    const e = document.createElement(tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const full = (p) => p.replace(/^assets\//, "assets/full/").replace(/\.webp$/, ".png");
  const K = (tex) => { try { return katex.renderToString(tex, { throwOnError: false }); } catch { return tex; } };
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- paper text (verbatim)
  function findSec(id) {
    for (const s of P.sections) {
      if (s.id === id) return s;
      for (const u of s.subsections) if (u.id === id) return u;
    }
    return null;
  }
  const blocksOf = (id) => findSec(id).blocks;
  // verbatim run of sentences from the one starting with `from` to the one ending with `to`
  function excerpt(id, i, from, to) {
    const html = blocksOf(id)[i].html;
    const a = from ? html.indexOf(from) : 0;
    const b = to ? html.indexOf(to, Math.max(a, 0)) : -1;
    if (a < 0) { console.warn("excerpt start not found", id, from); return ""; }
    return html.slice(a, b < 0 ? html.length : b + to.length);
  }
  // n whole sentences starting at the sentence that begins with `start`
  function sent(id, i, start, n = 1) {
    const html = blocksOf(id)[i].html;
    const a = html.indexOf(start);
    if (a < 0) { console.warn("sentence not found", id, start); return ""; }
    const re = /(?<!\b(?:vs|Sec|Secs|Tab|Tabs|Fig|Figs|Eq|al|e\.g|i\.e))\.(?:\s+(?=[A-Z<])|$)/g;
    re.lastIndex = a;
    let end = html.length, m, k = 0;
    while ((m = re.exec(html))) { if (++k === n) { end = m.index + 1; break; } }
    return html.slice(a, end);
  }
  const secNum = (id) => { for (const s of P.sections) { if (s.id === id) return s.num; for (const u of s.subsections) if (u.id === id) return u.num; } return ""; };

  // ---------------------------------------------------------------- tooltip (charts) and hover cards (citations)
  const tipEl = $("#tip");
  let pinnedTip = null;
  const tip = {
    show(html, x, y, owner, dismiss) {
      if (pinnedTip && pinnedTip.owner !== owner) this.hide();
      pinnedTip = owner ? { owner, dismiss } : null;
      // Tooltips must share the dialog’s top layer when a chart is expanded.
      const layer = dlg.open ? dlg : document.body;
      if (tipEl.parentElement !== layer) layer.append(tipEl);
      tipEl.innerHTML = html; tipEl.hidden = false;
      const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
      let left = x + 14, top = y + 14;
      if (left + w > innerWidth - 8) left = x - w - 14;
      if (top + h > innerHeight - 8) top = y - h - 14;
      tipEl.style.left = Math.max(8, left) + "px"; tipEl.style.top = Math.max(8, top) + "px";
    },
    at(html, el) { const r = el.getBoundingClientRect(); this.show(html, r.right - 8, r.top + r.height / 2); },
    isPinned(owner) { return pinnedTip?.owner === owner; },
    hide() {
      tipEl.hidden = true;
      const previous = pinnedTip;
      pinnedTip = null;
      previous?.dismiss?.();
    },
  };
  document.addEventListener("click", (event) => {
    if (pinnedTip && !pinnedTip.owner.contains(event.target)) tip.hide();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && pinnedTip) tip.hide();
  });

  const card = $("#gcard");
  let cardOwner = null, hideT = 0;
  function setCardState(trigger, open) {
    if (trigger.matches("a[href]")) {
      if (open) trigger.setAttribute("aria-describedby", card.id);
      else trigger.removeAttribute("aria-describedby");
    } else {
      trigger.setAttribute("aria-expanded", String(open));
    }
  }
  function placeCard(btn) {
    const r = btn.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
    let left = r.left + scrollX + r.width / 2 - cw / 2;
    left = Math.max(12 + scrollX, Math.min(left, scrollX + innerWidth - cw - 12));
    let top = r.bottom + scrollY + 8;
    if (r.bottom + ch + 12 > innerHeight && r.top - ch - 8 > 0) top = r.top + scrollY - ch - 8;
    card.style.left = left + "px";
    card.style.top = Math.max(scrollY + 8, Math.min(top, scrollY + innerHeight - ch - 8)) + "px";
  }
  function showCard(btn, html) {
    clearTimeout(hideT);
    if (cardOwner && cardOwner !== btn) setCardState(cardOwner, false);
    cardOwner = btn;
    card.innerHTML = html;
    card.classList.add("open");
    setCardState(btn, true);
    placeCard(btn);
    math(card).then(() => { if (cardOwner === btn) placeCard(btn); });
  }
  function hideCard(now) {
    const go = () => { card.classList.remove("open"); if (cardOwner) setCardState(cardOwner, false); cardOwner = null; };
    clearTimeout(hideT); now ? go() : (hideT = setTimeout(go, 160));
  }
  card.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") clearTimeout(hideT); });
  card.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideCard(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cardOwner) hideCard(true); });
  document.addEventListener("click", (e) => { if (!card.contains(e.target) && !cardOwner?.contains(e.target)) hideCard(true); });
  function bindCards(root, sel, htmlFor) {
    root.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      const b = e.target.closest(sel);
      if (b && !b.contains(e.relatedTarget)) showCard(b, htmlFor(b));
    });
    root.addEventListener("pointerout", (e) => {
      if (e.pointerType !== "mouse") return;
      const b = e.target.closest(sel);
      if (b && !b.contains(e.relatedTarget)) hideCard();
    });
    root.addEventListener("focusin", (e) => {
      const b = e.target.closest(sel);
      if (b?.matches(":focus-visible")) showCard(b, htmlFor(b));
    });
    root.addEventListener("focusout", (e) => { if (e.target.closest(sel) && !card.contains(e.relatedTarget)) hideCard(); });
    root.addEventListener("click", (e) => {
      const trigger = e.target.closest(sel);
      if (!trigger || trigger.matches("a[href]")) return;
      e.preventDefault();
      if (cardOwner === trigger) hideCard(true);
      else showCard(trigger, htmlFor(trigger));
    });
    root.addEventListener("keydown", (e) => {
      const trigger = e.target.closest(sel);
      if (trigger?.matches('a[role="button"]') && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        trigger.click();
      }
    });
  }
  // citations inside quoted paper text: hover cards only, no jump to a reference list
  function citeCards(root) {
    $$("a.cite", root).forEach((a) => { a.removeAttribute("href"); a.setAttribute("tabindex", "0"); a.setAttribute("role", "button"); a.setAttribute("aria-expanded", "false"); });
    $$("a.xref-supp", root).forEach((a) => { a.removeAttribute("href"); a.classList.add("xref-note"); a.title = "In the supplementary material"; });
    $$("a.xref-main", root).forEach((a) => {
      const id = (a.getAttribute("href") || "").slice(1);
      if (!document.getElementById(id)) { a.removeAttribute("href"); a.classList.add("xref-plain"); }
    });
    bindCards(root, "a.cite", (a) => {
      const r = refByKey[a.dataset.cite];
      return r ? `<span class="cc-n">${r.n}</span><span class="cc-t">${r.title}</span><span class="cc-a">${r.authors}</span><span class="cc-v">${r.venue}</span>` : "";
    });
  }

  // ---------------------------------------------------------------- dialog
  const dlg = $("#dlg"), dlgBody = $("#dlg-body");
  let onDlgClose = null;
  function openDialog(title, cls = "") {
    if (dlg.open) dlg.close();
    $("#dlg-title").innerHTML = title;
    dlg.className = "dlg " + cls;
    dlgBody.innerHTML = "";
    dlg.showModal();
    return dlgBody;
  }
  $("#dlg-close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("cancel", (e) => {
    if (!dlg.contains(document.fullscreenElement)) return;
    e.preventDefault();
    document.exitFullscreen().catch(() => {});
  });
  dlg.addEventListener("close", () => {
    if (onDlgClose) { const f = onDlgClose; onDlgClose = null; f(); }
    dlgBody.innerHTML = "";
    tip.hide();
    document.body.append(tipEl);
  });
  const onClose = (f) => (onDlgClose = f);

  // ---------------------------------------------------------------- media viewer
  function viewerFrame(title, cls = "") {
    const body = openDialog(title, `viewer ${cls}`);
    return {
      tools: H("div", { class: "vw-tools" }, null, body),
      panes: H("div", { class: "vw-panes" }, null, body),
      details: H("div", { class: "vw-info" }, null, body),
    };
  }
  function fullscreenButton(media, label, stage) {
    if (!document.fullscreenEnabled && !media.webkitEnterFullscreen) return null;
    const button = H("button", {
      type: "button", class: "v-btn vw-fullscreen", title: "Fullscreen", "aria-label": `Fullscreen: ${label}`,
    }, EXPAND, stage);
    button.addEventListener("click", async () => {
      try {
        if (document.fullscreenEnabled) await media.requestFullscreen();
        else media.webkitEnterFullscreen();
      } catch {
        $("#live").textContent = "Fullscreen is unavailable for this item.";
      }
    });
    return button;
  }

  function openVideoViewer({ title, info, grid, transport, restore }) {
    const parent = grid.parentElement;
    const height = transport.getBoundingClientRect().bottom - grid.getBoundingClientRect().top;
    const placeholder = H("div", { style: `height:${height}px`, "aria-hidden": "true" });
    grid.before(placeholder);
    const { tools, panes, details } = viewerFrame(title, "video-viewer");
    // A state-preserving move keeps the live players and shared transport in sync.
    const move = (to, node, before = null) => {
      if (to.moveBefore) to.moveBefore(node, before);
      else to.insertBefore(node, before);
    };
    move(tools, transport);
    move(panes, grid);
    details.innerHTML = info;
    const buttons = $$("video", grid).map((video) => {
      if (video.preload === "none") video.preload = "metadata";
      return fullscreenButton(video, video.getAttribute("aria-label"), video.parentElement);
    });
    onClose(() => {
      buttons.forEach((button) => button?.remove());
      move(parent, grid, placeholder);
      move(parent, transport, placeholder);
      placeholder.remove();
      restore();
    });
  }

  // Images share the same zoom and pan. Items: [{title, imgs:[{src, full, label, ours, sub}], info}]
  function openViewer(items, i0 = 0) {
    let i = i0;
    const { tools, panes, details } = viewerFrame("");
    tools.innerHTML = `
        <div class="vw-nav" role="group" aria-label="Image sets" ${items.length < 2 ? "hidden" : ""}>
          <button type="button" class="v-btn" data-a="prev" aria-label="Previous">‹</button><span class="vw-count num"></span><button type="button" class="v-btn" data-a="next" aria-label="Next">›</button>
        </div>
        <div class="vw-scale" role="group" aria-label="Image zoom">
          <button type="button" class="v-btn" data-a="out" aria-label="Zoom out">−</button><span class="vw-zoom num">100%</span><button type="button" class="v-btn" data-a="in" aria-label="Zoom in">+</button>
          <button type="button" class="v-btn v-text" data-a="fit">Fit</button><button type="button" class="v-btn v-text" data-a="px">1:1</button>
        </div>
        <span class="vw-hint">Double-click to zoom. Drag to pan all images together.</span>`;
    const portrait = matchMedia("(orientation: portrait)");
    let z = 1, x = 0, y = 0, fit = 1, nat = { w: 512, h: 512 };
    const zoomLab = $(".vw-zoom", tools);
    const apply = () => {
      $$(".vw-wrap", panes).forEach((w) => { w.style.transform = `translate(${x}px,${y}px) scale(${z})`; w.classList.toggle("px", z / fit > 1.6 || z > 1.5); });
      panes.classList.toggle("zoomed", z > fit);
      zoomLab.textContent = Math.round(z * 100) + "%";
    };
    const stageSize = () => { const st = $(".vw-stage", panes); return st ? { W: st.clientWidth, H: st.clientHeight } : { W: 1, H: 1 }; };
    const doFit = () => { const { W, H: Hh } = stageSize(); fit = Math.min(W / nat.w, Hh / nat.h); z = fit; x = (W - nat.w * z) / 2; y = (Hh - nat.h * z) / 2; apply(); };
    const zoomAt = (f, cx, cy) => { const nz = Math.min(32, Math.max(fit * 0.5, z * f)); x = cx - ((cx - x) * nz) / z; y = cy - ((cy - y) * nz) / z; z = nz; apply(); };
    function load() {
      const it = items[i];
      $("#dlg-title").innerHTML = it.title;
      $(".vw-count", tools).textContent = items.length > 1 ? `${i + 1} / ${items.length}` : "";
      panes.style.setProperty("--n", it.imgs.length);
      panes.innerHTML = it.imgs.map((m) => `<div class="vw-pane${m.ours ? " ours" : ""}"><div class="vw-stage" tabindex="0"><div class="vw-wrap"><img alt="${esc(m.label || "")}" draggable="false"></div></div><span class="vw-lab">${m.label || ""}${m.sub ? ` <span class="vw-sub">${m.sub}</span>` : ""}</span></div>`).join("");
      details.innerHTML = it.info || "";
      const imgs = $$("img", panes);
      let first = true;
      imgs.forEach((img, k) => {
        const m = it.imgs[k];
        fullscreenButton(img, plain(m.label || "Image"), img.closest(".vw-stage"));
        img.onload = () => {
          if (first) { first = false; nat = { w: img.naturalWidth, h: img.naturalHeight }; $$(".vw-wrap", panes).forEach((w) => { w.style.width = nat.w + "px"; w.style.height = nat.h + "px"; }); doFit(); }
          if (m.full && img.dataset.stage !== "full") { // swap in the original once the proxy is up
            const hi = new Image();
            hi.onload = () => { img.dataset.stage = "full"; img.src = hi.src; };
            hi.src = asset(m.full);
          }
        };
        img.src = asset(m.src);
      });
      $$(".vw-stage", panes).forEach((st) => {
        st.addEventListener("wheel", (e) => {
          if (portrait.matches && panes.scrollHeight > panes.clientHeight && !e.ctrlKey) return;
          e.preventDefault();
          const r = st.getBoundingClientRect();
          zoomAt(Math.exp(-e.deltaY * 0.0018), e.clientX - r.left, e.clientY - r.top);
        }, { passive: false });
        st.addEventListener("dblclick", (e) => {
          if (e.target.closest(".vw-fullscreen")) return;
          const r = st.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top);
        });
        let drag = null;
        st.addEventListener("pointerdown", (e) => {
          if (e.target.closest(".vw-fullscreen")) return;
          if (e.pointerType === "touch" && portrait.matches && z <= fit) return;
          drag = { px: e.clientX, py: e.clientY, x, y };
          st.setPointerCapture(e.pointerId);
          st.classList.add("drag");
        });
        st.addEventListener("pointermove", (e) => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; apply(); });
        const up = () => { drag = null; st.classList.remove("drag"); };
        st.addEventListener("pointerup", up);
        st.addEventListener("pointercancel", up);
        st.addEventListener("lostpointercapture", up);
        st.addEventListener("keydown", (e) => {
          if (e.target !== st) return;
          const { W, H: Hh } = stageSize();
          if (e.key === "+" || e.key === "=") zoomAt(1.25, W / 2, Hh / 2);
          else if (e.key === "-") zoomAt(0.8, W / 2, Hh / 2);
          else if (e.key.startsWith("Arrow")) { const d = 40; x += e.key === "ArrowLeft" ? d : e.key === "ArrowRight" ? -d : 0; y += e.key === "ArrowUp" ? d : e.key === "ArrowDown" ? -d : 0; apply(); }
          else return;
          e.preventDefault();
        });
      });
    }
    tools.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const { W, H: Hh } = stageSize();
      const a = b.dataset.a;
      if (a === "prev") { i = (i - 1 + items.length) % items.length; load(); }
      if (a === "next") { i = (i + 1) % items.length; load(); }
      if (a === "in") zoomAt(1.5, W / 2, Hh / 2);
      if (a === "out") zoomAt(1 / 1.5, W / 2, Hh / 2);
      if (a === "fit") doFit();
      if (a === "px") { z = 1; x = (W - nat.w) / 2; y = (Hh - nat.h) / 2; apply(); }
    });
    const onR = () => doFit();
    addEventListener("resize", onR);
    onClose(() => removeEventListener("resize", onR));
    load();
  }

  // ---------------------------------------------------------------- expand any live widget into the dialog and back
  function expandInto(title, el, after) {
    const mark = document.createComment("x");
    el.replaceWith(mark);
    const body = openDialog(title, "wide");
    body.appendChild(el);
    el.classList.add("in-dlg");
    dispatchEvent(new Event("resize"));
    onClose(() => { el.classList.remove("in-dlg"); mark.replaceWith(el); dispatchEvent(new Event("resize")); after && after(); });
  }
  const EXPAND = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4 M13.5 2.5 9 7 M6.5 13.5h-4v-4 M2.5 13.5 7 9" /></svg>`;

  // ---------------------------------------------------------------- segmented control + tabs
  function seg(host, options, initial, onChange, label) {
    const wrap = H("div", { class: "seg-ctl", role: "group", "aria-label": label || "" }, null, host);
    const btns = options.map((o) => {
      const b = H("button", { type: "button", "aria-pressed": String(o.value === initial) }, o.label, wrap);
      b.addEventListener("click", () => api.set(o.value, true));
      return b;
    });
    const api = { value: initial, el: wrap, set(v, fire) { api.value = v; btns.forEach((b, i) => b.setAttribute("aria-pressed", String(options[i].value === v))); if (fire) onChange(v); } };
    return api;
  }
  function tabs(host, options, initial, onChange, label) {
    const wrap = H("div", { class: "tabs", role: "tablist", "aria-label": label || "" }, null, host);
    const btns = options.map((o) => H("button", { type: "button", role: "tab", "aria-selected": String(o.value === initial), tabindex: o.value === initial ? 0 : -1 }, o.label, wrap));
    const pick = (i, fire = true) => { btns.forEach((b, j) => { b.setAttribute("aria-selected", String(i === j)); b.tabIndex = i === j ? 0 : -1; }); api.value = options[i].value; if (fire) onChange(options[i].value); };
    btns.forEach((b, i) => b.addEventListener("click", () => pick(i)));
    wrap.addEventListener("keydown", (e) => {
      const i = btns.indexOf(document.activeElement); if (i < 0) return;
      const j = e.key === "ArrowRight" ? (i + 1) % btns.length : e.key === "ArrowLeft" ? (i - 1 + btns.length) % btns.length : -1;
      if (j >= 0) { e.preventDefault(); btns[j].focus(); pick(j); }
    });
    const api = { value: initial, el: wrap, set: (v) => pick(options.findIndex((o) => o.value === v), false) };
    return api;
  }

  // ---------------------------------------------------------------- schedules
  const schedule = (name) => {
    const s = D.schedules.find((x) => x.backbone === name);
    const M = Array.from({ length: s.steps }, () => new Array(s.blocks).fill(1));
    s.cells.forEach((c) => (M[c.step][c.block] = c.runs));
    return { ...s, M };
  };
  const ranges = (col) => { // contiguous runs > 1 in one step: [{a, b, runs}] (0-based)
    const out = [];
    col.forEach((r, b) => { const l = out[out.length - 1]; if (r > 1 && l && l.b === b - 1 && l.runs === r) l.b = b; else if (r > 1) out.push({ a: b, b, runs: r }); });
    return out;
  };
  const fmtR = (g) => (g.a === g.b ? `${g.a + 1}` : `${g.a + 1}–${g.b + 1}`);

  // ---------------------------------------------------------------- block stack (shared by teaser and explorer)
  // Vertical stack of B cells, bottom = block 1. Each looped block: green, ×N marker, violet θ.
  function blockStack(host, { blocks, compact = false, label = true }) {
    const W = compact ? 168 : 230, cellH = compact ? 9 : 13, gap = compact ? 2 : 2.4;
    const top = 6, x0 = compact ? 34 : 46, bw = compact ? 86 : 116, tw = compact ? 26 : 36;
    const Hh = top + blocks * (cellH + gap) + 6;
    const svg = S("svg", { class: "stack", viewBox: `0 0 ${W} ${Hh}`, role: "img", "aria-label": `Stack of ${blocks} DiT blocks` }, host);
    const rows = [];
    for (let b = 0; b < blocks; b++) {
      const y = top + (blocks - 1 - b) * (cellH + gap);
      const g = S("g", { class: "blk", "data-b": b }, svg);
      const r = S("rect", { class: "cell", x: x0, y, width: bw, height: cellH, rx: 2 }, g);
      const th = S("rect", { class: "theta", x: x0 + bw + 4, y, width: tw, height: cellH, rx: 2 }, g);
      const tt = S("text", { class: "theta-t", x: x0 + bw + 4 + tw / 2, y: y + cellH / 2 + (compact ? 3 : 4), "text-anchor": "middle" }, g); tt.textContent = "θ";
      const mk = S("text", { class: "times", x: x0 - 6, y: y + cellH / 2 + (compact ? 3 : 4), "text-anchor": "end" }, g);
      const p1 = S("circle", { class: "pass", cx: x0 + bw - 9, cy: y + cellH / 2, r: compact ? 1.8 : 2.4 }, g);
      const p2 = S("circle", { class: "pass", cx: x0 + bw - 3.5 - (compact ? 0 : 0), cy: y + cellH / 2, r: compact ? 1.8 : 2.4 }, g);
      if (label && (b === 0 || b === blocks - 1 || (!compact && (b + 1) % 6 === 0))) {
        const n = S("text", { class: "bnum", x: x0 + 6, y: y + cellH / 2 + (compact ? 3 : 4) }, g); n.textContent = b + 1;
      }
      rows.push({ g, r, th, mk, p: [p1, p2], y });
    }
    return {
      svg, rows, geom: { x0, bw, top, cellH, gap, W, H: Hh, yTop: top, yBot: top + blocks * (cellH + gap) - gap },
      setStep(col) { // static state for one step column (runs per block)
        rows.forEach((row, b) => {
          const r = col[b];
          row.g.classList.toggle("loop", r > 1);
          row.g.classList.remove("on", "done", "again");
          row.mk.textContent = r > 1 ? `×${r}` : "";
          row.p.forEach((c, i) => c.classList.toggle("show", r > 1 && i < r));
          row.p.forEach((c) => c.classList.remove("hit"));
        });
      },
      clear() { rows.forEach((row) => row.g.classList.remove("on", "done", "again")); rows.forEach((row) => row.p.forEach((c) => c.classList.remove("hit"))); },
    };
  }
  // play one forward pass on a stack; token() returns false when cancelled
  async function runPass(stack, col, alive, speed = 1) {
    stack.clear();
    for (let b = 0; b < col.length; b++) {
      const row = stack.rows[b], runs = col[b];
      for (let r = 0; r < runs; r++) {
        if (!alive()) return false;
        row.g.classList.add("on");
        if (r > 0) row.g.classList.add("again");
        if (runs > 1) row.p[r] && row.p[r].classList.add("hit");
        await sleep((runs > 1 ? 130 : 24) * speed);
        if (!alive()) return false;
        row.g.classList.remove("on");
        if (runs > 1 && r < runs - 1) await sleep(80 * speed);
      }
      row.g.classList.add("done");
    }
    return true;
  }

  // ---------------------------------------------------------------- tables from paper HTML
  function parseTable(ref) {
    const f = P.floats[ref];
    const doc = new DOMParser().parseFromString(f.html, "text/html");
    const head = [...doc.querySelectorAll("thead tr")].pop();
    const ths = [...head.children];
    const nGroup = ths.filter((t) => t.dataset.align === "l").length - 1; // leading label columns before Method
    const cols = ths.slice(nGroup + 1).map((t) => ({ html: t.innerHTML, name: t.textContent.replace(/\\(up|down)arrow/g, "").trim(), dir: /downarrow/.test(t.innerHTML) ? -1 : 1 }));
    // GenEval 2 super-header
    const sup = doc.querySelector("thead tr th[colspan]");
    const rows = [];
    let bb = null, bbLeft = 0, tr = null, trLeft = 0;
    doc.querySelectorAll("tbody tr").forEach((row) => {
      const tds = [...row.children];
      if (nGroup >= 2) {
        if (bbLeft === 0) { const c = tds.shift(); bb = c.innerHTML.replace(/<br>/g, " "); bbLeft = +c.rowSpan; trLeft = 0; }
        if (trLeft === 0) { const c = tds.shift(); tr = c.textContent.trim(); trLeft = +c.rowSpan; }
        bbLeft--; trLeft--;
      }
      const [m, ...vals] = tds;
      rows.push({ bb, tr, ours: row.hasAttribute("data-ours"), method: m.innerHTML, methodText: m.textContent, cells: vals.map((v) => ({ html: v.innerHTML, v: parseFloat(v.textContent) })), idx: rows.length });
    });
    return { ref, f, cols, rows, sup: sup ? sup.textContent.replace(/\\uparrow/, "").trim() : null };
  }
  const plainMethod = (h) => { const d = document.createElement("div"); d.innerHTML = h; $$(".cites", d).forEach((c) => c.remove()); $$(".m", d).forEach((m) => (m.textContent = m.textContent.replace(/\{=\}/g, "=").replace(/\\le/g, "≤").replace(/[{}\\]/g, ""))); return d.textContent.trim(); };

  function whenNear(element, start, rootMargin = "240px 0px") {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      start();
    }, { rootMargin });
    observer.observe(element);
  }

  // ---------------------------------------------------------------- section navigation
  function rail() {
    const list = $("#rail-list");
    const strip = $(".strip-blocks");
    const label = $(".strip-cur");
    const btn = $(".strip-btn");
    const sections = $$("a.blk", list).map((link) => {
      const caption = $(".lbl", link);
      if (window.JELLO_LIVE_COPY) {
        caption.innerHTML = caption.dataset.copy.split(".").reduce((entry, key) => entry[key], copy);
      }
      return {
        link,
        anchor: document.getElementById(link.hash.slice(1)),
        label: caption.textContent,
        block: H("i", { class: link.parentElement.className }, null, strip),
      };
    });
    let current;
    const track = () => {
      const y = innerHeight / 3;
      let section = sections[0];
      for (const item of sections) {
        if (item.anchor && item.anchor.getBoundingClientRect().top <= y) section = item;
      }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) section = sections.at(-1);
      document.body.classList.toggle("past-top", scrollY > innerHeight / 2);
      if (section === current) return;
      current?.link.removeAttribute("aria-current");
      current?.link.classList.remove("now");
      current?.block.classList.remove("now");
      current = section;
      section.link.setAttribute("aria-current", "location");
      section.link.classList.add("now");
      section.block.classList.add("now");
      label.textContent = section.label;
    };
    let raf = 0;
    addEventListener("scroll", () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; track(); });
    }, { passive: true });
    btn.addEventListener("click", () => btn.setAttribute("aria-expanded", document.body.classList.toggle("rail-open")));
    list.addEventListener("click", () => {
      document.body.classList.remove("rail-open");
      btn.setAttribute("aria-expanded", "false");
    });
    track();
  }

  // client's backbone order: PixelUMM, MiniT2I (then its MeanFlow variant), Scale-RAE 2.4B, Scale-RAE 9.8B, RAEv2
  const bbRank = (name) => {
    const n = String(name).toLowerCase().replace(/<[^>]+>/g, " ");
    if (n.includes("pixelumm")) return 0;
    if (n.includes("minit2i")) return /meanflow|\bmf\b/.test(n) ? 2 : 1;
    if (n.includes("2.4b") || n.includes("2_4b")) return 3;
    if (n.includes("9.8b") || n.includes("9_8b")) return 4;
    if (n.includes("raev2")) return 5;
    return 9;
  };
  const bbSort = (list, name = (x) => x) => list.slice().sort((a, b) => bbRank(name(a)) - bbRank(name(b)));
  // paper heading, verbatim title without its section number (client: no paper numbering on the page)
  const secHead = (id) => { const s = findSec(id); return s ? s.title : ""; };
  const xsrc = () => ""; // source tags dropped in round 3
  // Paper text as plain page text: drop citation brackets, parenthetical cross-references "(Fig. 5 and Tab. 1)",
  // and any remaining sentence that still points at a numbered table, figure or section. Wording is otherwise unchanged.
  function plain(html) {
    let h = html.replace(/\s*<span class="cites">[\s\S]*?<\/span>/g, "");
    h = h.replace(/\s*\([^()]*?class="xref[^()]*\)/g, "");
    if (!/class="xref/.test(h)) return h;
    const re = /(?<!\b(?:vs|Sec|Secs|Tab|Tabs|Fig|Figs|Eq|al|e\.g|i\.e))\.(?:\s+(?=[A-Z<])|\s*$)/g;
    const parts = []; let a = 0, m;
    while ((m = re.exec(h))) { parts.push(h.slice(a, m.index + 1)); a = m.index + m[0].length; }
    if (a < h.length) parts.push(h.slice(a));
    return parts.filter((x) => !/class="xref/.test(x)).map((x) => x.trim()).join(" ");
  }

  // ---------------------------------------------------------------- page text
  function fillText() {
    if (!window.JELLO_LIVE_COPY) return;
    const { title, subtitle, expansion, authors, venue } = copy.home;
    document.title = `${title}: ${subtitle}`;
    $("#t-short").textContent = title;
    $("#t-long").textContent = subtitle;
    $("#t-exp").textContent = expansion;
    $(".authors").innerHTML = authors;
    $(".venue").textContent = venue;
    $("#h-abs").innerHTML = copy.home.overviewHeading;
    $(".rail-head").textContent = title;
    $$("[data-link]").forEach((a) => {
      const href = copy.home.links[a.dataset.link];
      if (href === "#") {
        a.removeAttribute("href");
        a.setAttribute("aria-disabled", "true");
      } else {
        a.href = href;
        a.removeAttribute("aria-disabled");
      }
    });
    $("#xo-label").innerHTML = copy.search.playground.button;
    $("#h-gal").innerHTML = adapted(copy.results.galleryHeading);
    $("#x-gal").innerHTML = paras(copy.results.galleryIntroduction);
    $("#h-adds").innerHTML = adapted(copy.results.dimensionsHeading);
    $(".bib-note").innerHTML = adapted(copy.bibtex.note);
  }

  return { P, D, SUPP, copy, formatCopy, paras, asset, math, adapted, floatLabel, RM, touchClick, $, $$, S, H, esc, sleep, full, K, mulberry32, findSec, blocksOf, excerpt, sent, secNum,
    tip, bindCards, citeCards, openDialog, onClose, openViewer, openVideoViewer, expandInto, EXPAND, seg, tabs, schedule, ranges, fmtR, blockStack, runPass,
    parseTable, plainMethod, rail, whenNear, loadScript, loadStyle, fillText, secHead, xsrc, plain, bbRank, bbSort };
})();
JC.fillText();

const widgetBase = document.currentScript.src;
for (const [selector, filename, stylesheet] of [
  ["#tz", "teaser.js"],
  ["#stepper", "method.js", "method.css"],
  ["#results", "results.js"],
  ["#sx", "schedules.js", "schedules.css"],
]) {
  const host = document.querySelector(selector);
  host.dataset.pending = "";
  JC.whenNear(host, async () => {
    try {
      if (stylesheet) await JC.loadStyle(new URL("../css/" + stylesheet, widgetBase));
      await JC.loadScript(new URL(filename, widgetBase));
    } catch (error) {
      host.textContent = "The interactive view could not load.";
      console.error(error);
    } finally {
      delete host.dataset.pending;
    }
  }, selector === "#tz" ? "160px 0px" : "560px 0px");
}
