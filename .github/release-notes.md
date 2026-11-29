# Markdown Editor {version}

A local-first Markdown viewer and editor. This build was produced by
GitHub Actions from the `v{version}` tag.

## Download

| File | Use |
|---|---|
| `Markdown Editor_{version}_x64-setup.exe` | **Install this on Windows.** Per-user, no admin prompt. |
| `Markdown Editor_{version}_x64_en-US.msi` | Windows, for managed deployment (Group Policy, Intune). |
| `mdeditor_{version}_amd64.deb` | Ubuntu 22.04 and 24.04, and Debian 12. |
| `mdeditor-{version}-1.x86_64.rpm` | RHEL 9, Rocky 9, AlmaLinux 9 and Oracle Linux 9. |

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

- **A reading page.** The rendered document is now a sheet of paper on a slightly
  darker desk, with a margin you can see. Two selectors beside the zoom stepper
  choose the paper — A5, A4, US Letter or A3 — and the margin — Narrow, Normal or
  Wide, roughly 12, 16 and 25 mm. A page wider than its pane shrinks to fit, so A3
  in Split Mode is a smaller sheet rather than a sideways scroll, and printing
  ignores the sheet entirely. Export HTML follows the setting too, so an exported
  file opens at the width you were reading.
- **The table of contents no longer drags the layout.** Clicking a heading near
  the end of a document used to slide the whole workspace — sidebar and panes —
  up out of the window, leaving the page apparently shrunk. This shipped in 1.1.3
  and is fixed here; it affected search navigation and `#anchor` links as well.
- **Read Mode, A3 and Normal are the first-run defaults.** A new install opens
  documents for reading. A3 is wide for prose — A4 or A5 is easier to read if you
  mostly write text.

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

- Ubuntu 22.04 or 24.04, or RHEL 9 / Rocky 9 / AlmaLinux 9 / Oracle Linux 9.
- `libwebkit2gtk-4.1` (Ubuntu) or `webkit2gtk4.1` (EL9), plus GTK 3. Both are pulled in by the package's declared dependencies.
- Anything older (Ubuntu 20.04, RHEL 7, EL8) is **not** supported by these packages: the `.deb` and the RPM have different glibc baselines (2.35 and 2.34) and neither works below its own. Flatpak is the planned answer for those; it is not published yet.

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
