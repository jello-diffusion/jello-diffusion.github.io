// Learned-schedule explorer (after the results). Owned by the r3-schedules agent. Mounts into #sx.
// One map per backbone: denoising step (x, noise to image) by block (y, input at the bottom). The cells show either the
// loop schedule (green: how many times the block runs) or the adapter effect (violet: how much the block's output at
// that step changes when its adapter is removed; looped cells outlined, as in the paper). Violet bars on the right:
// each block's weight change. Hover, tap or arrow keys inspect a cell; the side panel sums loops and adapters up.
"use strict";
(() => {
  const host = document.getElementById("sx");
  if (!host || !window.JC) return;
  const { D, S, H, adapted: A, tip } = JC;

  const ORDER = ["PixelUMM", "MiniT2I", "Scale-RAE 2.4B", "Scale-RAE 9.8B", "RAEv2"];
  const FIRST = "PixelUMM";
  // loops: ×1 neutral, then one green ramp, light to dark (paper green #00A86B at ×2)
  const FILL = { 1: "#e8ecee", 2: "#00a86b", 3: "#00704a", 4: "#003f29" };
  // adapter effect: one violet ramp (adapter violet #7C3AED near the top), log scale shared by all backbones
  const VRAMP = [[0, [251, 249, 255]], [0.35, [205, 182, 248]], [0.72, [124, 58, 237]], [1, [59, 21, 128]]];
  const VBAR = "#a78bfa"; // weight bars at rest; the hovered bar turns deep violet
  const AXIS_MAX = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5, 2.0]; // % ends of the weight-bar axis, as the paper
  // Supplement, "Learned schedules", verbatim ($+6\%$ rendered as +6%).
  const RAE = "On the three RAE backbones the search loops long spans of the middle and late blocks during the first few steps, then mostly switches to loops of one or two blocks, which on Scale-RAE sit mainly at the last blocks.";
  const QUOTE = {
    "Scale-RAE 2.4B": RAE, "Scale-RAE 9.8B": RAE, RAEv2: RAE,
    MiniT2I: "MiniT2I loops least (+6% block calls): a span of middle blocks at the first step, one block evaluated four times at the second step and another three times at the fourth, and loops of one or two blocks at five later steps.",
    PixelUMM: "PixelUMM repeats one middle span over its first steps and moves most of its loops to early blocks in the last steps.",
  };
  const TOUCH = matchMedia("(hover: none)").matches;
  const fmt = (n) => n.toLocaleString("en-US");
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const rng = (a, b) => (a === b ? `${a}` : `${a}–${b}`);
  const list = (nums) => { // 1-based ints -> "1–6, 9, 13–14"
    const out = [];
    nums.forEach((n) => { const l = out[out.length - 1]; if (l && l[1] === n - 1) l[1] = n; else out.push([n, n]); });
    return out.map(([a, b]) => rng(a, b)).join(", ");
  };
  const and = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "");
  const pc = (x) => { const v = 100 * x; return (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + "%"; };
  const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const gmean = (a) => Math.exp(a.reduce((s, x) => s + Math.log(x), 0) / a.length);
  const ranks = (a) => { // average ranks for ties
    const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; }
    return r;
  };
  const pearson = (x, y) => {
    const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
    let n = 0, a = 0, b = 0;
    x.forEach((v, i) => { n += (v - mx) * (y[i] - my); a += (v - mx) ** 2; b += (y[i] - my) ** 2; });
    return a && b ? n / Math.sqrt(a * b) : 0;
  };

  // shared log scale for the adapter effect (1st percentile of every cell of every backbone to the max, as the paper)
  const AC = D.adapterChange || [];
  const allD = AC.flatMap((a) => a.delta.flat()).filter((x) => x > 0).sort((x, y) => x - y);
  const dLo = allD.length ? Math.log10(allD[Math.floor(0.01 * (allD.length - 1))]) : -2.5;
  const dHi = allD.length ? Math.log10(allD[allD.length - 1]) : -0.5;
  const dPos = (x) => (x > 0 ? Math.min(1, Math.max(0, (Math.log10(x) - dLo) / (dHi - dLo))) : 0);
  const violet = (x) => {
    const p = dPos(x);
    let i = 1; while (i < VRAMP.length - 1 && VRAMP[i][0] < p) i++;
    const [p0, c0] = VRAMP[i - 1], [p1, c1] = VRAMP[i], f = (p - p0) / (p1 - p0 || 1);
    return `rgb(${c0.map((c, k) => Math.round(c + (c1[k] - c) * f)).join(",")})`;
  };

  // ---------------------------------------------------------------- data
  function model(name) {
    const s = D.schedules.find((x) => x.backbone === name);
    const T = s.steps, B = s.blocks;
    const M = Array.from({ length: T }, () => new Array(B).fill(1));
    s.cells.forEach((c) => (M[c.step][c.block] = c.runs));
    const stepX = M.map((col) => col.reduce((a, r) => a + r - 1, 0));
    const blockX = Array.from({ length: B }, (_, b) => M.reduce((a, col) => a + col[b] - 1, 0));
    const blockSteps = Array.from({ length: B }, (_, b) => M.map((col, t) => (col[b] > 1 ? t : -1)).filter((t) => t >= 0));
    const extra = stepX.reduce((a, v) => a + v, 0), base = T * B;
    if (base + extra !== s.blockCalls) console.warn(`schedules: ${name} block calls ${s.blockCalls} != T×B + extra = ${base + extra}`);
    const spans = M.map((col) => {
      const out = [];
      col.forEach((r, b) => { const l = out[out.length - 1]; if (r > 1 && l && l.b === b - 1 && l.r === r) l.b = b; else if (r > 1) out.push({ a: b, b, r }); });
      return out;
    });
    const maxR = Math.max(...M.flat());
    // adapters
    const ac = AC.find((x) => x.backbone === name);
    let ad = null;
    if (ac && ac.steps === T && ac.blocks === B && ac.delta.length === T && ac.weightChange.length === B) {
      const d = ac.delta, W = ac.weightChange, flat = d.flat();
      const ratios = [];
      for (let b = 0; b < B; b++) {
        const L = [], U = [];
        for (let t = 0; t < T; t++) (M[t][b] > 1 ? L : U).push(d[t][b]);
        if (L.length && U.length) ratios.push(gmean(L) / gmean(U));
      }
      const wMax = AXIS_MAX.find((v) => v >= 100 * Math.max(...W)) || Math.ceil(100 * Math.max(...W));
      ad = { d, W, medD: median(flat), minD: Math.min(...flat), maxD: Math.max(...flat), medW: median(W), minW: Math.min(...W), maxW: Math.max(...W),
        ratio: ratios.length ? gmean(ratios) : null, nRatio: ratios.length, rho: pearson(ranks(blockSteps.map((s) => s.length)), ranks(W)), wMax };
    } else console.warn(`schedules: no matching adapterChange entry for ${name}`);
    return { name, T, B, M, stepX, blockX, blockSteps, extra, base, calls: s.blockCalls, pct: s.extraPercent, spans, maxR, ad };
  }
  const spanText = (sp) => {
    if (!sp.length) return "";
    const byR = {};
    sp.forEach((g) => (byR[g.r] = byR[g.r] || []).push(rng(g.a + 1, g.b + 1)));
    return Object.entries(byR).map(([r, gs]) => `block${gs.length > 1 || gs[0].includes("–") ? "s" : ""} ${and(gs)} ×${r}`).join("; ");
  };

  // ---------------------------------------------------------------- frame
  host.innerHTML = `
    <div class="sx" data-feedback-item="Schedule explorer: loops and adapter effect">
      <div class="sx-tabs"></div>
      <div class="sx-body">
        <div class="sx-main">
          <div class="sx-ctl"><span class="sx-ctl-l" id="sx-mode-l">${A("Colour the cells by")}</span></div>
          <div class="sx-wrap"><div class="sx-scroll"></div></div>
          <div class="sx-key" aria-hidden="true"></div>
          <p class="sx-read" aria-live="polite"></p>
          <div class="sx-sr"></div>
        </div>
        <aside class="sx-side" aria-label="Schedule and adapter summary" data-feedback-item="Schedule explorer: summary and notes">
          <h4 class="sx-h">Loops</h4>
          <dl class="sx-ledger"></dl>
          <ul class="sx-facts"></ul>
          <h4 class="sx-h sx-h-ad">Adapters</h4>
          <ul class="sx-facts sx-facts-ad"></ul>
          <p class="sx-quote"></p>
        </aside>
      </div>
    </div>`;
  const $ = (s) => host.querySelector(s);
  const wrap = $(".sx-wrap"), scroller = $(".sx-scroll"), read = $(".sx-read");
  let m = model(FIRST), mode = "loops", R = null, kcur = null, on = [], pinned = null;

  JC.tabs($(".sx-tabs"), ORDER.map((b) => ({ value: b, label: b })), FIRST, (v) => { m = model(v); kcur = null; build(); }, "Backbone");
  const modeCtl = JC.seg($(".sx-ctl"), [{ value: "loops", label: "Loops" }, { value: "adapter", label: "Adapter effect" }], mode, (v) => { mode = v; tip.hide(); draw(); key(); read.innerHTML = idle(); }, "Colour the cells by");
  modeCtl.el.setAttribute("aria-labelledby", "sx-mode-l");

  function key() {
    const k = $(".sx-key");
    if (mode === "loops") {
      k.innerHTML = `<span class="sx-key-h">${A("Times a block runs at a step")}</span><span class="sx-key-sw">${[1, 2, 3, 4].map((r) => `<span class="sx-key-i"><i style="background:${FILL[r]}"></i>${r === 1 ? A("once") : `×${r}`}</span>`).join("")}</span>`;
    } else {
      const ticks = [0.01, 0.03, 0.1, 0.3].filter((v) => Math.log10(v) >= dLo && Math.log10(v) <= dHi);
      const stops = VRAMP.map(([p, c]) => `rgb(${c.join(",")}) ${p * 100}%`).join(",");
      k.innerHTML = `<span class="sx-key-h">Cells: how much a block’s output at that step changes when its adapter is removed</span>
        <span class="sx-grad"><i style="background:linear-gradient(90deg,${stops})"></i>${ticks.map((v) => `<b style="left:${dPos(v) * 100}%">${+(100 * v).toFixed(0)}%</b>`).join("")}</span>
        <span class="sx-key-i"><i class="sx-ol"></i>outlined: the block loops at that step</span>`;
    }
  }
  const idle = () => A(TOUCH
    ? "Tap a cell or a bar for details."
    : "Hover a cell or a bar for details; focus the map and use the arrow keys to move cell by cell.");

  // ---------------------------------------------------------------- side panel
  function factList(ul, facts) {
    ul.innerHTML = facts.map((f, i) => `<li>${f.h ? `<button type="button" class="sx-fact" data-i="${i}">${A(f.txt)}</button>` : `<span class="sx-fact">${A(f.txt)}</span>`}</li>`).join("");
    ul.querySelectorAll("button.sx-fact").forEach((btn) => {
      const f = facts[+btn.dataset.i];
      const go = () => { tip.hide(); highlight(f.h); read.innerHTML = A(f.txt); };
      btn.addEventListener("mouseenter", go); btn.addEventListener("focus", go); btn.addEventListener("click", go);
      btn.addEventListener("mouseleave", () => clear()); btn.addEventListener("blur", () => clear());
    });
  }
  function side() {
    const { T, B, base, extra, calls, pct, stepX, blockX, blockSteps, M, maxR, ad } = m;
    $(".sx-ledger").innerHTML = `
      <div><dt>Denoising steps</dt><dd class="num">${T}</dd></div>
      <div><dt>Blocks</dt><dd class="num">${B}</dd></div>
      <div><dt>${A("Calls without loops")} <span class="sx-f">T × B</span></dt><dd class="num">${fmt(base)}</dd></div>
      <div><dt>${A("Extra calls from loops")}</dt><dd class="num">+${fmt(extra)}</dd></div>
      <div class="sx-tot"><dt>Block calls</dt><dd class="num">${fmt(calls)}</dd></div>
      <div class="sx-pct"><dt>${A("Compute added by loops")}</dt><dd class="num">+${pct}%</dd></div>`;
    const q = Math.max(1, Math.ceil(T / 4));
    const qShare = Math.round((100 * stepX.slice(0, q).reduce((a, v) => a + v, 0)) / extra);
    const loopSteps = stepX.map((v, t) => (v > 0 ? t : -1)).filter((t) => t >= 0);
    const top = Math.max(...blockX), topB = blockX.map((v, b) => (v === top ? b : -1)).filter((b) => b >= 0);
    const maxCells = [];
    M.forEach((col, t) => col.forEach((r, b) => r === maxR && maxCells.push([t, b])));
    const maxBlocks = [...new Set(maxCells.map((c) => c[1]))];
    const maxTxt = maxR === 2
      ? `Every looped block runs ×2: one extra pass.`
      : `Highest repeat: ×${maxR}, ${maxBlocks.length === 1 ? `block ${maxBlocks[0] + 1} at step${maxCells.length > 1 ? "s" : ""} ${list(maxCells.map((c) => c[0] + 1))}` : `at ${plural(maxCells.length, "cell")}${maxCells.length <= 3 ? ` (${maxCells.map(([t, b]) => `block ${b + 1} at step ${t + 1}`).join("; ")})` : ""}`}.`;
    factList($(".sx-facts"), [
      { h: { cols: Array.from({ length: q }, (_, t) => t) }, txt: `Loops at ${loopSteps.length} of ${T} steps; ${qShare}% of the extra calls fall in the first quarter of denoising (step${q > 1 ? "s" : ""} ${rng(1, q)}).` },
      { h: { rows: topB }, txt: topB.length === 1 ? `Most-looped block: ${topB[0] + 1}, +${top} calls over ${plural(blockSteps[topB[0]].length, "step")}.` : `Most-looped blocks: ${and(topB.map((b) => b + 1))}, +${top} calls each.` },
      { h: { cells: maxCells }, txt: maxTxt },
    ]);
    const adUl = $(".sx-facts-ad");
    $(".sx-h-ad").hidden = adUl.hidden = !ad;
    if (ad) {
      const looped = [];
      M.forEach((col, t) => col.forEach((r, b) => r > 1 && looped.push([t, b])));
      const wTop = ad.W.indexOf(ad.maxW);
      const r = ad.rho, rTxt = r <= -0.25 ? "Blocks that loop at more steps tend to get smaller weight changes" : r >= 0.25 ? "Blocks that loop at more steps tend to get larger weight changes" : "How often a block loops barely relates to its weight change";
      factList(adUl, [
        { h: { all: true }, txt: `Removing a block’s adapter changes its output by ${pc(ad.medD)} at the median cell (${pc(ad.minD)} to ${pc(ad.maxD)}).` },
        ad.ratio ? { h: { cells: looped }, txt: `At its looped steps, a block’s adapter changes the output ${ad.ratio.toFixed(2)}× as much as at that block’s other steps (geometric mean over ${plural(ad.nRatio, "block")}).` } : null,
        { h: { rows: [wTop] }, txt: `Weight changes are small and even: median ${pc(ad.medW)} per block (${pc(ad.minW)} to ${pc(ad.maxW)}).` },
        { h: { rows: blockSteps.map((s, b) => (s.length ? b : -1)).filter((b) => b >= 0) }, txt: `${rTxt} (rank correlation ${r.toFixed(2).replace("-", "−")}).` },
      ].filter(Boolean));
    }
    $(".sx-quote").textContent = QUOTE[m.name];
    $(".sx-sr").innerHTML = `<p>${A(`${m.name}: looped blocks per denoising step.`)}</p><ul>${m.spans.map((sp, t) => sp.length ? `<li>${A(`Step ${t + 1}: ${spanText(sp)}.`)}</li>` : "").join("")}</ul>`;
  }

  // ---------------------------------------------------------------- chart
  function build() { side(); key(); draw(); read.innerHTML = idle(); }
  function draw() {
    const { T, B, M, ad } = m;
    const W = Math.max(280, wrap.clientWidth);
    const small = W < 560;
    const rw = small ? 34 : 58; // weight-bar length
    const padL = 48, padT = 30, padB = 46, padR = 8 + rw + 44;
    const cw = Math.max(6, Math.min(58, (W - padL - padR) / T));
    const ch = Math.max(8, Math.min(20, (small ? 330 : 470) / B));
    const gw = cw * T, gh = ch * B, width = Math.round(padL + gw + padR), height = Math.round(padT + gh + padB);
    scroller.innerHTML = "";
    wrap.querySelectorAll(".sx-pop").forEach((p) => p.remove());
    const what = mode === "loops" ? "colour shows how many times each block runs" : "colour shows how much each block’s output changes when its adapter is removed; looped cells are outlined";
    const svg = S("svg", { class: "sx-svg" + (mode === "adapter" ? " sx-ad" : ""), width, height, viewBox: `0 0 ${width} ${height}`, tabindex: 0, role: "img",
      "aria-label": `${m.name}: ${T} denoising steps by ${B} blocks, ${what}. Arrow keys move a cell cursor; the line below the map reads the cell out.` }, scroller);
    const gap = cw > 12 ? 1.5 : 1, gapY = ch > 11 ? 1.5 : 1;
    const g = S("g", { transform: `translate(${padL},${padT})` }, svg);
    const fillOf = (t, b) => (mode === "adapter" && ad ? violet(ad.d[t][b]) : FILL[Math.min(4, M[t][b])]);
    const cells = M.map((col, t) => col.map((r, b) => S("rect", { class: "sx-c", x: t * cw + gap / 2, y: (B - 1 - b) * ch + gapY / 2, width: Math.max(1, cw - gap), height: Math.max(1, ch - gapY), rx: 1.2, fill: fillOf(t, b) }, g)));
    if (mode === "loops" && cw >= 14 && ch >= 11) M.forEach((col, t) => col.forEach((r, b) => { if (r >= 3) S("text", { class: "sx-cn", x: t * cw + cw / 2, y: (B - 1 - b) * ch + ch / 2 + 3.6, "text-anchor": "middle" }, g).textContent = r; }));
    if (mode === "adapter") { // outline looped cells, merged along each looped span as in the paper
      M.forEach((col, t) => m.spans[t].forEach((sp) => S("rect", { class: "sx-loop", x: t * cw + gap / 2, y: (B - 1 - sp.b) * ch + gapY / 2, width: Math.max(1, cw - gap), height: (sp.b - sp.a + 1) * ch - gapY, rx: 1.2 }, g)));
    }
    // right bars: weight change per block, violet, on this backbone's own axis (0 to wMax %)
    let rightBars = [];
    const wMax = ad ? ad.wMax / 100 : 1;
    if (ad) {
      S("line", { class: "sx-base", x1: gw + 7.5, x2: gw + 7.5, y1: 0, y2: gh }, g);
      const bh = Math.max(2, Math.min(ch - 2 * gapY, 12));
      rightBars = ad.W.map((v, b) => S("rect", { class: "sx-wbar", x: gw + 8, y: (B - 1 - b) * ch + (ch - bh) / 2, height: bh, width: (v / wMax) * rw, rx: 1, fill: VBAR }, g));
      S("text", { class: "sx-tick", x: gw + 8, y: gh + 14, "text-anchor": "start" }, g).textContent = "0";
      S("text", { class: "sx-tick", x: gw + 8 + rw, y: gh + 14, "text-anchor": "end" }, g).textContent = `${ad.wMax}%`;
      S("text", { class: "sx-axis", transform: `translate(${gw + 8 + rw + 30},0) rotate(90)`, "text-anchor": "start" }, g).textContent = small ? "Weight change" : "Adapter weight change per block";
    }
    // axes in words
    const tickStep = T <= 12 ? 1 : 5, bStep = B <= 20 ? 4 : 5;
    const xt = [...new Set([1, ...Array.from({ length: T }, (_, i) => i + 1).filter((k) => k % tickStep === 0 && (tickStep === 1 || T - k >= 2 || k === T)), T])];
    const yt = [...new Set([1, ...Array.from({ length: B }, (_, i) => i + 1).filter((k) => k % bStep === 0 && B - k >= 2), B])];
    const xTicks = xt.map((k) => { const e = S("text", { class: "sx-tick", x: (k - 0.5) * cw, y: gh + 14, "text-anchor": "middle" }, g); e.textContent = k; return e; });
    const yTicks = yt.map((k) => { const e = S("text", { class: "sx-tick", x: -6, y: (B - k) * ch + ch / 2 + 3.6, "text-anchor": "end" }, g); e.textContent = k; return e; });
    S("text", { class: "sx-axis", x: gw / 2, y: gh + 36, "text-anchor": "middle" }, g).textContent = "Denoising step, noise → image";
    S("text", { class: "sx-axis", transform: `translate(${-34},${gh / 2}) rotate(-90)`, "text-anchor": "middle" }, g).textContent = "Block, input → output";
    // highlight layer
    const hl = S("g", { class: "sx-hl" }, g);
    const colBox = S("rect", { class: "sx-box", y: -0.5, height: gh + 1, width: cw }, hl);
    const rowBox = S("rect", { class: "sx-box", x: -0.5, width: gw + 1, height: ch }, hl);
    const cursor = S("rect", { class: "sx-cur", width: cw, height: ch, rx: 1.5 }, hl);
    const xLab = S("g", { class: "sx-lab" }, hl), yLab = S("g", { class: "sx-lab" }, hl), bVal = S("text", { class: "sx-val", "text-anchor": "start" }, hl);
    const xLabBg = S("rect", { class: "sx-labbg", height: 16, rx: 3 }, xLab), xLabT = S("text", { class: "sx-tick sx-on-t", "text-anchor": "middle" }, xLab);
    const yLabBg = S("rect", { class: "sx-labbg", height: 16, rx: 3 }, yLab), yLabT = S("text", { class: "sx-tick sx-on-t", "text-anchor": "end" }, yLab);
    [colBox, rowBox, cursor, xLab, yLab, bVal].forEach((e) => e.setAttribute("visibility", "hidden"));
    R = { svg, cells, rightBars, colBox, rowBox, cursor, xLab, xLabBg, xLabT, yLab, yLabBg, yLabT, bVal, xTicks, yTicks, cw, ch, gw, gh, rw, wMax };

    if (ad) { // info note on the weight bars (verbatim figure legend)
      const lab = H("div", { class: "sx-hlab", style: `left:${padL + gw + 8}px;top:2px` }, `<span class="sx-wl">W</span>`, scroller);
      infoButton(lab, `<span class="sx-pop-w"><i style="background:${VBAR}"></i>W: how much a block’s weights changed, ‖ΔW‖/‖W‖ (one adapter per block, shared by all steps)</span>
        <span class="sx-pop-n">${A(`Bars run from 0 to ${ad.wMax}%, this backbone’s own scale. Hover a bar to see its block.`)}</span>`);
    }

    const locate = (e) => {
      const r = svg.getBoundingClientRect();
      const x = e.clientX - r.left - padL, y = e.clientY - r.top - padT;
      const t = Math.floor(x / cw), b = B - 1 - Math.floor(y / ch);
      if (x >= 0 && x < gw && y >= 0 && y < gh) return { t, b };
      if (ad && x >= gw && x < gw + 8 + rw + 24 && y >= 0 && y < gh) return { b };
      return null;
    };
    svg.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const h = locate(e); h ? show(h, e.clientX, e.clientY) : clear(); });
    svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") clear(); });
    svg.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; const h = locate(e); h ? show(h, e.clientX, e.clientY) : clear(); });
    svg.addEventListener("focus", () => { if (!kcur) kcur = firstLoop(); show(kcur); });
    svg.addEventListener("blur", () => clear());
    svg.addEventListener("keydown", (e) => {
      const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], PageUp: [0, 5], PageDown: [0, -5], Home: [-T, 0], End: [T, 0] }[e.key];
      if (e.key === "Escape") { kcur = null; svg.blur(); clear(); return; }
      if (!d) return;
      e.preventDefault();
      const c = kcur || firstLoop();
      kcur = { t: Math.min(T - 1, Math.max(0, c.t + d[0])), b: Math.min(B - 1, Math.max(0, c.b + d[1])) };
      show(kcur);
    });
  }
  const firstLoop = () => { for (let t = 0; t < m.T; t++) { const sp = m.spans[t]; if (sp.length) return { t, b: sp[0].a }; } return { t: 0, b: 0 }; };

  // ---------------------------------------------------------------- info popover
  function infoButton(label, html) {
    const id = "sx-pop-w";
    const btn = H("button", { type: "button", class: "sx-info", "aria-expanded": "false", "aria-controls": id, "aria-label": "What the violet bars on the right show" }, "i", label);
    const pop = H("div", { class: "sx-pop", id, role: "note", hidden: "" }, html, wrap);
    const place = () => {
      const wr = wrap.getBoundingClientRect(), br = btn.getBoundingClientRect();
      const pw = Math.min(290, wr.width - 8);
      pop.style.width = pw + "px";
      const left = Math.max(0, Math.min(br.left - wr.left + br.width / 2 - pw + 24, wr.width - pw));
      pop.style.left = left + "px"; pop.style.top = br.bottom - wr.top + 8 + "px";
    };
    const open = () => { pop.hidden = false; btn.setAttribute("aria-expanded", "true"); place(); };
    const close = () => { if (pinned !== pop) { pop.hidden = true; btn.setAttribute("aria-expanded", "false"); } };
    btn.addEventListener("mouseenter", open); btn.addEventListener("mouseleave", close);
    btn.addEventListener("focus", open); btn.addEventListener("blur", () => { pinned = null; close(); });
    btn.addEventListener("click", () => { if (pinned === pop) { pinned = null; close(); } else { pinned = pop; open(); } });
    btn.addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = null; close(); } });
  }
  const hidePop = (p) => { p.hidden = true; const b = host.querySelector(`[aria-controls="${p.id}"]`); if (b) b.setAttribute("aria-expanded", "false"); if (pinned === p) pinned = null; };
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".sx-info, .sx-pop")) wrap.querySelectorAll(".sx-pop").forEach(hidePop);
    if (e.pointerType !== "mouse" && !e.target.closest("#sx")) clear();
  });

  // ---------------------------------------------------------------- highlight + readout
  function highlight(h) {
    on.forEach((el) => el.classList.remove("sx-on")); on = [];
    const { svg, cells, rightBars, colBox, rowBox, cursor, xLab, yLab, bVal } = R;
    [colBox, rowBox, cursor, xLab, yLab, bVal].forEach((e) => e.setAttribute("visibility", "hidden"));
    R.xTicks.concat(R.yTicks).forEach((e) => e.removeAttribute("visibility"));
    if (!h || h.all) { svg.classList.remove("sx-dim"); rightBars.forEach((b) => b.classList.remove("sx-hot")); return; }
    const cols = h.cols || [], rows = h.rows || [], extra = h.cells || [];
    const mark = (t, b) => { const el = cells[t][b]; el.classList.add("sx-on"); on.push(el); };
    cols.forEach((t) => { for (let b = 0; b < m.B; b++) mark(t, b); });
    rows.forEach((b) => { for (let t = 0; t < m.T; t++) mark(t, b); });
    extra.forEach(([t, b]) => mark(t, b));
    svg.classList.add("sx-dim");
    rightBars.forEach((el, b) => el.classList.toggle("sx-hot", rows.includes(b)));
    const { cw, ch, gw, gh } = R, B = m.B;
    if (cols.length === 1) {
      const t = cols[0];
      colBox.setAttribute("x", t * cw - 0.5); colBox.setAttribute("width", cw + 1); colBox.removeAttribute("visibility");
      R.xLabT.textContent = t + 1; R.xLabT.setAttribute("x", (t + 0.5) * cw); R.xLabT.setAttribute("y", gh + 14);
      const w = String(t + 1).length * 7 + 8; R.xLabBg.setAttribute("x", (t + 0.5) * cw - w / 2); R.xLabBg.setAttribute("y", gh + 2); R.xLabBg.setAttribute("width", w);
      xLab.removeAttribute("visibility");
      R.xTicks.forEach((e) => { if (Math.abs(+e.getAttribute("x") - (t + 0.5) * cw) < w + 4) e.setAttribute("visibility", "hidden"); });
    }
    if (rows.length === 1) {
      const b = rows[0], y = (B - 1 - b) * ch;
      rowBox.setAttribute("y", y - 0.5); rowBox.setAttribute("height", ch + 1); rowBox.removeAttribute("visibility");
      if (m.ad) {
        const v = m.ad.W[b];
        bVal.setAttribute("x", gw + 8 + (v / R.wMax) * R.rw + 4); bVal.setAttribute("y", y + ch / 2 + 3.8); bVal.textContent = pc(v); bVal.removeAttribute("visibility");
      }
      R.yLabT.textContent = b + 1; R.yLabT.setAttribute("x", -6); R.yLabT.setAttribute("y", y + ch / 2 + 3.8);
      const w = String(b + 1).length * 7 + 8; R.yLabBg.setAttribute("x", -4 - w); R.yLabBg.setAttribute("y", y + ch / 2 - 8); R.yLabBg.setAttribute("width", w + 2);
      yLab.removeAttribute("visibility");
      R.yTicks.forEach((e) => { if (Math.abs(+e.getAttribute("y") - (y + ch / 2 + 3.8)) < 13) e.setAttribute("visibility", "hidden"); });
    }
    if (h.cur) { const [t, b] = h.cur; cursor.setAttribute("x", t * cw); cursor.setAttribute("y", (B - 1 - b) * ch); cursor.removeAttribute("visibility"); }
  }
  function show(h, cx, cy) {
    const { T, B, M, stepX, blockSteps, spans, ad } = m;
    let html, line;
    if (h.t != null) {
      const { t, b } = h, r = M[t][b];
      const sp = spans[t].find((g) => b >= g.a && b <= g.b);
      highlight({ cols: [t], rows: [b], cur: [t, b] });
      const runs = r > 1 ? `Runs <b>×${r}</b>: ${plural(r - 1, "extra call")}${sp && sp.a !== sp.b ? `, in the looped span ${rng(sp.a + 1, sp.b + 1)}` : ""}` : `Runs once (single pass): no extra calls`;
      html = `<span class="sx-tt-h">${A(`Denoising step <b>${t + 1}</b> of ${T}, block <b>${b + 1}</b> of ${B}`)}</span>` +
        `<span class="sx-tt-g">${A(runs)}</span>` +
        (ad ? `<span class="sx-tt-v">${A(`Adapter effect: removing this block’s adapter changes its output here by <b>${pc(ad.d[t][b])}</b>`)}</span>` +
          `<span class="sx-tt-v">${A(`Block ${b + 1}’s weights changed by ${pc(ad.W[b])}`)}</span>` : "") +
        `<span class="sx-tt-s">${A(`Step ${t + 1}: ${B} + ${stepX[t]} = ${B + stepX[t]} block calls`)}</span>`;
      line = `Step ${t + 1} of ${T}, block ${b + 1} of ${B}: ${r > 1 ? `runs ×${r}, ${plural(r - 1, "extra call")}` : "runs once"}.` +
        (ad ? ` Without its adapter the block’s output here changes by ${pc(ad.d[t][b])}; its weights changed by ${pc(ad.W[b])}.` : "");
    } else {
      const b = h.b, ss = blockSteps[b], row = ad.d.map((col) => col[b]);
      highlight({ rows: [b] });
      html = `<span class="sx-tt-h">${A(`Block <b>${b + 1}</b> of ${B}`)}</span>` +
        `<span class="sx-tt-v">${A(`Weights changed by <b>${pc(ad.W[b])}</b> (one adapter, shared by all ${T} steps)`)}</span>` +
        `<span class="sx-tt-v">${A(`Adapter effect on its output: ${pc(Math.min(...row))} to ${pc(Math.max(...row))} over the steps`)}</span>` +
        `<span class="sx-tt-g">${A(ss.length ? `Loops at ${ss.length === 1 ? "step" : "steps"} ${list(ss.map((t) => t + 1))}` : "Never loops: runs once at every step")}</span>`;
      line = `Block ${b + 1} of ${B}: weights changed by ${pc(ad.W[b])}; ${ss.length ? `loops at ${plural(ss.length, "step")} (${list(ss.map((t) => t + 1))})` : "never loops"}.`;
    }
    read.innerHTML = A(line);
    if (cx != null) tip.show(`<span class="sx-tt">${html}</span>`, cx, cy);
    else { const r = R.cursor.getBoundingClientRect(); tip.show(`<span class="sx-tt">${html}</span>`, r.right, r.bottom); }
  }
  function clear() {
    if (!R) return;
    if (document.activeElement === R.svg && kcur) { show(kcur); return; }
    highlight(null); tip.hide(); read.innerHTML = idle();
  }

  build();
  let lastW = wrap.clientWidth, rt = 0;
  new ResizeObserver(() => {
    const w = wrap.clientWidth;
    if (Math.abs(w - lastW) < 2) return;
    lastW = w; clearTimeout(rt); rt = setTimeout(() => { tip.hide(); draw(); }, 120);
  }).observe(wrap);
})();
