// Abstract glossary, Fig. 2a samples beside it, gallery with detail panel, synced real videos, BibTeX footer,
// section headings and verbatim excerpts, rail.
(() => {
  const { P, D, SUPP, $, $$, H, asset, full, adapted, RM, findSec, blocksOf, sent, math, citeCards, bindCards, seg, tabs, openViewer, esc, secHead, plain, bbSort } = JC;

  // ================================================================== abstract with glossary popovers
  (function glossary() {
    const secHTML = (id) => findSec(id).blocks.filter((b) => b.html).map((b) => b.html).join(" ");
    const secNum = (id) => "Sec. " + JC.secNum(id);
    function sentence(html, key) {
      const i = html.indexOf(key); if (i < 0) return null;
      const re = /(?<!\b(?:vs|Sec|Secs|Tab|Tabs|Fig|Figs|Eq|al|e\.g|i\.e))\.\s+(?=[A-Z<])/g;
      let start = 0, end = html.length, m;
      while ((m = re.exec(html))) { const p = m.index + 1; if (p <= i) start = m.index + m[0].length; else { end = p; break; } }
      return html.slice(start, end).trim();
    }
    const GLOSS = [
      { term: "DiT", match: "Diffusion transformers (DiTs)", from: ["sec:intro", ["Diffusion transformers (DiTs)"]], pink: "A diffusion model whose denoiser is a stack of transformer blocks; every denoising step runs the whole stack once." },
      { term: "Loop schedule", match: "loop schedules", from: ["sec:method:schedules", ["A schedule is a matrix", "Thus, a block is executed"]] },
      { term: "Loop Guidance", match: "Loop Guidance", from: ["sec:related", ["Dense Token Loop and Loop Guidance"]] },
      { term: "Adapters (NoRA)", match: "lightweight adapter training", from: ["sec:method:inner", ["We use NoRA adapters"]] },
      { term: "Lamarckian evolution", match: "Lamarckian Optimization", from: ["sec:method:inner", ["Survivors keep their adapted weights", "This is known as Lamarckian evolution"]] },
      { term: "Human preference proxies", match: "human preference proxies", from: ["sec:method:inner", ["We use ImageReward"]] },
      { term: "DPG-Bench", match: "DPG-Bench", from: ["sec:exp:setup", ["prompt following with DPG-Bench"]] },
      { term: "Test-time scaling (TTS)", match: "test-time scaling (TTS)", from: ["sec:related", ["all spend compute on selecting among candidates"]] },
    ];
    GLOSS.forEach((g) => { const html = secHTML(g.from[0]); g.def = g.from[1].map((k) => sentence(html, k)).filter(Boolean).join(" "); g.src = secNum(g.from[0]); });
    let html = P.abstract;
    GLOSS.forEach((g, i) => {
      const re = new RegExp(g.match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"); let m, pos = -1;
      while ((m = re.exec(html))) { const before = html.slice(0, m.index); if (before.lastIndexOf("<") > before.lastIndexOf(">")) continue; if ((before.match(/<button class="term/g) || []).length > (before.match(/<\/button>/g) || []).length) continue; pos = m.index; break; }
      if (pos < 0) return;
      html = html.slice(0, pos) + `<button type="button" class="term" data-g="${i}" aria-expanded="false">${g.match}</button>` + html.slice(pos + g.match.length);
    });
    const el = $("#abs"); el.innerHTML = html; math(el);
    const strip = (h) => h.replace(/\s*<span class="cites">.*?<\/span>/g, "");
    bindCards(el, ".term", (b) => {
      const g = GLOSS[+b.dataset.g];
      const body = g.def ? plain(strip(g.def)) : adapted(g.pink);
      return `<span class="gc-h">${g.term}</span>${body}`;
    });
  })();

  // ================================================================== qualitative pairs (paper Fig. 4), round-1 01 gallery format:
  // backbone switch, three columns (sampler), no-loop image above the JELLO image, block-call badge top left.
  (function qualitative() {
    const F = P.floats["fig:qualitative"], Q = bbSort(D.qualitative, (q) => q.backbone);
    const lead = F.caption.match(/^<strong>(.*?)\.?<\/strong>/);
    $("#h-qual").textContent = lead ? lead[1] : "Qualitative results by backbone";
    const cap = $("#q4-cap");
    cap.innerHTML = plain(F.caption.replace(/^<strong>.*?<\/strong>\s*/, "")); math(cap);
    const grid = $("#q4-grid");
    const items = (q) => q.pairs.map((p) => ({
      title: `${esc(q.backbone)}, ${esc(p.column)}`,
      imgs: [{ src: p.noloop, full: full(p.noloop), label: "No loop", sub: `${p.callsNoloop} block calls` }, { src: p.jello, full: full(p.jello), label: "JELLO", ours: true, sub: `${p.callsJello} block calls` }],
      info: `<p class="vw-prompt">“${esc(p.prompt)}” <span class="vw-seed">seed ${p.seed}</span></p>`,
    }));
    function show(i) {
      const q = Q[i];
      grid.innerHTML = q.pairs.map((p, k) => `<div class="q4-col">
          <p class="q4-h">${esc(p.column)}</p>
          ${[["No loop", p.noloop, p.callsNoloop, ""], ["JELLO", p.jello, p.callsJello, " ours"]].map(([l, src, calls, o]) => `
          <button type="button" class="q4-img${o}" data-k="${k}" aria-label="Open ${esc(q.backbone)}, ${esc(p.column)}, ${l}, full size">
            <img src="${asset(src)}" alt="${l}: ${esc(p.prompt.slice(0, 120))}" loading="lazy" width="512" height="512">
            <span class="calls num">${calls}</span><span class="q4-lab">${l}</span>
          </button>`).join("")}
        </div>`).join("");
      grid.onclick = (e) => { const b = e.target.closest(".q4-img"); if (b) openViewer(items(q), +b.dataset.k); };
    }
    seg($("#q4-tabs"), Q.map((q, i) => ({ value: i, label: esc(q.backbone) })), 0, show, "Backbone");
    show(0);
  })();

  // ================================================================== gallery: arms side by side + synced detail panel
  (function gallery() {
    const G = SUPP.gallery;
    const nnn = (i) => String(i).padStart(3, "0");
    const SOURCES = {
      supp: {
        label: "Supplement gallery",
        sets: bbSort(G.backbones, (b) => b.key).map((bb) => ({
          name: bb.name,
          items: G.prompts.map((p) => ({
            pick: asset(bb.path.replace("<arm>", "jello").replace("<NNN>", nnn(p.index))),
            prompt: p.prompt, seed: p.seed,
            imgs: bb.arms.map((a) => ({ src: bb.path.replace("<arm>", a.arm).replace("<NNN>", nnn(p.index)), full: bb.full.replace("<arm>", a.arm).replace("<NNN>", nnn(p.index)), label: a.name, ours: a.ours, sub: `T = ${a.T}, ${a.blockCalls} block calls` })),
          })),
        })),
        note: adapted(`Same prompt and seed in every column; seed = 2026 + prompt index. These images are print resolution, ${Math.min(...G.backbones.map((b) => b.px))}–${Math.max(...G.backbones.map((b) => b.px))} px.`),
      },
    };
    const st = { src: "supp", set: 0, item: 0, pc: [0.5, 0.45], Z: 3 };
    const host = $("#gal");
    host.innerHTML = `<div class="gal-tabs"></div>
      <div class="gal-picks" role="group" aria-label="Prompt"></div>
      <p class="gal-prompt"></p>
      <div class="gal-row"></div>
      <div class="gal-detail-h"><span>${adapted("Detail: move over any image; every column shows the same region.")}</span><span class="gal-z"></span></div>
      <div class="gal-detail" aria-hidden="true"></div>
      <p class="gal-note"></p>`;
    seg($(".gal-z", host), [2, 3, 4].map((z) => ({ value: z, label: `×${z}` })), st.Z, (v) => { st.Z = v; detail(); }, "Detail magnification");
    const row = $(".gal-row", host), det = $(".gal-detail", host), picks = $(".gal-picks", host);
    function frame() {
      const src = SOURCES[st.src], tabHost = $(".gal-tabs", host);
      tabHost.innerHTML = "";
      if (src.sets.length > 1) tabs(tabHost, src.sets.map((s, i) => ({ value: i, label: s.name })), st.set, (v) => { st.set = v; st.item = Math.min(st.item, src.sets[v].items.length - 1); items(); }, "Backbone");
      $(".gal-note", host).innerHTML = src.note;
      items();
    }
    function items() {
      const set = SOURCES[st.src].sets[st.set];
      picks.innerHTML = set.items.map((it, i) => `<button type="button" aria-pressed="${i === st.item}" data-i="${i}" title="${esc(it.prompt || it.pickLabel || "")}"><img src="${it.pick}" alt="">${it.pickLabel ? `<span>${esc(it.pickLabel)}</span>` : ""}</button>`).join("");
      show();
    }
    picks.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; st.item = +b.dataset.i; $$("button", picks).forEach((x) => x.setAttribute("aria-pressed", x === b)); show(); });
    function show() {
      const set = SOURCES[st.src].sets[st.set], it = set.items[st.item];
      $(".gal-prompt", host).innerHTML = it.prompt ? `“${esc(it.prompt)}”${it.seed != null ? ` <span class="seed">seed ${it.seed}</span>` : ""}` : "";
      row.style.setProperty("--n", it.imgs.length);
      det.style.setProperty("--n", it.imgs.length);
      row.innerHTML = it.imgs.map((m, k) => `<figure class="gi${m.ours ? " ours" : ""}"><button type="button" class="gi-img" data-k="${k}" aria-label="Open ${esc(m.label)} at full resolution"><img src="${asset(m.src)}" alt="${esc(m.label)}"><span class="box"></span></button><figcaption><b>${m.label}</b><span>${m.sub || ""}</span></figcaption></figure>`).join("");
      det.innerHTML = it.imgs.map((m) => `<div class="gd${m.ours ? " ours" : ""}" style="background-image:url('${asset(m.full)}')"><span>${m.label}</span></div>`).join("");
      detail();
    }
    function detail() {
      const fr = 1 / st.Z, x0 = Math.min(Math.max(st.pc[0] - fr / 2, 0), 1 - fr), y0 = Math.min(Math.max(st.pc[1] - fr / 2, 0), 1 - fr);
      $$(".gi-img .box", row).forEach((b) => Object.assign(b.style, { left: x0 * 100 + "%", top: y0 * 100 + "%", width: fr * 100 + "%", height: fr * 100 + "%" }));
      $$(".gd", det).forEach((c) => { c.style.backgroundSize = `${st.Z * 100}% ${st.Z * 100}%`; c.style.backgroundPosition = `${(x0 / (1 - fr)) * 100}% ${(y0 / (1 - fr)) * 100}%`; });
    }
    row.addEventListener("pointermove", (e) => {
      const b = e.target.closest(".gi-img"); if (!b) return;
      const r = b.getBoundingClientRect(); st.pc = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; detail();
    });
    row.addEventListener("click", (e) => {
      const b = e.target.closest(".gi-img"); if (!b) return;
      const set = SOURCES[st.src].sets[st.set];
      openViewer(set.items.map((it) => ({ title: `${set.name}${it.pickLabel ? ", " + esc(it.pickLabel) : ""}`, imgs: it.imgs, info: it.prompt ? `<p class="vw-prompt">“${esc(it.prompt)}”${it.seed != null ? ` <span class="vw-seed">seed ${it.seed}</span>` : ""}</p>` : "" })), st.item);
    });
    frame();
  })();

  // ================================================================== real videos, side by side, one transport
  (function videos() {
    $("#h-video").innerHTML = secHead("sec:exp:video");
    const xv = $("#x-video"); xv.innerHTML = plain(sent("sec:exp:video", 0, "Compared with a 32-step", 2));
    const V = SUPP.videos, host = $("#vid");
    const st = { clip: 0, k: 0, arms: new Set(V.arms.map((a) => a.arm)) };
    host.innerHTML = `<div class="vd-picks" role="group" aria-label="Video prompt">${V.clips.map((c, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" title="${esc(c.title)}"><img src="${asset(c.posters.jello)}" alt=""><span>${esc(c.title)}</span></button>`).join("")}</div>
      <div class="vd-ctl"><span class="vd-k"></span><span class="vd-arms" role="group" aria-label="Methods shown">${V.arms.map((a) => `<label class="chip${a.ours ? " ours" : ""}"><input type="checkbox" checked data-arm="${a.arm}">${a.name}</label>`).join("")}</span></div>
      <div class="vd-grid"></div>
      <div class="vd-transport">
        <button type="button" class="vd-play" aria-label="Play"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="i-play" d="M4.5 2.8v10.4L13 8z"/><path class="i-pause" d="M4 2.5h3v11H4z M9 2.5h3v11H9z"/></svg></button>
        <input type="range" class="vd-range" min="0" max="${V.frames - 1}" value="0" aria-label="Frame">
        <span class="vd-t num"></span>
      </div>
      <p class="vd-prompt"></p>`;
    seg($(".vd-k", host), [0, 1].map((k) => ({ value: k, label: k === 0 ? adapted("First sample") : adapted("Second sample") })), st.k, (v) => { st.k = v; load(); }, "Sample");
    const grid = $(".vd-grid", host), range = $(".vd-range", host), tlab = $(".vd-t", host), playBtn = $(".vd-play", host);
    let vids = [], playing = false, raf = 0;
    const fps = V.fps;
    function load() {
      const c = V.clips[st.clip];
      const arms = V.arms.filter((a) => st.arms.has(a.arm));
      grid.style.setProperty("--n", arms.length);
      grid.innerHTML = arms.map((a) => `<figure class="vd${a.ours ? " ours" : ""}"><video muted loop playsinline preload="auto" poster="${asset(c.posters[a.arm].replace("-0.webp", `-${st.k}.webp`))}" src="${asset(c.files[a.arm][st.k])}" width="${V.size[0]}" height="${V.size[1]}"></video><figcaption><b>${a.name}</b><span>T = ${a.T}, ${a.blockCalls} block calls</span></figcaption></figure>`).join("");
      vids = $$("video", grid);
      $(".vd-prompt", host).innerHTML = `“${esc(c.prompt)}” <span class="seed">seed ${c.seed}</span>`;
      range.value = 0; tick(true);
      if (playing) playAll();
    }
    const master = () => vids[0];
    function tick(once) {
      const m = master();
      if (m) {
        const t = m.currentTime;
        range.value = Math.min(V.frames - 1, Math.round(t * fps));
        tlab.textContent = `${t.toFixed(1)} s / ${(V.frames / fps).toFixed(1)} s`;
        vids.slice(1).forEach((v) => { if (Math.abs(v.currentTime - t) > 0.06 && v.readyState >= 2) v.currentTime = t; });
      }
      if (!once && playing) raf = requestAnimationFrame(() => tick());
    }
    function playAll() { playing = true; playBtn.classList.add("on"); playBtn.setAttribute("aria-label", "Pause"); const t = master() ? master().currentTime : 0; vids.forEach((v) => { v.currentTime = t; v.play().catch(() => {}); }); cancelAnimationFrame(raf); tick(); }
    function pauseAll() { playing = false; playBtn.classList.remove("on"); playBtn.setAttribute("aria-label", "Play"); vids.forEach((v) => v.pause()); cancelAnimationFrame(raf); tick(true); }
    playBtn.addEventListener("click", () => (playing ? pauseAll() : playAll()));
    range.addEventListener("input", () => { if (playing) pauseAll(); const t = +range.value / fps; vids.forEach((v) => (v.currentTime = t)); tlab.textContent = `${t.toFixed(1)} s / ${(V.frames / fps).toFixed(1)} s`; });
    $(".vd-picks", host).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; st.clip = +b.dataset.i; $$(".vd-picks button", host).forEach((x) => x.setAttribute("aria-pressed", x === b)); load(); });
    $(".vd-arms", host).addEventListener("change", (e) => { const a = e.target.dataset.arm; if (e.target.checked) st.arms.add(a); else if (st.arms.size > 1) st.arms.delete(a); else e.target.checked = true; load(); });
    load();
    if (!RM) new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting && !playing && !host.dataset.started) { host.dataset.started = "1"; playAll(); } else if (!e.isIntersecting && playing) pauseAll(); }); }, { threshold: 0.4 }).observe(grid);
  })();

  // ================================================================== BibTeX footer
  (function bib() {
    const BIB = `@article{zhu2026jello,
  title   = {${P.title.replace(/<[^>]+>/g, "")}},
  author  = {Zhu, Leo and Shrivastava, Abhinav and Aggarwal, Anirud},
  journal = {arXiv preprint arXiv:XXXX.XXXXX},
  year    = {2026}
}`;
    $("#bib-code").textContent = BIB;
    $("#bib-dl").href = "data:text/plain;charset=utf-8," + encodeURIComponent(BIB + "\n");
    const live = $("#live"), block = $("#bib-block"), hint = $("#bib-hint"), btn = $("#bib-copy");
    const copy = async () => {
      try { await navigator.clipboard.writeText(BIB); } catch { const r = document.createRange(); r.selectNodeContents($("#bib-code")); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand("copy"); }
      block.classList.add("done"); hint.textContent = "Copied"; btn.textContent = "Copied"; live.textContent = "BibTeX copied";
      setTimeout(() => { block.classList.remove("done"); hint.textContent = "Click to copy"; btn.textContent = "Copy"; }, 1600);
    };
    btn.addEventListener("click", copy);
    block.addEventListener("click", copy);
    block.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); copy(); } });
  })();

  // ================================================================== section headings and verbatim excerpts
  // (runs after method.js, so the page owns these elements)
  (function headings() {
    $("#h-method").textContent = secHead("sec:method");
    $("#x-method").innerHTML = `<p class="lede">${plain(sent("sec:intro", 2, "Rather than prescribing"))} ${plain(sent("sec:intro", 2, "Through this, JELLO learns"))}</p>`;
    $("#h-search").textContent = secHead("sec:method:search");
    $("#x-select").innerHTML = plain(sent("sec:method:search", 4, "Each generation scores", 2));
    $("#h-sched").textContent = secHead("sec:method:schedules");
    $("#x-pattern").innerHTML = plain(blocksOf("sec:exp:ablation")[1].html);
    ["#x-method", "#x-select", "#x-pattern"].forEach((id) => math($(id)));
  })();

  JC.rail();
})();
