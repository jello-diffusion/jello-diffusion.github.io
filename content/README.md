# Website text

All the words on the page live in these Markdown files, one per section, in page order:

| File | Section |
| --- | --- |
| `01-home.md` | Title, authors, button links, abstract, abstract hover cards, left-hand navigation |
| `02-teaser.md` | Animated forward pass: caption, subtitles, figure labels |
| `03-samples.md` | Image pairs under the abstract |
| `04-method.md` | Method heading and introduction |
| `05-search.md` | Evolutionary search walkthrough and the crossover/mutation playground |
| `06-results.md` | Trade-off chart, table captions, more samples, "What do learned loops contribute?" |
| `07-video.md` | Video section |
| `08-schedules.md` | Loop schedules explorer |
| `09-bibtex.md` | BibTeX entry and the note under it |

Open the site with `?edit=1` to preview Markdown edits as you save and refresh. The published site and direct-file
previews use the generated copy, which loads all the text in one request.

Before sharing changes, run `node scripts/render-copy.cjs` from the repository root. It updates the text in
`index.html` for readers without JavaScript, the copy used when opening the site directly from disk, and the
downloadable BibTeX. Edit the Markdown to change these outputs. Run `node scripts/render-copy.cjs --check` to verify
they are current.

## Preview locally

Use a local web server to see Markdown edits as you make them:

```bash
python3 -m http.server 8770
```

then open http://localhost:8770/?edit=1.

## Format

```markdown
# Section title (for you; the page ignores it)

<!-- Comments like this are ignored. -->

## heading
Evolutionary search over loop schedules

## notes

### start
{baseline} starts without loops.

## labels
- population: Population
- children: Children

## stepTitles
- Start with a mix of schedules
- Score the starting population
```

- `## name` starts one piece of text. The page looks it up by that name, so **don't rename `##` or `###`
  headings** (unless the note above them says you can, as for the glossary cards). A misspelt or missing name
  shows up on the page as `⟦missing: …⟧`.
- `### name` under a `##` groups several related pieces.
- Lines `- name: value` are short labels; lines `- value` are a list (order matters).
  A `###` block can have both: the `- name: value` lines first, then a paragraph (used for hover cards).
- Inline formatting: `**bold**`, `*italic*`, `$math$` (KaTeX, e.g. `$\times N$`), `[text](https://…)`, and any
  HTML, such as `<span class="c-jello">…</span>` for JELLO green. Write `\$` for a literal dollar sign.
- `{name}` in curly braces is filled in by the page (a number, a candidate such as #3, a phrase). Keep it where
  the value should go; you can move it or reword around it.
- A blank line starts a new paragraph. Most entries should stay one paragraph.

## What is not here

- Sentences computed from data: the teaser's per-step subtitles from step 3 on, the schedule explorer's side-panel
  facts and hover readouts, the playground's step-by-step messages, and the edit descriptions in the search
  walkthrough. They are built in `js/teaser.js`, `js/schedules.js` and `js/method.js`.
- Paper content: the table numbers and the algorithm listing come from `shared/paper.js`, the chart data from
  `shared/data.js` and `shared/supp.js` (generated from the paper; regenerate rather than hand-edit).
- Small control labels (Play, Back, Next, Copy, the ×2/×3 zoom buttons) are in the JS next to their controls.

## Adding a new file

Name it `NN-name.md` and add `"NN-name"` to the `FILES` list at the top of `js/copy.js`; its entries are then
available to the scripts as `copy.name.…`.
