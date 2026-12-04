// Results: Pareto explorer (01 format, line labels, nearest-point hover), web-native tables by backbone (video table
// under the videos), and "what JELLO adds" dimension charts at the end of the results.
(() => {
  const { P, D, copy, $, $$, S, H, findSec, sent, math, citeCards, tip, seg, tabs, parseTable, plainMethod, expandInto, EXPAND, esc, secHead, plain, bbSort, whenNear, loadScript, touchClick } = JC;

  const TB = { t1: parseTable("tab:scale-rae-main"), t2: parseTable("tab:pixel-main"), t3: parseTable("tab:pixelumm_vbench") };
  // text: content/06-results.md
  const R = copy.results, CAPTION = { "tab:pixelumm_vbench": R.videoTableCaption };
  const bbShort = (g) => g.replace(/\s*\(?512\s*px\)?/, "").replace("Scale-RAE DiT-", "Scale-RAE ").replace(" SigLIP2-B", "").replace(" B/16", "");
  const colIdx = (T, name) => T.cols.findIndex((c) => c.name.startsWith(name));

  // ================================================================== what learned loops contribute: one subsection per comparison,
  // each with its own heading, text (content/06-results.md, "## comparisons") and paired dimension chart.
  const MET_T = [{ name: "DPG", key: "DPG", dp: 2 }, { name: "HPSv3", key: "HPSv3", dp: 2 }, { name: "PickScore", key: "PickScore", dp: 2 }, { name: "ImageReward", key: "ImageReward", dp: 3 }];
  const MET_P = [{ name: "DPG-Bench", key: "dpg", dp: 2 }, { name: "HPSv3", key: "hpsv3", dp: 2 }, { name: "GenEval 2 AM", key: "g2am", dp: 3 }];
  const CMP = [
    { key: "abl", a: "Adapters only", b: "JELLO",
      test: [(r) => /^Adapters only/.test(plainMethod(r.method)), (r) => /^JELLO,/.test(plainMethod(r.method))] },
    { key: "eam", a: "EAM", b: "EAM + JELLO",
      test: [(r) => /^EAM,/.test(plainMethod(r.method)), (r) => /^EAM\s*\+\s*JELLO/.test(plainMethod(r.method))] },
    { key: "tts", a: "No loop + TTS", b: "JELLO + TTS" },
  ];
  function dims() {
    const host = $("#dims");
    host.innerHTML = `<div class="column lede-block">${JC.paras(R.dimensionsIntroduction)}</div>`;
    CMP.forEach((c) => comparison(c, H("div", { class: "dims-sub", id: `adds-${c.key}` }, "", host)));
    math(host);
  }
  function comparison(c, host) {
    const text = R.comparisons[c.key], mets = c.key === "tts" ? MET_P : MET_T;
    const st = { m: 0, n: 4 };
    host.innerHTML = `<div class="column"><h4 class="dims-h">${text.heading}</h4><div class="dims-q">${JC.paras(text.text)}</div></div>
      <div class="dims-pick"><span class="dims-mn"><span class="dims-m"></span><span class="dims-n"></span></span></div>
      <div class="chart-box"><div class="ctl-row"><button type="button" class="chart-x" aria-label="Expand chart">${EXPAND}</button></div>
      <div class="dc"></div></div>`;
    const ctlM = $(".dims-m", host), ctlN = $(".dims-n", host), canvas = $(".dc", host);
    seg(ctlM, mets.map((m, i) => ({ value: i, label: m.name })), st.m, (v) => { st.m = v; draw(); }, "Metric");
    if (c.key === "tts") seg(ctlN, [2, 4].map((n) => ({ value: n, label: `${n} particles` })), st.n, (v) => { st.n = v; draw(); }, "Particles");
    function rows() {
      if (c.key === "tts") {
        const met = MET_P[st.m], samplers = [["bon", "Best-of-N"], ["psp", "PSP"], ["glass", "GLASS + FKS"]];
        return bbSort(Object.entries(D.paretoByBackbone), (e) => e[0]).flatMap(([bb, pts]) => samplers.map(([s, sn]) => {
          const a = pts.find((p) => p.fam === s && p.n === st.n && !p.meanflow), b = pts.find((p) => p.fam === "ello_tts" && p.sampler === s && p.n === st.n && !p.meanflow);
          return a && b && a[met.key] != null && b[met.key] != null ? { group: bbShort(bb), label: sn, a: a[met.key], b: b[met.key], sa: `${a.tmacs}`, sb: `${b.tmacs}` } : null;
        }).filter(Boolean));
      }
      const met = MET_T[st.m], out = [];
      for (const T of [TB.t1, TB.t2]) {
        const j = colIdx(T, met.key), bc = colIdx(T, "Block calls");
        for (const g of [...new Set(T.rows.map((r) => r.bb))]) {
          const rs = T.rows.filter((r) => r.bb === g), a = rs.find(c.test[0]), b = rs.find(c.test[1]);
          if (a && b) out.push({ group: null, label: bbShort(g), a: a.cells[j].v, b: b.cells[j].v, sa: `${a.cells[bc].v}`, sb: `${b.cells[bc].v}` });
        }
      }
      return bbSort(out, (r) => r.label);
    }
    function draw(target = canvas, big = false) {
      const met = mets[st.m], rs = rows();
      const W = Math.max(300, target.clientWidth), small = W < 560, rh = big ? 36 : 30;
      const groups = [...new Set(rs.map((r) => r.group))].filter(Boolean), gh = groups.length ? 24 : 0;
      const lw = small ? 112 : 150, rw = small ? 0 : 132, m = { t: 30, b: 34 };
      const Hh = m.t + m.b + rs.length * rh + groups.length * (gh + 6);
      const vals = rs.flatMap((r) => [r.a, r.b]), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.08 || 1;
      const x0 = lo - pad, x1 = hi + pad, X = (v) => lw + ((v - x0) / (x1 - x0)) * (W - lw - rw - 12);
      target.innerHTML = "";
      const svg = S("svg", { class: "dc-svg", viewBox: `0 0 ${W} ${Hh}`, width: W, height: Hh, role: "img", "aria-label": `${c.a} versus ${c.b}, ${met.name}` }, target);
      const ticks = d3.scaleLinear().domain([x0, x1]).ticks(small ? 4 : 7);
      ticks.forEach((v) => { S("line", { class: "gl", x1: X(v), x2: X(v), y1: m.t - 8, y2: Hh - m.b + 4 }, svg); S("text", { class: "tick", x: X(v), y: Hh - m.b + 18, "text-anchor": "middle" }, svg).textContent = +v.toFixed(3); });
      S("text", { class: "alabel", x: (lw + W - rw) / 2, y: Hh - 4, "text-anchor": "middle" }, svg).textContent = met.name + " ↑";
      // legend
      const lg = S("g", { class: "dc-legend" }, svg);
      S("circle", { class: "pa", cx: lw + 6, cy: 12, r: 5 }, lg); S("text", { x: lw + 16, y: 16 }, lg).textContent = c.a;
      const off = lw + 30 + c.a.length * 6.8;
      S("circle", { class: "pb", cx: off, cy: 12, r: 5.5 }, lg); S("text", { x: off + 10, y: 16 }, lg).textContent = c.b;
      if (rw) S("text", { class: "dc-sub head", x: W - rw + 8, y: 16 }, svg).textContent = c.key === "tts" ? "TMACs" : "Block calls";
      let y = m.t, prev;
      for (const r of rs) {
        if (r.group && r.group !== prev) { y += prev === undefined ? 0 : 6; S("text", { class: "dc-group", x: 0, y: y + 16 }, svg).textContent = r.group; y += gh; }
        prev = r.group;
        const cy = y + rh / 2, xa = X(r.a), xb = X(r.b), up = r.b >= r.a;
        S("line", { class: "row-l", x1: lw, x2: W - rw - 12, y1: cy, y2: cy }, svg);
        S("text", { class: "dc-label", x: lw - 10, y: cy + 4, "text-anchor": "end" }, svg).textContent = r.label;
        if (Math.abs(xb - xa) > 8) S("path", { class: "dc-arrow" + (up ? " up" : ""), d: `M${xa + (up ? 6 : -6)},${cy} H${xb + (up ? -7 : 7)}` }, svg);
        S("circle", { class: "pa", cx: xa, cy, r: 5 }, svg);
        S("circle", { class: "pb", cx: xb, cy, r: 5.5 }, svg);
        const d = r.b - r.a;
        const t = S("text", { class: "dc-d" + (up ? " up" : ""), x: (xa + xb) / 2, y: cy - 8, "text-anchor": "middle" }, svg);
        t.textContent = `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(met.dp)}`;
        if (rw) S("text", { class: "dc-sub", x: W - rw + 8, y: cy + 4 }, svg).textContent = `${r.sa} → ${r.sb}`;
        const hit = S("rect", { x: 0, y, width: W, height: rh, fill: "transparent" }, svg);
        const details = `<b>${esc(r.group ? r.group + ", " : "")}${esc(r.label)}</b><br>${c.a}: <b class="num">${r.a}</b> (${r.sa})<br>${c.b}: <b class="num">${r.b}</b> (${r.sb})`;
        hit.addEventListener("pointermove", (e) => {
          if (e.pointerType === "mouse") tip.show(details, e.clientX, e.clientY);
        });
        hit.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") tip.hide(); });
        hit.addEventListener("click", (e) => {
          if (!touchClick(e)) return;
          if (tip.isPinned(hit)) tip.hide();
          else tip.show(details, e.clientX, e.clientY, hit);
        });
        y += rh;
      }
    }
    $(".chart-x", host).addEventListener("click", () => expandInto(text.heading, $(".chart-box", host)));
    let width = canvas.clientWidth;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      draw();
    }).observe(canvas);
    draw();
  }

  // ================================================================== Pareto explorer, round-1 01 format:
  // backbone switch left, metric switch top right, frontier lines labelled at their ends, nearest-point hover.
  function pareto() {
    const BACKBONES = bbSort(Object.keys(D.paretoByBackbone));
    const METRICS = [{ k: "dpg", name: "DPG-Bench" }, { k: "hpsv3", name: "HPSv3" }, { k: "g2am", name: "GenEval 2 AM" }];
    const GROUPS = [
      { id: "jello", name: "JELLO", color: "#00A86B", fams: ["ello", "ello_lg", "eam_ello", "ello_tts", "ello_lg_tts", "eam_ello_tts"] },
      { id: "hand", name: "Hand-crafted loops", color: "#7C3AED", fams: ["dense", "lg"] },
      { id: "noloop", name: "No loop", color: "#4B5563", fams: ["noloop"] },
      { id: "tts", name: "Test-time scaling", color: "#FF8A00", fams: ["bon", "psp", "glass"] },
      { id: "eam", name: "EAM", color: "#C2338A", fams: ["eam", "eam_tts", "eam_frozen"] },
      { id: "distill", name: "Distillation", color: "#1E9BD7", fams: ["mf"] },
      { id: "ao", name: "Adapters only", color: "#A88B4A", fams: ["ao"] },
    ];
    const groupOf = Object.fromEntries(GROUPS.flatMap((g) => g.fams.map((f) => [f, g])));
    const cleanLabel = (s) => s.replace(/\{=\}/g, "=").replace(/[{}]/g, "").replace(/ \| None$/, "").replace(/ \| /, ", ");
    const fmt = (k, v) => (k === "g2am" ? v.toFixed(3) : k === "dpg" ? v.toFixed(2) : String(v));
    const st = { bb: BACKBONES[0], metric: "dpg", active: new Set(GROUPS.filter((g) => !g.off).map((g) => g.id)) };
    const host = $("#pareto");
    host.innerHTML = `<div class="chart-box pareto-box">
      <div class="pb-controls"><span class="pb-bb"></span><span class="pb-metric"></span></div>
      <div class="pb-chart"><svg class="pareto" tabindex="0" role="img" aria-describedby="pareto-instructions"></svg><button type="button" class="chart-x" aria-label="Expand chart">${EXPAND}</button></div>
      <p class="sr" id="pareto-instructions">Use the arrow keys to inspect points. On a touchscreen, tap near a point.</p>
      <output class="sr" id="pareto-selection"></output>
      <div class="legend" aria-label="Method families"></div>
      <p class="chart-note">${R.tradeOffNote}</p></div>`;
    const box = $(".pareto-box", host), svgEl = $("svg.pareto", host), chartBox = $(".pb-chart", host);
    seg($(".pb-bb", host), BACKBONES.map((b) => ({ value: b, label: esc(b) })), st.bb, (v) => { st.bb = v; draw(); }, "Backbone");
    seg($(".pb-metric", host), METRICS.map((m) => ({ value: m.k, label: m.name })), st.metric, (v) => { st.metric = v; draw(); }, "Metric");
    const leg = $(".legend", host), selection = $("#pareto-selection", host);
    leg.innerHTML = GROUPS.map((g) => `<button type="button" class="lg ${g.id === "jello" ? "ours" : ""}" data-g="${g.id}" aria-pressed="${st.active.has(g.id)}" style="--c:${g.color}"><i></i>${g.name}</button>`).join("");
    leg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const id = b.dataset.g; st.active.has(id) ? st.active.delete(id) : st.active.add(id); b.setAttribute("aria-pressed", st.active.has(id)); draw(); });
    function rowsFor() {
      const rows = D.paretoByBackbone[st.bb].filter((r) => r[st.metric] != null && groupOf[r.fam]).map((r) => ({ ...r, g: groupOf[r.fam], y: r[st.metric] }));
      for (const g of GROUPS) {
        const pts = rows.filter((r) => r.g === g).sort((a, b) => a.tmacs - b.tmacs || b.y - a.y);
        let best = -Infinity;
        for (const p of pts) { p.front = p.y > best; if (p.front) best = p.y; }
      }
      return rows;
    }
    function draw() {
      if (tip.isPinned(svgEl)) tip.hide();
      selection.textContent = "";
      const all = rowsFor(), rows = all.filter((r) => st.active.has(r.g.id));
      const W = Math.max(300, chartBox.clientWidth), small = W < 560, big = box.classList.contains("in-dlg");
      const Hh = big ? Math.max(360, Math.min(innerHeight * 0.62, 640)) : Math.max(300, Math.min(440, W * 0.56));
      const m = { t: 14, r: small ? 14 : 132, b: 46, l: 54 };
      const svg = d3.select(svgEl).attr("viewBox", `0 0 ${W} ${Hh}`).attr("width", W).attr("height", Hh);
      svg.selectAll("*").remove();
      const xe = d3.extent(all, (d) => d.tmacs);
      const xs = d3.scaleLog().domain([xe[0] / 1.15, xe[1] * 1.12]).range([m.l, W - m.r]);
      const ye = d3.extent(all, (d) => d.y), pad = (ye[1] - ye[0]) * 0.08 || 1;
      const ys = d3.scaleLinear().domain([ye[0] - pad, ye[1] + pad]).range([Hh - m.b, m.t]).nice();
      const xt = xs.ticks(small ? 3 : 6).filter((v) => /^[125]/.test(String(v)));
      const grid = svg.append("g").attr("class", "grid");
      grid.selectAll("line.h").data(ys.ticks(5)).join("line").attr("class", "h").attr("x1", m.l).attr("x2", W - m.r).attr("y1", (d) => ys(d)).attr("y2", (d) => ys(d));
      grid.selectAll("line.v").data(xt).join("line").attr("class", "v").attr("y1", m.t).attr("y2", Hh - m.b).attr("x1", (d) => xs(d)).attr("x2", (d) => xs(d));
      svg.append("g").selectAll("text").data(ys.ticks(5)).join("text").attr("class", "tick").attr("x", m.l - 8).attr("y", (d) => ys(d) + 4).attr("text-anchor", "end").text((d) => d);
      svg.append("g").selectAll("text").data(xt).join("text").attr("class", "tick").attr("x", (d) => xs(d)).attr("y", Hh - m.b + 18).attr("text-anchor", "middle").text((d) => d);
      svg.append("line").attr("class", "axis").attr("x1", m.l).attr("x2", W - m.r).attr("y1", Hh - m.b).attr("y2", Hh - m.b);
      svg.append("line").attr("class", "axis").attr("x1", m.l).attr("x2", m.l).attr("y1", m.t).attr("y2", Hh - m.b);
      const mname = METRICS.find((x) => x.k === st.metric).name;
      svg.append("text").attr("class", "alabel").attr("x", (m.l + W - m.r) / 2).attr("y", Hh - 8).attr("text-anchor", "middle").text(R.tradeOffAxis);
      svg.append("text").attr("class", "alabel").attr("transform", `translate(14,${(m.t + Hh - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text(mname + " ↑");
      svgEl.setAttribute("aria-label", `${mname} versus compute on ${st.bb}`);
      const plot = svg.append("g");
      const ends = [];
      for (const g of GROUPS.slice().reverse()) {
        if (!st.active.has(g.id)) continue;
        const fr = rows.filter((r) => r.g === g && r.front).sort((a, b) => a.tmacs - b.tmacs);
        if (fr.length > 1) plot.append("path").attr("class", "frontier").attr("stroke", g.color).attr("stroke-width", g.id === "jello" ? 3 : 2.1).attr("d", d3.line().x((d) => xs(d.tmacs)).y((d) => ys(d.y))(fr));
        if (fr.length) { const e = fr[fr.length - 1]; ends.push({ g, x: xs(e.tmacs), y: ys(e.y), ly: ys(e.y) }); }
      }
      const sorted = rows.slice().sort((a, b) => (a.g.id === "jello") - (b.g.id === "jello") || a.front - b.front);
      plot.selectAll("circle.pt").data(sorted).join("circle").attr("class", (d) => "pt" + (d.front ? "" : " dom"))
        .attr("cx", (d) => xs(d.tmacs)).attr("cy", (d) => ys(d.y)).attr("r", (d) => (d.front ? 4.2 : 2.8) + (d.g.id === "jello" && d.front ? 0.6 : 0))
        .attr("fill", (d) => d.g.color);
      // direct labels at the right end of each frontier, nudged apart so they never overlap
      if (!small && ends.length) {
        const gap = 15, lo = m.t + 6, hi = Hh - m.b - 2;
        ends.sort((a, b) => a.ly - b.ly);
        for (let i = 1; i < ends.length; i++) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + gap);
        const over = ends[ends.length - 1].ly - hi;
        if (over > 0) { ends[ends.length - 1].ly -= over; for (let i = ends.length - 2; i >= 0; i--) ends[i].ly = Math.min(ends[i].ly, ends[i + 1].ly - gap); }
        if (ends[0].ly < lo) { ends[0].ly = lo; for (let i = 1; i < ends.length; i++) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + gap); }
        const lx = W - m.r + 10;
        const lab = svg.append("g").attr("class", "line-labels");
        for (const e of ends) {
          lab.append("path").attr("class", "lead").attr("stroke", e.g.color).attr("d", `M${e.x + 6},${e.y} L${lx - 4},${e.ly}`);
          lab.append("text").attr("class", "ll" + (e.g.id === "jello" ? " ours" : "")).attr("x", lx).attr("y", e.ly + 4).attr("fill", e.g.color).text(e.g.name);
        }
      }
      const ring = plot.append("circle").attr("class", "ring").attr("r", 9).attr("opacity", 0);
      let tappedPoint;
      const clearSelection = () => {
        tappedPoint = null;
        ring.attr("opacity", 0);
        selection.textContent = "";
      };
      const show = (d, {pin = false, announce = false} = {}) => {
        const r = svgEl.getBoundingClientRect();
        const px = r.left + (xs(d.tmacs) * r.width) / W;
        const py = r.top + (ys(d.y) * r.height) / Hh;
        const label = cleanLabel(d.label);
        const metric = fmt(st.metric, d.y);
        tip.show(`<span class="tp-k" style="--c:${d.g.color}">${d.g.name}${d.front ? "" : ", dominated"}</span><b>${esc(label)}</b>${d.meanflow ? " (MeanFlow)" : ""}<span class="tp-v"><span>TMACs</span><b class="num">${d.tmacs}</b><span>${mname}</span><b class="num">${metric}</b></span>`, px, py, pin ? svgEl : null, clearSelection);
        ring.attr("cx", xs(d.tmacs)).attr("cy", ys(d.y)).attr("stroke", d.g.color).attr("opacity", 1);
        if (pin) tappedPoint = d;
        if (announce) selection.textContent = `${label}, ${d.tmacs} TMACs, ${mname} ${metric}`;
      };
      const hide = () => { clearSelection(); tip.hide(); };
      function nearestPoint(e, radius) {
        const r = svgEl.getBoundingClientRect(), sx = r.width / W;
        const mx = (e.clientX - r.left) / sx, my = (e.clientY - r.top) / sx;
        let best = null, distance = Infinity;
        for (const d of rows) {
          const dx = xs(d.tmacs) - mx, dy = ys(d.y) - my;
          const candidateDistance = dx * dx + dy * dy - (d.front ? 30 : 0);
          if (candidateDistance < distance) { distance = candidateDistance; best = d; }
        }
        return Math.sqrt(Math.max(0, distance)) * sx < radius ? best : null;
      }
      svgEl.onpointermove = (e) => {
        if (e.pointerType !== "mouse") return;
        const point = nearestPoint(e, 72);
        if (point) show(point);
        else hide();
      };
      svgEl.onpointerleave = (e) => { if (e.pointerType === "mouse") hide(); };
      const seq = rows.slice().sort((a, b) => a.tmacs - b.tmacs || a.y - b.y);
      let k = -1;
      svgEl.onkeydown = (e) => {
        if (!["ArrowRight", "ArrowLeft", "Escape"].includes(e.key)) return;
        e.preventDefault();
        if (e.key === "Escape" || !seq.length) { k = -1; return hide(); }
        k = e.key === "ArrowRight" ? (k + 1) % seq.length : (k - 1 + seq.length) % seq.length;
        show(seq[k], {announce: true});
      };
      svgEl.onblur = hide;
      svgEl.onclick = (e) => {
        if (touchClick(e)) {
          const point = nearestPoint(e, 32);
          if (!point || tappedPoint === point) hide();
          else show(point, {pin: true, announce: true});
        } else if (!box.classList.contains("in-dlg")) {
          expandInto(`${esc(copy.results.heading)}: ${esc(st.bb)}`, box);
        }
      };
    }
    $(".chart-x", host).addEventListener("click", (e) => { e.stopPropagation(); if (!box.classList.contains("in-dlg")) expandInto(esc(copy.results.heading), box); });
    let width = chartBox.clientWidth;
    new ResizeObserver(() => {
      if (chartBox.clientWidth === width) return;
      width = chartBox.clientWidth;
      draw();
    }).observe(chartBox);
    draw();
  }

  // ================================================================== tables, round-1 01 format: one tab per backbone, rows grouped by
  // training, greyed "Paper order" button that wakes up once a column is sorted, "change vs. no loop". No bars.
  function table(host, views, { caption = true } = {}) {
    const st = { v: 0, sort: null, delta: false };
    host.innerHTML = `${caption ? `<p class="tbl-cap"></p>` : ""}
      <div class="tb-bar">
        ${views.length > 1 ? `<div class="tb-head"></div>` : ""}
        <div class="tb-tools"><label class="switch"><input type="checkbox" class="dl"> ${R.tableLabels.changeVsNoLoop}</label><button type="button" class="tbl-reset" disabled>${R.tableLabels.paperOrder}</button></div>
      </div>
      <div class="tbl-scroll"><table class="wt"></table></div>`;
    if (views.length > 1) tabs($(".tb-head", host), views.map((v, i) => ({ value: i, label: esc(v.name) })), 0, (i) => { st.v = i; st.sort = null; render(); }, "Backbone");
    const tbl = $("table", host), cap = $(".tbl-cap", host), reset = $(".tbl-reset", host);
    $(".dl", host).addEventListener("change", (e) => { st.delta = e.target.checked; render(); });
    reset.addEventListener("click", () => { st.sort = null; render(); });
    const decimals = (html) => { const t = html.replace(/<[^>]+>/g, "").trim(); const i = t.indexOf("."); return i < 0 ? 0 : t.length - i - 1; };
    function render() {
      const V = views[st.v], T = V.T;
      if (cap) cap.innerHTML = CAPTION[T.ref];
      const grouped = !st.sort && V.rows[0].tr != null;
      const geIdx = T.sup ? T.cols.length - 2 : -1;
      const th = (c, j) => {
        const s = st.sort && st.sort.j === j ? ` aria-sort="${st.sort.dir > 0 ? "ascending" : "descending"}" class="sorted"` : "";
        return `<th${s}><button type="button" data-j="${j}">${c.html}<i class="sort-i" aria-hidden="true"></i></button></th>`;
      };
      let head = `<thead>`;
      if (T.sup) head += `<tr class="gh"><th class="mcol"></th>${T.cols.map((c, j) => (j === geIdx ? `<th colspan="2" class="grp-h">${T.sup} ↑</th>` : j === geIdx + 1 ? "" : "<th></th>")).join("")}</tr>`;
      head += `<tr><th class="mcol">Method</th>${T.cols.map(th).join("")}</tr></thead>`;
      let rows = V.rows.slice();
      if (st.sort) rows.sort((a, b) => st.sort.dir * (a.cells[st.sort.j].v - b.cells[st.sort.j].v) || a.idx - b.idx);
      const base = st.delta ? V.rows.find((x) => /^No loop/.test(plainMethod(x.method))) : null;
      let body = "", prev = null;
      for (const r of rows) {
        if (grouped && r.tr !== prev) {
          body += `<tr class="grp"><th colspan="${T.cols.length + 1}" scope="rowgroup"><span class="grp-label">${r.tr}</span></th></tr>`;
          prev = r.tr;
        }
        const cells = r.cells.map((c, j) => {
          let dl = "";
          if (base && base !== r && !isNaN(c.v)) {
            const d = c.v - base.cells[j].v, dp = Math.max(decimals(c.html), decimals(base.cells[j].html)), good = T.cols[j].dir * d > 0;
            dl = `<span class="delta ${d === 0 ? "" : good ? "up" : "down"}">${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d).toFixed(dp)}</span>`;
          } else if (base === r) dl = '<span class="delta base">base</span>';
          return `<td>${c.html}${dl}</td>`;
        }).join("");
        const meth = r.method.replace(/<span class="cites">.*?<\/span>/g, "");
        body += `<tr class="${r.ours ? "ours" : ""}"><th scope="row" class="mcol">${meth}${!grouped && r.tr ? `<span class="trn">${r.tr}</span>` : ""}</th>${cells}</tr>`;
      }
      tbl.innerHTML = head + `<tbody>${body}</tbody>`;
      reset.disabled = !st.sort;
      math(host);
    }
    tbl.addEventListener("click", (e) => {
      const b = e.target.closest("th button"); if (!b) return;
      const j = +b.dataset.j, dir = views[st.v].T.cols[j].dir;
      if (!st.sort || st.sort.j !== j) st.sort = { j, dir: -dir };
      else if (st.sort.dir === -dir) st.sort.dir = dir; else st.sort = null;
      render();
      const nb = tbl.querySelector(`th button[data-j="${j}"]`); nb && nb.focus();
    });
    render();
  }
  $("#h-pareto").innerHTML = R.heading;
  $("#x-pareto").innerHTML = JC.paras(R.tradeOffIntroduction);
  math($("#x-pareto"));

  const paretoHost = $("#pareto");
  paretoHost.dataset.pending = "";
  whenNear($("#results"), async () => {
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js", {
        integrity: "sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i",
        crossOrigin: "anonymous",
      });
      pareto();
      dims();
    } catch {
      paretoHost.textContent = "The charts could not load. The benchmark tables are below.";
    } finally {
      delete paretoHost.dataset.pending;
    }
  }, "560px 0px");

  const byBackbone = bbSort([TB.t1, TB.t2].flatMap((T) => [...new Set(T.rows.map((r) => r.bb))].map((bb) => ({
    T, name: bb.startsWith("PixelUMM") ? bbShort(bb) : bb, rows: T.rows.filter((r) => r.bb === bb),
  }))), (v) => v.name);
  $("#h-tables").innerHTML = R.tablesHeading;
  $("#x-tables").innerHTML = JC.paras(R.tablesIntroduction); math($("#x-tables"));
  table($("#tbl"), byBackbone, { caption: false });
  table($("#tbl3"), [{ T: TB.t3, name: "Video", rows: TB.t3.rows }]);
})();
