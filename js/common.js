// Shared DOM utilities, paper excerpts, and interactive controls.
"use strict";
window.JC = (() => {
  const { P, D, asset, math, adapted, refByKey } = JelloKit;
  const SUPP = window.JELLO_SUPP;
  const copy = window.JELLO_COPY;
  const formatCopy = (template, values) => template.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token);
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  const full = (p) => p.replace(/^assets\//, "assets/full/").replace(/\.webp$/, ".png");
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

  // ---------------------------------------------------------------- tooltip (charts) and hover cards (citations)
  const tipEl = $("#tip");
  const tip = {
    show(html, x, y) {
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
    hide() { tipEl.hidden = true; },
  };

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
  function showCard(btn, html) {
    clearTimeout(hideT);
    if (cardOwner && cardOwner !== btn) setCardState(cardOwner, false);
    cardOwner = btn;
    card.innerHTML = html; math(card); card.classList.add("open");
    setCardState(btn, true);
    const r = btn.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
    let left = r.left + scrollX + r.width / 2 - cw / 2;
    left = Math.max(12 + scrollX, Math.min(left, scrollX + innerWidth - cw - 12));
    let top = r.bottom + scrollY + 8;
    if (r.bottom + ch + 12 > innerHeight && r.top - ch - 8 > 0) top = r.top + scrollY - ch - 8;
    card.style.left = left + "px"; card.style.top = top + "px";
  }
  function hideCard(now) {
    const go = () => { card.classList.remove("open"); if (cardOwner) setCardState(cardOwner, false); cardOwner = null; };
    clearTimeout(hideT); now ? go() : (hideT = setTimeout(go, 160));
  }
  card.addEventListener("mouseenter", () => clearTimeout(hideT));
  card.addEventListener("mouseleave", () => hideCard());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cardOwner) hideCard(true); });
  document.addEventListener("click", (e) => { if (!card.contains(e.target) && !cardOwner?.contains(e.target)) hideCard(true); });
  function bindCards(root, sel, htmlFor) {
    root.addEventListener("mouseover", (e) => { const b = e.target.closest(sel); if (b) showCard(b, htmlFor(b)); });
    root.addEventListener("mouseout", (e) => { const b = e.target.closest(sel); if (b && !b.contains(e.relatedTarget)) hideCard(); });
    root.addEventListener("focusin", (e) => { const b = e.target.closest(sel); if (b) showCard(b, htmlFor(b)); });
    root.addEventListener("focusout", (e) => { if (e.target.closest(sel) && !card.contains(e.relatedTarget)) hideCard(); });
    root.addEventListener("click", (e) => {
      const trigger = e.target.closest(sel);
      if (!trigger || trigger.matches("a[href]")) return;
      e.preventDefault();
      if (cardOwner === trigger) hideCard(true);
      else showCard(trigger, htmlFor(trigger));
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
  dlg.addEventListener("close", () => { if (onDlgClose) { const f = onDlgClose; onDlgClose = null; f(); } dlgBody.innerHTML = ""; tip.hide(); });
  const onClose = (f) => (onDlgClose = f);

  // ---------------------------------------------------------------- image viewer: side by side, synced zoom/pan, originals
  // items: [{title, imgs:[{src, full, label, ours, sub}], info}]
  function openViewer(items, i0 = 0) {
    let i = i0;
    const body = openDialog("", "viewer");
    body.innerHTML = `<div class="vw-tools">
        <button type="button" class="v-btn" data-a="prev" aria-label="Previous">‹</button><span class="vw-count num"></span><button type="button" class="v-btn" data-a="next" aria-label="Next">›</button>
        <span class="v-sep"></span>
        <button type="button" class="v-btn" data-a="out" aria-label="Zoom out">−</button><span class="vw-zoom num">100%</span><button type="button" class="v-btn" data-a="in" aria-label="Zoom in">+</button>
        <button type="button" class="v-btn v-text" data-a="fit">Fit</button><button type="button" class="v-btn v-text" data-a="px">1:1</button>
        <span class="vw-hint">Scroll or double-click to zoom, drag to pan; all panels move together.</span>
      </div>
      <div class="vw-panes"></div><div class="vw-info"></div>`;
    const panes = $(".vw-panes", body);
    let z = 1, x = 0, y = 0, fit = 1, nat = { w: 512, h: 512 };
    const zoomLab = $(".vw-zoom", body);
    const apply = () => {
      $$(".vw-wrap", panes).forEach((w) => { w.style.transform = `translate(${x}px,${y}px) scale(${z})`; w.classList.toggle("px", z / fit > 1.6 || z > 1.5); });
      zoomLab.textContent = Math.round(z * 100) + "%";
    };
    const stageSize = () => { const st = $(".vw-stage", panes); return st ? { W: st.clientWidth, H: st.clientHeight } : { W: 1, H: 1 }; };
    const doFit = () => { const { W, H: Hh } = stageSize(); fit = Math.min(W / nat.w, Hh / nat.h); z = fit; x = (W - nat.w * z) / 2; y = (Hh - nat.h * z) / 2; apply(); };
    const zoomAt = (f, cx, cy) => { const nz = Math.min(32, Math.max(fit * 0.5, z * f)); x = cx - ((cx - x) * nz) / z; y = cy - ((cy - y) * nz) / z; z = nz; apply(); };
    function load() {
      const it = items[i];
      $("#dlg-title").innerHTML = it.title;
      $(".vw-count", body).textContent = items.length > 1 ? `${i + 1} / ${items.length}` : "";
      $$("[data-a=prev],[data-a=next]", body).forEach((b) => (b.hidden = items.length < 2));
      panes.style.setProperty("--n", it.imgs.length);
      panes.innerHTML = it.imgs.map((m) => `<div class="vw-pane${m.ours ? " ours" : ""}"><div class="vw-stage" tabindex="0"><div class="vw-wrap"><img alt="${esc(m.label || "")}" draggable="false"></div></div><span class="vw-lab">${m.label || ""}${m.sub ? ` <span class="vw-sub">${m.sub}</span>` : ""}</span></div>`).join("");
      $(".vw-info", body).innerHTML = it.info || "";
      const imgs = $$("img", panes);
      let first = true;
      imgs.forEach((img, k) => {
        const m = it.imgs[k];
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
        st.addEventListener("wheel", (e) => { e.preventDefault(); const r = st.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0018), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        st.addEventListener("dblclick", (e) => { const r = st.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top); });
        let drag = null;
        st.addEventListener("pointerdown", (e) => { drag = { px: e.clientX, py: e.clientY, x, y }; st.setPointerCapture(e.pointerId); st.classList.add("drag"); });
        st.addEventListener("pointermove", (e) => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; apply(); });
        const up = () => { drag = null; st.classList.remove("drag"); };
        st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
        st.addEventListener("keydown", (e) => {
          const { W, H: Hh } = stageSize();
          if (e.key === "+" || e.key === "=") zoomAt(1.25, W / 2, Hh / 2);
          else if (e.key === "-") zoomAt(0.8, W / 2, Hh / 2);
          else if (e.key.startsWith("Arrow")) { const d = 40; x += e.key === "ArrowLeft" ? d : e.key === "ArrowRight" ? -d : 0; y += e.key === "ArrowUp" ? d : e.key === "ArrowDown" ? -d : 0; apply(); }
          else return;
          e.preventDefault();
        });
      });
    }
    body.addEventListener("click", (e) => {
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

  // Run once as an element approaches the viewport.
  function whenNear(element, start, rootMargin = "240px 0px") {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      start();
    }, { rootMargin });
    observer.observe(element);
  }

  function rail() {
    const list = $("#rail-list");
    const strip = $(".strip-blocks");
    const label = $(".strip-cur");
    const btn = $(".strip-btn");
    const sections = $$("a.blk", list).map((link) => ({
      link,
      anchor: document.getElementById(link.hash.slice(1)),
      label: link.textContent,
      block: H("i", { class: link.parentElement.className }, null, strip),
    }));
    let current;
    const track = () => {
      const y = innerHeight / 3;
      let section = sections[0];
      for (const item of sections) {
        if (item.anchor.getBoundingClientRect().top <= y) section = item;
      }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) section = sections.at(-1);
      document.body.classList.toggle("past-top", scrollY > innerHeight / 2);
      if (section === current) return;
      current?.link.removeAttribute("aria-current");
      current?.link.classList.remove("now");
      current?.block.classList.remove("now");
      current = section;
      current.link.setAttribute("aria-current", "location");
      current.link.classList.add("now");
      current.block.classList.add("now");
      label.textContent = current.label;
    };

    let raf = 0;
    addEventListener("scroll", () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; track(); });
    }, { passive: true });
    btn.addEventListener("click", () => {
      btn.setAttribute("aria-expanded", document.body.classList.toggle("rail-open"));
    });
    list.addEventListener("click", () => {
      document.body.classList.remove("rail-open");
      btn.setAttribute("aria-expanded", "false");
    });
    requestAnimationFrame(track);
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

  return { P, D, SUPP, copy, formatCopy, asset, math, adapted, RM, $, $$, S, H, esc, full, mulberry32, findSec, sent,
    tip, bindCards, citeCards, openDialog, onClose, openViewer, expandInto, EXPAND, seg, tabs, schedule, ranges, fmtR,
    parseTable, plainMethod, rail, whenNear, secHead, plain, bbSort };
})();
JC.rail();

const widgetScriptUrl = document.currentScript.src;
function loadWidget(path) {
  if (location.protocol !== "file:") return import(path);

  // Local files can load classic scripts even when the browser blocks module imports.
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL(path, widgetScriptUrl);
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Could not load ${path}`));
    document.head.append(script);
  });
}

for (const [selector, path] of [
  ["#stepper", "./method.js"],
  ["#sx", "./schedules.js"],
]) {
  const host = document.querySelector(selector);
  host.dataset.pending = "";
  JC.whenNear(host, async () => {
    try {
      await loadWidget(path);
    } catch (error) {
      host.textContent = "The interactive view could not load.";
      console.error(error);
    } finally {
      delete host.dataset.pending;
    }
  }, "560px 0px");
}
