// Abstract glossary, media comparisons, and citation controls.
(() => {
  const { D, SUPP, copy, $, $$, asset, full, adapted, RM, findSec, bindCards, seg, tabs, openViewer, esc, plain, bbSort, whenNear } = JC;

  bindCards($(".authors"), "a[href]", (link) =>
    `<span class="gc-h" aria-hidden="true">${esc(link.textContent)}</span>${esc(link.hostname)}`
  );

  // ================================================================== abstract with glossary popovers
  (function glossary() {
    const secHTML = (id) => findSec(id).blocks.filter((b) => b.html).map((b) => b.html).join(" ");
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
      { term: "Lamarckian evolution", match: "Lamarckian Optimization", definition: copy.glossary.lamarckianEvolution },
      { term: "Human preference proxies", match: "human preference proxies", from: ["sec:method:inner", ["We use ImageReward"]], note: copy.glossary.humanPreferenceProxies },
      { term: "DPG-Bench", match: "DPG-Bench", from: ["sec:exp:setup", ["prompt following with DPG-Bench"]] },
      { term: "Test-time scaling (TTS)", match: "test-time scaling (TTS)", from: ["sec:related", ["all spend compute on selecting among candidates"]] },
    ];
    const el = $("#abs");
    GLOSS.forEach(({ match }, index) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = node.data.replace(/\s+/g, " ");
        const start = text.indexOf(match);
        if (start < 0 || node.parentElement.closest("button")) continue;
        node.data = text;
        const term = node.splitText(start);
        term.splitText(match.length);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "term";
        button.dataset.g = index;
        button.setAttribute("aria-expanded", "false");
        button.textContent = match;
        term.replaceWith(button);
        break;
      }
    });
    const strip = (h) => h.replace(/\s*<span class="cites">.*?<\/span>/g, "");
    bindCards(el, ".term", (b) => {
      const g = GLOSS[+b.dataset.g];
      if (g.definition == null) {
        const [section, phrases] = g.from;
        const text = secHTML(section);
        g.definition = phrases.map((phrase) => sentence(text, phrase)).filter(Boolean).join(" ");
      }
      const body = g.definition ? plain(strip(g.definition)) : adapted(g.pink);
      return `<span class="gc-h">${g.term}</span>${body}${g.note ? ` ${esc(g.note)}` : ""}`;
    });
  })();

  // Qualitative comparisons grouped by backbone and sampler.
  (function qualitative() {
    const Q = bbSort(D.qualitative, (q) => q.backbone);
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
          <button type="button" class="q4-img${o}" data-k="${k}" aria-label="${calls} ${l} — open ${esc(q.backbone)}, ${esc(p.column)} at full size">
            <img src="${asset(src)}" alt="${l}: ${esc(p.prompt)}" loading="lazy" decoding="async" width="512" height="512">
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
    const sets = bbSort(G.backbones, (backbone) => backbone.key).map((backbone) => ({
      name: backbone.name,
      items: G.prompts.map((sample) => {
        const path = (template, arm) => template.replace("<arm>", arm).replace("<NNN>", nnn(sample.index));
        return {
          pick: asset(path(backbone.path, "jello")),
          prompt: sample.prompt,
          seed: sample.seed,
          imgs: backbone.arms.map((arm) => ({
            src: path(backbone.path, arm.arm),
            full: path(backbone.full, arm.arm),
            label: arm.name,
            ours: arm.ours,
            sub: `T = ${arm.T}, ${arm.blockCalls} block calls`,
          })),
        };
      }),
    }));
    const st = { set: 0, item: 0, pc: [0.5, 0.45], Z: 3 };
    const host = $("#gal");
    host.innerHTML = `<div class="gal-tabs"></div>
      <div class="gal-picks" role="group" aria-label="Prompt"></div>
      <p class="gal-prompt"></p>
      <div class="gal-row"></div>
      <div class="gal-z"></div>
      <div class="gal-detail" aria-hidden="true"></div>`;
    seg($(".gal-z", host), [2, 3, 4].map((z) => ({ value: z, label: `×${z}` })), st.Z, (v) => { st.Z = v; detail(); }, "Detail magnification");
    const row = $(".gal-row", host), det = $(".gal-detail", host), picks = $(".gal-picks", host);
    tabs($(".gal-tabs", host), sets.map((set, i) => ({ value: i, label: set.name })), st.set, (i) => {
      st.set = i;
      st.item = Math.min(st.item, sets[i].items.length - 1);
      items();
    }, "Backbone");

    function items() {
      picks.innerHTML = sets[st.set].items.map((item, i) =>
        `<button type="button" aria-pressed="${i === st.item}" data-i="${i}" title="${esc(item.prompt)}"><img src="${item.pick}" alt="" width="512" height="512" loading="lazy" decoding="async"></button>`
      ).join("");
      show();
    }
    picks.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; st.item = +b.dataset.i; $$("button", picks).forEach((x) => x.setAttribute("aria-pressed", x === b)); show(); });
    let loadDetails = false;
    function show() {
      const it = sets[st.set].items[st.item];
      $(".gal-prompt", host).innerHTML = it.prompt ? `“${esc(it.prompt)}”${it.seed != null ? ` <span class="seed">seed ${it.seed}</span>` : ""}` : "";
      row.style.setProperty("--n", it.imgs.length);
      det.style.setProperty("--n", it.imgs.length);
      row.innerHTML = it.imgs.map((m, k) => `<figure class="gi${m.ours ? " ours" : ""}"><button type="button" class="gi-img" data-k="${k}" aria-label="Open ${esc(m.label)} at full resolution"><img src="${asset(m.src)}" alt="${esc(m.label)}" width="512" height="512" loading="lazy" decoding="async"><span class="box"></span></button><figcaption><b>${m.label}</b><span>${m.sub || ""}</span></figcaption></figure>`).join("");
      det.innerHTML = it.imgs.map((m) => `<div class="gd${m.ours ? " ours" : ""}" data-src="${asset(m.full)}"><span>${m.label}</span></div>`).join("");
      detail();
    }
    function detail() {
      const fr = 1 / st.Z, x0 = Math.min(Math.max(st.pc[0] - fr / 2, 0), 1 - fr), y0 = Math.min(Math.max(st.pc[1] - fr / 2, 0), 1 - fr);
      $$(".gi-img .box", row).forEach((b) => Object.assign(b.style, { left: x0 * 100 + "%", top: y0 * 100 + "%", width: fr * 100 + "%", height: fr * 100 + "%" }));
      $$(".gd", det).forEach((c) => { if (loadDetails) c.style.backgroundImage = `url("${c.dataset.src}")`; c.style.backgroundSize = `${st.Z * 100}% ${st.Z * 100}%`; c.style.backgroundPosition = `${(x0 / (1 - fr)) * 100}% ${(y0 / (1 - fr)) * 100}%`; });
    }
    row.addEventListener("pointermove", (e) => {
      const b = e.target.closest(".gi-img"); if (!b) return;
      const r = b.getBoundingClientRect(); st.pc = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; detail();
    });
    row.addEventListener("click", (e) => {
      const b = e.target.closest(".gi-img"); if (!b) return;
      const set = sets[st.set];
      openViewer(set.items.map((it) => ({ title: `${set.name}`, imgs: it.imgs, info: it.prompt ? `<p class="vw-prompt">“${esc(it.prompt)}”${it.seed != null ? ` <span class="vw-seed">seed ${it.seed}</span>` : ""}</p>` : "" })), st.item);
    });
    whenNear(det, () => { loadDetails = true; detail(); });
    items();
  })();

  // ================================================================== real videos, side by side, one transport
  (function videos() {
    const V = SUPP.videos, host = $("#vid");
    const st = { clip: 0, k: 0, arms: new Set(V.arms.map((a) => a.arm)) };
    host.innerHTML = `<div class="vd-picks" role="group" aria-label="Video prompt">${V.clips.map((c, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" title="${esc(c.title)}"><img src="${asset(c.posters.jello)}" alt="" width="112" height="62" loading="lazy" decoding="async"><span>${esc(c.title)}</span></button>`).join("")}</div>
      <div class="vd-ctl"><span class="vd-k"></span><span class="vd-arms" role="group" aria-label="Methods shown">${V.arms.map((a) => `<label class="chip${a.ours ? " ours" : ""}"><input type="checkbox" checked data-arm="${a.arm}">${a.name}</label>`).join("")}</span></div>
      <div class="vd-grid"></div>
      <div class="vd-transport">
        <button type="button" class="vd-play" aria-label="Play"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="i-play" d="M4.5 2.8v10.4L13 8z"/><path class="i-pause" d="M4 2.5h3v11H4z M9 2.5h3v11H9z"/></svg></button>
        <input type="range" class="vd-range" min="0" max="${V.frames - 1}" value="0" aria-label="Frame">
        <span class="vd-t num"></span>
      </div>
      <p class="vd-prompt"></p>`;
    seg($(".vd-k", host), copy.video.sampleLabels.map((label, k) => ({ value: k, label: esc(label) })), st.k, (v) => { st.k = v; load(); }, "Seed");
    const grid = $(".vd-grid", host), range = $(".vd-range", host), tlab = $(".vd-t", host), playBtn = $(".vd-play", host);
    let vids = [], playing = false, raf = 0, showPosters = false;
    const fps = V.fps;
    function load() {
      const c = V.clips[st.clip];
      const arms = V.arms.filter((a) => st.arms.has(a.arm));
      grid.style.setProperty("--n", arms.length);
      grid.innerHTML = arms.map((a) => `<figure class="vd${a.ours ? " ours" : ""}"><video muted loop playsinline preload="none" data-poster="${asset(c.posters[a.arm].replace("-0.webp", `-${st.k}.webp`))}" src="${asset(c.files[a.arm][st.k])}" width="${V.size[0]}" height="${V.size[1]}"></video><figcaption><b>${a.name}</b><span>T = ${a.T}, ${a.blockCalls} block calls</span></figcaption></figure>`).join("");
      vids = $$("video", grid);
      if (showPosters) loadPosters();
      $(".vd-prompt", host).innerHTML = `“${esc(c.prompt)}” <span class="seed">seed ${c.seed}</span>`;
      range.value = 0; tick(true);
      if (playing) playAll();
    }
    function loadPosters() {
      showPosters = true;
      vids.forEach((video) => { video.poster = video.dataset.poster; });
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
    range.addEventListener("input", () => { if (playing) pauseAll(); const t = +range.value / fps; vids.forEach((v) => {
      v.preload = "metadata";
      v.currentTime = t;
    }); tlab.textContent = `${t.toFixed(1)} s / ${(V.frames / fps).toFixed(1)} s`; });
    $(".vd-picks", host).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; st.clip = +b.dataset.i; $$(".vd-picks button", host).forEach((x) => x.setAttribute("aria-pressed", x === b)); load(); });
    $(".vd-arms", host).addEventListener("change", (e) => { const a = e.target.dataset.arm; if (e.target.checked) st.arms.add(a); else if (st.arms.size > 1) st.arms.delete(a); else e.target.checked = true; load(); });
    load();
    whenNear(grid, loadPosters);
    if (!RM) new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting && !playing && !host.dataset.started) { host.dataset.started = "1"; playAll(); } else if (!e.isIntersecting && playing) pauseAll(); }); }, { threshold: 0.4 }).observe(grid);
  })();

  const live = $("#live"), block = $("#bib-block"), hint = $("#bib-hint"), button = $("#bib-copy");
  let copyTimer;
  const copyCitation = async () => {
    const code = $("#bib-code");
    try {
      await navigator.clipboard.writeText(code.textContent);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      if (!document.execCommand("copy")) {
        live.textContent = "BibTeX selected for copying";
        return;
      }
    }
    block.classList.add("done");
    button.textContent = hint.textContent = "Copied";
    live.textContent = "BibTeX copied";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      block.classList.remove("done");
      hint.textContent = "Click to copy";
      button.textContent = "Copy";
      live.textContent = "";
    }, 1600);
  };
  button.hidden = false;
  button.addEventListener("click", copyCitation);
  block.addEventListener("click", () => {
    if (getSelection().isCollapsed) copyCitation();
  });
})();
