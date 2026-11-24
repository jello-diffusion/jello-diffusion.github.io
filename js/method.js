// Method module (r3-method). Mount #stepper: the algorithm as printed (left, verbatim without source tags, current
// lines highlighted, click a line to jump) beside a toy population and its live quality–compute plane, all driven by
// one trace; fixed height (every snapshot measured). #alg-paper's old <details> copy is hidden; #evo stays empty and
// hidden; #xo-btn opens the crossover and mutation playground in the shared dialog. Toy rules: see METHOD.md.
(() => {
  "use strict";
  const { P, $, $$, S, H, adapted, RM, mulberry32, math, citeCards, tip, openDialog } = JC;

  // ==================================================================================================== toy engine
  // ENGINE START (pure; METHOD.md maps every rule to supplement Sec. B)
  const TOY = { P: 6, G: 3, B: 8, Tmin: 4, Tmax: 6, maxTrav: 8, maxRanges: 8, pc: 0.7, pm: 0.3, pT: 0.25, seed: 76 };
  TOY.eps = TOY.B / 2; // epsilon-dominance slack in block calls (paper: B/2)
  const engine = (() => {
    const { B } = TOY;
    const key = (Sx) => Sx.map((r) => r.join("")).join("/");
    const cost = (Sx) => Sx.length * B + Sx.flat().reduce((a, v) => a + v, 0); // C(S) = BT + ||S||_1
    const taus = (T) => Array.from({ length: T }, (_, i) => (T > 1 ? i / (T - 1) : 0));
    // nearest normalized progress, ties to the earlier step (Sec. B.2)
    const nearest = (T, Tn) => { const src = taus(T); return taus(Tn).map((t) => { let best = 0, bd = Infinity; src.forEach((s, j) => { const d = Math.abs(s - t); if (d < bd - 1e-9) { bd = d; best = j; } }); return best; }); };
    const resample = (Sx, Tn) => nearest(Sx.length, Tn).map((j) => Sx[j].slice());
    // maximal runs of equal non-zero extra-traversal counts in one step
    const rangesOf = (row) => { const out = []; row.forEach((x, b) => { const l = out[out.length - 1]; if (x && l && l.e === b - 1 && l.x === x) l.e = b; else if (x) out.push({ s: b, e: b, x }); }); return out; };
    const rowFrom = (rs) => { const row = new Array(B).fill(0); rs.forEach((r) => { for (let b = r.s; b <= r.e; b++) row[b] = r.x; }); return row; };
    // repair: clip to the stack and the traversal cap, skip overlaps, at most 8 ranges, at most B extra calls per step
    function repair(rs) {
      const acc = []; let rem = B;
      for (const r0 of rs) {
        const s = Math.max(0, Math.min(B - 1, Math.min(r0.s, r0.e))), e = Math.max(0, Math.min(B - 1, Math.max(r0.s, r0.e)));
        const x = Math.max(0, Math.min(TOY.maxTrav, r0.x));
        if (!x) continue;
        if (acc.length >= TOY.maxRanges || rem <= 0) break;
        if (acc.some((a) => s <= a.e && e >= a.s)) continue;
        const m = Math.min(x, Math.floor(rem / (e - s + 1)));
        if (m <= 0) continue;
        acc.push({ s, e, x: m }); rem -= (e - s + 1) * m;
      }
      return rowFrom(acc);
    }
    const fmt = (s, e) => (s === e ? `block ${s + 1}` : `blocks ${s + 1}–${e + 1}`);
    function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    // one local edit at one sampling step (Sec. B.3): add/remove a range, move it by one block, resize one end by one
    // block, or change its repeat count by one (the range is deleted at zero). Steps and operators in random order;
    // the first edit that survives repair and changes the schedule is accepted.
    function localEdit(Sx, rng) {
      const order = shuffle([...Sx.keys()], rng);
      for (const t of order) {
        const row = Sx[t], loops = rangesOf(row), c = { add: [], remove: [], move: [], resize: [], repeat: [] };
        if (loops.length < TOY.maxRanges) for (let k = 0; k < 10; k++) {
          const s = Math.floor(rng() * B), e = s + Math.floor(rng() * Math.min(4, B - s));
          c.add.push({ rs: [...loops, { s, e, x: 1 }], d: `add a looped range at step ${t + 1}: ${fmt(s, e)} now ${s === e ? "runs" : "run"} twice` });
        }
        loops.forEach((L, i) => {
          const others = loops.filter((_, j) => j !== i), put = (r) => { const a = loops.slice(); a[i] = r; return a; };
          c.remove.push({ rs: others, d: `remove a range at step ${t + 1}: ${fmt(L.s, L.e)} back to a single pass` });
          for (const dlt of [-1, 1]) if (L.s + dlt >= 0 && L.e + dlt < B) c.move.push({ rs: put({ s: L.s + dlt, e: L.e + dlt, x: L.x }), d: `move a range at step ${t + 1}: ${fmt(L.s, L.e)} → ${fmt(L.s + dlt, L.e + dlt)}` });
          if (L.s < L.e) { c.resize.push({ rs: put({ ...L, s: L.s + 1 }), d: `resize a range at step ${t + 1}: ${fmt(L.s, L.e)} → ${fmt(L.s + 1, L.e)}` }); c.resize.push({ rs: put({ ...L, e: L.e - 1 }), d: `resize a range at step ${t + 1}: ${fmt(L.s, L.e)} → ${fmt(L.s, L.e - 1)}` }); }
          if (L.s > 0) c.resize.push({ rs: put({ ...L, s: L.s - 1 }), d: `resize a range at step ${t + 1}: ${fmt(L.s, L.e)} → ${fmt(L.s - 1, L.e)}` });
          if (L.e < B - 1) c.resize.push({ rs: put({ ...L, e: L.e + 1 }), d: `resize a range at step ${t + 1}: ${fmt(L.s, L.e)} → ${fmt(L.s, L.e + 1)}` });
          for (const dlt of [-1, 1]) { const x = L.x + dlt; if (x >= 0 && x <= TOY.maxTrav) c.repeat.push({ rs: x ? put({ ...L, x }) : others, d: x ? `repeat at step ${t + 1}: ${fmt(L.s, L.e)} from ${L.x + 1} runs to ${x + 1}` : `repeat at step ${t + 1}: ${fmt(L.s, L.e)} ${L.s === L.e ? "drops" : "drop"} to zero extra passes, so the range is deleted` }); }
        });
        for (const op of shuffle(Object.keys(c), rng)) for (const v of shuffle(c[op], rng)) {
          const nr = repair(v.rs);
          if (nr.join() !== row.join()) { const out = Sx.map((r) => r.slice()); out[t] = nr; return { S: out, op, t, desc: v.d, cells: changedCells(Sx, out) }; }
        }
      }
      return null;
    }
    const changedCells = (a, b) => { const s = []; if (a.length !== b.length) return s; a.forEach((r, t) => r.forEach((v, k) => { if (b[t][k] !== v) s.push(t * B + k); })); return s; };
    function mutate(Sx, rng) {
      const ed = localEdit(Sx, rng);
      let out = ed ? ed.S : Sx, Tch = null;
      if (rng() < TOY.pT) { // then perturb T: ±1 w.p. 0.8, ±2 otherwise; clip; resample if it changed
        const mag = rng() < 0.8 ? 1 : 2, sgn = rng() < 0.5 ? -1 : 1, T = out.length;
        const Tn = Math.max(TOY.Tmin, Math.min(TOY.Tmax, T + sgn * mag));
        if (Tn !== T) { out = resample(out, Tn); Tch = { from: T, to: Tn }; }
      }
      return { S: out, edit: ed, Tch };
    }
    // crossover (Sec. B.3): one parent's T is the common grid, the other is resampled; flatten step-major, one cut
    function crossover(Sa, Sb, rng) {
      const gridFrom = rng() < 0.5 ? "a" : "b", T = gridFrom === "a" ? Sa.length : Sb.length;
      const A = resample(Sa, T), Bx = resample(Sb, T), fa = A.flat(), fb = Bx.flat();
      const cut = Math.floor(rng() * (fa.length + 1));
      const un = (f) => Array.from({ length: T }, (_, t) => repair(rangesOf(f.slice(t * B, t * B + B))));
      return { gridFrom, T, A, Bx, cut, kids: [un([...fa.slice(0, cut), ...fb.slice(cut)]), un([...fb.slice(0, cut), ...fa.slice(cut)])] };
    }
    // epsilon-dominance (Sec. B.5): higher reward at most eps calls dearer, or equal reward and cheaper
    const dom = (p, q) => p.C <= q.C + TOY.eps && (p.R > q.R || (p.R === q.R && p.C < q.C));
    function fronts(list) {
      let rest = list.slice(); const out = [];
      while (rest.length) { const f = rest.filter((x) => !rest.some((y) => y !== x && dom(y, x))); out.push(f); rest = rest.filter((x) => !f.includes(x)); }
      return out;
    }
    function crowding(front) {
      const d = new Map(front.map((x) => [x.id, 0]));
      if (front.length <= 2) { front.forEach((x) => d.set(x.id, Infinity)); return d; }
      for (const k of ["R", "C"]) {
        const s = front.slice().sort((p, q) => p[k] - q[k]), span = s[s.length - 1][k] - s[0][k];
        d.set(s[0].id, Infinity); d.set(s[s.length - 1].id, Infinity);
        if (!span) continue;
        for (let i = 1; i < s.length - 1; i++) if (d.get(s[i].id) !== Infinity) d.set(s[i].id, d.get(s[i].id) + (s[i + 1][k] - s[i - 1][k]) / span);
      }
      return d;
    }
    // made-up reward: steps help, loops help with diminishing returns (more in middle-to-late blocks and early steps,
    // and more once the adapter has trained), adapter training helps; fresh seeds add a little noise each generation
    const W = [0.15, 0.25, 0.55, 0.85, 1, 1, 0.9, 0.8];
    function reward(c, gen) {
      const tau = taus(c.S.length); let g = 0;
      c.S.forEach((row, t) => row.forEach((x, b) => { if (x) g += Math.pow(x, 0.7) * W[b] * Math.exp(-2.2 * tau[t]); }));
      const fit = 0.5 + 0.5 * Math.min(1, c.n / 2);
      const noise = (mulberry32(c.id * 7919 + gen * 104729 + 17)() - 0.5) * 0.03;
      return +(0.12 * (c.S.length - 4) + 0.6 * (1 - Math.exp(-g / 6)) * fit + 0.2 * (1 - Math.exp(-c.n / 0.8)) + 0.3 + noise).toFixed(4);
    }

    // starting population (Sec. B.4): one schedule without loops, the rest from the seed rules
    const seedRows = (T, win, ranges) => { const tau = taus(T); return tau.map((t) => (t <= win + 1e-9 ? rowFrom(ranges) : new Array(B).fill(0))); };
    const SEEDS = [
      { S: seedRows(5, -1, []), what: "no loops" },
      { S: seedRows(4, 0, [{ s: 2, e: 6, x: 1 }]), what: "long span looped once, first step only" },
      { S: seedRows(5, 0.25, [{ s: 7, e: 7, x: 2 }]), what: "one late block looped twice, first 25% of steps" },
      { S: seedRows(6, 0.5, [{ s: 3, e: 6, x: 1 }]), what: "long span looped once, first 50% of steps" },
      { S: seedRows(6, 0.1, [{ s: 6, e: 6, x: 1 }, { s: 7, e: 7, x: 2 }]), what: "two late blocks, first 10% of steps" },
      { S: seedRows(4, 1, [{ s: 2, e: 6, x: 1 }]), what: "long span looped once, throughout denoising" },
    ];

    function buildTrace(seed = TOY.seed) {
      const rng = mulberry32(seed);
      const all = new Map(); let nextId = 1;
      const mk = (Sx, extra = {}) => { const c = { id: nextId++, S: Sx, C: cost(Sx), n: 0, R: null, ...extra }; all.set(c.id, c); return c; };
      let pop = SEEDS.map((s) => mk(s.S, { what: s.what, born: 0 })), off = [], gen = 0, front = [];
      const snaps = [];
      const view = (c) => ({ id: c.id, S: c.S, C: c.C, n: c.n, R: c.R, from: c.from ?? null, pa: c.pa ?? null, pb: c.pb ?? null, how: c.how ?? null, what: c.what ?? null, born: c.born });
      const snap = (step, ui = {}) => snaps.push({ step, gen, pop: pop.map((c) => c.id), off: off.map((c) => c.id), st: Object.fromEntries([...pop, ...off].map((c) => [c.id, view(c)])), front: front.slice(), ui });
      const frontOf = (list) => fronts(list.filter((c) => c.R != null))[0].map((c) => c.id);

      snap(0, { seeds: true });
      pop.forEach((c) => (c.R = reward(c, 0)));
      front = frontOf(pop);
      snap(1, { scored: true });
      for (gen = 1; gen <= TOY.G; gen++) {
        off = [];
        snap(2, { fresh: true });
        // ranks and crowding come from the current population and its latest scores
        const fr = fronts(pop), rank = new Map(), crowd = new Map();
        fr.forEach((f, i) => { f.forEach((c) => rank.set(c.id, i + 1)); crowding(f).forEach((v, k) => crowd.set(k, v)); });
        const tour = () => {
          const cont = shuffle(pop.slice(), rng).slice(0, 3);
          const win = cont.slice().sort((p, q) => rank.get(p.id) - rank.get(q.id) || crowd.get(q.id) - crowd.get(p.id) || p.id - q.id)[0];
          return { cont: cont.map((c) => c.id), win: win.id, rank: Object.fromEntries(cont.map((c) => [c.id, rank.get(c.id)])), crowd: Object.fromEntries(cont.map((c) => [c.id, crowd.get(c.id)])) };
        };
        let pair = 0;
        while (off.length < TOY.P) {
          pair++;
          const ta = tour(), tb = tour(), a = all.get(ta.win), b = all.get(tb.win);
          const base = { pair, a: a.id, b: b.id };
          snap(3, { ...base, tour: [ta, tb] });
          let kids, xo = null;
          if (rng() < TOY.pc) { xo = crossover(a.S, b.S, rng); kids = xo.kids; }
          else kids = [a.S, b.S];
          snap(4, { ...base, xo: xo ? { gridFrom: xo.gridFrom, T: xo.T, A: xo.A, Bx: xo.Bx, cut: xo.cut, kids: xo.kids, Ta: a.S.length, Tb: b.S.length } : null, kids });
          const muts = kids.map((k) => (rng() < TOY.pm ? mutate(k, rng) : null));
          if (muts.some(Boolean)) snap(4, { ...base, mut: muts.map((m, i) => (m ? { before: kids[i], after: m.S, edit: m.edit && { op: m.edit.op, desc: m.edit.desc, cells: m.edit.cells, t: m.edit.t }, Tch: m.Tch } : null)) });
          const finals = kids.map((k, i) => (muts[i] ? muts[i].S : k)), acc = [];
          for (let i = 0; i < 2; i++) {
            if (off.length >= TOY.P) { acc.push({ S: finals[i], status: "full" }); continue; }
            const k = key(finals[i]), dupP = pop.find((c) => key(c.S) === k), dupQ = off.find((c) => key(c.S) === k);
            if (dupP || dupQ) { acc.push({ S: finals[i], status: dupP ? "dupPop" : "dupOff", of: (dupP || dupQ).id }); continue; }
            const ch = mk(finals[i], { n: a.n, from: a.id, pa: a.id, pb: b.id, born: gen, how: { xo: !!xo, mut: muts[i] ? (muts[i].edit ? muts[i].edit.op : "") + (muts[i].Tch ? (muts[i].edit ? " + " : "") + "steps" : "") : null } });
            off.push(ch); acc.push({ S: finals[i], status: "added", id: ch.id });
          }
          snap(5, { ...base, acc });
        }
        const before = Object.fromEntries(off.map((c) => [c.id, c.n]));
        off.forEach((c) => (c.n += 1));
        snap(6, { adapt: true, before });
        const prevR = Object.fromEntries(pop.map((c) => [c.id, c.R]));
        [...pop, ...off].forEach((c) => (c.R = reward(c, gen)));
        front = frontOf([...pop, ...off]);
        snap(7, { scored: true, prevR, phase: "score" });
        const pool = [...pop, ...off], F = fronts(pool), keep = [], cut = [], rows = [];
        for (const f of F) {
          const ids = f.map((c) => c.id).sort((p, q) => p - q);
          if (keep.length >= TOY.P) { rows.push({ ids, fate: "out" }); continue; }
          if (keep.length + f.length <= TOY.P) { keep.push(...f); rows.push({ ids, fate: "in", upto: keep.length }); continue; }
          const d = crowding(f), slots = TOY.P - keep.length;
          const order = f.slice().sort((p, q) => d.get(q.id) - d.get(p.id) || p.id - q.id), kept = order.slice(0, slots);
          keep.push(...kept); cut.push(...order.slice(slots).map((c) => c.id));
          rows.push({ ids, fate: "split", slots, kept: kept.map((c) => c.id), crowd: Object.fromEntries(f.map((c) => [c.id, d.get(c.id)])) });
        }
        const rankOf = {}; F.forEach((f, i) => f.forEach((c) => (rankOf[c.id] = i + 1)));
        const keepIds = keep.map((c) => c.id);
        snap(7, { scored: true, phase: "rank", rows, rankOf, keep: keepIds, cut, drop: pool.filter((c) => !keepIds.includes(c.id)).map((c) => c.id), fronts: F.map((f) => f.map((c) => c.id)) });
        pop = keep.slice().sort((p, q) => p.id - q.id); off = [];
        front = frontOf(pop);
        snap(7, { scored: true, phase: "next" });
      }
      gen = TOY.G;
      snap(8, { scored: true, final: true });
      return snaps;
    }
    return { key, cost, taus, resample, rangesOf, rowFrom, repair, buildTrace, fronts, crowding, dom, SEEDS };
  })();
  // ENGINE END
  if (typeof document === "undefined") { globalThis.__JELLO_TOY = { engine, TOY }; return; } // headless check of the engine

  // ==================================================================================================== shared drawing
  const C0 = "#e9ecee", GREEN = "#00a86b", GREEN_D = "#00663f", ORANGE = "#e07a1f", ORANGE_D = "#a5520c", GT = "#d3efe2", OT = "#fbe3cc";
  const fillOf = (x, o) => (o === "b" ? (x >= 2 ? ORANGE_D : x ? ORANGE : OT) : o === "a" ? (x >= 2 ? GREEN_D : x ? GREEN : GT) : x >= 2 ? GREEN_D : x ? GREEN : C0);
  // a schedule grid: rows = sampling steps (first at top), columns = blocks (block 1 at left), as in supplement Figs. B.3–B.4
  function gridSVG(Sx, { cell = 10, gap = 1, B = Sx[0].length, rowsMax = Sx.length, orig = null, changed = null, cut = null, nums = cell >= 14, label = "" } = {}) {
    const w = B * cell, h = rowsMax * cell;
    let s = `<svg class="st-grid" viewBox="-1 -1 ${w + 2} ${h + 2}" width="${w + 2}" height="${h + 2}" role="img" aria-label="${label}">`;
    Sx.forEach((row, t) => row.forEach((x, b) => {
      const o = orig ? orig(t, b) : null;
      s += `<rect x="${b * cell + gap / 2}" y="${t * cell + gap / 2}" width="${cell - gap}" height="${cell - gap}" rx="${cell > 12 ? 2 : 1}" fill="${fillOf(x, o)}"/>`;
      if (nums && x >= 2) s += `<text x="${b * cell + cell / 2}" y="${t * cell + cell / 2 + cell * 0.18}" text-anchor="middle" class="st-gn" style="font-size:${Math.round(cell * 0.52)}px">${x + 1}</text>`;
    }));
    if (changed) changed.forEach((k) => { const t = Math.floor(k / B), b = k % B; s += `<rect x="${b * cell + 0.6}" y="${t * cell + 0.6}" width="${cell - 1.2}" height="${cell - 1.2}" rx="1.5" fill="none" stroke="#17252d" stroke-width="${cell > 12 ? 2 : 1.4}"/>`; });
    if (cut != null && cut > 0 && cut < Sx.length * B) {
      const t = Math.floor(cut / B), b = cut % B;
      const d = b === 0 ? `M0,${t * cell} H${w}` : `M0,${(t + 1) * cell} H${b * cell} V${t * cell} H${w}`;
      s += `<path d="${d}" fill="none" stroke="#17252d" stroke-width="${cell > 12 ? 2 : 1.5}" stroke-dasharray="${cell > 12 ? "5 3" : "3 2"}"/>`;
    }
    return s + "</svg>";
  }

  // ==================================================================================================== 1. merged stepper
  // the algorithm as printed (verbatim), minus its source tags such as "(Sec. B.4)" and "(Eq. (2))"
  const ALG_HTML = P.floats["alg:jello"].html.replace(/\s*\((?:Sec\.|Secs\.|Eq\.)\s*<a [^>]*>[\s\S]*?<\/a>\)/g, "");
  // the redundant collapsed copy below the component is retired
  const algOld = $("#alg-paper");
  if (algOld) { algOld.innerHTML = ""; const d = algOld.closest("details"); (d || algOld).hidden = true; }

  const STEPS = [
    { lines: [1, 2], h: "Start with a mix of schedules", t: "One schedule has no loops. The others are seeded with simple patterns: a long span of middle-to-late blocks looped once, or one or two single blocks near the end of the stack, mostly over the first denoising steps. Each schedule gets its own adapter, which starts at zero." },
    { lines: [], h: "Score the starting population", t: "Before the first generation, the search scores every starting schedule on reward and block calls, so the first tournaments have ranks to compare. The printed algorithm does not include this step." },
    { lines: [3, 4], h: "Draw fresh noise seeds", t: "Each generation draws new noise seeds. Parents and children are all scored on these same seeds, so their scores are comparable within the generation." },
    { lines: [5, 6], h: "Pick two parents by tournament", t: "Draw three members at random. The one on the better Pareto front wins; on a tie, the one with more room around it on its front (larger crowding distance) wins. A second, independent tournament picks parent b." },
    { lines: [7, 8, 9], h: "Cross and mutate their schedules", t: "With probability 0.7, both schedules are put on one step grid, read step by step, cut at one point and swapped: child 1 is a’s start plus b’s end, child 2 the reverse. Otherwise the children are copies of a and b. Each child then gets one small edit with probability 0.3." },
    { lines: [9], h: "Keep new children, with parent a’s adapter", t: "A child whose schedule is already in the population, or among the children accepted so far, is discarded. Each new child starts from a copy of parent a’s adapter, so earlier training carries over. Pairs are bred until there are as many children as population members." },
    { lines: [10, 11], h: "Train each child’s adapter briefly", t: "Each child’s adapter takes a few gradient steps (four AdamW updates in the paper’s runs) on a differentiable reward, ImageReward, using images generated with that child’s own schedule. Parents are not trained again." },
    { lines: [12, 13], h: "Score everyone, keep the best trade-offs", t: "Parents and children are scored on the new seeds for image quality (HPSv3) and cost (block calls). One candidate beats another if it scores higher and costs at most ε = B/2 more block calls, or scores the same for less. Whole Pareto fronts are kept in order; if the last front does not fit, its most widely spaced members are kept." },
    { lines: [14], h: "Return the Pareto front", t: "After the last generation, the result is the Pareto front of the population: schedule–adapter pairs from cheap to expensive. At inference, pick the pair whose cost fits your budget." },
  ];

  const SNAPS = engine.buildTrace();
  const ids = (n) => n.map((i) => `#${i}`).join(", ");
  const idl = (i) => `<b class="st-id">#${i}</b>`;
  const frontWord = (r) => (r === 1 ? "front 1" : `front ${r}`);

  (function stepper() {
    const root = $("#stepper");
    root.classList.add("st");
    const nGen = TOY.G;
    root.innerHTML = `
      <div class="st-left">
        <div class="st-alg alg-body">${ALG_HTML}</div>
      </div>
      <div class="st-right">
        <div class="st-top">
          <div class="st-now" aria-live="polite"><p class="st-now-h"></p><p class="st-now-t"></p></div>
          <p class="st-gen num" aria-live="off"></p>
        </div>
        <div class="st-viz">
            <div class="st-row" data-r="pop"><span class="st-rk">${adapted("Population")}</span><div class="st-cards"></div></div>
            <div class="st-bench" aria-live="polite"></div>
            <div class="st-row" data-r="off"><span class="st-rk">${adapted("Children")}</span><div class="st-cards"></div></div>
            <ul class="st-key st-key-cards" aria-label="Key">
              <li><i class="k-g1"></i>${adapted("runs twice")}</li><li><i class="k-g2"></i>${adapted("three times or more")}</li><li><i class="k-ad"></i>${adapted("adapter training so far")}</li><li class="k-txt">${adapted("rows: sampling steps, columns: blocks 1–8")}</li>
            </ul>
          <div class="st-plane-area">
            <div class="st-plane"></div>
            <ul class="st-key st-key-plane">
              <li><i class="k-pop"></i>${adapted("population")}</li><li><i class="k-off"></i>${adapted("child")}</li><li><i class="k-front"></i>${adapted("Pareto front")}</li><li><i class="k-a"></i>${adapted("parent a")}</li><li><i class="k-b"></i>${adapted("parent b")}</li>
            </ul>
            <p class="st-illus">${adapted(`Illustrative toy run: ${TOY.P} candidates, ${nGen} generations, schedules of ${TOY.B} blocks and ${TOY.Tmin}–${TOY.Tmax} sampling steps. Block calls are counted exactly; the reward is made up.`)}</p>
          </div>
        </div>
      </div>
      <div class="st-ctl">
          <button class="btn btn-small" type="button" data-a="back">Back</button>
          <button class="btn btn-small primary" type="button" data-a="next">Next</button>
          <button class="btn btn-small" type="button" data-a="play" aria-pressed="false">Play</button>
          <div class="st-scrub">
            <input type="range" class="st-range" min="0" max="${SNAPS.length - 1}" value="0" aria-label="Position in the toy run">
            <div class="st-ticks" aria-hidden="true"></div>
          </div>
          <span class="st-count num" aria-hidden="true"></span>
        </div>`;

    const popBox = $("[data-r=pop] .st-cards", root), offBox = $("[data-r=off] .st-cards", root), bench = $(".st-bench", root);
    const range = $(".st-range", root), genEl = $(".st-gen", root), countEl = $(".st-count", root);
    const nowH = $(".st-now-h", root), nowT = $(".st-now-t", root), nowBox = $(".st-now", root), offRow = $("[data-r=off]", root);
    // the algorithm lines: explicit numbers, plus one unnumbered pink row for the generation-0 scoring it does not print
    const algBox = $(".st-alg", root), algLines = $$(".alg-lines > li", algBox);
    algLines.forEach((li, k) => { li.value = k + 1; li.dataset.line = k + 1; li.tabIndex = 0; li.setAttribute("role", "button"); });
    const extra = H("li", { class: "st-alg-extra", "data-line": "0", tabindex: "0", role: "button", style: "--depth:0" }, adapted("score the starting population (not printed in the algorithm)"));
    algLines[1].after(extra);
    const LINE_OF = (s) => { const u = s.ui; if (s.step === 1) return [0]; if (u.mut) return [8, 9]; if (s.step === 4) return [7]; if (u.phase === "score") return [12]; if (u.phase === "rank" || u.phase === "next") return [13]; return STEPS[s.step].lines; };
    // generation ticks under the scrubber
    const ticks = $(".st-ticks", root);
    for (let g = 1; g <= nGen; g++) {
      const k = SNAPS.findIndex((s) => s.gen === g && s.step === 2);
      H("span", { style: `left:${(k / (SNAPS.length - 1)) * 100}%` }, adapted(`gen ${g}`), ticks);
    }

    // ------------------------------------------------------------ cards (persistent, so adapter bars can grow)
    const cards = new Map();
    const THUMB = { cell: 7 };
    function cardFor(id) {
      if (cards.has(id)) return cards.get(id);
      const el = H("div", { class: "st-card", "data-id": id, tabindex: "0" }, `<span class="st-cid num">#${id}</span><span class="st-cbody"><span class="st-thumb"></span><span class="st-adp" aria-hidden="true"><i></i></span></span>`);
      el.addEventListener("pointerenter", () => hl(id, true));
      el.addEventListener("pointerleave", () => hl(id, false));
      el.addEventListener("focus", () => hl(id, true));
      el.addEventListener("blur", () => hl(id, false));
      cards.set(id, el);
      return el;
    }
    const maxN = TOY.G;
    const SLOT = `<span class="st-cid">&nbsp;</span><span class="st-cbody"><span class="st-thumb">${gridSVG([new Array(TOY.B).fill(0)], { cell: THUMB.cell, rowsMax: TOY.Tmax })}</span><span class="st-adp"></span></span>`;
    function paintCard(el, c, cls) {
      const th = $(".st-thumb", el);
      if (th.dataset.k !== engine.key(c.S)) { th.dataset.k = engine.key(c.S); th.innerHTML = gridSVG(c.S, { cell: THUMB.cell, rowsMax: TOY.Tmax, label: "" }); }
      $(".st-adp i", el).style.height = `${(c.n / maxN) * 100}%`;
      el.className = "st-card " + cls.join(" ");
      el.setAttribute("aria-label", cardText(c));
    }
    const cardText = (c) => `#${c.id}: ${c.S.length} steps, ${c.C} block calls, adapter trained in ${c.n} round${c.n === 1 ? "" : "s"}${c.from ? `, adapter copied from #${c.from}` : ""}${c.what ? `, seed: ${c.what}` : ""}`;

    // ------------------------------------------------------------ plane
    const allR = SNAPS.flatMap((s) => Object.values(s.st).map((c) => c.R)).filter((r) => r != null);
    const allC = SNAPS.flatMap((s) => Object.values(s.st).map((c) => c.C));
    const dom = { r0: Math.min(...allR), r1: Math.max(...allR), c0: Math.min(...allC), c1: Math.max(...allC) };
    const planeBox = $(".st-plane", root);
    let PL = null; // {svg, x, y, laneY, dots, links, fr, fr2, W, H}
    const dots = new Map();
    function buildPlane() {
      const W = Math.max(280, Math.round(planeBox.clientWidth)), narrow = W < 380;
      const side = root.querySelector(".st-viz").offsetWidth > W * 1.6; // cards and plane side by side
      const Hh = Math.round(side ? Math.min(470, Math.max(340, W * 0.98)) : narrow ? 300 : Math.min(400, Math.max(300, W * 0.46)));
      const m = { l: 40, r: 14, t: 16, b: 74 };
      planeBox.innerHTML = ""; dots.clear();
      const svg = S("svg", { viewBox: `0 0 ${W} ${Hh}`, width: W, height: Hh, role: "img", "aria-label": "Toy quality and compute plane: block calls across, made-up reward up" }, planeBox);
      const cpad = 3, rpad = (dom.r1 - dom.r0) * 0.08;
      const x = (c) => m.l + 8 + ((c - (dom.c0 - cpad)) / (dom.c1 + cpad - (dom.c0 - cpad))) * (W - m.l - m.r - 16);
      const y = (r) => Hh - m.b - ((r - (dom.r0 - rpad)) / (dom.r1 + rpad - (dom.r0 - rpad))) * (Hh - m.t - m.b);
      const ax = S("g", { class: "st-axis" }, svg);
      const step = dom.c1 - dom.c0 > 40 ? 10 : 5;
      for (let c = Math.ceil((dom.c0 - cpad) / step) * step; c <= dom.c1 + cpad; c += step) {
        S("line", { x1: x(c), x2: x(c), y1: m.t, y2: Hh - m.b, class: "st-gl" }, ax);
        S("text", { x: x(c), y: Hh - m.b + 16, "text-anchor": "middle", class: "st-tick" }, ax).textContent = c;
      }
      S("line", { x1: m.l, x2: W - m.r, y1: Hh - m.b, y2: Hh - m.b, class: "st-al" }, ax);
      S("line", { x1: m.l, x2: m.l, y1: m.t, y2: Hh - m.b, class: "st-al" }, ax);
      S("text", { class: "st-alabel", x: W - m.r, y: Hh - m.b + 32, "text-anchor": "end" }, ax).textContent = "block calls";
      S("text", { class: "st-alabel", transform: `translate(${m.l - 12},${(Hh - m.b + m.t) / 2}) rotate(-90)`, "text-anchor": "middle" }, ax).textContent = "reward";
      H("span", { class: "st-ytoy", style: `left:${m.l + 6}px;top:${m.t}px` }, adapted("made-up reward, higher is better"), planeBox);
      const laneY = Hh - 16;
      S("line", { x1: m.l, x2: W - m.r, y1: laneY, y2: laneY, class: "st-lane" }, ax);
      H("span", { class: "st-lane-l", style: `left:${m.l}px;top:${laneY - 24}px` }, adapted("not scored yet: cost is known, reward is not"), planeBox);
      const fr2 = S("path", { class: "st-front2" }, svg), fr = S("path", { class: "st-front" }, svg);
      const frl = S("g", { class: "st-frl" }, svg);
      const dg = S("g", {}, svg);
      PL = { svg, x, y, laneY, dg, fr, fr2, frl, W, H: Hh, narrow };
    }
    function dotFor(id) {
      if (dots.has(id)) return dots.get(id);
      const g = S("g", { class: "st-dot", "data-id": id, tabindex: "-1" }, PL.dg);
      S("circle", { class: "st-ring", r: PL.narrow ? 12 : 14 }, g);
      S("circle", { class: "st-core", r: PL.narrow ? 9 : 10.5 }, g);
      S("text", { class: "st-dt", "text-anchor": "middle", y: 3.6 }, g).textContent = id;
      g.addEventListener("pointerenter", (e) => { hl(id, true); const s = SNAPS[i], c = s.st[id]; if (c) tip.show(adapted(dotTip(c)), e.clientX, e.clientY); });
      g.addEventListener("pointerleave", () => { hl(id, false); tip.hide(); });
      dots.set(id, g);
      return g;
    }
    const dotTip = (c) => `<b>#${c.id}</b><br>${c.C} block calls (${c.S.length} steps)<br>${c.R == null ? "not scored yet" : `made-up reward ${c.R.toFixed(2)}`}<br>adapter trained in ${c.n} round${c.n === 1 ? "" : "s"}${c.from ? `<br>adapter copied from #${c.from}` : ""}`;
    const stair = (list) => { const p = list.slice().sort((a, b) => a.C - b.C); return p.map((c, k) => (k ? `H${PL.x(c.C)} V${PL.y(c.R)}` : `M${PL.x(c.C)},${PL.y(c.R)}`)).join(" "); };
    function hl(id, on) {
      const c = cards.get(id), d = dots.get(id);
      c && c.classList.toggle("hl", on); d && d.classList.toggle("hl", on);
      if (on && d) d.parentNode.appendChild(d);
    }

    // ------------------------------------------------------------ bench (what happens right now) + narration
    const chip = (id, extra = "", cls = "") => `<span class="st-chip ${cls}">${idl(id)}${extra ? ` <span class="st-chip-x">${extra}</span>` : ""}</span>`;
    let benchCell = 11;
    const big = (Sx, o = {}) => gridSVG(Sx, { cell: benchCell, rowsMax: Sx.length, ...o });
    function benchHTML(s) {
      const u = s.ui, st = s.st;
      if (s.step === 0) return { note: `Six starting schedules. ${idl(1)} has no loops; the others follow the seeding rules: ${s.pop.slice(1).map((k) => `${idl(k)} ${st[k].what}`).join("; ")}. Every adapter starts at zero, and nothing is scored yet.` };
      if (s.step === 1) return { note: `Generation 0 is scored. The dots rise from the “not scored yet” line to their reward; the line through ${ids(s.front)} is the Pareto front.` };
      if (s.step === 2) return { note: `Generation ${s.gen} of ${TOY.G} begins: fresh noise seeds, and an empty list of children.` };
      if (u.tour) {
        const row = (t, who) => `<div class="st-tour ${who}"><span class="st-tl">${adapted(`Tournament for parent ${who}`)}</span>${t.cont.map((k) => chip(k, frontWord(t.rank[k]) + (t.crowd[k] === Infinity ? ", end point" : ""), k === t.win ? "win-" + who : "")).join("")}</div>`;
        const why = (t, who) => { const r = t.cont.map((k) => t.rank[k]), best = Math.min(...r), tied = r.filter((v) => v === best).length; return `${idl(t.win)} wins for parent ${who} (${tied > 1 ? `tied on ${frontWord(best)}; it has more room around it on that front` : `on ${frontWord(best)}, the best of the three`})`; };
        return { html: row(u.tour[0], "a") + row(u.tour[1], "b"), note: `Pair ${u.pair}: three members are drawn for each tournament. ${why(u.tour[0], "a")}; ${why(u.tour[1], "b")}.${u.a === u.b ? " The same member can win both tournaments." : ""}` };
      }
      if (u.kids && !u.mut && s.step === 4) {
        if (!u.xo) return { html: `<div class="st-xo">${fig(st[u.a].S, `parent a ${idl(u.a)}`, "a")}${fig(st[u.b].S, `parent b ${idl(u.b)}`, "b")}<span class="st-arr">${arrow}</span>${fig(u.kids[0], adapted("copy of a"), "a")}${fig(u.kids[1], adapted("copy of b"), "b")}</div>`, note: `No crossover this time (probability 0.3): the two children start as copies of ${idl(u.a)} and ${idl(u.b)}.` };
        const x = u.xo, B = TOY.B, oa = (t, b) => (t * B + b < x.cut ? "a" : "b"), ob = (t, b) => (t * B + b < x.cut ? "b" : "a");
        const rs = x.gridFrom === "a" ? (x.Tb !== x.T ? ` ${idl(u.b)} is resampled from ${x.Tb} to ${x.T} steps first.` : "") : x.Ta !== x.T ? ` ${idl(u.a)} is resampled from ${x.Ta} to ${x.T} steps first.` : "";
        const where = x.cut === 0 ? "before the first cell" : x.cut === x.T * B ? "after the last cell" : x.cut % B === 0 ? `after step ${x.cut / B}` : `in step ${Math.floor(x.cut / B) + 1}, after block ${x.cut % B}`;
        return { html: `<div class="st-xo">${fig(x.A, `parent a ${idl(u.a)}`, "a", { cut: x.cut, orig: () => "a" })}${fig(x.Bx, `parent b ${idl(u.b)}`, "b", { cut: x.cut, orig: () => "b" })}<span class="st-arr">${arrow}</span>${fig(x.kids[0], adapted("child 1"), "", { cut: x.cut, orig: oa })}${fig(x.kids[1], adapted("child 2"), "", { cut: x.cut, orig: ob })}</div>`, note: `Crossover (probability 0.7) on the ${x.T}-step grid of parent ${x.gridFrom}.${rs} Both schedules are read step by step and cut ${where} (dashed line): child 1 takes a’s start and b’s end, child 2 the reverse.` };
      }
      if (u.mut) {
        const parts = [], notes = [];
        u.mut.forEach((m, k) => {
          if (!m) return;
          const opn = m.edit ? m.edit.desc : "no local edit applied";
          parts.push(`<div class="st-mut">${fig(m.before, adapted(`child ${k + 1} before`), "")}<span class="st-arr">${arrow}</span>${fig(m.after, adapted(`child ${k + 1} after`), "", { changed: m.Tch ? null : m.edit && m.edit.cells })}</div>`);
          notes.push(`child ${k + 1}: ${opn}${m.Tch ? `; then the step count changes ${m.Tch.from} → ${m.Tch.to} and the schedule is resampled onto the new grid` : ""}`);
        });
        const none = u.mut.map((m, k) => (m ? null : `child ${k + 1}`)).filter(Boolean);
        return { html: `<div class="st-muts">${parts.join("")}</div>`, note: `Mutation (probability 0.3 per child), one local edit: ${notes.join("; ")}.${none.length ? ` ${none[0][0].toUpperCase() + none[0].slice(1)} is not mutated.` : ""}` };
      }
      if (u.acc) {
        const html = u.acc.map((r, k) => `<div class="st-acc ${r.status}">${fig(r.S, adapted(`child ${k + 1}`), "")}<span class="st-acc-t">${r.status === "added" ? adapted(`kept as ${idl(r.id)}, adapter copied from ${idl(u.a)}`) : r.status === "full" ? adapted("not needed: the list is full") : adapted(`discarded: same schedule as ${idl(r.of)}`)}</span></div>`).join("");
        const nAdd = u.acc.filter((r) => r.status === "added").length, rej = u.acc.filter((r) => r.status === "dupPop" || r.status === "dupOff");
        return { html: `<div class="st-accs">${html}</div>`, note: `${nAdd ? `${nAdd === 2 ? "Both children are" : "One child is"} new and ${nAdd === 2 ? "join" : "joins"} the children, starting from parent a’s adapter (${idl(u.a)}).` : "No new child from this pair."}${rej.length ? ` ${rej.length === 2 ? "Both duplicate" : "One duplicates"} an existing schedule and ${rej.length === 2 ? "are" : "is"} discarded.` : ""} ${s.off.length} of ${TOY.P} children so far.` };
      }
      if (u.adapt) return { note: `Adaptation: each child’s adapter takes a few gradient steps on ImageReward under its own schedule (the violet bars grow). Parents keep their adapters as they are. Nothing is scored yet, so the children stay on the “not scored yet” line.` };
      if (u.phase === "score") {
        const moved = s.pop.filter((k) => u.prevR[k] != null);
        return { note: `Everyone is scored on generation ${s.gen}’s seeds. The children rise to their reward; the parents (${ids(moved)}) are re-scored without further training, so they shift a little. The line is the Pareto front of all ${s.pop.length + s.off.length}.` };
      }
      if (u.phase === "rank") {
        const outs = u.rows.filter((r) => r.fate === "out").flatMap((r) => r.ids);
        const html = `<ol class="st-fronts">${u.rows.filter((r) => r.fate !== "out").map((r, k) => `<li class="${r.fate}"><span class="st-fl">${adapted(`Front ${k + 1}`)}</span>${r.ids.map((i) => chip(i, r.fate === "split" ? (r.crowd[i] === Infinity ? "end point" : `crowding ${r.crowd[i].toFixed(2)}`) : "", r.fate === "split" ? (r.kept.includes(i) ? "kept" : "cut") : r.fate === "in" ? "kept" : "cut")).join("")}<span class="st-fate">${r.fate === "in" ? adapted(`kept whole (${r.upto} of ${TOY.P})`) : r.fate === "split" ? adapted(`${r.slots} slot${r.slots > 1 ? "s" : ""} left: keep the most widely spaced`) : ""}</span></li>`).join("")}${outs.length ? `<li class="out"><span class="st-fl">${adapted("Later fronts")}</span>${outs.map((k) => chip(k, "", "cut")).join("")}<span class="st-fate">${adapted("no room left")}</span></li>` : ""}</ol>`;
        const split = u.rows.find((r) => r.fate === "split");
        return { html, note: `Selection: ${u.rows.length} Pareto fronts under ε-dominance (ε = ${TOY.eps} block calls). Whole fronts are kept in order until ${TOY.P} slots are filled${split ? `; front ${u.rows.indexOf(split) + 1} does not fit, so its members are ranked by crowding distance in reward and cost and ${ids(split.kept)} ${split.kept.length > 1 ? "are" : "is"} kept` : ""}. Faded: ${ids(u.drop)}.` };
      }
      if (u.phase === "next") return { note: `The ${TOY.P} survivors form the population of generation ${s.gen + 1 <= TOY.G ? s.gen + 1 : "after the last"}; the rest are dropped. Survivors keep their adapters, so training accumulates along each line of descent.` };
      if (u.final) return { note: `Done. The Pareto front of the final population (${ids(s.front)}) is the result: from the cheapest to the best-scoring schedule–adapter pair. At inference, pick the one whose block calls fit your budget.` };
      return { note: "" };
    }
    const arrow = `<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M1 6h25 M21 2l5 4-5 4"/></svg>`;
    const fig = (Sx, cap, who, o = {}) => `<figure class="st-fig ${who ? "who-" + who : ""}">${big(Sx, o)}<figcaption>${cap}</figcaption></figure>`;

    // ------------------------------------------------------------ render one snapshot
    let i = 0, timer = null;
    function render(animate = true) {
      const s = SNAPS[i], u = s.ui;
      root.classList.toggle("st-still", !animate || RM);
      range.value = i;
      range.style.setProperty("--p", `${(i / (SNAPS.length - 1)) * 100}%`);
      countEl.textContent = `${i + 1} / ${SNAPS.length}`;
      genEl.innerHTML = s.step <= 1 ? adapted("Generation 0: starting population") : s.step === 8 ? adapted(`Finished after ${TOY.G} generations`) : adapted(`Generation ${s.gen} of ${TOY.G}`) + (s.step >= 3 && s.step <= 5 ? ` <span class="st-gen-q">${adapted(`${s.off.length} of ${TOY.P} children`)}</span>` : "");
      root.dataset.step = s.step;
      const lines = LINE_OF(s);
      [extra, ...algLines].forEach((li) => { const on = lines.includes(+li.dataset.line); li.classList.toggle("st-cur", on); li.setAttribute("aria-current", on ? "step" : "false"); });
      nowH.innerHTML = adapted(STEPS[s.step].h); nowT.innerHTML = adapted(STEPS[s.step].t);

      // roles of each candidate in this snapshot
      const role = (id) => {
        const cl = [];
        if (u.tour) { if (u.tour[0].cont.includes(id)) cl.push("cont-a"); if (u.tour[1].cont.includes(id)) cl.push("cont-b"); }
        if ((u.tour || u.kids || u.mut || u.acc) && id === u.a) cl.push("is-a");
        if ((u.tour || u.kids || u.mut || u.acc) && id === u.b) cl.push("is-b");
        if (u.acc && u.acc.some((r) => r.id === id)) cl.push("is-new");
        if (u.adapt) { if (s.off.includes(id)) cl.push("training"); }
        if (u.phase === "rank") { if (u.drop.includes(id)) cl.push("lose"); if (u.cut.includes(id)) cl.push("cut"); }
        if (s.st[id].R != null && s.front.includes(id) && (u.scored || u.final)) cl.push("front");
        return cl;
      };
      // cards
      const place = (list, box) => {
        const want = list.map((id) => cardFor(id));
        want.forEach((el, k) => { if (box.children[k] !== el) box.insertBefore(el, box.children[k] || null); });
        while (box.children.length > want.length) box.removeChild(box.lastChild);
      };
      place(s.pop, popBox);
      place(s.off, offBox);
      offRow.classList.toggle("st-gone", s.step <= 1 || s.step === 8);
      for (let k = s.off.length; k < TOY.P; k++) H("div", { class: "st-card st-slot", "aria-hidden": "true" }, SLOT, offBox);
      [...s.pop, ...s.off].forEach((id) => paintCard(cardFor(id), s.st[id], [s.off.includes(id) ? "kid" : "par", ...role(id)]));
      // dots
      const live = new Set([...s.pop, ...s.off]);
      dots.forEach((g, id) => { if (!live.has(id)) { g.remove(); dots.delete(id); } });
      const placed = [], minD = PL.narrow ? 17 : 21;
      [...s.pop, ...s.off].sort((p, q) => p - q).forEach((id) => {
        const c = s.st[id], g = dotFor(id), unscored = c.R == null;
        g.setAttribute("class", ["st-dot", s.off.includes(id) ? "kid" : "par", unscored ? "unscored" : "", ...role(id)].join(" "));
        // nudge sideways so overlapping dots stay readable (the tooltip keeps the exact values)
        let px = PL.x(c.C); const py = unscored ? PL.laneY : PL.y(c.R);
        for (let k = 0; k < 6 && placed.some((q) => Math.hypot(q[0] - px, q[1] - py) < minD); k++) px += k % 2 ? -(k + 1) * minD * 0.55 : (k + 1) * minD * 0.55;
        placed.push([px, py]);
        g.style.transform = `translate(${px}px,${py}px)`;
      });
      // fronts
      const scored = (list) => list.map((id) => s.st[id]).filter((c) => c && c.R != null);
      PL.fr.setAttribute("d", s.front.length ? stair(scored(s.front)) : "");
      PL.fr2.setAttribute("d", u.phase === "rank" && u.fronts[1] ? stair(scored(u.fronts[1])) : "");
      PL.frl.innerHTML = "";
      if (u.phase === "rank") u.fronts.slice(0, 2).forEach((f, k) => {
        const c = scored(f).sort((p, q) => p.C - q.C)[0]; if (!c) return;
        S("text", { class: "st-frlt", x: PL.x(c.C), y: k ? PL.y(c.R) + 30 : PL.y(c.R) - 20, "text-anchor": "middle" }, PL.frl).textContent = `front ${k + 1}`;
      });
      // bench
      benchCell = Math.max(7, Math.min(12, Math.floor((bench.clientWidth - 28 - 96) / (4 * TOY.B))));
      const b = benchHTML(s);
      bench.innerHTML = `${b.html ? `<div class="st-bench-viz">${b.html}</div>` : ""}<p class="st-note">${adapted(b.note)}</p>`;
    }
    function go(n, animate = true) { i = Math.max(0, Math.min(SNAPS.length - 1, n)); render(animate); }
    const playBtn = $("[data-a=play]", root);
    const stop = () => { clearInterval(timer); timer = null; playBtn.textContent = "Play"; playBtn.setAttribute("aria-pressed", "false"); };
    root.addEventListener("click", (e) => {
      const li = e.target.closest(".st-alg li[data-line]");
      if (li) { stop(); jumpTo(+li.dataset.line); return; }
      const b = e.target.closest("button"); if (!b || !root.contains(b)) return;
      if (b.dataset.a === "back") { stop(); go(i - 1); }
      if (b.dataset.a === "next") { stop(); go(i + 1); }
      if (b.dataset.a === "play") {
        if (timer) return stop();
        if (i >= SNAPS.length - 1) go(0);
        playBtn.textContent = "Pause"; playBtn.setAttribute("aria-pressed", "true");
        timer = setInterval(() => (i >= SNAPS.length - 1 ? stop() : go(i + 1)), RM ? 2600 : 2000);
      }
    });
    range.addEventListener("input", () => { stop(); go(+range.value); });
    // a line jumps to its next occurrence in this generation, else the first in this generation, else anywhere
    function jumpTo(line) {
      const hit = (s) => LINE_OF(s).includes(line), cur = SNAPS[i];
      const order = [(s, m) => m > i && s.gen === cur.gen, (s) => s.gen === cur.gen, (s, m) => m > i, () => true];
      for (const f of order) { const n = SNAPS.findIndex((s, m) => hit(s) && f(s, m)); if (n >= 0) return go(n); }
    }
    algBox.addEventListener("keydown", (e) => { const li = e.target.closest("li[data-line]"); if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); stop(); jumpTo(+li.dataset.line); } });
    root.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); stop(); go(i + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); stop(); go(i - 1); }
    });
    // fixed size: render every snapshot once, then lock the boxes whose content varies at their tallest
    function lockHeights() {
      const boxes = [nowBox, bench, $(".st-gen", root)], keep = i;
      boxes.forEach((b) => (b.style.minHeight = ""));
      const mx = boxes.map(() => 0);
      for (let k = 0; k < SNAPS.length; k++) { i = k; render(false); boxes.forEach((b, j) => (mx[j] = Math.max(mx[j], b.getBoundingClientRect().height))); }
      boxes.forEach((b, j) => (b.style.minHeight = Math.ceil(mx[j]) + "px"));
      i = keep; render(false);
    }
    buildPlane();
    go(0, false);
    math(algBox); citeCards(algBox);
    lockHeights();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { buildPlane(); lockHeights(); });
    let lastW = root.clientWidth, rt = 0;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(root.clientWidth - lastW) < 4) return; lastW = root.clientWidth; buildPlane(); lockHeights(); }, 120); });
    window.__stGo = (n) => { stop(); go(n, false); };
    window.__stLen = SNAPS.length;
  })();

  // ==================================================================================================== 2. #evo
  // The separate search toy is merged into #stepper (same trace drives the cards and the plane).
  const evo = $("#evo");
  if (evo) { evo.innerHTML = ""; evo.hidden = true; }

  // ==================================================================================================== 3. playground
  const OPS = [
    { op: "add", label: "add range", tip: "Add: at one sampling step, start looping a new contiguous range of blocks (here once, so its blocks run twice). It may not overlap a range that is already there." },
    { op: "remove", label: "remove range", tip: "Remove: delete one looped range at one step. Its blocks go back to a single pass." },
    { op: "move", label: "move", tip: "Move: shift one looped range up or down the stack by one block, keeping its length and repeat count." },
    { op: "resize", label: "resize", tip: "Resize: move one end of a looped range by one block, so the range grows or shrinks by one block." },
    { op: "repeat", label: "repeat ±1", tip: "Repeat: change how many extra times one range runs by one. A range that reaches zero extra passes is deleted; at most eight extra passes are allowed." },
    { op: "T", label: "steps ±1", tip: "Steps: change the number of sampling steps T, then rebuild the schedule on the new grid: each new step copies the loops of the old step nearest in normalized progress (ties go to the earlier step). In the search this follows the local edit with probability 0.25 and changes T by one (or two)." },
    { op: "reset", label: "reset", tip: "Reset: undo all edits to child 1." },
  ];
  const xoBtn = $("#xo-btn");
  if (xoBtn) xoBtn.addEventListener("click", () => {
    const body = openDialog("Crossover and mutation", "wide");
    body.innerHTML = `<div class="xo">
      <p class="xo-illus">${adapted("Toy schedules with 12 blocks: parent a has 6 sampling steps, parent b has 5. Rows are steps (first at top), columns are blocks; numbers mark blocks that run three times or more. Choose the common step grid, drag the cut, then mutate child 1.")}</p>
      <div class="xo-ctl">
        <div class="xo-grid-pick"><span class="xo-l">${adapted("Common step grid")}</span><span class="xo-seg"></span></div>
        <div class="xo-cut"><label for="xo-cut" class="xo-l">${adapted("Cut")}</label><input type="range" id="xo-cut" min="1" max="71" value="27"><span class="xo-cutv num"></span></div>
      </div>
      <div class="xo-genomes"></div>
      <div class="xo-ops" role="group" aria-label="Mutate child 1"><span class="xo-l">${adapted("Mutate child 1")}</span>
        ${OPS.map((o) => `<button class="btn btn-small" type="button" data-op="${o.op}" aria-describedby="xo-d-${o.op}">${o.label}</button><span class="sr" id="xo-d-${o.op}">${o.tip}</span>`).join("")}
        <div class="xo-pop" role="tooltip" hidden></div>
      </div>
      <p class="xo-read" aria-live="polite"></p>
      <p class="xo-illus">${adapted("Rules of the search: crossover with probability 0.7, then each child is mutated with probability 0.3 by one local edit, after which T may change. Repair clips ranges to the stack and trims counts to at most 12 extra block calls per step. Both children inherit the first parent’s adapter.")}</p>
    </div>`;
    xoPlay(body);
  });

  function xoPlay(root) {
    const B = 12, Tmin = 3, Tmax = 8;
    const z = (T) => Array.from({ length: T }, () => new Array(B).fill(0));
    const PA = z(6); for (const t of [0, 1]) for (let b = 4; b <= 9; b++) PA[t][b] = 1; PA[0][11] = 1; PA[3][10] = 2; PA[5][1] = 1;
    const PB = z(5); for (const t of [0, 1, 2]) { PB[t][9] = 1; PB[t][10] = 1; } PB[0][3] = 3; for (let b = 5; b <= 7; b++) PB[3][b] = 1; PB[4][2] = 1;
    const rng = mulberry32(5);
    const taus = (T) => Array.from({ length: T }, (_, i) => (T > 1 ? i / (T - 1) : 0));
    const nearest = (T, Tn) => { const src = taus(T); return taus(Tn).map((t) => { let best = 0, bd = Infinity; src.forEach((s, j) => { const d = Math.abs(s - t); if (d < bd - 1e-9) { bd = d; best = j; } }); return best; }); };
    const resampleLO = (L, O, Tn) => { const idx = nearest(L.length, Tn); return { L: idx.map((j) => L[j].slice()), O: idx.map((j) => O[j].slice()), idx }; };
    const rangesOf = (row) => { const out = []; row.forEach((x, b) => { const l = out[out.length - 1]; if (x && l && l.e === b - 1 && l.x === x) l.e = b; else if (x) out.push({ s: b, e: b, x }); }); return out; };
    const cost = (L) => B * L.length + L.flat().reduce((a, v) => a + v, 0);
    // per-step repair: at most B extra calls per step, at most 8 ranges (keeps ranges in order, trims the last ones)
    const repairRow = (row) => { let rem = B, n = 0; const out = new Array(B).fill(0); for (const r of rangesOf(row)) { if (n >= 8 || rem <= 0) break; const m = Math.min(r.x, 8, Math.floor(rem / (r.e - r.s + 1))); if (m <= 0) continue; for (let b = r.s; b <= r.e; b++) out[b] = m; rem -= (r.e - r.s + 1) * m; n++; } return out; };
    const fmt = (s, e) => (s === e ? `block ${s + 1}` : `blocks ${s + 1}–${e + 1}`);
    const v = (s, e, one, many) => (s === e ? one : many);
    let grid = "a", kids, child1, changed = new Set(), A, Bx;
    const host = $(".xo-genomes", root), cutI = $("#xo-cut", root), read = $(".xo-read", root);
    const seg = JC.seg($(".xo-seg", root), [{ value: "a", label: "parent a: 6 steps" }, { value: "b", label: "parent b: 5 steps" }], "a", (v) => { grid = v; setup(); cross(); draw(); read.textContent = ""; }, "Common step grid");
    function setup() {
      const T = grid === "a" ? PA.length : PB.length;
      A = resampleLO(PA, PA.map((r) => r.map(() => "a")), T); Bx = resampleLO(PB, PB.map((r) => r.map(() => "b")), T);
      cutI.max = T * B - 1; if (+cutI.value > T * B - 1) cutI.value = T * B - 1;
    }
    const cross = () => {
      const cut = +cutI.value, fa = A.L.flat(), fb = Bx.L.flat(), T = A.L.length;
      const un = (f) => Array.from({ length: T }, (_, t) => f.slice(t * B, t * B + B));
      const mkKid = (first, second, o1, o2) => { const L = un(fa.map((_, k) => (k < cut ? first[k] : second[k]))).map(repairRow); return { L, O: un(fa.map((_, k) => (k < cut ? o1 : o2))) }; };
      kids = [mkKid(fa, fb, "a", "b"), mkKid(fb, fa, "b", "a")];
      child1 = { L: kids[0].L.map((r) => r.slice()), O: kids[0].O.map((r) => r.slice()) };
      changed = new Set();
    };
    const cellPx = () => (root.clientWidth < 620 ? 13 : 18);
    function card(L, O, title, { cut = null, ch = null, note = "" } = {}) {
      const cell = cellPx();
      const svg = gridSVG(L, { cell, orig: O ? (t, b) => O[t][b] : null, changed: ch, cut, nums: true, label: `${title.replace(/<[^>]+>/g, "")}: ${cost(L)} block calls` });
      return `<figure class="xo-g"><figcaption>${title}</figcaption><div class="xo-gsvg">${svg}</div><span class="xo-cost num">${cost(L)} ${adapted("block calls")}${note ? ` <span class="xo-gnote">${adapted(note)}</span>` : ""}</span></figure>`;
    }
    function draw() {
      const cut = +cutI.value, T = A.L.length;
      $(".xo-cutv", root).innerHTML = adapted(cut % B === 0 ? `after step ${cut / B}` : `step ${Math.floor(cut / B) + 1}, after block ${cut % B}`);
      const resA = PA.length !== T ? `resampled from ${PA.length} to ${T} steps` : "", resB = PB.length !== T ? `resampled from ${PB.length} to ${T} steps` : "";
      const same = child1.L.length === T && !changed.size;
      host.innerHTML =
        card(A.L, A.O, `<i class="xo-dot a"></i>${adapted("parent a")}`, { cut, note: resA }) +
        card(Bx.L, Bx.O, `<i class="xo-dot b"></i>${adapted("parent b")}`, { cut, note: resB }) +
        `<div class="xo-arrow" aria-hidden="true"><svg viewBox="0 0 40 16"><path d="M2 8h32 M28 3l6 5-6 5"/></svg></div>` +
        card(child1.L, child1.O, adapted("child 1: a’s start, b’s end"), { cut: same ? cut : null, ch: changed }) +
        card(kids[1].L, kids[1].O, adapted("child 2: b’s start, a’s end"), { cut });
      $$(".xo-g rect", host).forEach(() => {});
    }
    // hover/focus explanation per operator
    const pop = $(".xo-pop", root), opsBox = $(".xo-ops", root);
    const showPop = (b) => {
      const o = OPS.find((x) => x.op === b.dataset.op); pop.innerHTML = adapted(o.tip); pop.hidden = false;
      const br = b.getBoundingClientRect(), cr = opsBox.getBoundingClientRect(), w = pop.offsetWidth;
      pop.style.left = Math.max(0, Math.min(cr.width - w, br.left - cr.left + br.width / 2 - w / 2)) + "px";
      pop.style.top = br.bottom - cr.top + 8 + "px";
    };
    const hidePop = () => { if (!opsBox.contains(document.activeElement) || !document.activeElement.dataset.op) pop.hidden = true; };
    $$(".xo-ops button", root).forEach((b) => {
      b.addEventListener("pointerenter", () => showPop(b));
      b.addEventListener("pointerleave", () => { const f = document.activeElement; if (f && f.dataset && f.dataset.op && opsBox.contains(f)) showPop(f); else pop.hidden = true; });
      b.addEventListener("focus", () => showPop(b));
      b.addEventListener("blur", () => setTimeout(hidePop, 0));
    });
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) { pop.hidden = true; e.stopPropagation(); e.preventDefault(); } });

    const pickRange = () => { const all = []; child1.L.forEach((row, t) => rangesOf(row).forEach((r) => all.push({ t, ...r }))); return all.length ? all[Math.floor(rng() * all.length)] : null; };
    const mark = (t, s, e) => { for (let b = s; b <= e; b++) changed.add(t * B + b); };
    const extraAt = (t) => child1.L[t].reduce((a, v) => a + v, 0);
    const ops = {
      add() {
        for (let k = 0; k < 60; k++) {
          const t = Math.floor(rng() * child1.L.length), len = 1 + Math.floor(rng() * 4), s = Math.floor(rng() * (B - len + 1)), e = s + len - 1, row = child1.L[t];
          let ok = rangesOf(row).length < 8 && extraAt(t) + len <= B;
          for (let b = Math.max(0, s - 1); b <= Math.min(B - 1, e + 1) && ok; b++) if (row[b]) ok = false; // no overlap, no merge with a neighbour
          if (!ok) continue;
          for (let b = s; b <= e; b++) row[b] = 1; mark(t, s, e);
          return `add: at step ${t + 1}, ${fmt(s, e)} now ${v(s, e, "runs", "run")} twice`;
        }
      },
      remove() { const r = pickRange(); if (!r) return; for (let b = r.s; b <= r.e; b++) child1.L[r.t][b] = 0; mark(r.t, r.s, r.e); return `remove: at step ${r.t + 1}, ${fmt(r.s, r.e)} ${v(r.s, r.e, "goes", "go")} back to a single pass`; },
      move() {
        for (let k = 0; k < 30; k++) {
          const r = pickRange(); if (!r) return; const d = rng() < 0.5 ? -1 : 1, row = child1.L[r.t], s2 = r.s + d, e2 = r.e + d;
          if (s2 < 0 || e2 >= B) continue;
          const probe = d < 0 ? s2 - 1 : e2 + 1, hit = d < 0 ? row[s2] : row[e2];
          if (hit || (probe >= 0 && probe < B && row[probe] === r.x)) continue;
          for (let b = r.s; b <= r.e; b++) row[b] = 0; for (let b = s2; b <= e2; b++) row[b] = r.x; mark(r.t, Math.min(r.s, s2), Math.max(r.e, e2));
          return `move: at step ${r.t + 1}, ${fmt(r.s, r.e)} ${v(r.s, r.e, "shifts", "shift")} to ${fmt(s2, e2)}`;
        }
      },
      resize() {
        for (let k = 0; k < 30; k++) {
          const r = pickRange(); if (!r) return; const row = child1.L[r.t], grow = rng() < 0.5, left = rng() < 0.5;
          if (grow) {
            const b = left ? r.s - 1 : r.e + 1, nb = left ? b - 1 : b + 1;
            if (b < 0 || b >= B || row[b] || (nb >= 0 && nb < B && row[nb] === r.x) || extraAt(r.t) + r.x > B) continue;
            row[b] = r.x; mark(r.t, b, b);
            return `resize: at step ${r.t + 1}, ${fmt(r.s, r.e)} ${v(r.s, r.e, "grows", "grow")} to ${fmt(Math.min(b, r.s), Math.max(b, r.e))}`;
          }
          if (r.s === r.e) continue;
          const b = left ? r.s : r.e; row[b] = 0; mark(r.t, b, b);
          return `resize: at step ${r.t + 1}, ${fmt(r.s, r.e)} shrink to ${fmt(left ? r.s + 1 : r.s, left ? r.e : r.e - 1)}`;
        }
      },
      repeat() {
        const r = pickRange(); if (!r) return; const len = r.e - r.s + 1;
        let d = rng() < 0.5 ? -1 : 1;
        if (d > 0 && (r.x + 1 > 8 || extraAt(r.t) + len > B)) d = -1;
        const x = r.x + d;
        for (let b = r.s; b <= r.e; b++) child1.L[r.t][b] = x; mark(r.t, r.s, r.e);
        return x ? `repeat: at step ${r.t + 1}, ${fmt(r.s, r.e)} ${v(r.s, r.e, "goes", "go")} from running ${r.x + 1} times to ${x + 1} times` : `repeat: at step ${r.t + 1}, ${fmt(r.s, r.e)} ${v(r.s, r.e, "drops", "drop")} to zero extra passes, so the range is deleted`;
      },
      T() {
        const T = child1.L.length; let Tn = T + (rng() < 0.5 ? -1 : 1); if (Tn < Tmin || Tn > Tmax) Tn = 2 * T - Tn;
        const r = resampleLO(child1.L, child1.O, Tn); child1 = { L: r.L, O: r.O }; changed = new Set();
        return `steps: ${T} → ${Tn}. The ${Tn} new steps copy old steps ${r.idx.map((j) => j + 1).join(", ")} in order, each the nearest in normalized progress`;
      },
    };
    $$(".xo-ops button", root).forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.op === "reset") { cross(); draw(); read.textContent = ""; return; }
      const msg = ops[b.dataset.op]();
      read.innerHTML = adapted(msg ? `${msg}. Child 1 now costs ${cost(child1.L)} block calls.` : "No valid edit of this kind on child 1 right now; try another operator.");
      draw();
    }));
    cutI.addEventListener("input", () => { cross(); draw(); read.textContent = ""; });
    let lw = root.clientWidth; const onR = () => { if (!root.isConnected) return removeEventListener("resize", onR); if (Math.abs(root.clientWidth - lw) > 30) { lw = root.clientWidth; draw(); } };
    addEventListener("resize", onR);
    setup(); cross(); draw();
  }
})();
