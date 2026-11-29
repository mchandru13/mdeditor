# Manual check: the three native dialogs

Three dialogs cannot be automated from this repository, so they are verified by
hand. Everything else has a command; these need a person clicking.

`native-dialogs.md` is the fixture. It is built so that each check has something
to fail on:

| Part of the fixture | What it tests |
|---|---|
| The sibling image | The asset protocol serves the document's own folder |
| Math, a valid diagram, an **invalid** diagram | Render, or degrade to source + error card |
| Three page markers | Pagination — a dropped page is visible, not silently gone |
| Table, tasks, quote, code | Formatting survives both output paths |

## The fixture itself was pre-checked

Rendered in the production bundle before handing it over, because a checklist run
against a fixture that never worked is worse than no checklist. Observed:

- 1 Mermaid SVG and **1 error card**, 0 stuck pending. The invalid block shows its
  source plus `Parse error on line 2`, which is the intended degradation.
- 2 KaTeX blocks, 1 table, 2 task checkboxes, 1 blockquote, 1 JS code block.
- All three page markers and the closing "End of fixture" line are present.
- No page errors.

Two things that will otherwise look like bugs when you run it:

- **Mermaid renders lazily.** A diagram below the fold stays "Rendering diagram…"
  until it scrolls into view — an `IntersectionObserver`, and deliberate. In a
  tall window both diagrams may already be visible; in a short one, scroll.
- **The relative image only resolves from the packaged app**, because the asset
  protocol serves the document's own folder. Opened through `npm run preview` the
  page is served from `/`, so a relative `sibling-image.png` resolves to a 404 and
  shows `naturalWidth 0`. That is the harness, not the fixture: test the image in
  the installed build (check 1), which is where it matters.

## Before you start

1. **Install v1.1.5**, not whatever is already there. The installed copy was
   `1.1.4` when this was written; checking a stale build records the wrong
   answer. Release: <https://github.com/mchandru13/mdeditor/releases/tag/v1.1.5>
2. Run `npm run preview` and `npm run check:ui` if you want the automated half
   re-confirmed (30/30 expected). It covers the *output* of print and export;
   what is manual is the dialog and the file on disk.
3. `npm run check:menu` has hung before, expanding a submenu under UI
   Automation, and needed killing. If it hangs, that is known, not new.

## 1. File picker — Ctrl+O

| Check | Expectation | Result |
|---|---|---|
| Filter | Only `.md` and `.markdown` are offered | |
| Open | The picked file opens; tab title is `native-dialogs`, status bar shows its path | |
| The image | The teal rectangle renders, not a broken-image placeholder | |
| Cancel | No new tab, nothing marked unsaved | |
| Non-Markdown path | Typed directly and confirmed, it is rejected with a message | |

## 2. Print → Save as PDF — Ctrl+P

Switch to **Split Mode** (Ctrl+3) first: that is the case where the editor pane
could leak into the output.

| Check | Expectation | Result |
|---|---|---|
| Only the document | No tab bar, toolbar, status bar, or editor pane | |
| Pagination | Markers **1**, **2** and **3** are all present, and the closing line "End of fixture" is too | |
| Rendered, not source | Headings are bold text, not `#`; the table is a table | |
| Light output | White background even if the app is in dark theme | |
| Image | The sibling image appears in the PDF | |
| Diagram | The valid diagram appears; the invalid one as source + error card | |
| File on disk | Choose a path, save, confirm the PDF exists and opens | |

Automated half, already asserted by `check:ui`: chrome hidden, document at the
top, rendered text, light colours, `break-inside: avoid`. If those pass but a
marker is missing here, the difference is real pagination — which is exactly what
`check:ui` cannot see.

## 3. Export → Save as HTML — File → Export HTML

| Check | Expectation | Result |
|---|---|---|
| Default name | Dialog suggests `native-dialogs.html` | |
| Writes where asked | The file appears at the chosen path | |
| Standalone | Opened **with the network disabled**, styling still applies | |
| Math and diagrams | KaTeX renders; the Mermaid SVG is present | |
| Console | No CSP violations and no script errors | |
| Image | The sibling image is inlined or otherwise resolves offline | |

The network-disabled part is the real test: an export that reaches out for a font
or script looks perfect online and broken on a plane.

## Recording the result

Three files, all of which currently claim these are unverified:

- `ROADMAP.md` §3 — the three rows
- `README.md` — verification table (note: currently a **1.1.3 snapshot**, so say
  which build any new row describes)
- `HANDOFF.md` — "what has not been verified"

Record what you saw, not what should have happened. If something fails, that is a
finding: keep the payload that caught it.
