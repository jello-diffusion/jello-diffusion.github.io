// Loads the page text from content/*.md into window.JELLO_COPY, then starts the page scripts listed in this tag's
// data-scripts attribute (in order). The Markdown format is described in content/README.md.
// Needs the site to be served over http(s) (GitHub Pages, or `python3 -m http.server` locally), not opened as a file.
(() => {
  "use strict";
  // In page order. The part after "NN-" is the namespace: content/05-search.md becomes JELLO_COPY.search.
  const FILES = ["01-home", "02-teaser", "03-samples", "04-method", "05-search", "06-results", "07-video", "08-schedules", "09-bibtex"];

  const me = document.currentScript;
  const base = new URL("../content/", me.src);
  const scripts = (me.dataset.scripts || "").split(/\s+/).filter(Boolean);

  // ------------------------------------------------------------------ inline Markdown
  // $math$ -> KaTeX span, **bold**, *italic*, [text](url). Plain HTML passes through. \$ is a literal dollar sign.
  function inline(s) {
    const math = [];
    s = s.replace(/(?<!\\)\$(.+?)(?<!\\)\$/g, (_, tex) => `\u0000${math.push(tex) - 1}\u0000`);
    s = s
      .replace(/\*\*(?=\S)(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(?<![*\w])\*(?=\S)(.+?)\*(?![*\w])/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\\\$/g, "$");
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<span class="m">${math[+i]}</span>`);
  }
  const paragraphs = (lines) => {
    const ps = [];
    let cur = [];
    for (const l of lines) { if (l.trim()) cur.push(l.trim()); else if (cur.length) { ps.push(cur); cur = []; } }
    if (cur.length) ps.push(cur);
    return ps.map((p) => inline(p.join(" ")));
  };

  // ------------------------------------------------------------------ one entry's body
  // - a ``` fenced block: the text inside, untouched
  // - only "- name: value" lines (then optionally a paragraph): an object, the paragraph under "text"
  // - only "- item" lines: a list
  // - otherwise: the text (several paragraphs become <p> elements)
  const FIELD = /^- ([A-Za-z]\w*):\s?(.*)$/;
  function leaf(lines, where) {
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (lines[0] && lines[0].trim().startsWith("```")) {
      const end = lines.findIndex((l, i) => i > 0 && l.trim().startsWith("```"));
      return lines.slice(1, end < 0 ? lines.length : end).join("\n");
    }
    const items = [];
    let i = 0;
    for (; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith("- ")) items.push(l);
      else if (/^\s{2,}\S/.test(l) && items.length) items[items.length - 1] += " " + l.trim(); // wrapped item
      else if (!l.trim()) continue;
      else break;
    }
    const rest = paragraphs(lines.slice(i));
    if (!items.length) return rest.length > 1 ? rest.map((p) => `<p>${p}</p>`).join("") : rest[0] || "";
    if (items.every((l) => FIELD.test(l))) {
      const o = {};
      items.forEach((l) => { const [, k, v] = l.match(FIELD); o[k] = inline(v.trim()); });
      if (rest.length) o.text = rest.length > 1 ? rest.map((p) => `<p>${p}</p>`).join("") : rest[0];
      return o;
    }
    if (rest.length) console.warn(`content: text after the list in ${where} is ignored`);
    return items.map((l) => inline(l.slice(2).trim()));
  }

  // ------------------------------------------------------------------ one file
  // "# ..." is a title for people; "## name" starts an entry; "### name" inside it makes the entry an object.
  function parse(md, ns) {
    const out = {};
    const lines = md.replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
    let key = null, sub = null, buf = [], subs = null;
    const flush = () => {
      if (!key) return;
      if (sub) subs[sub] = leaf(buf, `${ns}.${key}.${sub}`);
      else if (!subs) out[key] = leaf(buf, `${ns}.${key}`);
      buf = [];
    };
    let fence = false;
    for (const l of lines) {
      if (l.trim().startsWith("```")) fence = !fence;
      const h = !fence && l.match(/^(#{1,3})\s+(.*?)\s*$/);
      if (h && h[1] === "#") continue;
      if (h && h[1] === "##") { flush(); key = h[2]; sub = null; subs = null; continue; }
      if (h && h[1] === "###" && key) { if (!subs) { subs = out[key] = {}; buf = []; } else flush(); sub = h[2]; continue; }
      buf.push(l);
    }
    flush();
    return out;
  }

  // Missing entries show up on the page as ⟦missing: name⟧ (and in the console) instead of breaking it.
  function guard(o, path) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return o;
    for (const k of Object.keys(o)) o[k] = guard(o[k], `${path}.${k}`);
    return new Proxy(o, {
      get(t, k) {
        if (typeof k !== "string" || k in t || k === "then" || k === "toJSON") return t[k];
        console.warn(`content: no entry "${path}.${k}"`);
        return `⟦missing: ${path}.${k}⟧`;
      },
    });
  }

  function start() {
    for (const src of scripts) {
      const s = document.createElement("script");
      s.src = src;
      s.async = false; // run in the listed order
      document.body.appendChild(s);
    }
  }

  Promise.all(FILES.map((f) => fetch(new URL(f + ".md", base), { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`content/${f}.md: HTTP ${r.status}`);
    return r.text();
  })))
    .then((texts) => {
      const copy = {};
      texts.forEach((t, i) => { const ns = FILES[i].replace(/^\d+-/, ""); copy[ns] = parse(t, ns); });
      window.JELLO_COPY = guard(copy, "content");
      start();
    })
    .catch((err) => {
      console.error(err);
      const p = document.createElement("p");
      p.style.cssText = "margin:2rem;padding:1rem;border:1px solid #c00;color:#900;font:16px/1.5 system-ui";
      p.textContent = `The page text could not be loaded (${err.message}). Open the site through a web server, e.g. "python3 -m http.server" in this folder, not as a file.`;
      document.body.prepend(p);
    });
})();
