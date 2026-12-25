# Markdown Editor

[![CI](https://github.com/mchandru13/mdeditor/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/mchandru13/mdeditor/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A local-first Markdown viewer and editor, built with Tauri 2, Rust, React and TypeScript. It opens Markdown files in tabs, renders GitHub-flavoured Markdown with syntax highlighting, KaTeX math and Mermaid diagrams, and offers three workspace modes: **Read**, **Edit** and **Split**.

Windows is the fully supported, fully automated platform. A Linux `.deb` is built for Ubuntu 22.04/24.04; see [Build and package](#build-and-package). There is no RPM — see below.

The frontend is framework-independent of Tauri: every native capability goes through a single platform interface (`src/platform/`), which the tests replace with an in-memory implementation. The same interface lets `npm run dev` run in a plain browser with no native features, which is useful for UI work and for the performance audit.

## Download

Every published build is a GitHub Release:

| Release | Installer | Notes |
|---|---|---|
| v1.1.11 | `Markdown Editor_1.1.11_x64-setup.exe`, `markdown-editor_1.1.11_amd64.deb` | A preview rendering failure no longer takes down the workspace; tabs, editor and Save stay usable with a Try again action |
| v1.1.10 | `Markdown Editor_1.1.10_x64-setup.exe`, `markdown-editor_1.1.10_amd64.deb` | Stepping through search results no longer kills the search bar after the second match |
| v1.1.9 | `Markdown Editor_1.1.9_x64-setup.exe`, `markdown-editor_1.1.9_amd64.deb` | The outline scrolls to keep the current section visible; a silent install that inherited a `%TEMP%` location is redirected to the documented folder |
| v1.1.8 | `Markdown Editor_1.1.8_x64-setup.exe`, `markdown-editor_1.1.8_amd64.deb` | Close Other Tabs / Close All Tabs in the File menu and on the tab strip's right-click menu; the status bar reports line, column and selection in Edit and Split Mode |
| v1.1.7 | `Markdown Editor_1.1.7_x64-setup.exe`, `markdown-editor_1.1.7_amd64.deb` | The toolbar no longer hides Sync scroll and the theme selector in a narrow window; Help lists the tab-strip keys and the previously missing `Ctrl+N` |
| v1.1.6 | `Markdown Editor_1.1.6_x64-setup.exe`, `markdown-editor_1.1.6_amd64.deb` | Reorder tabs with `Alt+Shift+←/→`; the order is remembered across restarts |
| v1.1.5 | `Markdown Editor_1.1.5_x64-setup.exe`, `markdown-editor_1.1.5_amd64.deb` | First release with Linux support: a `.deb` for Ubuntu 22.04/24.04 and Debian 12, and the fix for relative images on Linux |
| [v1.1.4](https://github.com/mchandru13/mdeditor/releases/tag/v1.1.4) | `Markdown Editor_1.1.4_x64-setup.exe` | A4/A3/Letter reading page with margins; the table of contents no longer drags the workspace off the top of the window |
| [v1.1.3](https://github.com/mchandru13/mdeditor/releases/tag/v1.1.3) | `Markdown Editor_1.1.3_x64-setup.exe` | Reliability: File → New no longer duplicates documents, Replace works in Split Mode, search Enter cannot delete text, deleted files are marked missing, Export writes the current revision |
| [v1.1.2](https://github.com/mchandru13/mdeditor/releases/tag/v1.1.2) | `Markdown Editor_1.1.2_x64-setup.exe` | Read/Split zoom (Ctrl++ / Ctrl+- / Ctrl+0), printing from Split Mode no longer includes the source editor, correct outline highlight while scrolling |
| [v1.1.1](https://github.com/mchandru13/mdeditor/releases/tag/v1.1.1) | `Markdown Editor_1.1.1_x64-setup.exe` | Per-user install, no admin prompt; names Export PDF in the File menu and persists the sync-scroll toggle |

Earlier versions are on the [releases page](https://github.com/mchandru13/mdeditor/releases).

The `.msi` on each release is for enterprise deployment (Group Policy, Intune); use the `.exe` otherwise. Installed builds go to `%LOCALAPPDATA%\Markdown Editor` and need about 13 MB. The installer is unsigned, so SmartScreen asks for confirmation; see [Install requirements](#install-requirements) below.

> **Installing silently:** `setup.exe /S` with no `/D=` installs wherever the *previous* install went, because Tauri's NSIS template reads `$INSTDIR` back from `HKCU\Software\Chandrasekaran Mohandoss\Markdown Editor`, and that value outranks the `%LOCALAPPDATA%\Markdown Editor` default. **From 1.1.9** the installer corrects one specific bad case: if the remembered path is under `%TEMP%`, it installs to `%LOCALAPPDATA%\Markdown Editor` instead and rewrites the registry value, because Windows may delete a temp directory at any time. Pass `/D=<path>` to choose a different location. A remembered path *outside* `%TEMP%` is still honoured, which is the template's intended upgrade behaviour.

> From v1.1.5 onwards each release also carries a Linux `.deb`. v1.1.4 and earlier are Windows-only.

## Requirements

| Requirement | Version used |
|---|---|
| Windows | 10 or 11 |
| Node.js | 24.13.0 (20.19+ works) |
| npm | 11.x |
| Rust | 1.100.0, `x86_64-pc-windows-msvc` |
| MSVC build tools | Visual Studio 2022 Build Tools with `VC.Tools.x86.x64` and the Windows 11 SDK |
| WebView2 Runtime | installed on Windows 11 and current Windows 10 |

If `cargo` is not on your `PATH`, add `%USERPROFILE%\.cargo\bin`. Tauri resolves `link.exe` through the Visual Studio installation; no developer prompt is required once the build tools are installed.

### Install requirements

Only needed to run the released installer, not to build:

| Requirement | Detail |
|---|---|
| Windows 10 or 11, x64 | ARM64 runs the x64 build under emulation |
| WebView2 Runtime | preinstalled on Windows 11 and updated Windows 10. If absent, the installer downloads Microsoft's bootstrapper (~2 MB), so the install needs network access |
| Administrator rights | not required — `currentUser` install into `%LOCALAPPDATA%` |
| VC++ redistributable | not required — the binary imports no `vcruntime`/`msvcp`/`ucrt` DLLs |
| Disk | ~13 MB installed |

Two first-run surprises are expected rather than broken: SmartScreen warns because the build is unsigned (*More info → Run anyway*), and Windows may keep an existing `.md` handler until you choose *Open with → Markdown Editor → Always use this app* once.

## Install and run

```bash
npm install          # installs frontend dependencies
npm run dev          # Vite only, in a browser, no native features
npm run tauri:dev    # the desktop app with hot reload
```

> `npm run dev` opens the UI with an in-memory platform: file dialogs, file writes and clipboard access do nothing. Use `npm run tauri:dev` for real work.

## Build and package

```bash
npm run build        # type-check and produce dist/
npm run tauri:build  # produce installers in src-tauri/target/release/bundle/
```

Windows bundles are generated for **NSIS** (`.exe`) and **WiX** (`.msi`). Sizes below are from the v1.0.0 reference build; installer file names carry whatever version `tauri.conf.json` declares, so they differ from these examples:

| Artifact | Size |
|---|---|
| `src-tauri/target/release/mdeditor.exe` | 13.1 MiB |
| `src-tauri/target/release/bundle/nsis/Markdown Editor_1.0.0_x64-setup.exe` | 10.1 MiB |
| `src-tauri/target/release/bundle/msi/Markdown Editor_1.0.0_x64_en-US.msi` | 10.7 MiB |

Linux gets a `.deb`, declared in `src-tauri/tauri.linux.conf.json` so the shared config keeps building the Windows targets. It is **not** built on the development machine: the glibc floor comes from the build machine, so it is built in the oldest supported container.

| Package | Built on | Installs on |
|---|---|---|
| `.deb` | `ubuntu:22.04` | Ubuntu 22.04 and 24.04, Debian 12 |

**There is no `.rpm`.** RHEL 9 and its rebuilds package WebKitGTK **4.0** (`webkit2gtk3`), while Tauri 2 requires the **4.1** ABI — `webkit2gtk-sys` probes for `webkit2gtk-4.1` through `pkg-config` and cannot link against 4.0. `dnf provides '*/libwebkit2gtk-4.1.so*'` returns nothing on EL9 with AppStream, CRB and EPEL enabled, so no RPM can be built there. That was discovered by attempting the build, not by reading documentation; `ROADMAP.md` §4a.3 records it.

**The RHEL family is not supported, by decision.** Reaching it would have meant a Flatpak manifest or a second build baseline on EL8, and neither is justified by demand; `ROADMAP.md` §4a.4 records the reasoning. A portable tarball would not help either — unpacking does not supply the missing WebKitGTK 4.1 library. AppImage is likewise not offered (it bundles neither glibc nor WebKitGTK, so it fails confusingly on an older host).

In short: **Ubuntu 22.04/24.04 and Debian 12 install the `.deb`; everything else on Linux is unsupported.**

To build a package locally, use the matching container — for example `docker run --rm -v "$PWD:/w" -w /w ubuntu:22.04` with the prerequisites listed in `ROADMAP.md` §4a.2.

Icons live in `src-tauri/icons/`. They are generated from `design/icon-master.svg`, which is the source of truth:

```bash
npm run icon   # renders the SVG to app-icon.png, then generates every platform size
```

The artwork is drawn rather than hand-painted so the geometry can be tuned until it survives 16 px. `design/icon-in-context.png` is the check that drove the design: the icon shown as a desktop shortcut, a 24/20/16 px taskbar slot and an Alt-Tab tile, on both light and dark shells. Two findings came from it — a navy sheet disappears against the dark Windows taskbar, and any detail thinner than about 6 px at 1024 reads as noise once the sheet is only 13 px wide.

## Continuous integration and releasing

Two GitHub Actions workflows live in `.github/workflows/`:

| Workflow | Trigger | What it does |
|---|---|---|
| `CI` | every push to `master`, pull requests, manual dispatch | type-check, lint, the Vitest suite, production build, and `check:ui` in Edge — plus `cargo test` and a Linux job that builds the `.deb` and runs `check:linux` |
| `Release` | a `v*` tag, or manual dispatch | verifies the frontend and Rust code plus `check:ui`; builds the NSIS/MSI installers on Windows and the `.deb` in a Linux container; a tag run publishes all three with checksums after verification and packaging succeed |

The Linux build runs in a pinned `ubuntu:22.04` container rather than on `ubuntu-latest`, because the glibc floor is set by the build machine and a newer runner image would silently raise the minimum supported distribution. `src-tauri/tauri.linux.conf.json` supplies the Linux targets, so the shared config still builds NSIS and MSI unchanged.

`check:linux` runs in CI, not in the release workflow. It is green and has been since it was added, but it has no track record across a release cycle yet, and a check that could block a release should have one first. Move it to the release job once it has survived a few changes.

A manual `Release` run builds all the installers and keeps them as workflow artifacts without publishing, which is the way to test packaging changes.

Publishing a version:

```bash
# 1. bump all three, they must agree or the workflow fails
#    package.json, src-tauri/Cargo.toml, src-tauri/tauri.conf.json
git commit -am "Release 1.1.0"
git tag -a v1.1.0 -m "Markdown Editor 1.1.0"
git push origin master --follow-tags
```

The workflow refuses to publish when the tag and the three version fields disagree, so an installer whose file name says one version can never be attached to a release whose tag says another. Each build job performs that check, and the publishing job waits for all of them.

## npm scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server on port 1420 |
| `npm run build` | `tsc --noEmit` followed by `vite build` |
| `npm run preview` | Serve the production build |
| `npm test` | Vitest unit and integration tests |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:rust` | `cargo test` for the native layer |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run tauri:dev` | Desktop app with hot reload |
| `npm run tauri:build` | Release build and installers |
| `npm run bench` | Markdown pipeline benchmark (writes `bench/results.json`) |
| `npm run clean` | Reclaims `src-tauri/target/` space, keeping the dependency cache (see AGENTS.md) |
| `npm run check:ui` | Playwright smoke test against the production bundle (needs `npm run preview` on :4173) |
| `npm run check:app` | Playwright + CDP smoke test against the packaged desktop app |
| `npm run check:menu` | Windows UI Automation check of the native menu bar, the File and Edit submenus, and the Add Comment accelerator |
| `npm run check:e2e` | End-to-end run of the packaged app: open, edit, replace, save, external change, comment, undo, modes |
| `npm run check:security` | Attacks the packaged app: navigation escape, remote-image beaconing, hostile Markdown, comment spoofing |
| `npm run check:linux` | Linux packaged smoke check over WebDriver: the preview renders and a relative image is served by the asset protocol (needs `tauri-driver`, `WebKitWebDriver`, and a display) |

## Using the application

### Menu bar

A native Windows menu bar exposes every action and its accelerator:

| Menu | Items |
|---|---|
| File | New (Ctrl+N), Open… (Ctrl+O), Open from URL…, New from Clipboard, Save (Ctrl+S), Save As… (Ctrl+Shift+S), Close Other Tabs, Close All Tabs, Export HTML…, Print / Export PDF… (Ctrl+P), Exit |
| Edit | Undo (Ctrl+Z), Redo (Ctrl+Y), Cut, Copy, Paste, Select All, Find… (Ctrl+F), Replace… (Ctrl+H), Add Comment… (Ctrl+Shift+M), Edit Comment…, Remove Comment, Remove All Comments |
| View | Read Mode (Ctrl+1), Edit Mode (Ctrl+2), Split Mode (Ctrl+3), Toggle Contents, Toggle Sync Scroll, Toggle Spell Check, Zoom In, Zoom Out, Actual Size, Theme ▸ Light / Dark / System |
| Help | Keyboard Shortcuts, About Markdown Editor |

The menu, the toolbar and the keyboard shortcuts all call the same handlers, so behaviour cannot drift between them. Cut/Copy/Paste/Select All are predefined OS items and therefore apply to whatever currently has focus. Toggle items do not show a check mark; the toolbar's pressed state and the View menu act on the same underlying setting.

### Opening documents

A file can be opened directly from the command line, which also makes the packaged app scriptable and testable:

```powershell
mdeditor.exe --file "C:\docs\notes.md"
mdeditor.exe --url "https://example.com/README.md"
mdeditor.exe "C:\docs\notes.md"   # what the file association passes
```

`--file` accepts `.md`/`.markdown`; `--url` goes through the same HTTPS-only fetch path as the dialog. A bare path (no flag) is also accepted, which is how Windows launches the application when a `.md` file is opened from Explorer or "Open with".

### File association

The installer registers the application as a handler for `.md` and `.markdown`:

- `HKCU\Software\Classes\.md` → `Markdown Document`
- `HKCU\Software\Classes\Markdown Document\shell\open\command` → `"...\mdeditor.exe" "%1"`

Double-clicking a Markdown file launches the app with that file. If an instance is already running, a second launch is intercepted by the single-instance plugin and the path is forwarded to the running window as a new tab, which is then focused — no second window, no duplicate process.

The installer adds the entry under `OpenWithProgids`; Windows may still ask which application to use the first time, because modern Windows no longer lets an installer silently take over an existing association (`.md` is currently held by another editor on most machines). Choose "Markdown Editor" and tick "Always use this app" to make it stick.

- **New** (Ctrl+N) creates an empty untitled document, numbered (`Untitled 1`, `Untitled 2`, …).
- **Open** (Ctrl+O) uses the native file picker and accepts `.md` and `.markdown`.
- **Drag and drop** a file onto the window. Other extensions are rejected with a message.
- **From clipboard** creates a new unsaved document from clipboard text.
- **Open URL** fetches a remote document. Only `https:` is accepted; the request is made in Rust with a 10 s connect timeout, a 30 s total timeout, at most 5 redirects and a 10 MB response cap.
- Opening a file that is already open focuses its existing tab.
- The last session is restored on start: tab order, paths, mode, theme, panel sizes and scroll positions. Untitled or modified documents keep up to 256 KB of recovery text each, for at most 20 documents.

### Workspace modes

| Mode | Shortcut | Behaviour |
|---|---|---|
| Read | Ctrl+1 | Rendered document, table of contents, search, zoom, reading statistics. The first-run mode |
| Edit | Ctrl+2 | CodeMirror 6 source editor with line numbers and Markdown highlighting |
| Split | Ctrl+3 | Editor and preview side by side, draggable divider, 150 ms render debounce, optional synchronised scrolling |

Switching modes never reloads from disk, never discards edits and never creates a new document. Unsaved changes are preserved for every tab and shown as a dot on the tab.

**The outline follows the current section.** The sidebar shows the headings of the rendered document and highlights the one you are reading. The sidebar scrolls itself to keep that highlight visible, and only when it would otherwise be out of view — on a long document the outline is most useful precisely when it overflows. Scrolling the outline never moves the document.

A new install starts in **Read Mode**, because reading needs no editor to load; the last used mode is restored after that.

**Caret position.** In Edit and Split Mode the status bar reports the caret as `Ln 12, Col 48`, adding `· 124 selected` when text is selected. It is absent in Read Mode, where there is no caret. Line and column are 1-based and count characters, not display columns.

**Closing tabs.** `Ctrl+W` and each tab's × close one tab. **File → Close Other Tabs** closes everything except the active tab, and **File → Close All Tabs** closes every tab; both are also on the tab strip's right-click menu, where they act on the tab you right-clicked rather than the active one. A batch with unsaved changes asks once, naming the dirty documents, and cancelling leaves every tab open. Both menu items are disabled when they would do nothing.

**Zoom.** Read and Split share one level. *Ctrl++* / *Ctrl+-* step the rendered page through 50%, 67%, 75%, 80%, 90%, 100%, 110%, 125%, 150%, 175% and 200%, the status bar's −, + and percentage controls do the same, and the percentage button resets to 100% (*Ctrl+0*). It scales the document — text, tables, code, math and diagrams — not the application chrome, and the level is remembered between sessions. The range stops at 200% because `zoom` scales the available width too: in Split Mode at the smallest window a 300% page reflows to a handful of characters per line. Edit Mode has no preview, so the controls are disabled there.

**Reading page.** The rendered document is a sheet of paper on a slightly darker desk, so the margin is visible rather than implied. Two selectors beside the zoom stepper choose the paper size and the side margin, independently, and both are remembered between sessions:

| Paper | Width at 96 dpi | Text at Normal margin | Characters per line |
|---|---|---|---|
| A5 | 559 px | 439 px | ~64 |
| A4 | 794 px | 674 px | ~98 |
| US Letter | 816 px | 696 px | ~101 |
| **A3** (default) | **1123 px** | **1003 px** | **~146** |

Margins are **Narrow** (45 px ≈ 12 mm), **Normal** (60 px ≈ 16 mm) and **Wide** (94 px ≈ 25 mm). Normal is deliberately smaller than a word processor's 1 inch / 25 mm: at A4 that would leave 604 px of text, *narrower* than the 78-character column this replaced.

The first-run default is **A3 / Normal**. A page has only a width on screen, so A3 is the size that fills a large window: at 1920 px it is a full 1123 px with ~146 characters per line, and at 1280 it shrinks to the pane (956 px, ~124 characters). That is very wide for prose — A4 (~98 characters) or A5 (~64) is easier to read — so treat A3 as the default for tables, code and side-by-side work, and pick a smaller page when reading. The choice is remembered, so it only needs making once.

A page wider than its pane shrinks to fit rather than scrolling sideways, and the margin scales with it — A3 in Split Mode is a smaller sheet, not a cropped one. Only the width is fixed: the sheet grows as tall as its content. This is a screen aid like the zoom, so `print.css` collapses the sheet, its margin and its shadow, and the printer receives the document at 11 pt.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| Ctrl+N | New document |
| Ctrl+1 / Ctrl+2 / Ctrl+3 | Read / Edit / Split |
| Ctrl++ / Ctrl+= | Zoom the document in |
| Ctrl+- | Zoom the document out |
| Ctrl+0 | Reset the zoom to 100% |
| Ctrl+F | Search in the current document |
| Ctrl+H | Find and replace |
| Ctrl+Shift+M | Add a comment to the selected text |
| Enter / Shift+Enter | Next / previous match (while search is open) |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save As |
| Ctrl+O | Open file |
| Ctrl+P | Print / Export PDF |
| Ctrl+W | Close tab |
| Alt+Shift+← / → | Move the active tab left or right |
| ← / → / Home / End | Move between tabs (while the tab strip has focus) |
| Escape | Dismiss search or a dialog |

Shortcuts are suppressed while a modal dialog has focus. In Edit Mode, `Ctrl+F` opens the application search rather than CodeMirror's own panel, which is deliberately not installed.

### Search

Search is application-owned. In Read Mode it matches rendered text nodes and highlights them with the CSS Custom Highlight API (falling back to `<mark>` elements). In Edit and Split Mode it searches the Markdown source and selects matches in the editor; Split mirrors the match in the preview when it maps to rendered text, and otherwise scrolls to the nearest enclosing heading. Matching stops at 5,000 results; the count then reads `5000+` while navigation continues to work. Stepping through matches keeps the caret in the find field, so Enter cannot fall through to the editor.

**Replace** (Ctrl+H, or Edit → Replace…) adds a second row with Replace and Replace All. Replacement edits the Markdown source, respects the case-sensitivity toggle, is undoable, and is disabled in Read Mode with a note pointing at Edit/Split — the preview itself is never mutated. The match list Replace edits is the source match list, so a document's comment text is not counted or replaced (see Comments). The current match index is preserved while replacing, so repeated Replace walks the document.

### Comments

Comments are written into the Markdown file itself, as a blockquote that starts
with a `[!comment]` marker (the same shape Obsidian uses for a callout), so any
editor or assistant reading the file sees the note next to the text it refers to:

```markdown
The cache is invalidated on write.

> [!comment] chand 2026-11-21
>
> Is this safe when the write fails halfway through?
```

Select text in Edit or Split Mode and choose **Edit → Add Comment…**
(Ctrl+Shift+M). The comment is inserted immediately after the selected paragraph,
and a blank line separates it from what follows.

- The marker must own its paragraph, so `> [!comment] header` is followed by a
  `>` line before the body. A quoted sentence that merely contains the marker is
  ordinary prose.
- Comments attach to top-level blocks only. Selections inside a list, table,
  blockquote or code block are refused with a message rather than mis-anchored to
  something the user did not select.
- Select the text you want to annotate, then use any of three entry points:
  **Edit → Add Comment…**, **Ctrl+Shift+M**, or right-clicking the selection and
  choosing **Add Comment…**. A selection works in **Read Mode** too, where no
  editor is mounted: the selected text is matched back to the document source.
  With nothing selected the command asks for a selection instead of guessing a
  position.
- Right-clicking a **rendered comment** offers **Edit Comment…** and **Remove
  Comment** for that comment, regardless of where the caret is. That is the
  quickest way to revise a note while reading.
- A comment body is ordinary sanitized Markdown (bold, links and inline math
  render normally), stored one `> ` level deep and capped at 4 KB including
  quoting. A header is a single line of at most 120 characters.
- **Edit Comment…** opens the comment the caret is in (or the nearest one) with
  its text loaded, and saves over the same block. **Remove Comment** deletes that
  block, and **Remove All Comments** deletes every comment in the document,
  leaving the prose untouched. All three are undoable with Ctrl+Z.
- The accelerator is **Ctrl+Shift+M**. It was Ctrl+Alt+M, which cannot work on a
  layout where Ctrl+Alt is AltGr: the OS turns that combination into a character
  (it arrived as "ṁ" with no modifier flags and an empty `code`), so it reaches
  neither the menu accelerator nor the webview. Ctrl+Shift+M is never an AltGr
  combination. If a key seems dead, the right-click menu and the Edit menu do the
  same thing.
- Comments are excluded from word and character counts and from the outline, and
  are skipped by in-document search in Read/Split Mode (Edit Mode searches the
  raw source, so it still finds them).
- **Export HTML removes comments**: they are editorial notes, not part of the
  artifact being handed over. Copy HTML and Print show the rendered document as
  displayed, including comments.
- Removing a comment is a normal edit — delete the blockquote. Comment bodies are
  not re-parsed to rebuild the document, so nothing else changes.

### External changes

Open files are checked for modification when the window regains focus. A clean tab reloads silently; a tab with unsaved edits asks before reloading, and choosing to keep the local copy suppresses the prompt until the file changes again. A file deleted while open is marked missing ("File missing" in the status bar) rather than recreated; its text is kept so unsaved edits are not lost, and the mark clears if the file comes back.

Because Edit Mode never renders, the status-bar word and character counts are hidden there, rather than describing an older revision of the text. They return on switching back to Read or Split. Export HTML renders the current source itself, so it never writes a stale tree.

### Theming and printing

Light, dark and system themes are available from the toolbar; System mode follows OS changes. All colours come from `src/styles/tokens.css`. Printing uses `src/styles/print.css`, which removes application chrome and adds sensible page-break behaviour.

**Print / Export PDF…** (Ctrl+P, or the toolbar's Print button, whose tooltip names both) opens the system
print dialog; that dialog is also how a PDF is produced — choose *Microsoft Print
to PDF* as the printer. The application does not write the PDF itself and does not
claim one was written.

The reading zoom is a screen aid: the print stylesheet forces it back to 100%, so a page zoomed to 200% prints at its normal size. It prints the rendered document, so switch to **Read** or **Split** Mode first:
Edit Mode has no preview, and `print.css` hides the editor, so printing from Edit
Mode yields no document body. Writing a `.pdf` directly, without the dialog, is
deliberately not implemented; see `ROADMAP.md`.

### Export

- **Copy HTML** copies the rendered fragment currently displayed, not a standalone page.
- **Export HTML** writes a self-contained `.html` file: inlined layout and highlighting CSS, KaTeX stylesheet and `woff2` fonts as data URLs, rendered Mermaid SVG, embedded local images and a no-script Content-Security-Policy meta tag. Comment blocks are stripped first (see Comments above). Exports over 25 MB are refused with the projected size instead of writing an unexpectedly large file. The result is reported (bytes, images embedded or left remote, diagrams rendered or failed), and remote images remain remote rather than being silently dropped.

  The exported file keeps the reading page you chose: the page's text width is written as a `max-width` in `ch`, so the exported document opens at A3, A4, A5 or Letter width and still reflows in a narrow browser window instead of scrolling sideways. The desk, sheet and shadow are screen metaphors and stay out of the file, and printing an export collapses the page exactly as the app's own print stylesheet does. An export made before this change kept a fixed 78-character column regardless of the setting.

## Architecture

```text
src/
  components/    Viewer, Editor, Toc, SearchBar, Toolbar, CodeBlock, Mermaid,
                 DocumentTabs, WorkspaceModeSelector, Divider, Dialogs
  state/         documents.ts (per-tab reducer), session.ts (versioned persistence)
  hooks/         useDocumentRender, useScrollSpy, useShortcuts, useTheme, useDebounce
  lib/           markdownPipeline.ts, markdownWorker.ts, renderClient.ts,
                 exportHtml.ts, search.ts, comments.ts, slug.ts, assetResolver.ts,
                 encoding.ts, page.ts, zoom.ts, treeWalk.ts
  platform/      index.ts (interface), tauri.ts, fake.ts, choose.ts
  styles/        tokens.css, app.css, viewer.css, editor.css, print.css
src-tauri/src/   lib.rs (commands, window lifecycle), paths.rs, remote.rs, settings.rs
```

Key decisions:

- **Markdown runs in a Web Worker.** `useDocumentRender` debounces the source (150 ms in Split Mode, 500 ms above 1 MB) and drops stale results by request id, so a slow render can never overwrite a newer one or leak into another tab. If the worker cannot start or crashes, rendering degrades to the main thread instead of leaving the preview blank; `tests/unit/renderClient.test.ts` covers that path.
- **Two-stage rendering.** The pipeline emits HAST with placeholders for math and diagrams. Sanitization runs before any KaTeX or Mermaid rendering, and neither library ever receives document-supplied HTML.
- **Bundle discipline.** Only 22 syntax-highlighting grammars are registered (instead of lowlight's common bundle), Mermaid and KaTeX are dynamic imports, and CodeMirror is lazy-loaded because Read Mode never needs it. Initial JS is 639 kB (203 kB gzip).
- **Rust owns durability.** `settings.json` is written atomically in the app data directory, corrupted files are backed up as `settings.corrupt-<timestamp>.json`, and a file whose version this build does not understand is left untouched on disk: the app starts from defaults and does not overwrite it.
- **Encoding fidelity.** Files are read as UTF-8; a BOM is detected and restored on save, and the dominant newline style is preserved per document. Round-trip behaviour is covered by Rust and TypeScript tests.
- **Large documents.** Parsing is chunked above 64 KB (see Performance). Preview stops auto-rendering above 2 MB, Mermaid and KaTeX are disabled above 1 MB, and files over 20 MB are refused.

### Security model

1. Raw HTML is **disabled**. HTML in Markdown is converted to literal text, so neither `rehype-raw` nor any document HTML reaches the DOM.
2. `rehype-sanitize` runs with an explicit allowlist (`buildSanitizeSchema`): GFM elements, task lists, footnotes, `hljs-*` classes and the three app placeholder classes. No `style`, `svg`, `iframe`, `object` or `on*` attributes.
3. URL protocols are limited to `http`, `https`, `mailto` and the Tauri asset protocol; `javascript:`, `vbscript:`, `data:` and `file:` are rejected.
4. KaTeX renders with `trust: false`; Mermaid is initialised with `securityLevel: 'strict'`, and the SVG it produces is checked by the same `isSafeSvg` guard in the live viewer and in exported HTML. Mermaid `click` links are routed through the system browser rather than the webview.
5. External links open in the system browser through the opener plugin; the webview never navigates away.
6. **The webview cannot navigate off-origin.** `src-tauri/src/navigation.rs` registers an `on_navigation` guard that cancels any navigation to a URL other than the bundled app origin (plus `http://localhost:1420` in debug builds only). Without it a rendered anchor could replace the app UI with a foreign page inside the app window — Mermaid `click` directives produce exactly such anchors.
7. CSP (`tauri.conf.json`): `default-src 'self'`, `script-src 'self'`, `frame-src 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`. `style-src 'unsafe-inline'` is required because Mermaid and KaTeX inject style elements.
8. Tauri capabilities are limited to dialogs, clipboard text, opening external URLs and the app's own commands. There are no `fs:`, `shell:` or `http:` plugin permissions; reads and writes go through commands that enforce an extension allowlist — readable: `md`, `markdown`; writable: those plus `html`/`htm` for export — and 64 MB caps.
9. **Remote images are blocked by default.** An `https:` image in a local document is replaced with a placeholder showing its alt text, so opening a file cannot beacon to a third-party server. The preview then offers *Load images* for that document, and the choice applies to that tab only. Export is unaffected: it keeps remote images as references.
10. No analytics or telemetry exist. The only network requests are the explicit **Open URL** action and remote images the user chose to load.

The adversarial corpus in `tests/unit/security.test.ts` covers script tags, event handlers, `javascript:` and entity-encoded variants, SVG/`foreignObject`, `data:`/`file:` sources, inline styles, forms and Mermaid injection attempts, asserting inert output in both the viewer and exported HTML.

## Performance

### Method

`npm run bench` builds deterministic 200 KB and 5 MB fixtures (headings, tables, task lists, code fences, math, Mermaid, blockquotes) and measures the pipeline stages that run off the main thread. **Browser paint and React commit are not measured by this script.**

This is a narrower measurement than the specification's target, and the two should not be compared directly. Spec §14.1 defines the 200 KB target as **end to end** — from the drag-drop or file-open event to the first painted frame, reporting parse, sanitize, React commit and total. The table below is pipeline-only, and three costs sit outside it: the structured clone at the worker boundary, `toJsxRuntime` converting HAST to React elements, and React's own commit plus paint. Measured on a loaded machine, the clone alone was 141–467 ms and the HAST→element pass 76–232 ms for a 200 KB document, so the user-visible figure is materially larger than the number in this table.

Measured on: 11th Gen Intel Core i5-11320H, 8 cores, 16 GB RAM, Windows, Node 24.13.0, 2026-12-25, three runs per fixture, median reported.

| Fixture | Parse | Transform (highlight) | Sanitize | Post-process | Total | Retained heap |
|---|---|---|---|---|---|---|
| 200 KB (340 headings) | 310 ms | 43 ms | 13 ms | 22 ms | **400 ms** (best 363) | 12 MB |
| 5 MB (8,508 headings) | 7,246 ms | 960 ms | 304 ms | 395 ms | **9.1 s** (best 8.9 s) | 241 MB |

These fixtures are deliberately dense: roughly 340 code fences, 340 Mermaid blocks and 680 math expressions in 200 KB.

**Run-to-run variance is large** — two sessions on the same commit gave 398 ms and 400 ms median for 200 KB and 9.10–9.13 s for 5 MB. Earlier measurements on a loaded machine before the tree walker varied between 527 ms and 619 ms median for 200 KB and between 19 s and 26 s for 5 MB. Treat single figures as indicative; compare medians from the same session when judging a change. The `best` column is the useful signal for whether a change helped at all.

**Retained heap** is measured with forced garbage collection before both samples, so it is live data rather than garbage awaiting collection. Before that fix the 5 MB figure read 1.1 GB and looked like a leak; it was two discarded pipelines being counted.

### What the numbers mean

- **The 300 ms target for 200 KB is still not met on the pipeline alone** — the pipeline takes ~400 ms median (best 363 ms) on the reference machine, before the worker structured clone, `toJsxRuntime` and React commit/paint. Four changes have landed: post-processing (resource rewriting, heading ids, statistics) runs as one traversal instead of four, only 22 grammars are registered for highlighting instead of lowlight's common bundle, the editor is lazy-loaded so initial JS dropped from 1,136 kB (376 kB gzip) to 639 kB (203 kB gzip), and the app now uses its own tree walker instead of `unist-util-visit`. **The last one corrects an earlier misdiagnosis.** The earlier stage figures counted `remark-gfm`'s AST transforms as "parse", so "parsing alone is micromark's throughput, therefore the target is not reachable by tuning" was attributing ~25% of the pipeline — `unist-util-visit-parents` renaming a closure per visited node — to the parser. `src/lib/treeWalk.ts` replaces it with a local walker; on a loaded machine that took 200 KB from ~1,300 ms to ~800 ms and 5 MB from 9.0 s to 6.7 s, with byte-identical output. The table above was re-measured after that change on 2026-12-25. Whether the target is reachable end to end still needs the spec §14.1 figure (open → first painted frame, React commit included), which is not this pipeline measurement.
- **Memory is bounded, not leaking.** The 5 MB fixture retains **~240 MB** of heap for a 5 MB document — chunking keeps the peak finite (319 chunks, ~16 KB each) and the AST is released between renders. An earlier figure of ~1.1 GB was a **measurement artefact**: the benchmark sampled `heapUsed` after three full runs without collecting garbage, so it reported two discarded pipelines plus the live one. `npm run bench` now forces GC before both samples and reports what a live render actually holds. The AST itself is ~141 MB for the 5 MB fixture; the rest is the rendered output the caller keeps.
- **Micromark is superlinear in block containers.** A 256 KB file of blockquotes takes ~8.7 s unchunked versus ~0.9 s in 32 KB chunks (0.4 s at 64 KB). The pipeline therefore parses documents above 64 KB in 16 KB chunks at blank-line boundaries. Lists and blockquotes are never split (asserted in `tests/unit/chunking.test.ts`), and reference/footnote definitions are copied into every chunk so links still resolve across boundaries. Chunking cut the 5 MB case from 229 s to 24 s.
- **Large documents are gated, not silently slow.** Above 2 MB the preview is paused with a "Render preview" button; above 1 MB highlighting, math and diagrams are replaced by plain placeholders; above 20 MB the file is refused.

### Lighthouse

Lighthouse 12 was run against the production bundle (`npm run preview`) in headless Edge with its default mobile emulation:

| Score | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|
| **97** | 2.0 s | 2.0 s | 60 ms | 0 | 2.0 s |

Lighthouse cannot interact with the application, so this measures the **empty workspace shell**, not a rendered document; the desktop build is not served over a URL at all. The score is a check on bundle weight and startup, and is reported with that boundary in mind.

## Testing

```bash
npm test        # Vitest + React Testing Library, jsdom
npm run test:rust  # cargo test
```

Coverage:

- **Markdown pipeline:** GFM tables, task lists, strikethrough, footnotes, nested lists, autolinks, headings and duplicate slugs, math and Mermaid placeholders, highlighting, resource resolution, chunking equivalence and slug uniqueness across chunks.
- **Security:** the adversarial corpus described above, sanitizer schema assertions, Mermaid SVG validation, exported HTML inertness and local-path scrubbing.
- **Search:** match counting, case sensitivity, per-mode matching, the `5000+` cap, skipping diagrams, scripts and comments, navigation that does not move the caret out of the find field, highlight/clear behaviour without markup injection.
- **State:** per-tab independence, dirty derivation, close-neighbour selection, restore and persistence guards (corrupt settings, unknown versions, oversized recovery data, quota failures), the missing-file mark on a tab whose file disappears, and platform subscriptions that can be cancelled before they finish registering.
- **Integration:** mode switching and layout, unsaved edits surviving every transition, tab independence, save and failed save, Save As granting the asset scope, export using the current source, search navigation and replace in Edit and Split, one action per native menu click, remote URL validation and fetch errors, keyboard shortcuts, ARIA roles and tab focus movement.
- **Export artifact:** `tests/unit/export-fixture.test.ts` runs the real `manual-check/native-dialogs.md` through the export path and asserts it is self-contained (`default-src 'none'`), embeds its sibling image, renders math and the valid diagram, keeps the invalid one as visible source, and retains every page marker.

**Verified by hand on 2026-11-29** (installed 1.1.5): the native picker's Cancel branch, that a PDF saved from Print contains all three fixture page markers, and that Export HTML writes where asked. **Still manual:** dragging files in from Explorer, and visual/design judgement. Everything else listed above is automated, including rendering inside the packaged application and the exported artifact itself. [`manual-check/README.md`](manual-check/README.md) records how each of those was established.

### Browser and packaged-app smoke tests

Two Playwright scripts exercise the real UI in Edge (the same Chromium engine as WebView2):

```bash
npm run preview          # in one terminal
npm run check:ui -- http://localhost:4173
```

```bash
npm run tauri:build      # then
npm run check:app        # attaches to the packaged app over CDP and opens a remote document
npm run check:e2e        # full session against the packaged app
npm run check:security   # attack probes against the packaged app
```

`check:ui` loads a document through the clipboard and asserts headings, tables, highlighting, task lists, the code copy button, KaTeX, Mermaid SVG, non-zero preview height, live preview updates after typing, all three mode transitions, search counts, replace-all, the TOC, and zero page errors. It also steps the document zoom with the keyboard and asserts the rendered page grows, the editor does not, Ctrl+0 restores it exactly, and print ignores it. It emulates print media and asserts the print output: chrome hidden, the document at the top of the page, rendered text rather than Markdown source, the light colour scheme, and `break-inside: avoid` on blocks. Finally it checks the zoom controls fit inside the status bar at the 1024px minimum window width. `check:app` launches `mdeditor.exe` with WebView2 remote debugging, verifies that a restored local-file tab renders, opens a real HTTPS Markdown document through the Rust fetch command, asserts the same rendering surface in Split Mode, then closes the tab it opened and restores the previous mode so the user's session is left as it was.

`check:e2e` drives the packaged application through a full editing session: it writes a temporary Markdown file, opens it with `--file`, renders it, types into the editor, replaces text through the find-and-replace UI, saves with Ctrl+S and verifies the bytes on disk, modifies the file from outside and confirms the reload, adds a comment with `Ctrl+Shift+M`, checks the annotation renders and reaches the file, undoes it with Ctrl+Z, copies rendered HTML, and switches to Read Mode. Native dialogs (file picker, print, export destination) are the only part of the flow that cannot be automated.

Every packaged check accepts `MDEDITOR_EXE` to point at an installed copy
(`%LOCALAPPDATA%\Markdown Editor\mdeditor.exe`) instead of the build in this
checkout, which is the binary a user actually runs:

```bash
MDEDITOR_EXE="$LOCALAPPDATA/Markdown Editor/mdeditor.exe" npm run check:e2e
```

`check:ui` needs Edge installed and a running preview server; `check:app`, `check:e2e` and `check:security` need a release build, and `check:app`/`check:security` need network access for the remote document and the remote image. `check:e2e` writes its document to a temporary directory, removes it afterwards, and closes the tab it opened so the restored session is left as it was.

### Manual smoke checklist (packaged build)

1. `npm run tauri:build`, then run `src-tauri/target/release/mdeditor.exe`.
2. Open a `.md` file with the picker; confirm the tab title, status bar path and rendered content.
3. Drag a second file onto the window; confirm a second tab and that switching tabs keeps each scroll position.
4. Edit in Split Mode; confirm the preview updates after typing stops and that bold, tables, task lists and code highlight correctly.
5. Add a `mermaid` fence and a `$x^2$` expression; confirm the diagram and math render, and that an invalid diagram shows the source plus an error card.
6. Press Ctrl+F, search for a word, and step through matches with Enter and Shift+Enter in Read, Edit and Split.
7. Switch modes with Ctrl+1/2/3 across every transition; confirm no edits are lost and the tab keeps its dirty dot.
8. Save with Ctrl+S, close the tab while modified, and confirm the discard prompt appears; cancel and confirm the tab stays.
9. Export HTML and open the file in a browser with the network disabled; confirm styling, math and diagrams render and the console shows no CSP or script errors.
10. Print with Ctrl+P and confirm the print preview contains only the document.
11. Open a URL with a non-HTTPS scheme; confirm it is rejected before any request.
12. Restart the application and confirm the tabs, theme, mode and layout return.

## Verification summary

Everything below was executed on the reference machine (11th Gen Intel Core i5-11320H, 16 GB RAM, Windows, Node 24.13.0, Rust 1.100.0).

The 1.1.1 snapshot (2026-11-22) was 337 Vitest tests, 40 Rust tests and `check:ui` 24/24. The table below is 1.1.3, which fixes the defects listed in ROADMAP: 437 Vitest tests, 43 Rust tests, and all four packaged checks re-run against an installed build.

> That table is a historical snapshot of the 1.1.3 build (the `check:ui` row was later updated to 39/39 when assertions were added). Current totals live at the top of [`ROADMAP.md`](ROADMAP.md) and are deliberately not repeated here.

| Check | Command | Result |
|---|---|---|
| Type checking | `npm run typecheck` | passed, no diagnostics |
| Linting | `npm run lint` | passed, 0 errors, 0 warnings |
| Frontend production build | `npm run build` | passed; largest lazy chunks are Mermaid (~1.5 MB) and KaTeX fonts (~380 kB), both loaded on demand |
| Unit and integration tests | `npm test` | 437 passed |
| Native tests | `npm run test:rust` | 43 passed |
| File association | double-click a `.md` in Explorer | launches the app with that file; second file forwards to the running window (verified: 1 process, tab added) |
| Browser rendering check | `npm run check:ui` | 39/39 assertions against the production bundle, including replace-all, document zoom, the print output, keyboard tab reordering, and the header at both the 1024px minimum and the default width |
| Packaged app rendering check | `npm run check:app` | 10 passed, 1 skipped, 0 failed inside WebView2 (the skip is the restored-local-file assertion, because the session held no file tab at the time); includes the long document path that must not push the zoom controls off the status bar |
| End-to-end session | `npm run check:e2e` | 20/20: open via `--file`, render, edit, replace, save to disk, external reload, add a comment by keyboard, confirm it renders and is written to the file, undo it, copy HTML, zoom with `Ctrl+=` and reset with `Ctrl+0` in real WebView2 (the brand must not scale, so it is the document and not the window), mode switch |
| Security check | `npm run check:security` | 13/13: Mermaid link cannot navigate the webview, remote images are not fetched until opt-in, hostile Markdown stays inert, only canonical comment blocks are tagged (a comment cannot hide real content or reach the outline), the window still closes. Settings are restored afterwards |
| Native menu check | `npm run check:menu` | File/Edit/View/Help present in the packaged window (UI Automation); the File submenu offers **Print / Export PDF…** and still has Export HTML; the Edit submenu contains **Add Comment…** and its native accelerator reads `Ctrl+Shift+M`. Item invocation is not automatable from this session; dispatch is covered by the menu-command tests and by driving the same IPC event over CDP, which is how the one-document-per-click fix was verified. **Re-run 2026-12-06: 5 passed, 0 failed, 1 skipped**, completing in under a minute. The earlier "UI Automation hangs expanding a submenu" note described an environment problem, not this check. The zoom commands' presence in the View menu is covered by `cargo test menu::`. |
| Desktop release build | `npm run tauri:build` | passed; NSIS and MSI installers produced, then installed per-user over the previous build |
| Packaged app boot | run `src-tauri/target/release/mdeditor.exe` | process stayed alive, React mounted, and `%APPDATA%\com.rea.mdeditor\settings.json` was written through IPC with the expected defaults |
| Benchmark | `npm run bench` | see Performance: 200 KB in ~400 ms median, 5 MB in ~9.1 s, retaining ~241 MB at 5 MB (re-measured 2026-12-25) |
| Lighthouse (production bundle) | `npx lighthouse http://localhost:4173` | performance 97 on the empty shell (see the caveat in Performance) |

The boot check is what confirms the CSP, the bundled scripts, the platform layer and the Rust command round-trip actually work in WebView2; the exported artifact is confirmed separately by `tests/unit/export-fixture.test.ts`. The rest of the native surface (the picker, drag-and-drop, printing) is covered by the manual checklist above.

**Current verification totals are the figures at the top of [`ROADMAP.md`](ROADMAP.md).**

The README describes the current application state; `ROADMAP.md` lists the
remaining work, deliberate limitations and unverified areas.

## Known limitations

- Chunked parsing replicates reference and footnote definitions into every chunk, so a document with many definitions does slightly more parsing work per chunk. Lists and blockquotes are never split.
- Syntax highlighting of very dense documents dominates render time; there is no incremental highlighting across edits yet.
- Export renders Mermaid diagrams with Mermaid's own renderer; a diagram that fails to render keeps its source block and is counted in the export report.
- Editing a remote document and saving writes a local copy through Save As; the remote URL is never written back.
- Session restore reads file contents lazily: only the active tab is loaded at start, others load when selected. A moved or deleted file is marked missing rather than recreated.
- The 200 KB performance target is missed (~400 ms of pipeline time alone, see above). The 5 MB case is not interactive by design; the preview is opt-in.
- `npm audit` is clean (0 vulnerabilities, rechecked 2026-12-25 across 681 packages): an `overrides` entry pins the nested `katex` that `remark-math` pulls in to the app's own patched version, which removed the duplicate advisory. Recheck after dependency updates.
- External changes are detected when the window regains focus, not by a live filesystem watcher, so a change made while the window stays focused is noticed only after switching away and back.
- Replace edits the Markdown source and is disabled in Read Mode; it does not rewrite rendered DOM.
- Toggle items in the View menu do not show a check mark; the toolbar's pressed state reflects the same setting.
- No auto-update or code signing. The installer carries publisher metadata, but Windows will show an unknown-publisher warning until a certificate is configured.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `failed to run 'cargo metadata' ... program not found` | `cargo` is not on `PATH`. Add `%USERPROFILE%\.cargo\bin` and open a new terminal. |
| `link.exe not found` during `cargo build` | Install Visual Studio 2022 Build Tools with the C++ workload and Windows 11 SDK. |
| Blank window in the packaged app | A CSP violation. Open the WebView2 devtools (`Ctrl+Shift+I` in a debug build) and check the console; report the blocked source. |
| Settings not saved | The app data directory may be read-only. A notice above the workspace reports the failure; unsaved buffer content is never discarded. |
| Images missing from a preview | Relative paths resolve against the document's folder. Pasted documents without a known folder show a notice and keep paths unresolved. |

## License

MIT — see [LICENSE](LICENSE). Third-party libraries bundled into the installer
keep their own licenses; this file covers the code in this repository.
