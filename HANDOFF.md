# Handoff — mdeditor

Written 2026-11-29. Read this first, then only the files you need.

## What this is

A local-first Markdown viewer/editor for Windows: Tauri 2 + Rust + React/TS.
Repo root: `D:\Work\GitHub\REA\mdeditor`, branch `master`, remote
`github.com/mchandru13/mdeditor`.

**`AGENTS.md` is binding** — read it before changing code. The rules that have
actually mattered in this repo:

- Surgical changes. No refactors or "improvements" bundled with a fix.
- Never weaken `README.md` §Security or `tests/unit/security.test.ts`.
- Never say "verified" for something you did not run.
- Prefer "I measured X and saw Y" over "this should work".

## Current state (verified, not assumed)

| Item | Value |
|---|---|
| Released | **v1.1.4** (tag `v1.1.4` → `f37b593`) |
| `master` HEAD | `3a43839` (one commit *after* the tag; see below) |
| Version (3 files) | 1.1.4 — `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` |
| Tests | **437 Vitest**, **43 Rust** |
| Installed copy | `%LOCALAPPDATA%\Markdown Editor\mdeditor.exe`, 1.1.4, built 2026-11-29 00:59 |
| Uncommitted | `ROADMAP.md` (Linux feasibility & decision, §4a) and `HANDOFF.md` (this file) |
| CI on `master` | green |

`v1.1.4` points at `f37b593`, not the current HEAD. The extra commit
`3a43839` fixes `check:ui` (it assumed the app starts in Split Mode; 1.1.4 made
Read the default). The published installers are unaffected — only a test script
changed. Do not force-move the tag.

## Commands

```bash
npm test                 # 437 Vitest
npm run test:rust        # 43 cargo
npm run typecheck && npm run lint && npm run build
npm run tauri:build      # ~3.5 min; produces NSIS + MSI + the exe
npm run check:ui         # needs `npm run preview` (vite preview, :4173)
npm run check:app        # packaged app over CDP
npm run check:e2e
npm run check:security   # restores settings.json itself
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

## Next task (decided, not yet started)

**Linux packaging: Ubuntu 22.04/24.04 + EL9. Nothing older.**
Full detail is in `ROADMAP.md` §4a (uncommitted). Summary of the decision:

- **Supported**: Ubuntu 22.04 & 24.04 LTS; RHEL 9 / Rocky 9 / AlmaLinux 9 /
  Oracle Linux 9. Roughly a 2022–2032 support window.
- **Two container builds, not one**: `.deb` on `ubuntu:22.04`, `.rpm` on
  `rockylinux:9`. Ubuntu 22.04 glibc is **2.35**, EL9 is **2.34** — Ubuntu's is
  newer, so no single binary serves both.
- **Flatpak is the escape hatch** for anyone on an older distro (it ships
  WebKitGTK + glibc in its runtime). **AppImage is deliberately excluded** — it
  bundles neither, so it fails confusingly on old hosts.
- **Excluded by decision**: RHEL 7 (glibc 2.17; WebKitGTK 4.1 does not exist for
  it), EL8 (would need a third baseline), Ubuntu 20.04 (only `webkit2gtk-4.0`).
- Effort: 2–3 days for `.deb` + `.rpm` + CI; a further 2–3 days for Flatpak.
  Still open for the user: whether Flatpak is wanted now or later.

**Fix this first — it is a Linux bug, not a packaging task:**
`src/platform/tauri.ts` `assetOrigin()` returns `http://asset.localhost` for
Windows *or* Linux, but Tauri uses that only on Windows/Android; Linux uses
`asset://localhost` (`tauri-2.12.7/src/webview/mod.rs:2708`). The CSP in
`tauri.conf.json` also only allows the `http://` form. On Linux, every relative
image would be blocked. Fix both, with a unit test for the mapping rather than a
user-agent string check.

Other required changes are enumerated in `ROADMAP.md` §4a.2: bundle targets
(`["deb","rpm"]`), a Linux CI matrix job on `ubuntu-22.04` (not `-latest`), and
Linux equivalents for the CDP-driven packaged checks.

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
  document list.
- Two tests (`replace in split mode`, `page.test.tsx`) flake occasionally in a
  full parallel run only; they pass alone and in repeated full runs. Signature is
  RTL's 1 s async timeout under 30 parallel jsdom environments. Not yet fixed.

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

Everything is currently committed except `ROADMAP.md` and `HANDOFF.md`. If you add probes, put
them in `scripts/tmp-*.mjs`, delete them, and confirm `git status` is clean —
lint fails the build on a stray `tmp-*.mjs` outside `scripts/`.
