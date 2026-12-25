# Markdown Editor {version}

A local-first Markdown viewer and editor. This build was produced by
GitHub Actions from the `v{version}` tag.

> GitHub replaces spaces in uploaded asset names with dots, so the file you
> download is `Markdown.Editor_…` even where these notes write
> `Markdown Editor_…`.

## Download

| File | Use |
|---|---|
| `Markdown Editor_{version}_x64-setup.exe` | **Install this on Windows.** Per-user, no admin prompt. |
| `Markdown Editor_{version}_x64_en-US.msi` | Windows, for managed deployment (Group Policy, Intune). |
| `Markdown Editor_{version}_amd64.deb` | Ubuntu 22.04 and 24.04, and Debian 12. |

## What it does

- **Read / Edit / Split** modes, with the split pane scrolling in step
- **Tabs**, each remembering its own mode, cursor and scroll position, reorderable
  from the keyboard with `Alt+Shift+←` / `Alt+Shift+→`, and closable in bulk from
  the File menu or a right-click on the strip
- **Caret position** — line, column and selection length — in the status bar while
  editing
- **Comments that live in the file**: select text, press Ctrl+Shift+M, and the note
  is written as a Markdown blockquote next to what it refers to
- **GitHub-flavoured Markdown**: tables, task lists, footnotes, strikethrough, autolinks
- **KaTeX** math and **Mermaid** diagrams, rendered locally
- **Search and replace** with match count and a case-sensitivity toggle
- **Outline** panel, **export to standalone HTML**, **print**
- **Light / dark / follow-system** themes
- Restores open tabs and preferences on start
- Local files only: no telemetry, no accounts, no plugins, no remote assets in local documents

## What changed in {version}

- **A preview failure no longer takes down the workspace.** If a document cannot
  be displayed, the tabs, editor and Save controls stay usable, and the preview
  pane explains the error and offers **Try again**.

Also in this line, from 1.1.10:

- **Stepping through search results no longer breaks the search bar.** Pressing
  Enter to move to the next match could throw partway through a document with
  repeated text, leaving the bar stuck. The highlight is rebuilt on every step,
  and clearing the previous one merged the text nodes the next step still referred
  to, so it addressed text that no longer existed. Matches that no longer fit their
  node are now skipped instead.

Also in this line, from 1.1.9:

- **The outline follows the current section.** The sidebar shows the document's
  headings and highlights the one you are reading, but it holds about twenty of
  them — so on any longer document the highlight scrolled below the fold and was
  lost, which is precisely when you want it. The list now scrolls itself to keep
  the highlight visible, and only when it would otherwise be out of view. It moves
  the sidebar and never the page.
- **Silent installs no longer land in `%TEMP%`.** Installing with `/S` and no
  `/D=` uses the location remembered from the previous install. If that value
  pointed somewhere under `%TEMP%` — as it did here — the app was installed into a
  folder Windows may delete at any time. The installer now redirects that case to
  `%LOCALAPPDATA%\Markdown Editor` and corrects the saved value. Pass `/D=<path>`
  to choose your own location; a remembered path outside `%TEMP%` is still
  honoured.

Also in this line, from 1.1.8:

- **Close tabs in bulk.** **File → Close Other Tabs** closes everything except the
  tab you are reading, and **File → Close All Tabs** closes every tab. Both are also
  on the tab strip's right-click menu, where they act on the tab you right-clicked
  rather than the active one — so you can right-click a tab in the middle and keep
  that one. A batch with unsaved changes asks once, naming the documents at stake,
  and cancelling leaves every tab exactly as it was. Both menu items grey out when
  they would do nothing.
- **The status bar shows where the caret is.** In Edit and Split Mode it reports
  `Ln 12, Col 48`, adding `· 124 selected` when text is selected. It is absent in
  Read Mode, where there is no caret. Moving the caret only redraws the status bar,
  so the document is not re-rendered on every arrow key — the difference is
  noticeable on a large file.

Also in this line, from 1.1.7:

- **The toolbar no longer hides controls in a narrow window.** At the app's own
  minimum width the header needed more room than it had, so **Sync scroll** and the
  theme selector sat off-screen behind a horizontal scroll. It now wraps onto a
  second row instead, which makes the header taller only in windows narrow enough
  to need it — the default size is unchanged.
- **Help → Keyboard Shortcuts lists more of them.** The tab-strip keys were missing
  entirely, and `Ctrl+N` had been missing for several releases. Both are now shown,
  along with a note that the tab-strip keys apply only while the tab strip has
  focus.

Also in this line, from 1.1.6:

- **Reorder tabs from the keyboard.** With many documents open, `Alt+Shift+←` and
  `Alt+Shift+→` move the active tab one place, the same gesture VS Code, Firefox
  and Notepad++ use. The tab stays selected and keeps focus at its new position.
  This only applies while the tab strip has focus — using those keys inside the
  editor still does what it did before (extending a selection).
- The tab order is remembered, so a restarted app opens them in the order you left
  them.

Also in this line, from 1.1.5:

- **Linux support: Ubuntu.** A `.deb` is now published alongside the Windows
  installers, for Ubuntu 22.04 and 24.04 and Debian 12. It installs to
  `/usr/bin/mdeditor`, registers `*.md` as `text/markdown`, and adds a desktop
  entry and icon. **RHEL, Fedora and their rebuilds are not supported** — see
  *Requirements* below for why.
- **Relative images now work on Linux.** The app asked for
  `http://asset.localhost/…`, which Tauri serves only on Windows and Android;
  everywhere else the asset protocol lives at `asset://localhost/…`. Every image
  beside a Markdown file was blocked as a result. The origin is now taken from
  Tauri itself rather than guessed from the user agent.

Also in this line, from 1.1.4:

- **A reading page.** The rendered document is a sheet of paper on a slightly
  darker desk, with a margin you can see. Two selectors beside the zoom stepper
  choose the paper — A5, A4, US Letter or A3 — and the margin — Narrow, Normal or
  Wide, roughly 12, 16 and 25 mm. A page wider than its pane shrinks to fit, so A3
  in Split Mode is a smaller sheet rather than a sideways scroll, and printing
  ignores the sheet entirely. Export HTML follows the setting too, so an exported
  file opens at the width you were reading.
- **The table of contents no longer drags the layout.** Clicking a heading near
  the end of a document used to slide the whole workspace — sidebar and panes —
  up out of the window, leaving the page apparently shrunk.
- **Read Mode, A3 and Normal are the first-run defaults.**

Also in this line, from 1.1.3:

- One File → New click could create several documents; single Replace did nothing
  in Split Mode; Enter while searching could delete the selected text; a file
  deleted while open still showed "Saved"; Export HTML could write an older
  revision; Save As broke relative images; the documented `5000+` match count was
  never shown. See ROADMAP.md for the measurements behind each.

Still the reason to upgrade if you are on an older version:

- **Zoom in Read and Split Mode.** *Ctrl++* / *Ctrl+-* / *Ctrl+0*, the status-bar
  stepper and **View → Zoom**, remembered between sessions.
- **Comments, stored in the file.** Select text and press **Ctrl+Shift+M**; the
  note is written as a `> [!comment]` blockquote beside the text it annotates.
- **Fewer ways to lose work.** A restored tab no longer starts out marked Saved,
  undo no longer leaks one tab's text into another, and a settings file this
  build cannot read is left on disk instead of being replaced with defaults.

## Requirements

**Windows**

- Windows 10 or 11, x64 (ARM64 runs this build under emulation)
- **WebView2 Runtime**: preinstalled on Windows 11 and updated Windows 10. If missing, the installer downloads Microsoft's bootstrapper (~2 MB) and needs a network connection.
- No administrator rights, no VC++ redistributable, no .NET or Java. About 13 MB of disk, into `%LOCALAPPDATA%\Markdown Editor`.

**Linux**

- Ubuntu 22.04 or 24.04, or Debian 12.
- `libwebkit2gtk-4.1` and GTK 3, both pulled in by the package's declared dependencies.
- **RHEL is not supported.** RHEL 9 and its rebuilds ship only WebKitGTK 4.0, which this application cannot use, so there is no `.rpm` and no Flatpak planned. Ubuntu 22.04/24.04 and Debian 12 are the supported Linux targets.

## Two things that look like problems but are not

1. **SmartScreen** warns that the publisher is unknown, because the build is unsigned. Choose *More info → Run anyway*. Removing that needs a code-signing certificate, not a code change.
2. **`.md` may not switch to this app automatically.** The installer registers the association, but Windows will not let an installer silently take over a file type another program already claims. Use *Open with → Markdown Editor → Always use this app* once.

## Verification

A tagged build checks that the version in `package.json`, `src-tauri/Cargo.toml`
and `src-tauri/tauri.conf.json` all agree with the tag. Before publishing, a
verification job runs the same frontend and Rust checks as CI on a Windows runner:
type check, lint, Vitest, production build, Cargo tests and the browser check
(`check:ui`). The packages build in parallel and are published only when
verification and every package build succeed. Packaged-app checks still run
separately. For the checks covered and, more importantly, the ones that are not
automated, see
[ROADMAP.md](https://github.com/mchandru13/mdeditor/blob/master/ROADMAP.md).
