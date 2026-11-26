// Abstract glossary, Fig. 2a samples beside it, gallery with detail panel, synced real videos, BibTeX footer,
// section headings and verbatim excerpts, rail.
(() => {
  const { P, D, SUPP, copy, $, $$, H, asset, full, adapted, RM, findSec, math, citeCards, bindCards, seg, tabs, openViewer, esc, plain, bbSort, whenNear, touchClick } = JC;

  bindCards($(".authors"), "a[href]", (link) =>
    `<span class="gc-h" aria-hidden="true">${esc(link.textContent)}</span>${esc(link.hostname)}`
  );

  // ================================================================== abstract with glossary popovers
  (function glossary() {
    // hover cards: content/01-home.md, "## glossary"
    const GLOSS = Object.entries(copy.home.glossary).map(([term, g]) => ({ term, match: g.appearsAs, def: g.text }));
    const el = $("#abs");
    if (window.JELLO_LIVE_COPY) el.innerHTML = JC.paras(copy.home.overview);
    GLOSS.forEach(({ match }, index) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = node.data.replace(/\s+/g, " ");
        const start = text.indexOf(match);
        if (start < 0 || node.parentElement.closest("a, button, .m")) continue;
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
    math(el);
    bindCards(el, ".term", (b) => {
      const g = GLOSS[+b.dataset.g];
      return `<span class="gc-h">${g.term}</span>${g.def}`;
    });
  })();

  // ================================================================== qualitative pairs (paper Fig. 4), round-1 01 gallery format:
  // backbone switch, three columns (sampler), no-loop image above the JELLO image, block-call badge top left.
  whenNear($("#qualitative"), () => {
    const Q = bbSort(D.qualitative, (q) => q.backbone);
    $("#h-qual").innerHTML = copy.samples.heading;
    const cap = $("#q4-cap");
    cap.innerHTML = copy.samples.caption; math(cap);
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
  });

  // ================================================================== gallery: arms side by side + synced detail panel
  whenNear($("#gallery"), () => {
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
      },
    };
    const st = { src: "supp", set: 0, item: 0, pc: [0.5, 0.45], Z: 3 };
    const host = $("#gal");
    const touchPrimary = matchMedia("(hover: none)");
    host.innerHTML = `<div class="gal-tabs"></div>
      <div class="gal-picks" role="group" aria-label="Prompt"></div>
      <p class="gal-prompt"></p>
      <div class="gal-row"></div>
      <div class="gal-actions"><div class="gal-z"></div><button type="button" class="btn btn-small gal-open">Open full size</button></div>
      <div class="gal-detail" aria-hidden="true"></div>`;
    seg($(".gal-z", host), [2, 3, 4].map((z) => ({ value: z, label: `×${z}` })), st.Z, (v) => { st.Z = v; detail(); }, "Detail magnification");
    const row = $(".gal-row", host), det = $(".gal-detail", host), picks = $(".gal-picks", host);
    function frame() {
      const src = SOURCES[st.src], tabHost = $(".gal-tabs", host);
      tabHost.innerHTML = "";
      if (src.sets.length > 1) tabs(tabHost, src.sets.map((s, i) => ({ value: i, label: s.name })), st.set, (v) => { st.set = v; st.item = Math.min(st.item, src.sets[v].items.length - 1); items(); }, "Backbone");
      items();
    }
    function items() {
      const set = SOURCES[st.src].sets[st.set];
      picks.innerHTML = set.items.map((it, i) => `<button type="button" aria-pressed="${i === st.item}" data-i="${i}" title="${esc(it.prompt || it.pickLabel || "")}"><img src="${it.pick}" alt="" width="512" height="512" loading="lazy" decoding="async">${it.pickLabel ? `<span>${esc(it.pickLabel)}</span>` : ""}</button>`).join("");
      show();
    }
    picks.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; st.item = +b.dataset.i; $$("button", picks).forEach((x) => x.setAttribute("aria-pressed", x === b)); show(); });
    const cropObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const crop = entry.target;
        crop.style.backgroundImage = `url("${crop.dataset.src}")`;
        cropObserver.unobserve(crop);
      }
    }, { rootMargin: "240px 0px" });
    function show() {
      const set = SOURCES[st.src].sets[st.set], it = set.items[st.item];
      $(".gal-prompt", host).innerHTML = it.prompt ? `“${esc(it.prompt)}”${it.seed != null ? ` <span class="seed">seed ${it.seed}</span>` : ""}` : "";
      row.style.setProperty("--n", it.imgs.length);
      det.style.setProperty("--n", it.imgs.length);
      row.innerHTML = it.imgs.map((m, k) => `<figure class="gi${m.ours ? " ours" : ""}"><button type="button" class="gi-img" data-k="${k}" aria-label="${touchPrimary.matches ? `Compare crop for ${esc(m.label)}` : `Open ${esc(m.label)} at full resolution`}"><img src="${asset(m.src)}" alt="${esc(m.label)}" width="512" height="512" loading="lazy" decoding="async"><span class="box"></span></button><figcaption><b>${m.label}</b><span>${m.sub || ""}</span></figcaption></figure>`).join("");
      cropObserver.disconnect();
      det.innerHTML = it.imgs.map((m) => `<div class="gd${m.ours ? " ours" : ""}" data-src="${asset(m.full)}"><span>${m.label}</span></div>`).join("");
      $$(".gd", det).forEach((crop) => cropObserver.observe(crop));
      detail();
    }
    function detail() {
      const fr = 1 / st.Z, x0 = Math.min(Math.max(st.pc[0] - fr / 2, 0), 1 - fr), y0 = Math.min(Math.max(st.pc[1] - fr / 2, 0), 1 - fr);
      $$(".gi-img .box", row).forEach((b) => Object.assign(b.style, { left: x0 * 100 + "%", top: y0 * 100 + "%", width: fr * 100 + "%", height: fr * 100 + "%" }));
      $$(".gd", det).forEach((crop) => {
        crop.style.backgroundSize = `${st.Z * 100}% ${st.Z * 100}%`;
        crop.style.backgroundPosition = `${(x0 / (1 - fr)) * 100}% ${(y0 / (1 - fr)) * 100}%`;
      });
    }
    function selectRegion(button, event) {
      const r = button.getBoundingClientRect();
      st.pc = event.detail === 0 && event.type === "click"
        ? [0.5, 0.5]
        : [(event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height];
      detail();
    }
    function openSample() {
      const set = SOURCES[st.src].sets[st.set];
      openViewer(set.items.map((it) => ({ title: `${set.name}${it.pickLabel ? ", " + esc(it.pickLabel) : ""}`, imgs: it.imgs, info: it.prompt ? `<p class="vw-prompt">“${esc(it.prompt)}”${it.seed != null ? ` <span class="vw-seed">seed ${it.seed}</span>` : ""}</p>` : "" })), st.item);
    }
    row.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const button = e.target.closest(".gi-img");
      if (button) selectRegion(button, e);
    });
    row.addEventListener("click", (e) => {
      const button = e.target.closest(".gi-img");
      if (!button) return;
      if (touchClick(e) || touchPrimary.matches) selectRegion(button, e);
      else openSample();
    });
    $(".gal-open", host).addEventListener("click", openSample);
    frame();
  });

  // ================================================================== real videos, side by side, one transport
  whenNear($("#vid"), () => {
    $("#h-video").innerHTML = copy.video.heading;
    $("#x-video").innerHTML = JC.paras(copy.video.introduction);
    math($("#x-video"));
    const V = SUPP.videos, host = $("#vid");
    const st = { clip: 0, k: 0, arms: new Set(V.arms.map((a) => a.arm)) };
    host.innerHTML = `<div class="vd-picks" role="group" aria-label="Video prompt">${V.clips.map((c, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" title="${esc(c.title)}"><img data-src="${asset(c.posters.jello)}" alt="" width="112" height="62" loading="lazy" decoding="async"><span>${esc(c.title)}</span></button>`).join("")}</div>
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
    whenNear(host, () => {
      $$(".vd-picks img", host).forEach((image) => { image.src = image.dataset.src; });
      loadPosters();
    });
    if (!RM) new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting && !playing && !host.dataset.started) { host.dataset.started = "1"; playAll(); } else if (!e.isIntersecting && playing) pauseAll(); }); }, { threshold: 0.4 }).observe(grid);
  });

  // ================================================================== BibTeX footer
  (function bib() {
    const BIB = copy.bibtex.entry; // content/09-bibtex.md
    $("#bib-code").textContent = BIB;
    $("#bib-dl").href = "data:text/plain;charset=utf-8," + encodeURIComponent(BIB + "\n");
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
    hint.hidden = false;
    button.addEventListener("click", copyCitation);
    block.addEventListener("click", () => {
      if (getSelection().isCollapsed) copyCitation();
    });
  })();

  // ================================================================== section headings and introductions
  if (window.JELLO_LIVE_COPY) {
    $("#h-method").innerHTML = copy.method.heading;
    $("#x-method").innerHTML = `<p class="lede">${copy.method.introduction}</p>`;
    $("#h-search").innerHTML = copy.search.heading;
    $("#x-select").innerHTML = copy.search.introduction;
    $("#h-sched").innerHTML = copy.schedules.heading;
    $("#x-pattern").innerHTML = copy.schedules.introduction;
  }
  $$("#method, #schedules").forEach((section) => whenNear(section, () => math(section)));

  JC.rail();
})();
