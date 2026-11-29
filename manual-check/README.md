# Manual check: the three native dialogs

Three dialogs cannot be automated from this repository, so they are verified by
hand. Everything else has a command.

`native-dialogs.md` is the fixture. It is built so that each check has something
to fail on:

| Part of the fixture | What it tests |
|---|---|
| The sibling image | The asset protocol serves the document's own folder |
| Math, a valid diagram, an **invalid** diagram | Render, or degrade to source + error card |
| Three page markers | Pagination — a dropped page is visible, not silently gone |
| Table, tasks, quote, code | Formatting survives both output paths |

## Much of this is already automated — what is left

Since 2026-11-29, `tests/unit/export-fixture.test.ts` renders **this exact
fixture** through the export path and asserts the artifact is self-contained and
complete. So you are *not* checking whether export works. Those are covered:

| Covered by a command | Where |
|---|---|
| Export produces a standalone file needing no network | `default-src 'none'` asserted |
| Every page marker, and the closing line, survive export | `tests/unit/export-fixture.test.ts` |
| The sibling image is embedded, not linked | same |
| Math and the valid diagram are in the artifact | same |
| The invalid diagram degrades to visible source | same |
| Print media: chrome hidden, document at top, rendered text, light colours, no split blocks | `check:ui` |

What genuinely needs eyes, and nothing else:

1. **The file picker's filter** — that it offers only `.md`/`.markdown`. The
   dialog can be opened and partly read by UI Automation, but its filter control
   is not exposed, so this one fact is out of reach.
2. **The picker's Open/Cancel behaviour** — that Open loads the file, and Cancel
   leaves no tab.
3. **That a PDF actually lands on disk** from Print → Save as PDF.
4. **That the export "Save as" dialog writes where asked** — the *artifact* is
   proven; the writing is not.

- `tests/unit/export-fixture.test.ts` — the real `manual-check/native-dialogs.md`
  through `renderMarkdown` → `buildStandaloneHtml`, asserting the artifact is
  self-contained and complete: `default-src 'none'`, the sibling image embedded
  as a data URL, all three page markers present plus the closing line, math and
  the valid diagram rendered, and the deliberately invalid diagram degraded to
  visible source. Verified by breaking the exporter twice (returning `null` from
  `fetchAsDataUrl`; dropping the source text on a render failure) and confirming
  the relevant test fails each time.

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

#### What I verified for you (2026-11-29, installed 1.1.5)

The picker and export dialog turned out to be drivable with UI Automation plus
Win32 messages, so these rows are already answered:

| Check | Observed | Verdict |
|---|---|---|
| Picker filter | combo reports `CB_GETCOUNT=1`, entry `[0] = 'Markdown'` | **pass** — one filter, and correct |
| Picker opens a file | pressing dialog Open with a file selected opened it as a new tab | **pass** |
| Non-Markdown rejected | typed `package.json`, pressed Open → dialog closed, **no tab opened** | **pass** |
| Export dialog appears | `#32770`, title `Save As` | **pass** |
| Export filter | combo reports one entry, `HTML` | **pass** — not the Markdown filter |
| Export default name | file-name field pre-filled `native-dialogs` | **pass** |
| Fixture image in packaged app | `http://asset.localhost/...`, naturalWidth **120**, complete | **pass** |

Still open, and only these:

- **Picker Cancel** — that it leaves no tab. (Open was exercised; Cancel was not.)
- **A PDF lands on disk.** `Ctrl+P` left the page blocked inside `window.print()`;
  Windows presented no print UI to the unattended session. The call fires; the
  dialog does not appear. **A human must confirm the print UI and the PDF.**
- **Export writes where asked.** Setting the path via `WM_SETTEXT` and clicking
  `IDOK` closed the dialog without writing. That is a limitation of targeting this
  dialog's controls, so it is *unresolved*, not a failure.

## 1. File picker — Ctrl+O

| Check | Expectation | Automated? | Result |
|---|---|---|---|
| **Filter** | **Only `.md` and `.markdown` are offered** | **no — the filter control is not exposed to UI Automation** | |
| Open | The picked file opens; tab title is `native-dialogs`, status bar shows its path | part: CLI open is covered by `check:e2e` | |
| The image | The teal rectangle renders, not a broken-image placeholder | no — needs the packaged app | |
| Cancel | No new tab, nothing marked unsaved | no | |
| Non-Markdown path | Typed directly and confirmed, it is rejected with a message | no | |

## 2. Print → Save as PDF — Ctrl+P

Switch to **Split Mode** (Ctrl+3) first: that is the case where the editor pane
could leak into the output.

**Only one row below needs you.** The rest are asserted by `check:ui` (print
media) and `tests/unit/export-fixture.test.ts` (the artifact); they are listed so
you can spot-check, not so you redo them.

| Check | Expectation | Automated? | Result |
|---|---|---|---|
| Only the document | No tab bar, toolbar, status bar, or editor pane | `check:ui` | |
| Pagination | Markers **1**, **2**, **3** and "End of fixture" all present | export test asserts the artifact; **the PDF itself is not** | |
| Rendered, not source | Headings are bold text, not `#` | `check:ui` | |
| Light output | White background in dark theme | `check:ui` | |
| Image | The sibling image appears in the PDF | inlined in the artifact; **PDF placement not** | |
| Diagram | Valid one renders; invalid one as source + error card | export test | |
| **File on disk** | **Choose a path, save, confirm the PDF exists and opens** | **no — needs you** | |

## 3. Export → Save as HTML — File → Export HTML

The artifact is now proven by `tests/unit/export-fixture.test.ts`, including the
`default-src 'none'` CSP that makes "works with the network disabled" true by
construction. Only the dialog remains.

| Check | Expectation | Automated? | Result |
|---|---|---|---|
| Default name | Dialog suggests `native-dialogs.html` | no — needs you | |
| **Writes where asked** | **The file appears at the chosen path** | **no — needs you** | |
| Standalone offline | Styling applies with the network disabled | `default-src 'none'` asserted | |
| Math and diagrams | KaTeX and the Mermaid SVG are present | export test | |
| Console | No CSP violations, no script errors | export test asserts the CSP policy | |
| Image | Sibling image embedded | export test | |

## Recording the result

Three files, all of which currently claim these are unverified:

- `ROADMAP.md` §3 — the three rows
- `README.md` — verification table (note: currently a **1.1.3 snapshot**, so say
  which build any new row describes)
- `HANDOFF.md` — "what has not been verified"

Record what you saw, not what should have happened. If something fails, that is a
finding: keep the payload that caught it.
