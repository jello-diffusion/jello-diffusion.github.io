// Teaser (r3-teaser): a narrated, video-like walk through PixelUMM + JELLO sampling the octopus prompt.
// Noise -> into the DiT -> 36 blocks light bottom to top (looped blocks twice) -> clean-image estimate -> update -> next step.
// Everything on screen is a pure function of the playhead time, so the progress bar can scrub to any moment.
(() => {
  "use strict";
  const { $, S, H, asset, full, adapted, RM, schedule, ranges, fmtR, openViewer, esc, SUPP, P, math } = JC;
  const host = $("#tz");
  if (!host) return;
  const TR = SUPP.trajectory, SCH = schedule("PixelUMM"), T = SCH.steps, NB = SCH.blocks, M = SCH.M;
  const X0 = (k) => TR.steps[k - 1].x0, XT = (k) => (k <= 0 ? TR.noise : TR.steps[k - 1].xt);
  const pk = (s) => adapted(s); // every narrated sentence and on-figure label is new wording: pink
  const times = (r) => (r === 2 ? "twice" : r === 3 ? "three times" : `${r} times`);
  const listAnd = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
  const rangesOf = (k) => ranges(M[k - 1]);
  const sig = (k) => rangesOf(k).map((g) => `${g.a}-${g.b}x${g.runs}`).join(",");
  const blocksText = (gs) => { const n = gs.reduce((s, g) => s + g.b - g.a + 1, 0); return `${n === 1 ? "block" : "blocks"} ${listAnd(gs.map(fmtR))}`; };
  // preload every frame of the trajectory so scrubbing never flashes
  [TR.noise, TR.jelloFinal, TR.noloopFinal, ...TR.steps.flatMap((s) => [s.x0, s.xt])].forEach((p) => { const i = new Image(); i.src = asset(p); });

  // ================================================================ narration (all pink)
  const firstLoops = rangesOf(1);
  const NAR = {
    noise: "Generation starts from pure random noise.",
    enter: "The noisy image goes into the DiT.",
    stack: "PixelUMM’s DiT is a stack of 36 transformer blocks.",
    adapter: "Every block carries a small adapter θ that JELLO trains alongside the loop schedule.",
    pass: "The blocks run one after another, from the bottom up.",
    loop: `Green blocks are looped: at this step the learned schedule runs each of them ${times(firstLoops[0].runs)}.`,
    loopRest: firstLoops.length > 1 ? `${blocksText(firstLoops.slice(1)).replace(/^b/, "B")} loop too.` : "",
    out: "Out comes the model’s estimate of the clean image.",
    update: "The sampler moves the noisy image a small step toward that estimate, so it is now slightly less noisy.",
    step2: "Step 2: the slightly less noisy image goes back in, and the pass repeats with a sharper estimate.",
    final: `After step ${T} the noise is gone: this is the final image.`,
    compare: "Next to it, PixelUMM from the same noise and prompt without loops or adapters.",
  };
  // fast steps 3..T: one sentence per run of steps that share a schedule, generated from the data
  const groups = [];
  for (let k = 3; k <= T; k++) { const g = groups.at(-1); if (g && g.sig === sig(k)) g.b = k; else groups.push({ a: k, b: k, sig: sig(k) }); }
  let sawChange = false;
  groups.forEach((g) => {
    const steps = g.a === g.b ? `Step ${g.a}` : `Steps ${g.a}–${g.b}`, gs = rangesOf(g.a);
    if (!gs.length) { g.text = `${steps}: no block loops, every block runs once${sawChange ? "" : "; the schedule changes from step to step"}.`; sawChange = true; }
    else {
      const rr = [...new Set(gs.map((x) => x.runs))];
      const only = gs.length === 1 && gs[0].a === gs[0].b ? "only " : "";
      g.text = rr.length === 1 ? `${steps}: ${only}${blocksText(gs)} ${gs.length === 1 && gs[0].a === gs[0].b ? "runs" : "run"} ${times(rr[0])}.`
        : `${steps}: ${gs.map((x) => `${blocksText([x])} ${times(x.runs)}`).join(", ")}.`;
    }
  });

  // ================================================================ timeline
  // scene: {ch, kind, k, dur, ...}; chapters for the progress bar
  const CH = ["Noise", "Into the DiT", "Forward pass", "Estimate and update", "Step 2", `Steps 3–${T}`, "Result"];
  const PROF = {
    narrated: { lead: 1.1, blk: 0.1, loopRun: 0.16, hold1: 1.9, hold2: 1.2, tail: 0.6 },
    medium: { lead: 0.25, blk: 0.035, loopRun: 0.075, tail: 0.25 },
    fast: { lead: 0.02, blk: 0.0085, loopRun: 0.02, tail: 0.04 },
  };
  function ticks(k, p) {
    const col = M[k - 1], list = [];
    let t = p.lead, first = -1;
    for (let b = 0; b < NB; b++) {
      const R = col[b];
      if (R > 1 && first < 0) first = b;
      for (let r = 0; r < R; r++) {
        let d = R > 1 ? p.loopRun : p.blk;
        if (b === first && p.hold1) d += r === 0 ? p.hold1 : p.hold2;
        list.push({ b, r, R, t0: t, d }); t += d;
      }
    }
    return { list, end: t, dur: t + p.tail, first };
  }
  const SC = [];
  const add = (ch, kind, dur, o = {}) => SC.push({ ch, kind, dur, ...o });
  add(0, "noise", 3.4);
  add(1, "enter", 2.8, { k: 1 });
  add(1, "stack", 3.0, { k: 1 });
  add(1, "adapter", 3.6, { k: 1 });
  { const tk = ticks(1, PROF.narrated); add(2, "pass", tk.dur, { k: 1, tk, mode: "narrated" }); }
  add(3, "out", 3.0, { k: 1, mode: "narrated" });
  add(3, "upd", 4.2, { k: 1, mode: "narrated" });
  add(4, "in", 0.9, { k: 2, mode: "medium" });
  { const tk = ticks(2, PROF.medium); add(4, "pass", tk.dur, { k: 2, tk, mode: "medium" }); }
  add(4, "out", 0.9, { k: 2, mode: "medium" });
  add(4, "upd", 1.1, { k: 2, mode: "medium" });
  for (let k = 3; k <= T; k++) {
    const g = groups.find((x) => k >= x.a && k <= x.b);
    if (k === g.a) add(5, "hold", g.b - g.a < 2 ? 1.3 : 0.8, { k, g, mode: "fast" });
    add(5, "in", 0.08, { k, g, mode: "fast" });
    const tk = ticks(k, PROF.fast); add(5, "pass", tk.dur, { k, g, tk, mode: "fast" });
    add(5, "out", 0.11, { k, g, mode: "fast" });
    add(5, "upd", 0.13, { k, g, mode: "fast" });
  }
  add(6, "final", 2.6, { k: T });
  add(6, "compare", 5.2, { k: T });
  let acc = 0;
  SC.forEach((s) => { s.t0 = acc; acc += s.dur; });
  const TOTAL = acc;
  const chStart = CH.map((_, i) => SC.find((s) => s.ch === i).t0);
  const chEnd = CH.map((_, i) => (i + 1 < CH.length ? chStart[i + 1] : TOTAL));

  // ================================================================ geometry (wide: stack right of the image; narrow: stack under it)
  function geom(narrow) {
    if (!narrow) { // column layout, drawn for a 536–640 px container: image top left, tile under it, stack on the right
      const W = 640, H = 532, top = 34, pitch = 12.4, ch = pitch - 2.6, cx = 486, cw = 70, bot = top + NB * pitch;
      const cell = (b) => ({ x: cx, y: top + (NB - 1 - b) * pitch + 1.3, w: cw, h: ch });
      const yc = (b) => cell(b).y + ch / 2;
      return {
        narrow, W, H, big: { x: 0, y: top, w: 300, h: 300 }, tile: { x: 210, y: 384, w: 90, h: 90 }, cell,
        theta: (b) => ({ x: cx + cw + 5, y: cell(b).y, w: 22, h: ch }),
        times: (b) => ({ x: cx - 5, y: yc(b) + 4.2 }),
        dot: (b, i) => ({ x: cx + cw - 6 - i * 7, y: yc(b) }),
        num: [0, 11, 23, 35],
        pIn: `M300,429 H326 Q336,429 336,439 V${(yc(0) - 10).toFixed(1)} Q336,${yc(0).toFixed(1)} 346,${yc(0).toFixed(1)} H${cx - 5}`,
        pOut: `M${cx - 4},${yc(NB - 1).toFixed(1)} H306`,
        pUpd: "M255,337 V378",
        bracket: `M${cx},${top - 5} V${top - 9} H${cx + cw + 27} V${top - 5}`,
        lab: {
          chip: { x: 10, y: top + 10, a: "tl" }, tile: { x: 200, y: 429, a: "r" },
          blocks: { x: cx + (cw + 27) / 2, y: top - 13, a: "b" }, adapter: { x: cx + cw + 27, y: bot + 12, a: "tr" },
          adapterLead: `M${cx + cw + 16},${bot + 1} V${bot + 10}`,
          loop: (b) => ({ x: cx - 26, y: yc(b), a: "r" }),
        },
        cmp: [{ x: 0, y: 96, w: 312, h: 312 }, { x: 328, y: 96, w: 312, h: 312 }], cmpLab: 418,
      };
    }
    const W = 400, H = 600, x0 = 118, x1 = 398, pitch = (x1 - x0) / NB, cw = pitch - 1.7, cy = 488, chh = 52;
    const cell = (b) => ({ x: x0 + b * pitch + 0.85, y: cy, w: cw, h: chh });
    return {
      narrow, W, H, big: { x: 0, y: 0, w: 400, h: 400 }, tile: { x: 0, y: 470, w: 92, h: 92 }, cell,
      theta: (b) => ({ x: cell(b).x, y: cy + chh + 5, w: cw, h: 13 }),
      dot: (b, i) => ({ x: cell(b).x + cw / 2, y: cy + chh - 7 - i * 8 }),
      num: [],
      pIn: "M92,516 H113",
      pOut: `M${(cell(NB - 1).x + cw / 2).toFixed(1)},482 V409`,
      pUpd: "M46,403 V463",
      bracket: `M${x0},450 V444 H${x1} V450`,
      lab: {
        chip: { x: 10, y: 10, a: "tl" }, tile: { x: 56, y: 433, a: "l" },
        blocks: { x: 386, y: 432, a: "r" }, adapter: { x: 118, y: 566, a: "tl" }, adapterLead: "",
        loop: (b) => { const c = cell(b), x = c.x + cw / 2; return { x, y: 568, a: x < 170 ? "tl" : x > 330 ? "tr" : "t" }; },
      },
      cmp: [{ x: 0, y: 170, w: 195, h: 195 }, { x: 205, y: 170, w: 195, h: 195 }], cmpLab: 377,
    };
  }

  // ================================================================ DOM
  host.innerHTML = `
    <div class="tz-root">
      <div class="tz-stage" data-feedback-item="Teaser: narrated forward pass (figure)">
        <svg class="tz-svg" role="group" aria-label="PixelUMM with JELLO generating an image: noise goes through a stack of 36 transformer blocks, some of which run twice, and comes out as an estimate of the clean image, step after step."></svg>
        <div class="tz-labs" aria-hidden="true"></div>
      </div>
      <p class="tz-sub" data-feedback-item="Teaser: subtitles"></p>
      <div class="tz-ctl" data-feedback-item="Teaser: video controls"></div>
    </div>`;
  const stage = $(".tz-stage", host), svg = $(".tz-svg", host), labs = $(".tz-labs", host), subEl = $(".tz-sub", host), ctl = $(".tz-ctl", host);

  let G = null, E = {}; // geometry, element refs
  const R4 = (r) => ({ x: r.x, y: r.y, width: r.w, height: r.h });
  function build(narrow) {
    G = geom(narrow);
    host.classList.toggle("tz-narrow", narrow);
    stage.style.aspectRatio = `${G.W} / ${G.H}`;
    svg.setAttribute("viewBox", `0 0 ${G.W} ${G.H}`);
    svg.innerHTML = `<defs>
        <clipPath id="tz-cb"><rect class="tz-cbr" rx="6"/></clipPath><clipPath id="tz-cn"><rect class="tz-cnr" rx="6"/></clipPath>
        <clipPath id="tz-ct"><rect ${Object.entries(R4(G.tile)).map(([k, v]) => `${k}="${v}"`).join(" ")} rx="4"/></clipPath>
        <marker id="tz-ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="tz-ahp"/></marker>
        <marker id="tz-ahh" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="tz-ahp hot"/></marker>
      </defs>`;
    const gDia = (E.dia = S("g", { class: "tz-dia" }, svg)); // everything that fades out for the comparison
    const arrow = (d) => {
      const base = S("path", { class: "tz-arr", d, "marker-end": "url(#tz-ah)" }, gDia);
      const live = S("path", { class: "tz-arr live", d }, gDia);
      const L = live.getTotalLength();
      live.style.strokeDasharray = `${L} ${L}`;
      return { base, live, L, dot: S("circle", { class: "tz-adot", r: G.narrow ? 4.5 : 5.5 }, gDia) };
    };
    E.aIn = arrow(G.pIn); E.aOut = arrow(G.pOut); E.aUpd = arrow(G.pUpd);
    E.bracket = S("path", { class: "tz-bracket", d: G.bracket }, gDia);
    E.adLead = G.lab.adapterLead ? S("path", { class: "tz-lead", d: G.lab.adapterLead }, gDia) : null;
    // tile (the noisy image that goes in)
    E.gTile = S("g", { class: "tz-tile" }, gDia);
    S("rect", { ...R4(G.tile), rx: 4, class: "tz-ph" }, E.gTile);
    const gt = S("g", { "clip-path": "url(#tz-ct)" }, E.gTile);
    E.tA = S("image", { ...R4(G.tile), preserveAspectRatio: "xMidYMid slice" }, gt);
    E.tB = S("image", { ...R4(G.tile), preserveAspectRatio: "xMidYMid slice" }, gt);
    S("rect", { ...R4(G.tile), rx: 4, class: "tz-frame" }, E.gTile);
    // blocks
    E.gStack = S("g", { class: "tz-stack" }, gDia);
    E.rows = Array.from({ length: NB }, (_, b) => {
      const g = S("g", { class: "tz-b" }, E.gStack), c = G.cell(b), th = G.theta(b);
      const cell = S("rect", { ...R4(c), rx: G.narrow ? 1.2 : 2, class: "tz-cell" }, g);
      S("rect", { ...R4(th), rx: G.narrow ? 1.2 : 2, class: "tz-th" }, g);
      if (!G.narrow) { const t = S("text", { x: th.x + th.w / 2, y: th.y + th.h / 2 + 3.6, class: "tz-tht", "text-anchor": "middle" }, g); t.textContent = "θ"; }
      const tm = G.times ? S("text", { ...G.times(b), class: "tz-times", "text-anchor": "end" }, g) : null;
      const dots = [0, 1].map((i) => S("circle", { cx: G.dot(b, i).x, cy: G.dot(b, i).y, r: G.narrow ? 1.7 : 2.3, class: "tz-pd" }, g));
      if (G.num.includes(b)) { const n = S("text", { x: c.x + 6, y: c.y + c.h / 2 + 3.4, class: "tz-num" }, g); n.textContent = b + 1; }
      return { g, cell, tm, dots, st: -1, hit: -1, loop: null };
    });
    if (G.narrow) { // one θ glyph for the adapter row, ×N above each looped range
      const t = S("text", { x: 110, y: G.theta(0).y + 10.5, class: "tz-tht on", "text-anchor": "end" }, E.gStack); t.textContent = "θ";
      E.gRanges = S("g", { class: "tz-rng" }, E.gStack);
    }
    // the big image (estimate) and the no-loop image for the comparison
    E.gBig = S("g", { class: "tz-big" }, svg);
    E.bigPh = S("rect", { rx: 6, class: "tz-ph" }, E.gBig);
    const gb = S("g", { "clip-path": "url(#tz-cb)" }, E.gBig);
    E.bA = S("image", { preserveAspectRatio: "xMidYMid slice" }, gb);
    E.bB = S("image", { preserveAspectRatio: "xMidYMid slice" }, gb);
    E.cbr = $(".tz-cbr", svg);
    E.gNo = S("g", { class: "tz-no" }, svg);
    const gn = S("g", { "clip-path": "url(#tz-cn)" }, E.gNo);
    E.nImg = S("image", { preserveAspectRatio: "xMidYMid slice" }, gn);
    E.cnr = $(".tz-cnr", svg);
    E.fly = S("image", { class: "tz-fly", preserveAspectRatio: "xMidYMid slice" }, svg);
    E.hit = S("rect", { class: "tz-hit", rx: 6, tabindex: 0, role: "button", "aria-label": "Open the current image at full resolution" }, svg);
    E.hit.addEventListener("click", openHere);
    E.hit.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openHere(); } });
    // HTML labels (pink marks stay crisp at any figure size)
    labs.innerHTML = "";
    E.L = {};
    for (const id of ["chip", "tile", "blocks", "adapter", "loop", "cmpL", "cmpR"]) E.L[id] = H("div", { class: `tz-lbl tz-l-${id}` }, "", labs);
    E.L.blocks.innerHTML = pk("36 transformer blocks");
    E.L.adapter.innerHTML = pk("adapter θ on every block, trained by JELLO");
    E.L.cmpL.innerHTML = `<span class="tz-ours">JELLO</span>`;
    E.L.cmpR.innerHTML = "No loop";
    place(E.L.blocks, G.lab.blocks); place(E.L.adapter, G.lab.adapter); place(E.L.tile, G.lab.tile); place(E.L.chip, G.lab.chip);
    prev = {};
  }
  function place(el, p) {
    el.style.left = (p.x / G.W) * 100 + "%"; el.style.top = (p.y / G.H) * 100 + "%";
    el.dataset.a = p.a;
  }
  const lerp = (a, b, u) => a + (b - a) * u;
  const lerpR = (r, s, u) => ({ x: lerp(r.x, s.x, u), y: lerp(r.y, s.y, u), w: lerp(r.w, s.w, u), h: lerp(r.h, s.h, u) });
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
  const clamp01 = (u) => Math.max(0, Math.min(1, u));
  const ramp = (u, a, b) => clamp01((u - a) / (b - a)); // 0 before a, 1 after b

  // ================================================================ frames
  // A frame describes the whole picture at one moment; apply() writes only what changed.
  function baseFrame(k) {
    return {
      k, ch: 0, big: [TR.noise, null, 0], bigOp: 1, fly: null, tile: null, col: Math.max(1, k),
      blk: new Array(NB).fill(0), hits: new Array(NB).fill(0),
      arr: { in: [1, 0], out: [1, 0], upd: [1, 0] }, lab: {}, sub: "", theta: 0, stackOp: 1, cmp: 0, bracket: 0,
    };
  }
  const prevBig = (k) => (k <= 1 ? TR.noise : X0(k - 1));
  function passState(f, tk, s) {
    const list = tk.list;
    if (s < (list[0] ? list[0].t0 : 0)) return null;
    let cur = null;
    for (const x of list) { if (s >= x.t0 && s < x.t0 + x.d) { cur = x; break; } }
    for (let b = 0; b < NB; b++) {
      const R = M[f.k - 1][b];
      if (!cur) { f.blk[b] = 1; f.hits[b] = R > 1 ? R : 0; continue; }
      if (b < cur.b) { f.blk[b] = 1; f.hits[b] = R > 1 ? R : 0; }
      else if (b === cur.b) { f.blk[b] = cur.r > 0 ? 3 : 2; f.hits[b] = R > 1 ? cur.r + 1 : 0; }
    }
    return cur;
  }
  function frameAt(t) {
    let i = SC.findIndex((s) => t < s.t0 + s.dur);
    if (i < 0) i = SC.length - 1;
    const sc = SC[i], s = Math.min(sc.dur, Math.max(0, t - sc.t0)), u = s / sc.dur, k = sc.k || 0;
    const f = baseFrame(k);
    f.ch = sc.ch;
    const narr = sc.mode === "narrated", med = sc.mode === "medium", fast = sc.mode === "fast";
    const chip = (text, op = 1) => (f.lab.chip = { text, op });
    switch (sc.kind) {
      case "noise": {
        f.stackOp = 0.35; f.arr = { in: [0, 0], out: [0, 0], upd: [0, 0] };
        chip("random noise", ramp(u, 0.12, 0.3)); f.sub = NAR.noise; f.col = 1;
        break;
      }
      case "enter": case "stack": case "adapter": {
        const v = sc.kind === "enter" ? ease(ramp(u, 0.05, 0.5)) : 1;
        f.stackOp = sc.kind === "enter" ? lerp(0.35, 1, ramp(u, 0, 0.5)) : 1;
        f.bigOp = lerp(1, 0.28, v);
        f.fly = v < 1 ? { src: TR.noise, r: lerpR(G.big, G.tile, v) } : null;
        f.tile = v >= 1 ? [TR.noise, null, 0] : null;
        const pin = sc.kind === "enter" ? ramp(u, 0.55, 0.95) : 1;
        f.arr = { in: [pin, sc.kind === "enter" && pin > 0 && pin < 1 ? 1 : 0], out: [0, 0], upd: [0, 0] };
        if (sc.kind === "enter") chip("random noise", 1 - ramp(u, 0.0, 0.2));
        if (v >= 1) f.lab.tile = { text: "random noise", op: sc.kind === "enter" ? ramp(u, 0.55, 0.7) : 1 };
        if (sc.kind !== "enter") { f.lab.blocks = { op: sc.kind === "stack" ? ramp(u, 0.05, 0.2) : 1 }; f.bracket = f.lab.blocks.op; }
        if (sc.kind === "adapter") { f.lab.adapter = { op: ramp(u, 0.05, 0.2) }; f.theta = 0.5 + 0.5 * Math.sin(Math.min(1, u / 0.6) * Math.PI * 3 - Math.PI / 2); }
        f.sub = NAR[sc.kind];
        break;
      }
      case "hold": case "in": {
        f.big = [prevBig(k), null, 0]; f.bigOp = k === 1 ? 0.28 : 1;
        f.tile = [XT(k - 1), null, 0];
        f.arr = { in: [sc.kind === "in" ? u : 0, sc.kind === "in" ? 1 : 0], out: [0, 0], upd: [0, 0] };
        if (med) { f.sub = NAR.step2; chip("estimate of the clean image"); f.lab.tile = { text: "slightly less noisy", op: 1 - ramp(u, 0.5, 1) }; }
        if (fast) f.sub = sc.g.text;
        break;
      }
      case "pass": {
        f.big = [prevBig(k), null, 0]; f.bigOp = k === 1 ? 0.28 : 1;
        f.tile = [XT(k - 1), null, 0];
        f.arr = { in: [1, 0], out: [0, 0], upd: [0, 0] };
        const cur = passState(f, sc.tk, s);
        if (narr) {
          const fade = 1 - ramp(s, 0, 0.5);
          f.lab.blocks = { op: fade }; f.lab.adapter = { op: fade }; f.bracket = fade;
          f.lab.tile = { text: "random noise", op: fade };
          const firstRange = firstLoops[0];
          const inFirst = cur && cur.b >= firstRange.a && cur.b <= firstRange.b;
          const pastFirst = !cur ? s >= sc.tk.end : cur.b > firstRange.b;
          f.sub = pastFirst && NAR.loopRest ? NAR.loopRest : inFirst || pastFirst ? NAR.loop : NAR.pass;
          if (cur && cur.R > 1) {
            const text = cur.b === sc.tk.first ? (cur.r === 0 ? `block ${cur.b + 1} runs ${times(cur.R)} at this step` : `block ${cur.b + 1} runs a second time`) : `block ${cur.b + 1}: run ${cur.r + 1} of ${cur.R}`;
            f.lab.loop = { text, b: cur.b, op: 1 };
          }
        } else if (med) {
          f.sub = NAR.step2; chip("estimate of the clean image");
          if (cur && cur.R > 1) f.lab.loop = { text: `runs ${times(cur.R)}`, b: cur.b, op: 1 };
        } else f.sub = sc.g.text;
        break;
      }
      case "out": case "upd": {
        passState(f, { list: [] }, 1);
        const isOut = sc.kind === "out";
        const fadeAt = narr ? [0.45, 0.85] : [0.3, 1];
        f.big = isOut ? [prevBig(k), X0(k), ease(ramp(u, ...fadeAt))] : [X0(k), null, 0];
        f.bigOp = isOut && k === 1 ? lerp(0.28, 1, ramp(u, ...fadeAt)) : 1;
        f.tile = isOut ? [XT(k - 1), null, 0] : [XT(k - 1), XT(k), ease(ramp(u, ...fadeAt))];
        f.arr = { in: [1, 0], out: [isOut ? (narr ? ramp(u, 0, 0.45) : ramp(u, 0, 0.6)) : 1, isOut ? 1 : 0], upd: [isOut ? 0 : narr ? ramp(u, 0, 0.4) : ramp(u, 0, 0.6), isOut ? 0 : 1] };
        if (narr) {
          chip("estimate of the clean image", isOut ? ramp(u, 0.55, 0.75) : 1);
          f.sub = isOut ? NAR.out : NAR.update;
          if (!isOut) f.lab.tile = { text: "slightly less noisy", op: ramp(u, 0.45, 0.65) };
        } else if (med) { f.sub = NAR.step2; chip("estimate of the clean image"); }
        else f.sub = sc.g.text;
        break;
      }
      case "final": case "compare": {
        passState(f, { list: [] }, 1);
        const isF = sc.kind === "final";
        f.big = isF ? [X0(T), TR.jelloFinal, ease(ramp(u, 0, 0.4))] : [TR.jelloFinal, null, 0];
        f.tile = [XT(T), null, 0];
        f.arr = { in: [1, 0], out: [1, 0], upd: [1, 0] };
        f.cmp = isF ? 0 : ease(ramp(u, 0, 0.3));
        chip("final image", isF ? ramp(u, 0.1, 0.3) : 1 - ramp(u, 0, 0.15));
        f.sub = isF ? NAR.final : NAR.compare;
        if (!isF) { f.lab.cmpL = { op: ramp(u, 0.25, 0.4) }; f.lab.cmpR = { op: ramp(u, 0.25, 0.4) }; }
        break;
      }
    }
    return f;
  }
  // reduced motion: one still per step (0 = noise, T+1 = result), every label visible
  function stillFrame(k) {
    if (k === 0) { const f = frameAt(chStart[0] + 2); f.stackOp = 1; f.sub = NAR.noise; return f; }
    if (k > T) { const f = frameAt(TOTAL); f.ch = 6; f.sub = `${NAR.final} ${NAR.compare}`; return f; }
    const f = baseFrame(k);
    f.ch = k === 1 ? 2 : k === 2 ? 4 : 5;
    f.big = [X0(k), null, 0]; f.tile = [XT(k - 1), null, 0];
    const gs = rangesOf(k);
    f.lab = { chip: { text: "estimate of the clean image", op: 1 }, tile: { text: k === 1 ? "random noise" : "noisy image", op: 1 }, blocks: { op: 1 }, adapter: { op: G.narrow ? 0 : 1 } };
    f.bracket = f.lab.blocks.op;
    if (gs.length) { f.lab.loop = { text: `${blocksText(gs.slice(0, 1))} ${gs[0].a === gs[0].b ? "runs" : "run"} ${times(gs[0].runs)} at this step`, b: gs[0].a, op: 1 }; }
    for (let b = 0; b < NB; b++) f.hits[b] = M[k - 1][b] > 1 ? M[k - 1][b] : 0;
    const g = groups.find((x) => k >= x.a && k <= x.b);
    f.sub = k === 1 ? "Step 1: the noisy image (small) goes into the 36 blocks at the bottom, the green blocks run twice, and out comes the model’s estimate of the clean image (large)."
      : k === 2 ? NAR.step2 : g.text;
    return f;
  }

  // ================================================================ apply a frame
  let prev = {};
  const setA = (el, k, v) => { if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v); };
  const setHref = (el, p) => { const h = p ? asset(p) : ""; if (el._h !== h) { el._h = h; if (h) el.setAttribute("href", h); else el.removeAttribute("href"); } };
  const setR = (el, r) => { setA(el, "x", r.x.toFixed(2)); setA(el, "y", r.y.toFixed(2)); setA(el, "width", r.w.toFixed(2)); setA(el, "height", r.h.toFixed(2)); };
  const op = (el, v) => { const s = (+v).toFixed(3); if (el._o !== s) { el._o = s; el.style.opacity = s; } };
  function arrow(a, [p, hot]) {
    a.live.style.strokeDashoffset = (a.L * (1 - p)).toFixed(1);
    op(a.live, hot && p > 0 ? 1 : 0);
    if (hot && p > 0 && p < 1) { const q = a.live.getPointAtLength(a.L * p); setA(a.dot, "cx", q.x.toFixed(1)); setA(a.dot, "cy", q.y.toFixed(1)); op(a.dot, 1); } else op(a.dot, 0);
  }
  function apply(f) {
    // layout morph for the comparison
    const bigR = lerpR(G.big, G.cmp[0], f.cmp);
    [E.bigPh, E.bA, E.bB, E.cbr, E.hit].forEach((el) => setR(el, bigR));
    setR(E.nImg, G.cmp[1]); setR(E.cnr, G.cmp[1]);
    setHref(E.nImg, TR.noloopFinal); op(E.gNo, f.cmp);
    E.gNo.style.transform = `translateX(${((1 - f.cmp) * 24).toFixed(1)}px)`;
    op(E.dia, 1 - f.cmp);
    // images
    setHref(E.bA, f.big[0]); setHref(E.bB, f.big[1]);
    op(E.bA, f.bigOp); op(E.bB, f.big[1] ? f.big[2] : 0);
    if (f.fly) { setHref(E.fly, f.fly.src); setR(E.fly, f.fly.r); op(E.fly, 1); } else op(E.fly, 0);
    op(E.gTile, f.tile ? 1 : 0);
    if (f.tile) { setHref(E.tA, f.tile[0]); setHref(E.tB, f.tile[1]); op(E.tB, f.tile[1] ? f.tile[2] : 0); }
    // stack
    op(E.gStack, f.stackOp);
    const col = M[f.col - 1];
    if (prev.col !== f.col) {
      E.rows.forEach((row, b) => {
        const R = col[b];
        row.g.classList.toggle("loop", R > 1);
        if (row.tm) row.tm.textContent = R > 1 ? `×${R}` : "";
        row.dots.forEach((d, i) => d.classList.toggle("show", R > 1 && i < R));
      });
      if (E.gRanges) {
        E.gRanges.innerHTML = "";
        rangesOf(f.col).forEach((g) => {
          const a = G.cell(g.a), z = G.cell(g.b), y = a.y - 4;
          S("path", { d: `M${a.x},${y} H${z.x + z.w}`, class: "tz-rl" }, E.gRanges);
          const t = S("text", { x: (a.x + z.x + z.w) / 2, y: y - 4, class: "tz-times", "text-anchor": "middle" }, E.gRanges); t.textContent = `×${g.runs}`;
        });
      }
      prev.col = f.col;
    }
    E.rows.forEach((row, b) => {
      const st = f.blk[b];
      if (row.st !== st) { row.st = st; row.g.classList.toggle("done", st === 1); row.g.classList.toggle("on", st >= 2); row.g.classList.toggle("again", st === 3); }
      const h = f.hits[b];
      if (row.hit !== h) { row.hit = h; row.dots.forEach((d, i) => d.classList.toggle("hit", i < h)); }
    });
    E.gStack.style.setProperty("--th", f.theta.toFixed(3));
    op(E.bracket, f.bracket); if (E.adLead) op(E.adLead, f.lab.adapter ? f.lab.adapter.op : 0);
    arrow(E.aIn, f.arr.in); arrow(E.aOut, f.arr.out); arrow(E.aUpd, f.arr.upd);
    [E.aIn, E.aOut, E.aUpd].forEach((a) => op(a.base, f.stackOp > 0.5 ? 1 : f.stackOp));
    // labels
    for (const id in E.L) {
      const l = f.lab[id], el = E.L[id];
      op(el, l ? l.op : 0);
      if (!l) continue;
      if (l.text != null && el._t !== l.text) { el._t = l.text; el.innerHTML = pk(l.text); }
      if (id === "loop" && el._b !== l.b) { el._b = l.b; place(el, G.lab.loop(l.b)); }
    }
    place(E.L.cmpL, { x: G.cmp[0].x + G.cmp[0].w / 2, y: G.cmpLab, a: "t" });
    place(E.L.cmpR, { x: G.cmp[1].x + G.cmp[1].w / 2, y: G.cmpLab, a: "t" });
    // subtitle, step label, progress
    if (subEl._s !== f.sub) { subEl._s = f.sub; subEl.innerHTML = f.sub ? pk(f.sub) : "&nbsp;"; }
    const kk = f.cmp > 0 || f.ch === 6 ? T : f.k;
    if (stepEl._k !== kk) { stepEl._k = kk; stepEl.innerHTML = `<i>t</i> = ${kk} / ${T}`; }
    if (chapEl._c !== f.ch) { chapEl._c = f.ch; chapEl.textContent = CH[f.ch]; }
    cur = f;
  }
  let cur = null;

  // ================================================================ controls
  const ICON = {
    play: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.6v10.8L13.2 8z"/></svg>`,
    pause: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.8 2.5h3v11h-3z M9.2 2.5h3v11h-3z"/></svg>`,
    replay: `<svg viewBox="0 0 16 16" aria-hidden="true"><path class="st" d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5"/><path d="M2.6 2.2v3.6h3.6z"/></svg>`,
  };
  let stepEl, chapEl;
  if (RM) {
    ctl.innerHTML = `
      <label class="tz-rm"><span class="sr">Denoising step</span>
        <input type="range" class="tz-range" min="0" max="${T + 1}" value="1" step="1">
      </label>
      <div class="tz-meta"><span class="tz-chap"></span><span class="tz-step num"></span></div>`;
  } else {
    ctl.innerHTML = `
      <div class="tz-row">
        <button type="button" class="tz-btn tz-play" aria-label="Play">${ICON.play}</button>
        <div class="tz-prog" role="slider" tabindex="0" aria-label="Playback position" aria-valuemin="0" aria-valuemax="${Math.round(TOTAL)}">
          ${CH.map((c, i) => `<span class="tz-seg" style="flex-grow:${(chEnd[i] - chStart[i]).toFixed(2)}"><i></i></span>`).join("")}
          <span class="tz-knob"></span><span class="tz-tip" hidden></span>
        </div>
        <button type="button" class="tz-btn tz-replay" aria-label="Replay from the start">${ICON.replay}</button>
      </div>
      <div class="tz-meta"><span class="tz-chap"></span><span class="tz-step num"></span></div>`;
  }
  stepEl = $(".tz-step", ctl); chapEl = $(".tz-chap", ctl);

  // ---------------------------------------------------------------- playback
  let t = 0, playing = false, raf = 0, last = 0, resume = false, started = false;
  const playBtn = $(".tz-play", ctl), prog = $(".tz-prog", ctl);
  const segs = prog ? [...prog.querySelectorAll(".tz-seg i")] : [], knob = prog && $(".tz-knob", prog), tipEl = prog && $(".tz-tip", prog);
  function paintProg() {
    if (!prog) return;
    CH.forEach((_, i) => { segs[i].style.width = clamp01((t - chStart[i]) / (chEnd[i] - chStart[i])) * 100 + "%"; });
    // the knob sits on the segment it belongs to (segments are separated by gaps)
    const f = CH.findIndex((_, j) => t < chEnd[j]), i = f < 0 ? CH.length - 1 : f;
    const seg = segs[i].parentNode, r = seg.offsetLeft + seg.offsetWidth * clamp01((t - chStart[i]) / (chEnd[i] - chStart[i]));
    knob.style.left = r + "px";
    prog.setAttribute("aria-valuenow", Math.round(t));
    prog.setAttribute("aria-valuetext", `${CH[cur ? cur.ch : 0]}, step ${cur ? (cur.ch === 6 ? T : cur.k) : 0} of ${T}`);
  }
  function seek(nt) { t = Math.max(0, Math.min(TOTAL, nt)); apply(frameAt(t)); paintProg(); }
  function setPlaying(p) {
    if (p && t >= TOTAL - 0.01) t = 0;
    playing = p;
    playBtn.innerHTML = p ? ICON.pause : t >= TOTAL - 0.01 ? ICON.replay : ICON.play;
    playBtn.setAttribute("aria-label", p ? "Pause" : t >= TOTAL - 0.01 ? "Replay" : "Play");
    host.classList.toggle("tz-playing", p);
    cancelAnimationFrame(raf);
    if (p) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    t += dt;
    if (t >= TOTAL) { seek(TOTAL); setPlaying(false); return; }
    seek(t);
    raf = requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- the large image opens the viewer
  function openHere() {
    const f = cur || frameAt(t), info = `<p class="vw-prompt">“${esc(TR.prompt)}” <span class="vw-seed">seed ${TR.seed}</span></p>`;
    if (f.cmp > 0.5 || f.ch === 6) {
      openViewer([{ title: "PixelUMM, final image", imgs: [{ src: TR.noloopFinal, full: full(TR.noloopFinal), label: "No loop" }, { src: TR.jelloFinal, full: full(TR.jelloFinal), label: "JELLO", ours: true }], info }]);
      return;
    }
    if (playing) { setPlaying(false); resume = false; }
    const items = TR.steps.map((s) => ({
      title: `PixelUMM + JELLO, step ${s.step} of ${T}`,
      imgs: [{ src: s.x0, full: full(s.x0), label: pk("estimate of the clean image"), ours: true }, { src: s.xt, full: full(s.xt), label: pk("noisy image after this step") }],
      info,
    }));
    openViewer(items, Math.max(0, Math.min(T, f.k || 1) - 1));
  }

  // ---------------------------------------------------------------- layout mode
  const narrowNow = () => host.clientWidth < 470; // container width, not viewport
  build(narrowNow());
  new ResizeObserver(() => {
    const n = narrowNow();
    if (n !== G.narrow) { build(n); RM ? apply(stillFrame(+$(".tz-range", ctl).value)) : seek(t); } else if (!RM) paintProg();
  }).observe(host);

  if (RM) {
    const range = $(".tz-range", ctl);
    const show = () => {
      const k = +range.value;
      apply(stillFrame(k));
      range.setAttribute("aria-valuetext", k === 0 ? "noise" : k > T ? "result" : `step ${k} of ${T}`);
      if (k === 0) stepEl.innerHTML = `<i>t</i> = 0 / ${T}`;
      range.style.setProperty("--p", (k / (T + 1)) * 100 + "%");
    };
    range.addEventListener("input", show);
    show();
  } else {
    seek(0);
    playBtn.addEventListener("click", () => { started = true; resume = false; setPlaying(!playing); });
    $(".tz-replay", ctl).addEventListener("click", () => { started = true; resume = false; seek(0); setPlaying(true); });
    // scrub: pointer anywhere on the bar; snaps to a chapter start when close to its mark
    const timeAtX = (x) => {
      const pr = prog.getBoundingClientRect();
      for (let i = 0; i < CH.length; i++) {
        const r = segs[i].parentNode.getBoundingClientRect();
        if (x <= r.right + 1.5 || i === CH.length - 1) {
          if (x < r.left + 5) return chStart[i];
          return chStart[i] + clamp01((x - r.left) / r.width) * (chEnd[i] - chStart[i]);
        }
      }
      return ((x - pr.left) / pr.width) * TOTAL;
    };
    let drag = null;
    prog.addEventListener("pointerdown", (e) => {
      drag = { was: playing }; started = true; resume = false;
      if (playing) setPlaying(false);
      prog.setPointerCapture(e.pointerId); prog.classList.add("drag");
      seek(timeAtX(e.clientX));
    });
    prog.addEventListener("pointermove", (e) => {
      const x = e.clientX, tt = timeAtX(x), i = CH.findIndex((_, j) => tt < chEnd[j]);
      tipEl.hidden = false; tipEl.textContent = CH[i < 0 ? CH.length - 1 : i];
      const pr = prog.getBoundingClientRect();
      tipEl.style.left = Math.max(tipEl.offsetWidth / 2, Math.min(pr.width - tipEl.offsetWidth / 2, x - pr.left)) + "px";
      if (drag) seek(tt);
    });
    prog.addEventListener("pointerleave", () => { if (!drag) tipEl.hidden = true; });
    const end = () => { if (!drag) return; const was = drag.was; drag = null; prog.classList.remove("drag"); tipEl.hidden = true; if (was && t < TOTAL) setPlaying(true); else setPlaying(false); };
    prog.addEventListener("pointerup", end); prog.addEventListener("pointercancel", end);
    prog.addEventListener("keydown", (e) => {
      const ci = Math.max(0, CH.findIndex((_, j) => t < chEnd[j]));
      let nt = null;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") nt = t + 3;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") nt = t - 3;
      else if (e.key === "PageDown" || e.key === "]") nt = ci + 1 < CH.length ? chStart[ci + 1] : TOTAL;
      else if (e.key === "PageUp" || e.key === "[") nt = t - chStart[ci] > 1 ? chStart[ci] : chStart[Math.max(0, ci - 1)];
      else if (e.key === "Home") nt = 0;
      else if (e.key === "End") nt = TOTAL;
      else if (e.key === " " || e.key === "k") { e.preventDefault(); started = true; resume = false; setPlaying(!playing); return; }
      else return;
      e.preventDefault(); started = true; resume = false;
      seek(nt); if (!playing) setPlaying(false);
    });
    // autoplay once when the teaser comes into view; pause while it is off screen
    new IntersectionObserver((es) => {
      const vis = es.some((e) => e.isIntersecting);
      if (vis && !started) { started = true; setTimeout(() => { if (!playing && t === 0) setPlaying(true); }, 500); }
      else if (vis && resume) { resume = false; setPlaying(true); }
      else if (!vis && playing) { resume = true; setPlaying(false); }
    }, { threshold: 0.45 }).observe(stage);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && playing) { resume = true; setPlaying(false); }
      else if (!document.hidden && resume && stage.getBoundingClientRect().bottom > 0 && stage.getBoundingClientRect().top < innerHeight) { resume = false; setPlaying(true); }
    });
  }

  // debug hook for screenshots (read-only peek + seek)
  window.__tz = { total: TOTAL, chapters: CH.map((c, i) => ({ c, t0: chStart[i], t1: chEnd[i] })), seek: (x) => { if (!RM) { setPlaying(false); started = true; seek(x); } }, play: () => !RM && setPlaying(true), groups };

  // caption: Fig. 1's first three sentences, verbatim
  const cap = P.floats["fig:teaser"].caption;
  const capEl = $("#tz-cap");
  if (capEl) { capEl.innerHTML = cap.slice(0, cap.indexOf("Each column represents")).trim(); math(capEl); }
})();
