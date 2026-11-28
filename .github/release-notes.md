# Markdown Editor {version}

A local-first Markdown viewer and editor for Windows. This build was produced by
GitHub Actions from the `v{version}` tag.

## Download

| File | Use |
|---|---|
| `Markdown Editor_{version}_x64-setup.exe` | **Install this.** Per-user, no admin prompt. |
| `Markdown Editor_{version}_x64_en-US.msi` | For managed deployment (Group Policy, Intune). |

## What it does

- **Read / Edit / Split** modes, with the split pane scrolling in step
- **Tabs**, each remembering its own mode, cursor and scroll position
- **Comments that live in the file**: select text, press Ctrl+Shift+M, and the note
  is written as a Markdown blockquote next to what it refers to
- **GitHub-flavoured Markdown**: tables, task lists, footnotes, strikethrough, autolinks
- **KaTeX** math and **Mermaid** diagrams, rendered locally
- **Search and replace** with match count, case and whole-word options
- **Outline** panel, **export to standalone HTML**, **print**
- **Light / dark / follow-system** themes
- Restores open tabs and preferences on start
- Local files only: no telemetry, no accounts, no plugins, no remote assets in local documents

## What changed in {version}

A reliability release. Every item below was a defect reproduced in the packaged
application, not a refactor.

- **One File → New click created several documents** — two, then four, then more,
  so the tab count multiplied with every click. The native menu subscription was
  registered through an asynchronous IPC call, and unsubscribing before that call
  finished silently did nothing, leaving a listener that ran forever; the menu
  handler was also being re-subscribed after every preview render and every trip
  in or out of Edit Mode. It is now subscribed exactly once.
- **Single Replace did nothing in Split Mode.** Replace was offered there, but
  only Edit Mode built the list of matches it edits. Split Mode now searches the
  source, and leaves comment text alone, matching the documented behaviour.
- **Enter while searching could delete text.** After stepping to a match, focus
  moved into the editor, so the next Enter — the documented *next match* key —
  was typed into the document and replaced the selected match with a newline.
- **A file deleted while open still showed "Saved".** The status bar now says
  *File missing*, keeps your text, and clears the mark if the file comes back.
- **Export HTML could write an older revision.** Editing in Edit Mode, which does
  not re-render, then exporting wrote the pre-edit document. Export now renders
  the current source itself.
- **Relative images broke after Save As** into a new folder, because the asset
  scope was never granted for it.
- **`5000+` match counts now appear** when search hits its cap, as documented.
- **The Open URL dialog** returned focus to its own input instead of the button
  that opened it, and lost the caret on any re-render.

Still the reason to upgrade if you are on an older version:

- **Zoom in Read and Split Mode.** *Ctrl++* / *Ctrl+-* / *Ctrl+0*, the status-bar
  stepper and **View → Zoom**, remembered between sessions.
- **Comments, stored in the file.** Select text and press **Ctrl+Shift+M**; the
  note is written as a `> [!comment]` blockquote beside the text it annotates.
- **Fewer ways to lose work.** A restored tab no longer starts out marked Saved,
  undo no longer leaks one tab's text into another, and a settings file this
  build cannot read is left on disk instead of being replaced with defaults.

## Requirements

- Windows 10 or 11, x64 (ARM64 runs this build under emulation)
- **WebView2 Runtime**: preinstalled on Windows 11 and updated Windows 10. If missing, the installer downloads Microsoft's bootstrapper (~2 MB) and needs a network connection.
- No administrator rights, no VC++ redistributable, no .NET or Java. About 13 MB of disk, into `%LOCALAPPDATA%\Markdown Editor`.

## Two things that look like problems but are not

1. **SmartScreen** warns that the publisher is unknown, because the build is unsigned. Choose *More info → Run anyway*. Removing that needs a code-signing certificate, not a code change.
2. **`.md` may not switch to this app automatically.** The installer registers the association, but Windows will not let an installer silently take over a file type another program already claims. Use *Open with → Markdown Editor → Always use this app* once.

## Verification

A tagged build checks that the version in `package.json`, `src-tauri/Cargo.toml`
and `src-tauri/tauri.conf.json` all agree with the tag, and the packaging step
type-checks the frontend (`tsc --noEmit`). The Vitest and Cargo suites run in CI
on every push and pull request, not in the release workflow. For the checks
covered and, more importantly, the ones that are not automated, see
[ROADMAP.md](https://github.com/mchandru13/mdeditor/blob/master/ROADMAP.md).
