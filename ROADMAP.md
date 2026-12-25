# Roadmap

Remaining work after Markdown Editor 1.1.10. Nothing here blocks normal use: the
application builds, runs and passes its automated checks. Items are grouped by
whether they are defects, deliberate limits, or enhancements that were considered
and consciously deferred.

Current state (2026-12-25, on `master` after 1.1.10): **548 TypeScript tests and
44 Rust tests** pass in this tree. After the lockfile refresh and preview error
boundary, `check:ui` was re-run and passed 49/49 in Edge. The packaged-app checks
were last re-run on 2026-12-06 against a freshly built binary from that tree,
before those two changes, so they have not been through the packaged checks. As
of that run, `check:app` was 11/11 (a restored file tab **was** present that
time, so the assertion ran rather than being skipped), `check:e2e` 21/21,
`check:security` 13/13 and `check:menu` 5 passed with 1 skipped. On Linux,
`check:linux` 12/12 against an installed `.deb` in CI. `settings.json` was
restored to its prior bytes afterwards and verified by hash. File associations
for `.md` and `.markdown` are registered by the installer and verified by
double-click and second-instance forwarding.

Those packaged figures were measured on the 1.1.9 build, then re-measured on a
build that includes the search fix (`d527c4b`): `check:app` 11/11, `check:e2e`
21/21 — including a new assertion that steps through matches, which is the path
that threw — `check:security` 13/13, `check:ui` 49/49, `check:menu` 5 passed with
1 skipped. `settings.json` was backed up and restored either time; the hash
matched.

`check:app`'s first run in this session failed its remote-document assertion on a
`raw.githubusercontent.com` 403 and passed when re-run, which `AGENTS.md` documents
as throttling rather than a regression. `check:e2e` skips its clipboard assertion
when another process holds the OS clipboard, which the script treats as a skip by
design.

**The close menu's enablement command is verified by hand, not by a check.** No
packaged script invokes `set_close_menu_enabled`; its acceptance was confirmed over
CDP against the release binary (it returns `null` for both `hasTabs` states with no
page errors, so the ACL permits it). Adding it to `check:app` is the outstanding
automation, listed in §3.

**`check:menu` is environment-dependent and unreliable here.** Earlier on
2026-12-06 it ran 5 passed / 0 failed / 1 skipped in under a minute, which is why
the "UI Automation hangs" note was retired. The final run for 1.1.8 could not expand
either submenu, and `master`'s unmodified 1.1.7 binary skipped identically on the
same machine minutes later — so this is the machine's UI Automation, not the build.
The skip that remains is honest in every case: this session cannot deliver input to
the window, so menu item *invocation* is covered by
`tests/integration/app.test.tsx` rather than end to end.

**Counts in older sections of this file are historical.** Where a figure below
disagrees with the line above, the line above is current.

1.1.4 adds a reading page and fixes two layout defects, one of which shipped in
1.1.3:

- **The table of contents dragged the whole workspace.** `.workspace` used
  `overflow: hidden`, which hides overflow *and* leaves the box programmatically
  scrollable, so `scrollIntoView` — used by the TOC, search navigation and
  `#anchor` links — scrolled it as well as the viewer. Clicking a heading near the
  end of a document slid the panes and sidebar up out of the window while the
  sheet stayed put, so the page appeared to shrink. Measured on the released 1.1.3
  build with a 9 KB README: workspace `scrollTop` 593, pane `top` −524. Fixed with
  `overflow: clip`, which hides overflow and cannot be scrolled. This was not
  introduced by the reading page; it predates it.
- **The reading page itself.** The rendered document is a sheet of paper on a
  desk, with paper size (A5/A4/US Letter/A3) and margin (Narrow/Normal/Wide)
  chosen independently in the status bar. Pages shrink to fit a narrow pane rather
  than scrolling sideways, and print ignores the sheet entirely. Export HTML
  follows the setting by writing a `max-width` in `ch`, so an exported file opens
  at the width the author saw.
- **Defaults are now Read Mode, A3, Normal.** A new install opens documents for
  reading; the last used mode and page are restored afterwards. A3 is wide for
  prose — A4 or A5 reads better — and is documented as such.

1.1.3 is a reliability release; every item was a defect reproduced in the
packaged application:

- **One File → New click could create several documents** (two, then four, then
  more — the count multiplied with every click). The native menu subscription was
  registered through Tauri's asynchronous `listen()`, and the platform's
  unsubscribe only called the not-yet-assigned function, so a teardown before the
  promise resolved leaked the listener permanently. The menu effect also re-ran
  on every completed preview render and on every trip in or out of Edit Mode,
  because its handlers depended on `render.output`, `zoomEnabled` and the current
  mode. Both are fixed: unsubscribing is honoured even when it arrives before
  registration, and the subscription is now registered exactly once.
- **Single Replace did nothing in Split Mode.** Replace was enabled in Split but
  only Edit Mode built the source match list, so the button sat over an empty
  list while Replace All worked. Split now searches the source, as spec §9
  defines it, and skips comment text to match README §Comments.
- **Enter while searching could delete text.** Stepping to a match moved focus
  into CodeMirror, so the next Enter — the documented "next match" key — was
  delivered to the editor and replaced the selected match with a newline.
- **A file deleted while open still showed "Saved".** The tab was never marked,
  because the deleted-file branch skipped without dispatching, and no component
  read `doc.status` anyway. The status bar now shows "File missing" and clears it
  if the file returns.
- **Export HTML and the word count could describe an older revision.** Edit Mode
  never re-renders, and both read the last preview tree; Export now renders the
  current source instead of trusting a superseded render, and the statistics are
  hidden in Edit Mode, where they can never catch up.
- **`parentDir` returned `C:` for `C:\notes.md`**, which scopes the asset protocol
  to the process's current directory on that drive rather than the drive root, so
  a document at a drive root resolved sibling images from the wrong folder.
- **Save As never granted the asset scope** for the destination folder, so
  relative images broke after saving into a new directory.
- **The `5000+` match count was never shown**, although the finder stops at 5000
  and the README promised it.
- **`UrlDialog` restored focus to its own input**, because it captured
  `document.activeElement` after focusing the field, and re-ran its focus effect
  on every parent render.

1.1.2 added document zoom to Read and Split Mode (Ctrl++ / Ctrl+-, Ctrl+0, the
status-bar stepper and three View commands), fixed printing from Split Mode
including the source editor's gutter and raw Markdown above the document, fixed
the outline highlight after scrolling, and stopped a long path from pushing the
zoom controls off the status bar. 1.1.1 names Export PDF in the File menu,
persists the sync-scroll toggle and makes the menu check read the File submenu. 1.1.0 adds comments stored in the document, with editing and removal from the
Edit menu and from a right-click on a rendered comment. It also fixes three ways
a session could lose data: a restored tab started out marked Saved (so Ctrl+S
could write the truncated recovery copy over the original), undo leaked one tab's
text into another, and an unreadable `settings.json` was replaced with defaults.

1.0.3 changed the installer only: `src-tauri/nsis/hooks.nsh` now tells the shell
the association changed, so an upgrade repaints Explorer's cached `.md` icon. No
application code changed in that release.

## 0. Security review, fixed in 1.0.1

Two defects were found by attacking the packaged app rather than reading its
configuration, and both are fixed here.

### 0.1 A document could navigate the webview away (fixed)

A Mermaid `click ... href` directive produced a real anchor inside the rendered
SVG, which bypassed the click handling used for Markdown links. Clicking it
replaced the app UI with a foreign page. Tauri's ACL still refused every app
command from that origin (`not allowed by ACL`), so it was UI takeover and a
denial of service rather than code execution: the close handler then asked a
frontend that no longer existed, so the window could not be closed.

Fixed on three levels: `navigation.rs` cancels any navigation off the app origin
at the engine level, Mermaid anchors open in the system browser instead, and the
viewer now applies the same `isSafeSvg` check the exporter used.

### 0.2 Local documents fetched remote images (fixed)

`img-src` permits `https:`, so `![](https://attacker/pixel.png)` in any opened
file produced a request — an IP and open-time beacon. This contradicted the
claim that remote fetching happens only through the explicit URL action.

Remote images are now replaced with inert text showing the alt text, and the
preview offers *Load images* per document. Export still keeps remote images as
references, because exporting is an explicit action.

### 0.3 Also tightened

`write_document` now enforces an extension allowlist (`md`, `markdown`, plus
`html`/`htm` for export); previously only reads were checked, which left the
command as a general file-write primitive. `isSafeSvg` moved to `svgSafety.ts`
and now anchors its `javascript:` check to a URL attribute so a label reading
"javascript: the good parts" is not rejected.

### 0.4 Still open

- The CSP still allows `img-src https:` so the per-document opt-in can work. The
  pipeline is what blocks the fetch, not the engine.
- Remote images inside a *remote* document are also blocked by default; the same
  *Load images* button applies.

---

## 1. Improvements

The first two were built in 1.0.2 and are recorded here so the reasoning survives.
The rest are the only remaining items where the application could reasonably be
considered incomplete rather than deliberately scoped.

### 1.1 Spell check toggle (done)

Editor spell checking is now on by default, with **View -> Toggle Spell Check**
and a persisted `spellCheck` preference. The constant `spellcheck: 'false'` and
its rationale are gone; `src/App.tsx` owns the setting and the editor applies it
through a `Compartment`, so toggling does not recreate the view.

### 1.2 "New document" in the empty workspace (done)

The empty state now leads with **New document** (primary), followed by Browse,
Open a URL and Paste from clipboard.

### 1.3 Reorder tabs

**Problem.** Tabs can be selected with the mouse and with Left/Right/Home/End,
but not reordered. Notepad++ users expect reordering once many documents are
open.

**Done 2026-11-29, keyboard variant.** `Alt+Shift+←/→` moves the active tab one
position. The reducer gained a `move` action (absolute target index, clamped,
identity-preserving on a no-op); `DocumentTabs` handles the keys in its existing
tablist handler; order is the `docs` array, so it survives a restart with no
extra work.

Deliberately **not** done: pointer dragging. It needs an accessible fallback to
be worth having, and the keyboard variant covers the stated need. Keys are scoped
to the tab strip rather than `useShortcuts` because the editor binds
`Shift-Alt-ArrowLeft` to `selectSyntaxLeft` — a window-level handler would fire
mid-selection.

Tests: 11 reducer cases (moves, clamping, no-op identity, contents travelling
with ids, dirty state), 9 integration cases (both directions, both edges, modifier
discipline, focus, and that plain arrows still navigate), 1 persistence case, and
a `check:ui` assertion in real Chromium that the strip actually reorders and focus
follows the moved tab. Verified the tests can fail by reintroducing the two bugs
they guard (missing modifier check; missing clamp).

**Two errors in the plan, caught before they reached code:** it claimed
`Alt+Shift+Arrow` is unbound in the editor (it is `selectSyntaxLeft`) and
misattributed CodeMirror's `Ctrl+Shift+Arrow` binding. Neither changed the design —
the handler is scoped to the tab strip — but the stated reasoning was wrong, which
is worth remembering next time a "these keys are free" assumption goes into a plan.

**Remaining, if ever wanted:** ~2 hours for pointer dragging with an accessible
fallback.

### 1.4 The toolbar overflows at the minimum window width

**Problem.** `.app-header` was a single non-wrapping row with `overflow-x: auto`.
At the 1024px minimum width its content needs about 1208px, so the right end —
Contents, Sync scroll and the theme selector — was reachable only by scrolling the
header sideways. It fit at the default 1280px window, which is why it went
unnoticed.

**Fixed 2026-11-29.** A `@media (max-width: 1220px)` block lets the header and the
toolbar wrap, hides the toolbar spacer (which would otherwise leave a blank gap in
a wrapped row), and adds a small row gap and block padding. Measured after the fix:
no overflow at 1024 or 1100, all 15 controls inside the viewport, header 81px tall
over two rows; unchanged at 1221+ where it stays one row and 34px.

Two things worth recording, because both were wrong in the plan:

- **The `.toolbar` rule is the load-bearing one, not the header's.** The overflow
  happens *inside* the toolbar — it gets ~796px of leftover width while its groups
  need ~934px — so wrapping the toolbar alone fixes it. Verified by mutation:
  removing that rule restores the bug (header +170px, rightmost control at 1194 of
  1024); removing the header's `flex-wrap` alone does not. The header still wraps so
  two toolbar rows stay inside its box.
- **`check:ui`'s `print ignores the reading zoom` was flaking** independently of
  this change: it sampled the article immediately after switching to print media
  and read a mid-reflow height (~20px off). The media query does not fire in print
  (`matchMedia('(max-width: 1220px)').matches === false` there), so the header was
  never involved. Fixed by letting the reflow settle; five consecutive 39/39 runs
  after.

Tests: 8 unit assertions reading the stylesheet through a new
`readMediaRules` helper (which distinguishes a base rule from the same selector
inside a media query), and 5 `check:ui` assertions on real geometry at 1024 and
1280 — overflow at both levels, control containment, that the header really wraps
rather than shrinks, and that no control escapes the header box.

### 1.5 Menu and toolbar duplication

**Problem.** Both surfaces now expose the same actions (File/Edit/View menus and
the toolbar). This is normal for a desktop application, but it costs vertical
space in a compact window and doubles the visual weight of the chrome.

**Proposal.** Either accept it (the current state), or thin the toolbar to the
frequent actions (New, Open, Save, Export, Contents, Sync scroll) and leave the
rest to the menu. This is a design decision, not a defect — do not change it
without a preference.

---

## 2. Deliberate limitations

Documented behaviour, not bugs. Changing any of these means changing a documented
trade-off, so each needs an explicit decision.

| Item | Why it is the current behaviour | What changing it would take |
|---|---|---|
| 200 KB document pipeline is ~549 ms median (best 511) against a 300 ms target | This figure and the "not reachable by tuning" conclusion drawn from it were **wrong in their attribution** (corrected 2026-12-06): the `parse` stage timings included `remark-gfm`'s post-parse AST transforms, and a quarter of the whole pipeline was `unist-util-visit`, not micromark. The app now uses its own walker (`src/lib/treeWalk.ts`), which took 200 KB from ~1,300 ms to ~800 ms and 5 MB from 9.0 s to 6.7 s **on a loaded machine**, with byte-identical output. Parsing is still the largest single cost, so whether the 300 ms target is now reachable has **not** been re-established end to end | Re-run `npm run bench` on an idle machine, then measure the spec §14.1 end-to-end figure (open → first painted frame, including React commit) before repeating any claim about the target. If a gap remains, incremental parsing across edits or a second parser is the lever |
| 5 MB pipeline retains ~241 MB of heap | Measured with forced GC: the AST for a 5 MB document is ~141 MB, the rest is the rendered output the caller keeps. Chunking bounds the peak (319 chunks, ~16 KB each) and the AST is released between renders. **Investigated 2026-11-29: not a leak.** The earlier ~1.1 GB reading was a benchmark artefact — `heapUsed` sampled after three runs without collecting garbage, so it counted two discarded pipelines as retained | Nothing to fix. If the figure ever needs to fall, the lever is streaming the rendered output rather than holding it, which is a product change, not an optimisation |
| Lighthouse 97 measures the empty shell | Lighthouse cannot drive the clipboard flow into a populated document, and the desktop build is not served over a URL | A scripted Lighthouse run with a pre-seeded document, or dropping the metric |
| External changes detected on window focus, not by a filesystem watcher | No extra dependency, no idle CPU or handle per open file. A file deleted while unfocused is noticed on the next focus change, not instantly | `notify` crate in Rust with a debounced event stream and per-document debouncing |
| Replace edits the source and is disabled in Read Mode | The preview is derived; rewriting it would break what "Read Mode" means. It searches the source in Edit and Split, skipping comment text | Not recommended |
| Chunked parsing replicates reference definitions into each chunk | Keeps links working across boundaries; costs a little extra parse work on definition-heavy files | A two-pass parse that resolves definitions globally before rendering |
| Tabs are capped at 50 with a confirmation prompt | Prevents unbounded session files and memory growth | Raise or remove the limit; check session size and restore time |
| Comments are block-form only, one blockquote after the annotated paragraph | Inline markers such as `{==text==}{>>note<<}` do not survive the Markdown parser: a note containing `$`, `*`, `[` or `|` degrades to literal text, so it would silently break for exactly the notes worth writing | A custom remark plugin with a dedicated inline node type, plus formatting, escaping and sanitizer work |
| Export PDF opens the system print dialog; no `.pdf` is written directly | The dialog is the documented PDF path (spec §10.3, §11.3) and the print stylesheet already yields the document; writing the file ourselves needs WebView2's `ICoreWebView2_7::PrintToPdf` through `with_webview`, i.e. raw COM (`unsafe`, a refcounted callback, and a resolve-after-callback command shape) plus two new dependencies | Confine the `unsafe` to a small `#[cfg(windows)]` module, have the completion callback resolve an async command instead of blocking the UI thread (blocking inside `with_webview` deadlocks: the callback runs there), and cover it with a test that writes and re-reads a real file |
| Reading page: one global paper size and margin, width-only, screen only | The sheet is a screen metaphor; it is not a print setting, and the page has no fixed height because content decides it. Stored as two global preferences, not per document. The default is A3/Normal, which is wide for prose (~146 characters at 1920) and was chosen for tables and code; A4 or A5 reads better for text | Per-document paper would need a persisted field per tab; a true print page size needs `@page` and changes physical output, which belongs to the print dialog |
| Zoom is a reading aid: one global level, a fixed 50–200% ladder, rendered page only | It scales the document (text, tables, code, math, diagrams) and never the application chrome; print forces it back to 100%; the source editor keeps its own size. Stored as one global preference, not per document | Per-document zoom needs a persisted field per tab; Ctrl+wheel needs a wheel listener that suppresses the webview's own zoom; editor zoom is CodeMirror's own font setting |
| Comments have no ids or status, and no inline-comment form | Editing and removal by menu and right-click exist, but a comment can only be anchored to a whole paragraph, and it has no identity to reply to or resolve | An anchor model (content hash or persisted id) for status/targeting, and a custom remark plugin for inline comments |

---

## 3. Known gaps that cannot be automated here

Verified manually, or not verified at all. Called out so nobody mistakes green
checks for full coverage.

| Gap | Status |
|---|---|
| Native file picker | **Verified 2026-11-29** against the installed 1.1.5 build. Scripted: the toolbar's `Open` produces a real `#32770` dialog; its file-type combo reports `CB_GETCOUNT=1` with entry `Markdown` via `CB_GETLBTEXT`, so exactly one filter exists and it is correct; typing a non-Markdown path (`package.json`) and confirming closes the dialog **without opening a tab**; and confirming with a file selected opens it as a tab. By hand: **Cancel** leaves no tab and nothing dirty. |
| Print dialog output | **Verified 2026-11-29.** The artifact and the output media are automated (`check:ui` for print media; `tests/unit/export-fixture.test.ts` for the exported file); the native dialog was then confirmed by hand on the installed 1.1.5 build — the preview appears and the saved PDF contains all three page markers. Separately measured: in an unattended session `Ctrl+P` leaves the page blocked inside `window.print()` and Windows presents no print UI, which is a property of the automation session and **not** a printing bug. |
| Export "Save as" dialog | **Verified 2026-11-29.** The artifact is covered by `tests/unit/export-fixture.test.ts` (self-contained `default-src 'none'`, embedded image, math, diagrams, every page marker). Scripted against the real dialog: clicking **Export HTML** opens a `#32770` titled **Save As**, its combo reports **one filter, `HTML`** (so the export path offers HTML rather than the Markdown filter), and the file-name field is pre-filled **`native-dialogs`** from the document title. By hand: saving writes the file at the chosen path. |
| Drag-and-drop from Explorer | Covered at the platform-interface level (fake platform) but not from a real Explorer drag. |
| Signed installer | Not done: requires a code-signing certificate and `bundle.windows.signCommand`. Until then Windows shows an unknown-publisher warning. |
| Silent NSIS install follows a stale registry path | **Diagnosed and fixed 2026-12-06.** `setup.exe /S` with no `/D=` installed to `%LOCALAPPDATA%\Temp\nsis-extract\payload`. The cause is Tauri's NSIS template, not this app: `installer.nsi` sets the `currentUser` default, then calls `RestorePreviousInstallLocation`, which overwrites `$INSTDIR` from the registry unless `/D=` was given. **Verified by experiment**: setting that key to `…\Temp\fake-prev` made the installer create and register it. An earlier note here claimed this "reproduces from a clean machine", which was wrong — the cleanup had missed the key because it lives under the manufacturer name, not `Software\Microsoft`. **Fixed** in `src-tauri/nsis/hooks.nsh`: `NSIS_HOOK_PREINSTALL` redirects an `$INSTDIR` under `$TEMP` to `$LOCALAPPDATA\${PRODUCTNAME}` and re-issues `SetOutPath`. Verified against the rebuilt installer with the remembered path deliberately set to `%TEMP%\nsis-extract\payload`: it installed to `%LOCALAPPDATA%\Markdown Editor`, left the temp path empty and rewrote the registry value. `tests/unit/installer-hook.test.ts` pins the contract. **Ships in 1.1.9.** |
| Native menu item invocation | `check:menu` reads the menu bar, the File submenu (labels), the Edit submenu (`Add Comment…` accelerator), but this session cannot deliver input to the window, so item *behaviour* is covered by `tests/integration/app.test.tsx` rather than end to end. |
| Auto-update | Not implemented. Would need a release host and signing. |
| Close menu enablement | The native File → Close items are enabled and disabled by `set_close_menu_enabled`, driven from the tab count. Acceptance of that command is verified by hand over CDP (returns `null`, no ACL refusal), but **no packaged check invokes it**, and the items' actual greyed state is not asserted anywhere. Covered behaviourally: `tests/integration/app.test.tsx` asserts the frontend sends the right booleans. |
| `npm audit` | Clean as of 2026-12-25 (0 vulnerabilities across 681 packages): 0 of every severity. The lockfile now resolves `dompurify@3.5.2`, `cross-spawn@7.1.2` and `minimatch@11.0.23` within the existing ranges. An `overrides` entry pins the nested `katex` (pulled by `remark-math`) to the app's own patched version, which removed the duplicate entirely — verified by `npm ls katex` showing a single deduped `katex@0.19.1`. Recheck after dependency updates. |

---

## 4. Explicitly out of scope

Requested by the specification to be absent, or deliberately excluded. Do not add
without agreeing to change the product.

- Analytics, telemetry, crash reporting, hidden network requests.
- Raw HTML passthrough in Markdown.
- Remote asset fetching for local documents.
- A plugin or extension system.
- Accounts, sync, or cloud storage.
- Multi-window / multi-instance editing of the same file.

---

## 4a. Linux: Ubuntu and Red Hat packaging

Requested as a future extension. This section records what was checked on
2026-11-29, so the work does not start from guesses.

**Status (2026-11-29):** Linux support is **Ubuntu only**. The `assetOrigin()`
fix, the `.deb` target and the release job have landed, and the package has been
built, installed and checked in CI — §4a.7 lists exactly what was verified.

**The RHEL family was dropped, by decision.** It was originally in scope ("Ubuntu
22.04/24.04 and the EL9 family"), and that plan assumed an EL9 `.rpm` that turned
out to be impossible to build: EL9 has no WebKitGTK 4.1 (§4a.3). Reaching RHEL
would have meant Flatpak, or a third build baseline on EL8 — judged not worth the
cost and complexity for this project. **RHEL 7, EL8, EL9 and their rebuilds are
explicitly not supported, and there is no portable-tarball route for them** —
a tarball does not supply the missing shared library.

Also dropped with it: Flatpak, whose only justification was reaching older
distributions and the RHEL family (§4a.4).

### 4a.1 What already works

The application code is more portable than its Windows-only packaging suggests.
Checked by reading the tree, not assumed:

- **No Windows APIs anywhere.** `grep` for `cfg(windows)`, `winapi`, `windows::`
  and COM/`with_webview` across `src-tauri/src/` returns nothing. The only
  Windows reference is `#![cfg_attr(not(debug_assertions), windows_subsystem =
  "windows")]` in `main.rs`, which is inert on other platforms.
- **No OpenSSL dependency.** `reqwest` uses `rustls-tls`, so the usual
  `libssl-dev` requirement for Linux does not apply. Tauri's own official
  prerequisite list still names it, but this crate graph does not link it.
- **Rust 1.77 minimum** (`rust-version` in `Cargo.toml`) — a toolchain that is
  trivial to install on any of the target distributions via `rustup`.
- **Plugins are cross-platform**: dialog, opener, clipboard-manager and
  single-instance all ship Linux backends. `capabilities/default.json` needs no
  change.
- **The frontend is platform-neutral.** No `navigator.platform` branching except
  the modifier key in `useShortcuts` (which already handles macOS) and
  `assetOrigin()` in `platform/tauri.ts` — see the first defect below.

### 4a.2 What must change

1. **`assetOrigin()` is wrong for Linux.** *Done — see below.* `platform/tauri.ts`
   returned `http://asset.localhost` when the user agent mentioned *Windows or
   Linux*. Tauri's own source (`tauri-2.12.7/src/protocol/mod.rs:32`,
   `webview/mod.rs:2692`) uses `http://asset.localhost` on **Windows and Android
   only**, and `asset://localhost` everywhere else. As written, every relative
   image in a local document would have been blocked on Linux.

   The CSP did **not** need changing, contrary to what this section first said:
   both `csp` and `devCsp` already list `asset:` in `img-src` and `connect-src`,
   and a CSP scheme-source matches `asset://localhost`. The origin in the URL was
   the whole bug.

   The fix asks `convertFileSrc` for the origin at runtime and strips the
   probed path back off, so the origin cannot disagree with the URLs the app
   builds. It is covered by `tests/unit/platform-asset-origin.test.ts`, which
   asserts the mapping against each platform's real URL shape rather than a
   user-agent string, and fails against the previous implementation.
2. **Bundle targets and icons.** *Done.* `bundle.targets` is `["nsis", "msi"]`
   in the shared config; Linux gets `["deb", "rpm"]` from
   `src-tauri/tauri.linux.conf.json`, which Tauri merges on Linux only. Keeping
   the two lists apart is what lets the Windows build stay untouched: the CLI
   only offers `msi`/`nsis` there, so a single shared list would have had to
   name targets the Windows build cannot produce. `bundle.icon` already lists the
   PNGs the Linux packages need, and `npm run icon` generates them from
   `design/icon-master.svg`, so no new artwork was required. AppImage is
   excluded (§4a.4). Flatpak is delivered by its own manifest, not through
   Tauri's bundle targets.
3. **File association.** `bundle.fileAssociations` is platform-neutral and Tauri
   emits a `.desktop` entry and MIME registration from it for deb/rpm. `.md` is
   commonly `text/markdown`; some desktops expect `text/x-markdown`, so the
   declaration may need widening. **Still unverified**: check with `xdg-mime
   query default text/markdown` on an installed package rather than assuming.
4. **Release workflow.** *Done.* `.github/workflows/release.yml` now has the
   Windows job plus a two-entry `linux-package` matrix (`.deb` on
   `ubuntu:22.04`, `.rpm` on `rockylinux:9`), with a separate `publish` job
   that depends on both so the four artifacts land on one release without
   racing. The host is pinned to `ubuntu-22.04` rather than `-latest` so the
   runner image cannot silently raise the glibc floor. `check:ui` still runs on
   Windows in CI and still needs Edge there; a Linux runner would need Chromium.
5. **Manual checks that only exist for Windows.** *Partly done.*
   `check:app`, `check:e2e` and `check:security` drive `mdeditor.exe` over CDP
   and have no Linux equivalent, and cannot: CDP is Chromium-only and Linux runs
   WebKitGTK. `npm run check:linux` is the Linux answer, driving the packaged
   binary through `tauri-driver` and `WebKitWebDriver` instead. It is
   deliberately a smoke check — the preview renders, and a relative image is
   actually served through the asset protocol — because that last assertion is
   the one thing the `assetOrigin()` fix changed and no unit test can prove.
   The deep behavioural coverage stays on Windows.
   `scripts/menu-check.ps1` is still PowerShell-only, and the print path
   (`window.print()`) still has no Linux verification.

### 4a.3 Support matrix (revised 2026-11-29 after the RPM would not build)

**Ubuntu 22.04 and 24.04 LTS are supported and work.** The EL9 half of the
original decision **does not**, and the reason is not fixable by packaging.

The original decision — taken from documentation — listed `.rpm` on
`rockylinux:9` for RHEL 9 / Rocky 9 / AlmaLinux 9 / Oracle Linux 9. Building it
showed that EL9 has no WebKitGTK 4.1:

- `dnf provides '*/libwebkit2gtk-4.1.so*'` with AppStream, CRB and EPEL 9
  enabled: **No matches found**.
- The newest WebKitGTK package EL9 offers is `webkit2gtk3` **2.54.3** — despite
  the modern version number, `webkit2gtk3` is the **4.0 ABI** package
  (`libwebkit2gtk-4.0.so.37`). There is no `webkit2gtk4.1` in EL9, and no module
  that provides it (`dnf module list` has no webkit entry).
- The crate pins the ABI, so this is not a linker-name coincidence:
  `webkit2gtk-sys 2.0.2` (which `wry 0.57.3` depends on at `=2.0.2`) declares
  `name = "webkit2gtk-4.1"` and probes it through `pkg-config`. A 4.0-only host
  cannot satisfy it.

§4a.5 originally claimed EL8 was the one that needed EPEL for 4.1 and that EL9
had it. That was reversed. What is true: **EPEL 8 carries `webkit2gtk4.1`, and
EPEL 9 does not** — because EL9 has 4.0 in AppStream and EPEL does not duplicate
what it considers present.

| Artifact | Built on | Runs on | Status |
|---|---|---|---|
| `.deb` | `ubuntu:22.04` container | Ubuntu 22.04 and 24.04; Mint 21/22, Pop!\_OS 22.04/24.04, Debian 12 | **built and checked in CI** (11.00 MiB, `Depends: libwebkit2gtk-4.1-0, libgtk-3-0`) |
| `.rpm` (EL9) | — | — | **not possible**: EL9 has no WebKitGTK 4.1 |
| Flatpak | — | — | **dropped**; its only justification was reaching the RHEL family |
| Portable tarball | — | — | **not offered**, and it would not help RHEL: a tarball supplies no shared library, so the 4.1 ABI is still missing |

Verified, not assumed: `libwebkit2gtk-4.1-dev` is packaged for jammy and noble
(2.50.4 in jammy, per the package index and a successful build). Ubuntu 22.04
glibc is **2.35**, EL9 is 2.34 — taken from the original investigation and not
re-measured, but EL9 is out of scope now so it no longer decides anything.

**Decided 2026-11-29: the RHEL family is dropped.** The three options were
(a) drop the RHEL family, (b) ship it as a Flatpak, or (c) build on EL8 + EPEL 8.
Option (a) was chosen: the other two are a multi-day Flatpak manifest plus an
unverified sandbox, or a third build baseline on a platform in its final
lifecycle years, and neither is justified by demand this project has. There is no
partial route — a portable tarball was considered and rejected for the reason in
the table above.

### 4a.4 What the single build implies

- **One container build.** The `.deb` is built on `ubuntu:22.04` because that is
  the oldest supported target, and the glibc floor comes from the build machine,
  not the code. There is no second build, because there is no second family.
- **AppImage is deliberately not offered.** It bundles *some* libraries but
  neither glibc nor WebKitGTK, so on a host short of either it fails confusingly
  rather than working. That reasoning survives unchanged now that the RHEL family
  is out of scope.
- **Flatpak is dropped, 2026-11-29.** Its only justification was reaching
  distributions that cannot build against WebKitGTK 4.1 — RHEL, and anything
  older than Ubuntu 22.04. With the RHEL family dropped, nobody is left to serve:
  Ubuntu 22.04/24.04 and Debian 12 all install the `.deb`. Revisit it only if
  there is real demand for an older host or a sandboxed install.
- **A portable tarball is not offered.** It was considered as a way round the
  RHEL problem and rejected: extracting a tarball does not supply a missing
  shared library, so `libwebkit2gtk-4.1.so.0` would still be absent on EL9. On
  Ubuntu a tarball would work, but it would buy "no root required" at the cost of
  the file association and MIME registration, which are verified working in the
  `.deb` today. Not worth it without a request.

### 4a.5 What is excluded, and why

Not supported, by decision rather than by accident:

| Excluded | Reason |
|---|---|
| **RHEL 7** | glibc **2.17** (2012). Tauri 2 needs WebKitGTK 4.1, which is not packaged for RHEL 7; its WebKitGTK is the 4.0-era line, frozen with the platform in Extended Life Support. A modern Rust binary will not start against 2.17 either. |
| **RHEL 8 / Rocky 8 / Alma 8** | glibc 2.28. Technically achievable — EPEL 8 does carry `webkit2gtk4.1`, which EL9 does not — but it needs a second build baseline on a platform in its final lifecycle years. |
| **EL9 / Rocky 9 / Alma 9 / Oracle 9** | Not a decision but a finding: EL9 has no WebKitGTK 4.1 at all (§4a.3), so no `.rpm` can be built against it. It was originally listed as supported; that was wrong. |
| **Ubuntu 20.04 and earlier** | Only `webkit2gtk-4.0`; Tauri 2 targets 4.1. Also out of standard support. |

The whole RHEL family is excluded as one decision, taken 2026-11-29 after the EL9
build failed: supporting it would mean either a Flatpak manifest plus an
unverified sandbox, or an EL8 baseline, and neither is justified by demand.
**There is no fallback for these hosts — no `.rpm`, no Flatpak, no tarball.**

### 4a.6 What remains unverified

- ~~How the app behaves under WebKitGTK rather than WebView2, specifically the
  search highlight and `overflow: clip`.~~ **Answered 2026-11-29** — see below.
  Both are now asserted in `npm run check:linux`.
- ~~Whether EL9's `webkit2gtk4.1` is current enough.~~ **Answered**: EL9 has no
  WebKitGTK 4.1 at all (§4a.3), so the question does not arise, and EL9 is out of
  scope anyway.
- ~~The Flatpak sandbox and file access.~~ **Not applicable**: Flatpak is dropped
  (§4a.4), so there is no sandbox to reconcile. Worth noting for anyone reviving
  it that the original claim that the freedesktop runtime "includes WebKitGTK"
  was carried over from the initial investigation and was **never measured**.
- **Printing on Linux** (`window.print()`) has no verification.
- **No real desktop session.** CI runs under `xvfb`, so window-manager
  integration, the launcher, and double-click-to-open through a file manager are
  untested; only the files those features depend on are.

Effort estimate: **the Linux work is done.** The original 2–3 days covered a
`.rpm` that proved impossible; the `.deb`, its packaging and its checks are
complete. Nothing remains that has a known shape.Measured under WebKitGTK, from the installed `.deb` (CI run at `dc7b8ba`+):

| Behaviour | Result | Why it mattered |
|---|---|---|
| CSS Custom Highlight API | **available**, and the highlighter used it (`ranges=2`, `marks=0`) rather than the `<mark>` fallback | The fallback mutates the DOM; had the engine taken it silently, a DOM-mutating path would be what Linux users got. The check asserts the path matches `hasApi`, so a fallback cannot pass as a success. |
| Search actually highlights | `1 of 1` with 2 ranges registered | Proves the API is not merely present but driven correctly. |
| `overflow: clip` on `.workspace` | **honoured**: `overflowY=clip`, and `scrollTop = 500` left it at 0 (`scrollHeight` 699 = `clientHeight` 699) | If WebKit had ignored `clip` it would fall back to `hidden`, which is still programmatically scrollable — the exact bug 1.1.4 fixed. It does not recur on Linux. |

Effort estimate: **the Linux work is done.** The original 2–3 days covered a
`.rpm` that proved impossible; the `.deb`, its packaging and its checks are
complete. Nothing remains that has a known shape.

### 4a.7 What was actually verified (2026-11-29)

Recorded because the distinction matters: some of this has now been run, and
some still has not.

**Run and passing, on Windows:**

- `npm test` — 441 tests, twice in a row. The `assetOrigin` mapping test fails
  against the previous implementation and passes against the new one, which was
  checked by temporarily restoring the old body.
- `npm run typecheck`, `npm run lint`, `npm run build`.
- The release workflow YAML parses, and the publish job's note-and-checksum
  shell step was executed against fake artifacts named as the real ones are.
- `check:security` 13/13 against the packaged Windows build.

**Run and passing, on Linux (CI run 46238149589 / release 46238153903):**

- **The `.deb` builds and is well-formed.** 11.00 MiB,
  `Package: markdown-editor`, `Version: 1.1.4`, `Architecture: amd64`,
  `Depends: libwebkit2gtk-4.1-0, libgtk-3-0`, `Installed-Size: 15179`. Both
  dependencies exist on 22.04 and 24.04, so the package is installable on the
  supported set as far as its metadata goes.
- **`libwebkit2gtk-4.1-dev` and `webkit2gtk-driver` exist in jammy** (2.50.4,
  `universe`), confirmed against the package index as well as by installing them.
- **The `assetOrigin()` fix works in WebKitGTK.** This is the point of the whole
  exercise, and it is now measured rather than reasoned: the packaged app served
  a document-relative image at
  `asset://localhost/%2Ftmp%2F…%2Fpixel.png` and WebKitGTK **decoded it**
  (`naturalWidth` 1, not 0). Before the fix the URL asked for
  `http://asset.localhost/…`, which Linux does not serve.
- **`check:linux` passes 6/6.** The fixture renders (2 paragraphs, 2 headings),
  `--file` does open the document on Linux, and the check picks its own tab.
- The whole Linux CI job — container, dependencies, `tauri-driver`, the build and
  the check — is green as of `5bf9dbb`.

- **The installed package works** (CI run 141298016415, green). `apt install`
  succeeds; the package installs as `markdown-editor`:
  - binary `/usr/bin/mdeditor`, and the desktop entry's `Exec=mdeditor` resolves
    to it through `PATH` (which is how the Desktop Entry spec defines `Exec`);
  - `/usr/share/applications/Markdown Editor.desktop` — named from `productName`,
    so it contains a space — declares `MimeType=text/markdown` and `Icon=mdeditor`;
  - `Icon=` resolves to `/usr/share/icons/hicolor/32x32/apps/mdeditor.png`;
  - the system maps `*.md` to `text/markdown`
    (`50:text/markdown:*.md` in `/usr/share/mime/globs2`), so the association
    points at a type the desktop actually assigns.
  - `check:linux` passes 12/12 **against `/usr/bin/mdeditor`**, the installed
    binary, not the build output in `target/release`. That includes the two
    behaviours §4a.6 previously listed as needing a real WebKitGTK: the CSS
    Custom Highlight API is present **and used** (`ranges=2`, `marks=0`, status
    `1 of 1`), and `.workspace` honours `overflow: clip` — setting
    `scrollTop = 500` leaves it at 0, so the 1.1.4 scroll bug does not recur.

  Note for anyone re-checking: `xdg-mime query filetype x.md` reports
  `text/plain`. That is not a packaging fault — headless, it falls back to
  `libmagic`, and Markdown has no magic bytes. Assert the glob table instead.

**Still not verified:**

- **There is no `.rpm`, and none can be built on EL9** — a finding, not a gap.
  §4a.3 has the evidence: EL9 ships only WebKitGTK 4.0 and Tauri 2 links
  `webkit2gtk-4.1`. **The RHEL family was then dropped entirely** (§4a.4), so
  this is now a decision rather than a missing artifact: no `.rpm`, no Flatpak
  and no tarball for those hosts.
- **No MIME XML is shipped.** The association lives only in the desktop entry's
  `MimeType=`. That is sufficient for the standard `text/markdown`, but it means
  there is no `.xml` to widen if a desktop expects `text/x-markdown` — the
  association would have to come from `bundle.fileAssociations.mimeType` instead.
  (In practice `text/x-markdown` is an alias of `text/markdown` on jammy, so this
  is theoretical.)
- **The print path** (`window.print()`) has no Linux verification.
- **Linux underneath WebKitGTK in general.** *The two known-specific areas are
  now checked* — the CSS Custom Highlight API and `overflow: clip` both behave
  correctly under WebKitGTK (§4a.6 has the measurements). What remains is the
  general case: the app has not been used in a real desktop session, so
  interaction, focus, IME and rendering of unusual documents on that engine are
  unexercised.
- **No real desktop session.** CI runs under `xvfb`, so window-manager
  integration, the launcher and double-click-to-open through the file manager are
  untested; only the files those features rely on are.

**Bugs in the checks themselves, found only by running them:** a timing race that
read the tab before `--file` was handled; `Number(x) || -1` turning a real match
at index 0 into a miss; a measurement taken mid-transition in `browser-check.mjs`;
`set -o pipefail` under `sh` (dash); "exactly one .desktop in
/usr/share/applications" when the container already had `python3.10.desktop`;
treating `Exec=mdeditor` as a path when the Desktop Entry spec resolves it
through `PATH`; and `xdg-mime query filetype` as a MIME oracle when it degrades to
`libmagic`. None of these were visible by reading the code.

---

## 5. If work resumes, do it in this order

1. ~~Verify the three native dialogs by hand and record the result (§3).~~
   **Done 2026-11-29** — all three, on the installed 1.1.5 build, with nothing
   unexpected. The picker's filter, Open, Cancel and non-Markdown rejection, the
   export dialog's appearance, filter, default name and write, and a PDF holding
   every page marker. Where possible it was scripted rather than clicked; see
   `manual-check/README.md` for how each was established.
2. ~~Tab reordering via keyboard (§1.3).~~ **Done 2026-11-29** — `Alt+Shift+←/→`,
   with reducer, integration, persistence and real-browser coverage.
3. Thin the menu/toolbar duplication (§1.5) if it bothers you in daily use.
   (§1.4, the toolbar overflow, was fixed 2026-11-29.)
4. ~~Linux packaging for Ubuntu 22.04/24.04 and EL9.~~ **Done 2026-11-29**, for
   Ubuntu only: the `assetOrigin()` fix, the `.deb`, the release job and
   `npm run check:linux` all landed, and the package is installed and checked in
   CI (§4a.7). The RHEL family, Flatpak and a portable tarball were dropped by
   decision (§4a.4, §4a.5). What is left from that work needs a person at a Linux
   desktop: printing, and a real (non-`xvfb`) session.
5. Only then consider the performance work in §2, with a measurement plan first.
   **Partially done 2026-12-06**: the tree walker in §2 landed (`src/lib/treeWalk.ts`),
   worth 26–41% of the pipeline with byte-identical output (§2's row has the figures).
   What remains is the *measurement*, not the optimisation: `npm run bench` on an idle
   machine, and the spec §14.1 end-to-end figure (open → first painted frame, React
   commit included). Until that is recorded, whether the 300 ms target is met is
   unknown rather than unmet-in-principle.

Every item above must leave `npm test`, `npm run test:rust`, `npm run typecheck`,
`npm run lint` and `npm run build` green, and re-run `check:menu`, `check:ui`,
`check:app`, `check:e2e` and `check:security` before being called done.
