// Review widget for the JELLO website drafts (not part of any design).
// Add to a page:  <script src="../../shared/feedback.js" data-page="style-03" data-title="Style name" defer></script>
// Elements marked data-feedback-item="Short name" are listed so each can be kept or cut.
// Saves to the local server (serve.py → website/feedback/<page>.json), with localStorage as a fallback.
(() => {
  const script = document.currentScript;
  const page = script?.dataset.page || location.pathname.replace(/\/index\.html$/, "").split("/").filter(Boolean).pop() || "page";
  const title = script?.dataset.title || document.title;
  const ASPECTS = ["Typography", "Color", "Layout", "Interactive elements", "Academic tone"];
  const LSKEY = `jello-feedback:${page}`;

  const host = document.createElement("div");
  host.id = "jello-feedback-host";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
  <style>
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .tab { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; background: #1d2a33; color: #fff;
      border: 0; border-radius: 999px; padding: 10px 16px; font-size: 13px; cursor: pointer; box-shadow: 0 2px 10px rgba(0,0,0,.25); }
    .tab:focus-visible, button:focus-visible, textarea:focus-visible { outline: 2px solid #ff5fa2; outline-offset: 2px; }
    .panel { position: fixed; right: 16px; bottom: 64px; z-index: 2147483000; width: min(380px, calc(100vw - 32px));
      max-height: min(78vh, 720px); overflow: auto; background: #fff; color: #1d2a33; border-radius: 12px;
      box-shadow: 0 8px 40px rgba(0,0,0,.28); padding: 16px; font-size: 13px; line-height: 1.4; display: none; }
    .panel.open { display: block; }
    h2 { font-size: 15px; margin: 0 0 2px; }
    .sub { color: #5b6770; margin: 0 0 12px; font-size: 12px; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 6px 0; }
    .label { flex: 1; }
    .stars button { background: none; border: 0; font-size: 18px; cursor: pointer; color: #c9d0d5; padding: 0 1px; line-height: 1; }
    .stars button.on { color: #e0a100; }
    .overall .stars button { font-size: 24px; }
    h3 { font-size: 12px; margin: 14px 0 4px; color: #5b6770; font-weight: 600; }
    .item { display: flex; align-items: center; gap: 6px; margin: 4px 0; }
    .item .name { flex: 1; cursor: pointer; text-decoration: underline dotted; }
    .seg button { border: 1px solid #c9d0d5; background: #fff; padding: 3px 8px; font-size: 12px; cursor: pointer; }
    .seg button:first-child { border-radius: 6px 0 0 6px; } .seg button:last-child { border-radius: 0 6px 6px 0; }
    .seg button.on[data-v="keep"] { background: #d9f2e4; border-color: #2e9e63; }
    .seg button.on[data-v="cut"] { background: #fde0e0; border-color: #c94444; }
    .seg button.on[data-v="maybe"] { background: #fff3cc; border-color: #c99a00; }
    textarea { width: 100%; min-height: 70px; border: 1px solid #c9d0d5; border-radius: 8px; padding: 8px; font-size: 13px; resize: vertical; }
    .actions { display: flex; gap: 8px; margin-top: 12px; align-items: center; }
    .save { background: #1d2a33; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; font-size: 13px; }
    .status { color: #5b6770; font-size: 12px; }
  </style>
  <button class="tab" aria-expanded="false">Rate this draft</button>
  <div class="panel" role="dialog" aria-label="Rate this draft">
    <h2></h2><p class="sub">Your rating is saved to website/feedback/ for the next iteration.</p>
    <div class="row overall"><span class="label"><strong>Overall</strong></span><span class="stars" data-k="overall"></span></div>
    <div class="aspects"></div>
    <h3 class="items-h">Elements on this page</h3><div class="items"></div>
    <h3>What to keep, change or try</h3>
    <textarea placeholder="e.g. love the schedule hero, type feels too heavy, try a lighter background"></textarea>
    <div class="actions"><button class="save">Save feedback</button><span class="status" aria-live="polite"></span></div>
  </div>`;

  const state = { page, title, url: location.pathname, overall: 0, aspects: {}, items: {}, notes: "" };
  const $ = (s) => root.querySelector(s);
  $("h2").textContent = title;

  function stars(el, key, get, set) {
    el.innerHTML = "";
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "★";
      b.setAttribute("aria-label", `${key}: ${i} of 5`);
      b.addEventListener("click", () => { set(get() === i ? 0 : i); paint(); });
      el.appendChild(b);
    }
    const paint = () => [...el.children].forEach((b, j) => b.classList.toggle("on", j < get()));
    paint();
    return paint;
  }

  const painters = [];
  function build() {
    painters.length = 0;
    painters.push(stars($(".overall .stars"), "Overall", () => state.overall, (v) => (state.overall = v)));
    const asp = $(".aspects");
    asp.innerHTML = "";
    for (const a of ASPECTS) {
      const row = document.createElement("div");
      row.className = "row";
      row.innerHTML = `<span class="label"></span><span class="stars"></span>`;
      row.querySelector(".label").textContent = a;
      asp.appendChild(row);
      painters.push(stars(row.querySelector(".stars"), a, () => state.aspects[a] || 0, (v) => (state.aspects[a] = v)));
    }
    const items = [...document.querySelectorAll("[data-feedback-item]")];
    $(".items-h").style.display = items.length ? "" : "none";
    const box = $(".items");
    box.innerHTML = "";
    for (const el of items) {
      const name = el.dataset.feedbackItem;
      const row = document.createElement("div");
      row.className = "item";
      row.innerHTML = `<span class="name" tabindex="0"></span><span class="seg">
        <button type="button" data-v="keep">Keep</button><button type="button" data-v="maybe">Maybe</button><button type="button" data-v="cut">Cut</button></span>`;
      const n = row.querySelector(".name");
      n.textContent = name;
      const show = () => { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.style.outline = "3px solid #ff5fa2"; setTimeout(() => (el.style.outline = ""), 1600); };
      n.addEventListener("click", show);
      n.addEventListener("keydown", (e) => e.key === "Enter" && show());
      const segs = [...row.querySelectorAll(".seg button")];
      const paint = () => segs.forEach((b) => b.classList.toggle("on", state.items[name] === b.dataset.v));
      segs.forEach((b) => b.addEventListener("click", () => { state.items[name] = state.items[name] === b.dataset.v ? undefined : b.dataset.v; paint(); }));
      painters.push(paint);
      paint();
      box.appendChild(row);
    }
    $("textarea").value = state.notes || "";
  }

  async function load() {
    try {
      const all = await (await fetch("/api/feedback")).json();
      if (all[page]) Object.assign(state, all[page]);
    } catch {
      try { Object.assign(state, JSON.parse(localStorage.getItem(LSKEY) || "{}")); } catch {}
    }
  }

  async function save() {
    state.notes = $("textarea").value;
    state.title = title;
    try { localStorage.setItem(LSKEY, JSON.stringify(state)); } catch {}
    try {
      const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state) });
      if (!r.ok) throw new Error(r.status);
      $(".status").textContent = "Saved.";
    } catch {
      $(".status").textContent = "Saved in this browser only (start serve.py to save to disk).";
    }
  }

  $(".tab").addEventListener("click", async () => {
    const open = !$(".panel").classList.contains("open");
    if (open) { await load(); build(); }
    $(".panel").classList.toggle("open", open);
    $(".tab").setAttribute("aria-expanded", String(open));
    if (open) $(".tab").textContent = "Close"; else $(".tab").innerHTML = $(".tab").dataset.closed || "Rate this draft";
  });
  $(".save").addEventListener("click", save);

  // Review status (website/status.json, updated by the coordinator once a page has been checked).
  const banner = document.createElement("div");
  banner.className = "status-banner";
  root.appendChild(banner);
  const sheet = document.createElement("style");
  sheet.textContent = `
    .status-banner { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147483000;
      font-size: 12.5px; padding: 6px 12px; border-radius: 999px; box-shadow: 0 2px 10px rgba(0,0,0,.18); display: none;
      align-items: center; gap: 8px; max-width: calc(100vw - 32px); }
    .status-banner.building { display: flex; background: #fff4d6; color: #5c4400; border: 1px solid #e6c36a; }
    .status-banner.ready { display: flex; background: #e3f6ec; color: #0b5132; border: 1px solid #7fcca6; }
    .status-banner .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; flex: none; }
    .status-banner button { all: unset; cursor: pointer; opacity: .7; padding: 0 2px; }
    .tab .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; vertical-align: 1px; }`;
  root.appendChild(sheet);
  (async () => {
    let st = { state: "building" };
    try {
      const all = await (await fetch(new URL("../status.json", script.src), { cache: "no-store" })).json();
      st = all[page] || st;
    } catch {}
    const ready = st.state === "ready";
    banner.className = "status-banner " + (ready ? "ready" : "building");
    banner.innerHTML = `<span class="dot"></span><span></span><button type="button" aria-label="Hide">✕</button>`;
    banner.querySelector("span:nth-child(2)").textContent = ready
      ? `Ready for review${st.round ? " (round " + st.round + ")" : ""}`
      : "In progress, not ready for review yet";
    banner.querySelector("button").addEventListener("click", () => (banner.style.display = "none"));
    if (ready) setTimeout(() => (banner.style.display = "none"), 4000);
    const tab = $(".tab");
    tab.innerHTML = tab.dataset.closed = `<span class="dot" style="background:${ready ? "#3ddc97" : "#f0b429"}"></span>Rate this draft`;
  })();

  const mount = () => document.body.appendChild(host);
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", mount) : mount();
})();
