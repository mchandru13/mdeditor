# Plan: keyboard tab reordering (`ROADMAP.md` §1.3)

## Goal

Tabs can be selected with the mouse and with Left/Right/Home/End, but not
reordered. Add `Alt+Shift+Left` / `Alt+Shift+Right` to move the active tab one
position, so tab order is settable without a pointer.

Explicitly **not** in scope: pointer dragging. §1.3 offers it as an alternative
("cheaper and more accessible" is the keyboard variant); a drag implementation
with an accessible fallback is a separate ~2 hours and needs its own plan.

## Why these keys

- `Alt+Shift+Left/Right` already means "move this item" in VS Code, Firefox,
  Notepad++ and Windows Explorer's tab strip, so it is learnt rather than taught.
- **Not** `Ctrl+Shift+Left/Right`: that is `selectGroupLeft` in CodeMirror, and more
  importantly it is the conventional word/group selection modifier, which would be
  a surprising thing to overload for tab movement.
- **Not** `Ctrl+Alt+*`: already documented as unsafe here — on layouts where
  Ctrl+Alt is AltGr the OS consumes the combination and it arrives with `alt`
  false (recorded in `useShortcuts.ts` for Ctrl+Alt+M).
- The handler is scoped to the tab strip, so no editor binding is in conflict. See
  review pass 2 for the corrected reasoning.

## Design

### 1. Reducer: a `move` action

```ts
| { type: 'move'; id: DocId; to: number }
```

Move the document with `id` to index `to`, clamping out-of-range values and
returning `state` unchanged when the move is a no-op. Reordering must not touch
`activeId` — moving a tab keeps it active, just elsewhere.

Pure array splice; no need to know which direction the user pressed. Keeping the
reducer primitive (target index) rather than semantic (`left`/`right`) means the
UI decides direction and the reducer stays testable without a notion of "left".

### 2. Component: keys in the existing tablist handler

`DocumentTabs.onKeyDown` already handles Left/Right/Home/End. Add a branch
*before* the existing ones:

- `Alt+Shift+ArrowLeft` → `onMove(doc.id, index - 1)`
- `Alt+Shift+ArrowRight` → `onMove(doc.id, index + 1)`

Both must `preventDefault` and then move focus to the tab's new position, which
is still the active tab (same id), so focus needs re-querying by id after the
state settles. At the ends, clamp rather than wrap: wrapping a tab from last to
first on a two-tab strip is surprising for "move".

Note the existing handler returns early for unhandled keys, and `ArrowLeft` with
Alt+Shift must not fall through to plain arrow navigation — the check must come
first.

Deliberately scoped to the tab strip rather than `useShortcuts`: the editor binds
`Shift-Alt-ArrowLeft` to `selectSyntaxLeft`, so a window-level handler would
either fire inside the editor (moving tabs while the user meant to extend a
selection) or need a "not in the editor" guard. Scoping it to where it means
something is the simpler and safer rule.

### 3. Wiring

`DocumentTabs` gains `onMove: (id: DocId, to: number) => void`; `App.tsx` passes
`(id, to) => dispatch({ type: 'move', id, to })`.

### 4. Persistence and a11y

- **Persistence**: order is already stored as the `docs` array and restored in
  the same order, so nothing to do — but this needs a test, because it is the
  property that makes the feature useful.
- **Announcement**: the tab list has no live region. Adding one is out of scope;
  `aria-selected` moving with the tab and focus following it is the existing
  pattern, and adding a status region is a separate accessibility change.

## Test cases

Reducer (`tests/unit/documents.test.ts`):

1. moves a tab right by one
2. moves a tab left by one
3. moves to the first and last position
4. clamps a `to` below zero to the first position
5. clamps a `to` past the end to the last position
6. a no-op move (same index) returns the **identical state object** — the reducer
   returns `state` unchanged elsewhere for no-ops and callers rely on identity to
   skip re-render
7. an unknown id returns the identical state
8. `activeId` is unchanged by a move
9. document contents travel with their ids (moving does not reorder sources)
10. a single-document list is unaffected

Component (`tests/integration/app.test.tsx`, alongside the existing arrow-key test):

11. `Alt+Shift+ArrowRight` moves the active tab right; order is observable through
    the rendered tab titles
12. `Alt+Shift+ArrowLeft` moves it left
13. at the left edge, `Alt+Shift+ArrowLeft` leaves the order unchanged
14. `Alt+Shift+ArrowRight` does **not** also activate the next tab (the existing
    plain-arrow branch must not fire) — asserted by `aria-selected` staying on the
    same tab and its index changing
15. focus follows the moved tab

Persistence (`tests/unit/session.test.ts`):

16. a moved order is what `serialiseSettings` writes, so a restart restores it

## Verification

- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run check:ui` (Playwright, real Chromium) — add an assertion there for the
  keyboard move, because jsdom cannot tell whether focus actually followed the
  element to its new position
- `npm run check:e2e` against the installed build afterwards

## Review pass 2: corrections found by checking, not reasoning

The first review above contains **two factual errors**. Both were verified against
`node_modules/@codemirror/commands/dist/index.js`:

1. "Alt+Shift+Arrow is still free in the editor" — **wrong**. `defaultKeymap` binds
   `{ key: "Alt-ArrowLeft", shift: selectSyntaxLeft }`, i.e.
   `Shift-Alt-ArrowLeft` → `selectSyntaxLeft`.
2. "CodeMirror binds Ctrl+Shift+ArrowLeft to word selection" — **right answer,
   wrong reason**. The binding is `{ key: "Mod-ArrowLeft", shift: selectGroupLeft }`,
   so Ctrl+Shift+ArrowLeft is `selectGroupLeft`, not word selection (that is
   `Mod-ArrowLeft` without Shift).

**Neither changes the decision**, but for a different reason than the plan gave:
the handler is scoped to the tab strip, so both combinations are unbound *there*,
and the editor's bindings are irrelevant. Choosing Alt+Shift rests on
`ROADMAP.md` §1.3 naming it and on "move this item" convention, not on the keys
being globally free.

Consequence worth stating: **`Alt+Shift+Arrow` will not move a tab while the
editor has focus.** That is consistent with the existing arrow-key behaviour
(which also only works in the tab strip) and avoids fighting `selectSyntaxLeft`.

### Additional issue found in review: `Alt+Shift` is a Windows layout switch

Windows maps `Alt+Shift` to switching keyboard layout. Holding an arrow at the
same time interrupts that, so the combination works in practice (VS Code, Word and
Notepad++ all use Alt+Shift variants), but it is a reason to verify by hand as well
as in CI. Recorded rather than dismissed.

### Focus: the first review over-engineered this

Issue 1 above proposed a `useEffect` to re-focus after the move. Not needed: tabs
are keyed by `doc.id`, so React moves the **same DOM node** and it keeps focus.
Asserted in a test rather than assumed, then confirmed in `check:ui`.

### Also not covered by the original plan

- The move must not disturb `activeId` **or** the scroll/dirty state — covered by
  test 9's sibling assertion and by the identity test.
- A `move` on an id that is not active is still valid (the reducer takes an id, not
  "the active tab"), so the component passing `activeId` is a UI choice, not a
  constraint.


1. **Focus after reorder is not automatic.** React keeps the same DOM node keyed
   by `doc.id`, so the element moves in the DOM but keeps focus — actually fine,
   but `document.getElementById` must be called after the re-render, and in jsdom
   the re-render is synchronous while in the browser it is not. The component
   should focus by id in an effect or on the next frame, not inline after
   `onMove`. **Resolution:** move the focus call into a `useEffect` keyed on the
   pending target id, rather than inline.
2. **Alt+Shift and layout.** `event.key` for ArrowLeft is stable across layouts,
   so unlike the zoom keys there is no AltGr hazard to handle. Confirmed by
   reading the existing comment in `useShortcuts.ts`, which only warns about
   letter keys.
3. **This handler lives in the component, not `useShortcuts`.** That is right:
   the keys only mean anything when the tab strip has focus, and putting them in
   the window-level map would move tabs from inside the editor, where
   Alt+Shift+Arrow has no established meaning and could surprise.
4. **jsdom cannot verify the visual outcome.** Test 15 asserts focus, which jsdom
   does model, but "the tab is now third in the rendered strip" is best confirmed
   by `check:ui`. That is why the plan includes adding an assertion there.
