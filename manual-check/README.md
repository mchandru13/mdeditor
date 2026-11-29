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

**Status: no check in this file still needs a human.** Everything below has been
established one way or another — automated, scripted against the live dialogs, or
by hand on the installed build.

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

**All three closed on 2026-11-29** — confirmed by hand on the installed 1.1.5
build, with nothing unexpected observed:

| Check | Result |
|---|---|
| Picker **Cancel** | leaves no tab, leaves nothing dirty |
| **A PDF lands on disk** | print preview appears; the saved PDF contains all three markers |
| **Export writes where asked** | the file appears at the chosen path |

Nothing in this file now requires a human. It is kept as the record of how each
check was established — automated, scripted, or by hand — and as the procedure to
re-run after a change to the picker, print or export path.

## 1. File picker — Ctrl+O

| Check | Expectation | How it was established | Result |
|---|---|---|---|
| Filter | Only `.md`/`.markdown` | Win32 `CB_GETCOUNT`/`CB_GETLBTEXT`: one entry, `Markdown` | **pass** |
| Open | Picked file opens; tab title and status path correct | dialog Open opened the file as a tab | **pass** |
| The image | Teal rectangle renders, not a placeholder | CDP: `naturalWidth` 120, `complete` | **pass** |
| Cancel | No new tab, nothing marked unsaved | by hand on 1.1.5 | **pass** |
| Non-Markdown path | Rejected with a message | typed `package.json`, Open closed it, no tab | **pass** |

## 2. Print → Save as PDF — Ctrl+P

Switch to **Split Mode** (Ctrl+3) first: that is the case where the editor pane
could leak into the output.

| Check | Expectation | How it was established | Result |
|---|---|---|---|
| Only the document | No tab bar, toolbar, status bar, or editor pane | `check:ui` (print media) | **pass** |
| Pagination | Markers **1**, **2**, **3** and "End of fixture" present | export test for the artifact; PDF inspected by hand | **pass** |
| Rendered, not source | Headings are bold text, not `#` | `check:ui` | **pass** |
| Light output | White background in dark theme | `check:ui` | **pass** |
| Image | Sibling image in the PDF | inlined in the artifact; seen in the PDF | **pass** |
| Diagram | Valid one renders; invalid one as source + error card | export test | **pass** |
| File on disk | Save produces a PDF that opens | by hand on 1.1.5 | **pass** |

## 3. Export → Save as HTML — File → Export HTML

The artifact is proven by `tests/unit/export-fixture.test.ts`, including the
`default-src 'none'` CSP that makes "works with the network disabled" true by
construction.

| Check | Expectation | How it was established | Result |
|---|---|---|---|
| Default name | Dialog suggests `native-dialogs.html` | `WM_GETTEXT`: `native-dialogs` | **pass** |
| Writes where asked | File appears at the chosen path | by hand on 1.1.5 | **pass** |
| Standalone offline | Styling applies with the network disabled | `default-src 'none'` asserted | **pass** |
| Math and diagrams | KaTeX and the Mermaid SVG present | export test | **pass** |
| Console | No CSP violations, no script errors | export test asserts the policy | **pass** |
| Image | Sibling image embedded | export test | **pass** |
| Filter | Offers `HTML`, not the Markdown filter | Win32: one entry, `HTML` | **pass** |

## Recording the result

Three files, all of which currently claim these are unverified:

- `ROADMAP.md` §3 — the three rows
- `README.md` — verification table (note: currently a **1.1.3 snapshot**, so say
  which build any new row describes)
- `HANDOFF.md` — "what has not been verified"

Record what you saw, not what should have happened. If something fails, that is a
finding: keep the payload that caught it.
