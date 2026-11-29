# Plan: stop the toolbar overflowing at narrow widths (`ROADMAP.md` §1.4)

## Goal

At the app's own minimum width the header hides controls. Measured on the current
build (`check:ui` harness, production bundle, one document open):

| Viewport | `.app-header` scrollWidth | Overflows | Rightmost visible |
|---|---|---|---|
| 1024 px | **1208 px** | yes | Contents at 1009; **Sync scroll (1095) and Theme (1208) are off-screen** |
| 1100 px | 1208 px | yes | same |
| 1280 px | 1280 px | no | Theme fits at 1270 |

So two controls are unreachable behind a horizontal scroll at the minimum window
size, and the *only* way to reach them is to scroll the header sideways — with a
scrollbar that is thin-to-invisible depending on theme.

## Decision: wrap, and only in narrow windows

`ROADMAP.md` proposes `flex-wrap: wrap` below ~1220 px. That is the right fix and I
am following it, but the detail matters:

- **A media query, not unconditional wrapping.** `flex-wrap: wrap` always on would
  let the header wrap at *any* width if content grew later, which is a silent
  layout change. Scoping it to `@media (max-width: 1220px)` keeps the single-row
  layout everywhere it currently fits — the ROADMAP is explicit that this "fits at
  the default 1280px window" and that predates zoom.
- **1220 px is the measured threshold**, not a guess: content needs 1208 at 1024,
  and the 1280 case fits with 10 px to spare. 1220 sits between with margin for
  font differences.
- **`overflow-x: auto` should stay** as the fallback for a window narrower than the
  app's declared minimum (1024 is enforced by `minWidth`, but the browser build and
  a future minimum change can go below).
- **`align-items: center` plus a little `row-gap`** so a wrapped second row is
  vertically sane rather than jammed.

## What not to do

- **Not shrink the controls.** Reducing padding or font size to fit 1208 into 1024
  is a 15% squeeze; it would pass the check and look worse.
- **Not move controls to the status bar.** Zoom already moved there for this
  reason; moving more would hollow out the toolbar.
- **Not change what the toolbar contains.** That is §1.5, deliberately separate.

## Implementation

`src/styles/app.css`, `.app-header`:

```css
.app-header {
  /* ...existing... */
  flex-wrap: nowrap;            /* explicit: one row while it fits */
}

@media (max-width: 1220px) {
  .app-header {
    flex-wrap: wrap;
    row-gap: 4px;
    padding-block: 4px;
  }
}
```

Nothing else changes: `.brand` and `.mode-selector` are already `flex: none`, and
`.toolbar` is `flex: 1; min-width: 0` so it takes the remaining space on row one and
wraps as a unit on row two.

## Test cases

jsdom cannot lay out, so unit tests can only assert declarations — same approach as
`tests/unit/workspace-overflow.test.ts`, which already reads CSS rules.

`tests/unit/header-layout.test.ts`:

1. `.app-header` declares `flex-wrap: nowrap` for the default (wide) case
2. a `@media (max-width: 1220px)` rule exists and sets `flex-wrap: wrap`
3. that media rule adds a `row-gap`, so a wrapped row is not flush
4. the base rule keeps `overflow-x: auto` as the fallback below the minimum width
5. `.toolbar` keeps `min-width: 0`, without which it cannot shrink and wrapping
   alone would not help
6. `.brand` and `.mode-selector` keep `flex: none`, so they cannot be squeezed

The real verification is `check:ui`, because only a layout engine can answer the
question:

7. at **1024 px** the header does not overflow (`scrollWidth <= clientWidth`) and
   the theme selector's right edge is within the viewport — the actual bug
8. at **1024 px** every toolbar control is inside the header's box (no control
   clipped by the wrap)
9. at **1280 px** the header is a **single row** — `clientHeight` stays within the
   unwrapped height, so the fix did not make the default layout taller
10. the header is still taller than one row's worth at 1024 px, proving the wrap
    actually engaged rather than the content having shrunk

Tests 9 and 10 together are the pair that stops a lazy fix ("always wrap" passes 7
and 8 but fails 9; "shrink everything" passes 7-9 but fails 10).

**Measured baseline for those assertions:** the header is **34 px** tall
(`clientHeight`, `flex-wrap: nowrap`, no block padding) at both 1024 and 1280
today. So:

- "one row at 1280" = `clientHeight <= 40` (allowing a few px for the media query's
  padding if the two ever overlap);
- "wrapped at 1024" = `clientHeight >= 50`, since a second row of ~26 px controls
  plus the 4 px `row-gap` and padding cannot be mistaken for rounding.

Both are thresholds with headroom either side, not equality checks on 34.

## Verification

- `npm test`, `typecheck`, `lint`, `build`
- `npm run check:ui` — the decisive one
- Screenshot at 1024 px and 1280 px, inspected for a sane wrapped layout
- `check:app` / `check:e2e` afterwards, since the header is in every screenshot path

## Review pass: issues found in this plan

1. **`min-width: 0` on `.toolbar` was asserted, not assumed.** Verified: it is
   there (line 95). Without it the toolbar would refuse to shrink and wrapping
   would not help, so the plan's premise was worth checking before building on it.
2. **"One row vs two" needed a measurable definition.** The plan originally said
   `clientHeight` would distinguish them without stating the values. Measured the
   baseline: 34 px, `nowrap`, zero block padding. Thresholds are now stated with
   headroom rather than as equality on 34.
3. **`row-gap` alone is not enough.** With `align-items: center` and no vertical
   padding a wrapped second row sits flush against the first. The plan adds
   `padding-block: 4px` as well — but note this must be *inside* the media query,
   or the 1280 px layout gains 8 px of height for no reason. Test 9 catches that.
4. **Media query vs container query.** No container-query precedent exists in this
   codebase (`grep @media` finds only print and reduced-motion), so a media query
   is the consistent choice and needs no new baseline. Container query would be
   more correct in principle — the header's problem is its own width, not the
   window's — but it is a new mechanism for one rule, and `minWidth: 1024` in
   `tauri.conf.json` ties the window to the header closely enough.
5. **`overflow-x: auto` kept on purpose.** Below 1024 px (reachable in the browser
   build, or if the minimum is ever lowered) a wrapped header could still overflow.
   Keeping `auto` means a scrollbar rather than clipped controls.
6. **The 1208 px figure is theme- and font-dependent.** The check asserts
   behaviour, not the number, so this is fine — but the media query threshold has
   only ~12 px of margin, which is why the *test* is "does it overflow" and not
   "is scrollWidth 1208".

## Mutation results — and a correction to this plan

Two mutations, run against the real `check:ui` harness with a rebuild each time:

| Mutation | Result |
|---|---|
| Remove the **toolbar** wrap | **Fails** — `header +170px`, rightmost control at 1194 of a 1024px viewport. The bug is back. |
| Remove the **header** wrap | **Passes** — still `+0px` overflow, all controls in view. |

**This plan was wrong about which rule is load-bearing.** It said "both levels
have to wrap". In fact wrapping `.toolbar` alone fixes the bug, because the
overflow happens *inside* the toolbar — the header's own children fit once the
toolbar can collapse.

The header still wraps, and that is not redundant: two rows of toolbar content
inside a single-row header would spill past its box as soon as the toolbar needs
more than one line. But it is `align-content` insurance, not the fix.

The first attempt at this mutation also proved a process point: I ran
`check:ui` without rebuilding, so it tested the *previous* bundle and reported a
pass. The build step is part of the mutation, not an afterthought.

## A pre-existing flake surfaced here

`print ignores the reading zoom` failed intermittently during these runs
(`screen 2, 100%: 797px, 200%: 827px`). It is unrelated to this change — the same
section passes on re-run, and the assertion compares print samples with each other
rather than with the header. Worth noting because it will confuse the next person
who sees a red `check:ui` after an unrelated edit.


## Risks (remaining after review)

- **Theme and font differences change the 1208 figure.** The check asserts
  behaviour (no overflow) rather than the number, so a few pixels either way is
  fine; the media query has ~12 px of margin at the threshold.
- **`prefers-reduced-motion` is irrelevant here** — nothing animates.
- **A wrapped header eats vertical space** in narrow windows. That is the accepted
  cost, and 1024 × 700 leaves ~660 px of workspace, so it is affordable.
