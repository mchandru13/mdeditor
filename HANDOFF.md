# Handoff — mdeditor

> **Historical snapshot:** written 2026-11-29 and last refreshed for v1.1.4.
> The counts, installed builds and "next" steps below describe that point, not
> today's tree. For the current state read the top of [ROADMAP.md](ROADMAP.md)
> first.

## What this is

A local-first Markdown viewer/editor: Tauri 2 + Rust + React/TS. Fully supported
and fully automated on Windows; Linux packages exist but have never been run.
Repo root: `D:\Work\GitHub\REA\mdeditor`, branch `master`, remote
`github.com/mchandru13/mdeditor`.

**`AGENTS.md` is binding** — read it before changing code. The rules that have
actually mattered in this repo:

- Surgical changes. No refactors or "improvements" bundled with a fix.
- Never weaken `README.md` §Security or `tests/unit/security.test.ts`.
- Never say "verified" for something you did not run.
- Prefer "I measured X and saw Y" over "this should work".

## State at that snapshot (verified, not assumed)

| Item | Value |
|---|---|
| Released | **v1.1.4** (tag `v1.1.4` → `f37b593`) |
| `master` HEAD | `5bf9dbb` — six commits past the tag, all Linux packaging work |
| Version (3 files) | 1.1.4 — `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` |
| Tests | **441 Vitest**, **43 Rust** |
| Installed copy | `%LOCALAPPDATA%\Markdown Editor\mdeditor.exe`, 1.1.4, built 2026-11-29 00:59 |
| Uncommitted | nothing; the tree is clean |
| CI on `master` | **green**, including the Linux job — run `46231526058` |

`v1.1.4` points at `f37b593`, not the current HEAD. The commits after it are
`3a43839` (fixes `check:ui` assuming Split Mode) and three Linux-packaging
commits. The published installers are unaffected — no shipped code has changed.
Do not force-move the tag, and do not bump the version without releasing.

## Commands

```bash
npm test                 # 441 Vitest
npm run test:rust        # 43 cargo
npm run typecheck && npm run lint && npm run build
npm run tauri:build      # ~3.5 min; produces NSIS + MSI + the exe
npm run check:ui         # needs `npm run preview` (vite preview, :4173)
npm run check:app        # packaged app over CDP
npm run check:e2e
npm run check:security   # restores settings.json itself
npm run check:linux      # needs tauri-driver + WebKitWebDriver + a display; see below
```

Releasing: bump all three version files → tag `vX.Y.Z` → `git push origin master
--follow-tags`. The tag triggers `.github/workflows/release.yml`, which refuses
to publish unless the tag matches all three version fields.

**Release gate gotcha:** the Release workflow only builds. `check:ui` runs only
in CI, in parallel, so **a green release does not mean the browser check ran**.
Run `check:ui` locally before tagging. That exact gap shipped 1.1.4 with a red CI.

## What 1.1.4 shipped

- **Reading page**: A5/A4/US Letter/A3 + Narrow/Normal/Wide margin, chosen in the
  status bar. Sheet on a desk. Print ignores it. Export HTML follows it via
  `max-width` in `ch`.
- **TOC/`scrollIntoView` fix**: `.workspace` had `overflow: hidden`, which is
  still programmatically scrollable, so `scrollIntoView` dragged the whole
  workspace off-screen. Now `overflow: hidden; overflow: clip;` — **order
  matters**, `clip` must be last. New test: `tests/unit/workspace-overflow.test.ts`.
- **Defaults**: Read Mode, A3, Normal.

Key files: `src/lib/page.ts` (geometry, pure), `src/components/Toolbar/PageControls.tsx`,
`src/components/Viewer/Viewer.tsx` (measures pane via ResizeObserver, writes the
sheet inline), `src/lib/exportHtml.ts` (`pageContentChars`), `src/styles/{tokens,viewer,print,app}.css`.

## Linux packaging (done: Ubuntu only)

**Support decision, 2026-11-29:** Ubuntu 22.04/24.04 and Debian 12. The RHEL
family (RHEL 7/8/9, Rocky, Alma, Oracle) is **dropped**; so are Flatpak and a
portable tarball. Full detail in `ROADMAP.md` §4a, decisions in §4a.4/§4a.5.
What is done (`295df0b`, `c8708f1`, `8b1efb1`, `b3e49cb`, `34dd39b`, `5bf9dbb`):

- **`assetOrigin()` fixed.** It was wrong for Linux — Tauri uses
  `http://asset.localhost` on Windows/Android only (`tauri/src/protocol/mod.rs`),
  `asset://localhost` elsewhere. It now probes `convertFileSrc` instead of
  reading the user agent, with `tests/unit/platform-asset-origin.test.ts`.
  **The CSP needed no change**, contrary to the original brief: `asset:` was
  already in `img-src`/`connect-src` and a scheme-source matches
  `asset://localhost`. Do not "fix" that again.
- **`.deb` packaging wired.** Targets live in
  `src-tauri/tauri.linux.conf.json`, not the shared config, because the Windows
  CLI only offers `msi`/`nsis`. Release builds the `.deb` on `ubuntu:22.04` and
  publishes from a separate job. The `.rpm` target was removed — see below.
- **`npm run check:linux`** is the Linux behavioural check, over WebDriver
  (`tauri-driver` + `WebKitWebDriver`), because CDP is Chromium-only and Linux
  runs WebKitGTK. It runs in **CI**, deliberately not in the release workflow.

**What has actually been run.** CI run `46231526058` is green end to end. On
`ubuntu:22.04` in a container the job builds a working `.deb` (11.00 MiB,
`Depends: libwebkit2gtk-4.1-0, libgtk-3-0`) and `check:linux` passes 6/6,
**including the assertion this work exists for**: the app served a relative image
at `asset://localhost/…` and WebKitGTK decoded it. So the `assetOrigin()` fix is
confirmed in the environment it was written for.

**RHEL is dropped — decided 2026-11-29.** EL9 has no WebKitGTK 4.1 (`dnf provides
'*/libwebkit2gtk-4.1.so*'` finds nothing; the newest is `webkit2gtk3` 2.54.3,
which despite the version is the 4.0 ABI), and `webkit2gtk-sys 2.0.2` probes for
`webkit2gtk-4.1` by name, so no `.rpm` can be built. Reaching the RHEL family
would have needed a Flatpak or an EL8 baseline; both were judged not worth it, and
**a portable tarball would not have helped either** — unpacking supplies no shared
library. So there is now: no `.rpm`, no Flatpak, no tarball. Ubuntu 22.04/24.04 and
Debian 12 only. §4a.4 and §4a.5 record the decision.

The installed-package check is green in CI. `apt install` works, the package
installs as `markdown-editor` to `/usr/bin/mdeditor`, the desktop entry declares
`MimeType=text/markdown` and resolves `Exec=mdeditor` through PATH, its `Icon=`
resolves to an installed PNG, `*.md` maps to `text/markdown` in the system glob
table, and `check:linux` passes 12/12 **against the installed binary** rather
than the build output. That now includes the two WebKit-specific behaviours §4a.6
had listed as uncheckable: the CSS Custom Highlight API is present **and used**
(`ranges=2`, `marks=0`, status `1 of 1`), and `.workspace` honours
`overflow: clip` — `scrollTop = 500` leaves it at 0, so the 1.1.4 scroll bug does
not recur on Linux.

**Next, in order:** 1.1.5 is **shipped** and the native-dialog gap is **closed**
(2026-11-29). The picker's filter, Open, Cancel and non-Markdown rejection, the
export dialog's appearance, filter, default name and write, and a PDF containing
every page marker were all verified — scripted where possible, by hand for the
three that needed an interactive session. Nothing in `manual-check/README.md`
still requires a human.

The next real task is **§1.5, menu/toolbar duplication** — and only if it bothers
you in daily use, because it is cosmetic rather than a defect. **§1.3 (tab
reordering) and §1.4 (toolbar overflow) are both done**, in 1.1.6 and unreleased
respectively; see §1.3/§1.4 for what they changed and why.

**Unreleased on `master` after v1.1.6:** the Help dialog now advertises the
tab-strip keys and the long-missing `Ctrl+N`, and the header no longer hides
controls at the 1024px minimum width. Both are user-visible fixes, so a 1.1.7 is
the natural next release. Nothing is tagged.

**UI Automation findings (2026-11-29), so nobody re-derives them.** The dialogs are
more reachable than this repo previously claimed, but not fully:

- The toolbar's `Open` button can be invoked, and the resulting `#32770` dialog's
  `File name:` field is settable via `ValuePattern`; confirming with a file
  selected really opens it.
- **The file-type filter is not exposed through UI Automation** — the combo has no
  patterns and no children. Read it with Win32 instead: `CB_GETCOUNT` (0x0146) and
  `CB_GETLBTEXT` (0x0148) on the `ComboBox` child window, found by walking
  `EnumChildWindows`. That is how "exactly one filter: Markdown" was established,
  and the same call shows the export dialog offers exactly one: `HTML`.
- **`window.print()` blocks the page** in an unattended session: a later
  `page.evaluate` times out and the CDP target eventually closes. Expect that, and
  do not read it as a printing bug — printing works, it just needs an interactive
  session to present its UI.

## Hard-won context worth not rediscovering

- **jsdom cannot reproduce layout or event-timing bugs.** The menu-listener leak
  (`File → New` creating several documents) and the workspace scroll bug both
  passed/failed misleadingly under jsdom. Verify such fixes in Edge via
  Playwright (`playwright-core`, Edge at
  `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`), or in the
  packaged exe over CDP.
- **`window.__TAURI_INTERNALS__.invoke` cannot be patched to intercept the dialog
  plugin.** Copy HTML *succeeds* while a patch on `invoke` records nothing. Do not
  conclude "export is broken" from a zero-IPC probe. The native save dialog is
  not automatable; that is a documented gap.
- **Writing the same CSS property twice**: the *later* declaration wins, so a
  fallback written after `overflow: clip` silently reverts it. Cost me a cycle.
- **`1ch` is font-stack-dependent** (7.5–9.5 px). Measured inside a generated
  export file the value is **8.078 px** for the export's own stack; a standalone
  `width:1ch` probe reports 7.5. `EXPORT_CH_PX` in `exportHtml.ts` encodes the
  measured-in-context value.
- **`git checkout -- <file>` has destroyed uncommitted work here** (nothing was
  committed at the time). Revert your own edits by editing them back, or commit first.
- **Probes pollute `%APPDATA%\com.rea.mdeditor\settings.json`** — tabs,
  `tocVisible`, mode. Snapshot the *whole* file and restore it, not just the
  document list. `check:linux` now moves the whole file aside and puts it back.
- **`tauri-driver` dropped the `--file` argument on Windows** (seen
  2026-11-29). Spawning `mdeditor.exe --file <doc>` directly over CDP opens the
  tab; the same launch through `tauri-driver` opened **no tabs at all**. The app
  is fine; the argument did not survive WebDriver. Linux uses a different
  forwarding path and may be unaffected — but if `check:linux` reports
  *"the launched document has a tab — tabs: none"*, this is why, and it does not
  mean the asset protocol is broken.
- **The app restores its previous session on launch**, so a packaged check that
  assumes `--file` lands in front will read whatever the user had open. Isolate
  `settings.json` before concluding anything about what the app opened.
- Two tests (`replace in split mode`, `page.test.tsx`) flake occasionally in a
  full parallel run only; they pass alone and in repeated full runs. Signature is
  RTL's 1 s async timeout under 30 parallel jsdom environments. At this snapshot
  they were not fixed; `tests/setup.ts` later raised `asyncUtilTimeout` to 5 s.

## Project map (only what matters)

```
src/App.tsx               orchestration, menu dispatch, persistence
src/lib/page.ts           paper/margin geometry (pure, tested)
src/lib/markdownPipeline.ts  parse → placeholders → sanitize → post-process (order is load-bearing)
src/lib/exportHtml.ts     standalone HTML export
src/platform/tauri.ts     the only module importing @tauri-apps/*; async subscription helper
src/state/               documents reducer, versioned session
src-tauri/src/            lib.rs (commands), paths.rs (allowlist), remote.rs, menu.rs, navigation.rs
scripts/                 packaged checks; browser-check.mjs is `check:ui`
```

## Working tree convention

Everything is committed; keep it that way. If you add probes, put them in
`scripts/tmp-*.mjs`, delete them, and confirm `git status` is clean — lint fails
the build on a stray `tmp-*.mjs` outside `scripts/`. Note that `scripts/*.mjs`
is now near ESLint's default-project file cap (raised to 20 in
`eslint.config.js`); a new script there is fine, but if lint suddenly reports
*"Too many files have matched the default project"*, that cap is the cause, not
your code.
