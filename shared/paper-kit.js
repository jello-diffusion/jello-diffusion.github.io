// Small helpers for rendering window.JELLO_PAPER (paper.js) and window.JELLO_DATA (data.js).
// Pages may use these as-is or write their own markup; the paper text itself must stay verbatim.
//
//   <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
//   <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
//   <script src="../../shared/paper.js"></script><script src="../../shared/data.js"></script>
//   <script src="../../shared/paper-kit.js"></script>
(() => {
  const P = window.JELLO_PAPER, D = window.JELLO_DATA;
  const here = document.currentScript?.src || location.href;
  const SITE = new URL("..", here).href; // website/ root, so "assets/…" paths resolve from any page depth

  const asset = (p) => (p && !/^(https?:|data:|\/)/.test(p) ? SITE + p : p);

  function loadAsset(tag, attrs) {
    return new Promise((resolve, reject) => {
      const element = Object.assign(document.createElement(tag), attrs);
      element.onload = resolve;
      element.onerror = () => reject(new Error(`Could not load ${element.src || element.href}`));
      document.head.append(element);
    });
  }
  const loadScript = (src, attrs) => loadAsset("script", { ...attrs, src });
  const loadStyle = (href, attrs) => loadAsset("link", { ...attrs, href, rel: "stylesheet" });

  const katexBase = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
  let mathReady;
  async function math(root = document) {
    if (!root.querySelector("span.m:not([data-done]), .m-display:not([data-done])")) return;
    const crossOrigin = "anonymous";
    mathReady ??= Promise.all([
      loadStyle(katexBase + "katex.min.css", {
        crossOrigin,
        integrity: "sha384-nB0miv6/jRmo5UMMR1wu3Gz6NLsoTkbqJghGIsx//Rlm+ZU03BU6SQNC66uf4l5+",
      }),
      window.katex || loadScript(katexBase + "katex.min.js", {
        crossOrigin,
        integrity: "sha384-7zkQWkzuo3B5mTepMUcHkMB5jZaolc2xDwL6VFqjFALcbeS9Ggm/Yr2r3Dy4lfFg",
      }),
    ]).then(() => true, () => false);
    if (!await mathReady || !root.isConnected) return;
    root.querySelectorAll("span.m:not([data-done])").forEach((el) => {
      try { katex.render(el.textContent, el, { throwOnError: false }); } catch {}
      el.dataset.done = "1";
    });
    root.querySelectorAll(".m-display:not([data-done])").forEach((el) => {
      const tex = el.textContent + (el.dataset.eq ? `\\tag{${el.dataset.eq}}` : "");
      try { katex.render(tex, el, { displayMode: true, throwOnError: false }); } catch {}
      el.dataset.done = "1";
    });
  }

  function blocksHTML(blocks, { floats = "slot" } = {}) {
    return blocks.map((b) => {
      if (b.type === "float") return floats === "inline" ? floatHTML(b.ref) : `<div class="float-slot" data-float="${b.ref}"></div>`;
      if (b.html.startsWith('<span class="m-display"') && !b.lead) return `<div class="eq">${b.html}</div>`;
      return b.lead ? `<p><strong class="run-in">${b.lead}</strong> ${b.html}</p>` : `<p>${b.html}</p>`;
    }).join("\n");
  }

  function sectionHTML(sec, opts = {}) {
    const h = opts.h || 2;
    let out = `<section id="${sec.id}" class="paper-section">
      <h${h}><span class="secnum">${sec.num}</span> ${sec.title}</h${h}>
      ${blocksHTML(sec.blocks, opts)}`;
    for (const sub of sec.subsections) {
      out += `<section id="${sub.id}" class="paper-subsection"><h${h + 1}><span class="secnum">${sub.num}</span> ${sub.title}</h${h + 1}>
        ${blocksHTML(sub.blocks, opts)}</section>`;
    }
    return out + "</section>";
  }

  function floatLabel(f) {
    return { figure: "Figure", table: "Table", algorithm: "Algorithm" }[f.kind] + " " + f.num + ".";
  }

  function floatHTML(ref) {
    const f = P.floats[ref];
    if (!f) return "";
    const cap = `<figcaption><span class="float-label">${floatLabel(f)}</span> ${f.caption}</figcaption>`;
    if (f.kind === "table") return `<figure class="paper-float paper-table-float" id="${ref}">${cap}<div class="table-scroll">${f.html}</div></figure>`;
    if (f.kind === "algorithm") return `<figure class="paper-float paper-algorithm" id="${ref}">${cap}<div class="alg-body">${f.html}</div></figure>`;
    return `<figure class="paper-float" id="${ref}"><img src="${asset(f.static)}" alt="${floatLabel(f)}" loading="lazy">${cap}</figure>`;
  }

  function referencesHTML() {
    return `<ol class="references">${P.references.map((r) =>
      `<li id="ref-${r.n}" value="${r.n}"><span class="ref-authors">${r.authors}.</span> <span class="ref-title">${r.title}.</span> <span class="ref-venue">${r.venue}.</span></li>`).join("")}</ol>`;
  }

  const refByKey = Object.fromEntries(P.references.map((r) => [r.key, r]));
  // Plain title-attribute tooltips; pages are welcome to replace these with richer hover cards.
  function citeTitles(root = document) {
    root.querySelectorAll("a.cite").forEach((a) => {
      const r = refByKey[a.dataset.cite];
      if (r) a.title = `${r.authors}. ${r.title}. ${r.venue.replace(/<[^>]+>/g, "")}`;
    });
    root.querySelectorAll("a.xref-supp").forEach((a) => (a.title = "In the supplementary material"));
  }

  // Track website copy that is adapted from the paper or written for the site.
  const adapted = (html) => `<span class="adapted">${html}</span>`;

  window.JelloKit = { P, D, asset, math, loadScript, loadStyle, blocksHTML, sectionHTML, floatHTML, floatLabel, referencesHTML, citeTitles, adapted, refByKey };
})();
