# Close tabs in bulk, and show the caret position — design

2026-12-06. A small change; it covers what was discussed, not a full project doc.

## Intent

Two daily-use frictions, both about the tab strip and the status bar rather than
the document itself:

1. **Closing tabs one at a time.** With up to 50 tabs open there is no way to
   close all of them, or to close everything except the one being read. `Ctrl+W`
   and each tab's close button both close one tab, but there is no bulk action,
   and the File menu has no close item of any kind.
2. **No cursor position.** In Edit or Split Mode the status bar reports word
   count but not line, column or selection length. On a long technical document
   ("where am I in this file?", "how much am I about to cut?") that is a real
   gap, and it is the one thing a code editor has that this app does not.

Neither touches the Markdown pipeline, the sanitizer, the network policy or the
filesystem allowlist.

## Goals

- **Close Other Tabs** and **Close All Tabs**, from the File menu and from a
  right-click on a tab.
- A status-bar readout of line, column and selected characters, in Edit and Split
  Mode only.

## Non-goals

- No pointer dragging of tabs (deliberately deferred in `ROADMAP.md` §1.3).
- No "Reopen Closed Tab", no close-tab undo. Closing a dirty tab keeps the
  existing behaviour: one confirmation, then the buffer is gone.
- No cursor position in Read Mode. There is no caret there, and inventing one
  from the scroll offset would be a different feature.

## Anti-goals — what would make this a failure

- A tab-colour or tab-menu feature that makes the app feel heavier. Two menu
  items and one right-click menu, nothing else.
- Reintroducing the 1.1.2 layout defect where status-bar content pushed the zoom
  controls out of the bar at the 1024 px minimum width.
- Re-rendering the application on every arrow key to update the position readout.

## Constraints

- The File menu is native (`src-tauri/src/menu.rs`); `COMMANDS` is a declarative
  list and `cargo test menu::` asserts ids are unique and namespaced **and that
  the index-range constants cover every command in order**, so new entries shift
  those ranges (§2).
- Every menu id needs a matching `case` in `App.tsx`'s dispatch, and the menu
  and on-screen surfaces must call the same handler (README: behaviour cannot
  drift between them).
- `platform.confirmDiscard(names: string[])` already accepts a list and renders
  "N documents" for more than one. Batch close must use that once, not N times.
- `check:ui` asserts the status bar fits at 1024 px; new content must not break it.

## Approaches considered

### Bulk close

- **File menu only.** Discoverable, but a menu item that acts on an unspecified
  set of tabs is awkward — "Close Others" needs a *target* tab, and the active
  tab is the only sensible one, which is worth naming in the label.
- **Tab context menu only.** Natural home and no menu-bar growth, but invisible
  until someone right-clicks, and `DocumentTabs` has none today.
- **Both.** Two File items acting on the active tab, plus the same actions on
  right-click for the tab actually under the pointer.

**Chosen: both**, as the user asked. The menu entry is the discoverable path; the
context menu is the natural one, and on a non-active tab they differ usefully —
right-clicking tab 7 and choosing "Close Others" should keep tab 7.

### Caret position

- **Lift the caret into `App` state on every update.** Simple, and wrong twice
  over: it re-renders `App` on every arrow key, and it survives the editor's
  unmount, so the readout goes stale.
- **Keep the readout out of `App` state: a tiny external store the `StatusBar`
  subscribes to.** The `Editor` pushes into a module-level store;
  `useSyncExternalStore` re-renders only the `StatusBar`. `App`, `Viewer` and
  `Toc` are untouched, which is exactly the goal. The store is cleared when the
  editor unmounts, which handles Edit → Read and the last tab closing.

**Chosen: the external store.** The `setState`-bails-out idea was wrong — the
formatted string changes on every arrow key (`Col 48` → `Col 49`), so
`Object.is` never fires, and it would have re-rendered the non-memoised `Viewer`
and `Toc` in Split Mode. Recorded here because it is the obvious approach and it
does not work.

## Design

### 1. Reducer: one batch close action

`src/state/documents.ts` gains:

```ts
| { type: 'closeMany'; ids: DocId[] }
```

Removes every listed id. The active-tab rule is `close` generalised exactly:
take the **minimum removed index**, then apply the same expression `close` uses
(`documents.ts:118`), `docs[index] ?? docs[index-1] ?? null`, against the
filtered array. Because the removed elements are gone, `docs[index]` is the first
survivor at or after the original position and `docs[index-1]` the last before
it. This makes `closeMany([id])` identical to `close(id)`, including returning
`state` unchanged for a no-op. For a non-contiguous set, min-index is the only
reading consistent with `close`.

If the active tab survives, it stays active.

**Note for the tests:** the nearest-survivor branch is reachable from the tab
context menu: right-clicking a *background* tab and choosing Close Other Tabs
closes the active tab, so the successor/predecessor rule decides what becomes
active. `tests/integration/app.test.tsx` ("closes a tab from its right-click
menu") exercises exactly that. An earlier draft of this note claimed the branch
was unreachable; that was written before the context menu existed.

### 2. Rust menu

Two entries after `file.saveAs`, before the Export separator, so Save/close
concerns group together:

```
Command { id: "file.closeOthers", label: "Close Other Tabs", accelerator: None },
Command { id: "file.closeAll",    label: "Close All Tabs",    accelerator: None },
```

**The seven index ranges in `menu.rs:76-82` all shift by two** and must be
updated together, or `every_command_belongs_to_exactly_one_group` fails:

```
FILE           0..14      (was 0..12)
EDIT_UNDO     14..16      (12..14)
EDIT_FIND     16..18      (14..16)
EDIT_COMMENTS 18..22      (16..20)
THEMES        22..25      (20..23)
VIEW          25..34      (23..32)
HELP          34..36      (32..34)
```

No test asserts a command *count*, so nothing else in `menu.rs` breaks.

No accelerator. `Ctrl+Shift+W` was considered and rejected: `ROADMAP.md` §1.3
records a plan that wrongly believed `Alt+Shift+Arrow` was free in the editor,
and this change does not need to risk the same mistake.

Enablement: native items are built enabled (`menu.rs:100-106`) and there was no
code path to change that. The cleanest fix, **chosen**, is a small command plus
a stored handle:

- `menu::build` also returns the two close items (or a `MenuHandles` struct
  holding them). `setup` puts it in `app.manage(...)`.
- New command `set_close_menu_enabled(has_tabs: bool, has_other_tabs: bool)`
  calls `MenuItem::set_enabled` on each stored handle. `set_enabled` returns a
  `Result`, but with a real handle the only failure is the main thread being
  gone during teardown, so the command should **surface** the error rather than
  swallow it — a silent failure here means a menu item that is wrongly enabled
  forever and nothing to investigate it with. The frontend logs it once; it must
  not throw into the render path.
- `App.tsx` calls it from an effect keyed on `(docs.length, activeId)` — the same
  key the persistence effect already uses for tab identity — so it runs on open,
  close, and tab switch, not on every keystroke.

**Why handles and not a lookup:** `Menu::get` searches only the menu's *own*
top-level items (`tauri 2.12.7`, `menu/menu.rs:376`), so `menu.get("file.closeAll")`
returns `None` — the item lives inside the `File` submenu. Rebuilding the whole
menu to change two enabled flags would drop open submenus and any future check
state; storing two `MenuItem` handles is the least machinery that is correct.
`set_enabled` runs on the main thread internally (it is wrapped in
`run_item_main_thread!`), so calling it from a command is safe.

The command's absence from the frontend is fine: `tests/unit/menu.test.ts` compares
*emitted menu ids* against the dispatcher, and this command emits nothing.

**Deliberately not added: a single "Close Tab" item.** `Ctrl+W` and each tab's
close button already cover it, and the File menu would gain a third entry for
one action. It appears in the context menu instead, where the target is
unambiguous.

Labels are `Close Other Tabs` / `Close All Tabs` throughout; earlier drafts also
said "Close Others".


### 3. Tab context menu

New `src/components/DocumentTabs/TabContextMenu.tsx`, modelled on
`Viewer/SelectionContextMenu.tsx` (same `role="menu"` / `role="menuitem"`,
`.context-menu` styling, Escape and `window blur` dismissal, edge clamping).

**Mount it at `App` level, beside `SelectionContextMenu` — not inside
`.tabbar`.** `DocumentTabs`' keydown handler lives on the `role="tablist"`
(`DocumentTabs.tsx:59`) and calls `preventDefault()` on arrows and `Home`/`End`,
switching the active tab. Mounting outside keeps the menu out of that subtree,
but it does **not** by itself stop the keys: a right-click leaves focus inside the
tablist, so the event still bubbles through its handler. The menu therefore also
installs a **capture-phase** keydown listener on `window` that swallows
`ArrowLeft`/`ArrowRight`/`Home`/`End` while it is open. Rendering outside is
still required — a menu inside the tablist would put its own buttons in the
roving-tabindex sequence — but the capture listener is what prevents the trap.

Opens on `contextmenu` over a tab and activates that tab before the action runs,
so "Close Other Tabs" keeps the tab under the pointer.

Items: **Close**, **Close Other Tabs**, **Close All Tabs** — disabled when they
would do nothing (Close Others with one tab; Close All with none).

Two accessibility notes, recorded rather than fixed:

- **No `Shift+F10` / context-menu-key path.** Everything the menu offers is also
  reachable from the File menu and `Ctrl+W`, which operate on the active tab —
  the keyboard-reachable one — so nothing is keyboard-inaccessible.
- The existing viewer menu closes on `mouseleave` and has no in-menu keyboard
  navigation. The tab menu matches that for consistency; improving the shared
  behaviour is a separate change. Edge clamping is copied, but the hard-coded
  `innerHeight - 90` in `SelectionContextMenu.tsx:89` is short for a three-item
  menu (~105 px), so this menu clamps with its own height instead.


### 4. Batch close handler in `App.tsx`

One handler, two entry points:

```
confirmDiscard(dirtyTitles) once  →  dispatch({ type: 'closeMany', ids })
```

Where `ids` is already resolved by the caller (all tabs, or all-but-one). A clean
tab never prompts; a batch with nothing dirty never prompts.

Menu enablement is a separate effect, not part of this handler: it calls
`set_close_menu_enabled(docs.length > 0, docs.length > 1)` whenever the tab count
or active tab changes, so the native items match what the context menu disables
in the DOM. Both surfaces must agree — the README constraint that behaviour
cannot drift between the menu and the UI applies to enablement as much as to the
action.

### 5. Caret position readout

A new `src/lib/caretStore.ts`: a module-level store with `set(readout | null)`,
`subscribe`, and `getSnapshot`. The `StatusBar` reads it through
`useSyncExternalStore`, so **only the status bar re-renders** when the caret
moves — `App`, `Viewer` and `Toc` do not, which is what the anti-goal requires.

`Editor.tsx` pushes to the store from the existing `updateListener`, when
`update.docChanged || update.selectionSet`, and once on mount. Two constraints
that are load-bearing:

- **Report through a ref, like `onChangeRef`** (`Editor.tsx:79`). The view is
  built once with `[]` deps, so an inline callback captures the first render's
  closure and silently breaks if it ever closes over `mode` or the document.
- **One helper, called from both the mount effect and the listener.** The mount
  effect runs before the tab-swap effect at `Editor.tsx:143`, so duplicating the
  position maths would report a stale selection on a restored tab.

`Editor.tsx` clears the store on unmount. That is what makes the readout absent
in Read Mode and after the last tab closes — the string must not be cleared from
`App`, because `App` does not know the editor unmounted.

Line and column are 1-based; column is in characters, not display columns.
Formatting lives in the `StatusBar`, not the store, so the store holds numbers:

- no selection → `Ln 12, Col 48`
- selection → `Ln 12, Col 48 · 124 selected`

### 6. Status-bar width

The readout is `.statusbar-item` (`flex: none`), like the word count. It must
**not** be allowed to steal width from `.statusbar-path`, which is the only
shrinkable item (`app.css:547`) and the only thing identifying the document.

Realistic maxima come from `MAX_DOCUMENT_CHARS = 20 MB`: `Ln 10485760, Col
20971520 · 20971520 selected` is ~247 px, not the ~169 px of the shorter string
first assumed. A 20 MB document also brings its own huge word/character counts.
Measuring with the real CSS, that combination **overflows the bar** — so the
readout must cap its own length (ellipsis after a limit, `title` carrying the
full value) rather than rely on `check:ui`'s 1024 px assertion passing with a
shorter sample. The assertion in §Testing is written against the true maximum.


## Testing

- **Reducer** (`tests/unit/documents.test.ts`): close all; close others; active
  survivor keeps focus; active closed → nearest survivor, both directions; empty
  ids is identity-preserving; ids naming nothing is identity-preserving;
  `closeMany([id])` produces the same state as `close(id)`.
- **Integration** (`tests/integration/app.test.tsx`): both menu ids dispatch; a
  dirty batch produces **one** `confirmDiscard` call carrying every dirty title;
  declining leaves every tab open; `Close Other Tabs` keeps the active tab.
  **The editor mock at `app.test.tsx:9` must be extended** — it is a closed
  `textarea` mock, so it neither exposes a caret nor accepts a new prop. Extend
  it to drive the caret store (a synthetic `selectionStart`, or a test-only
  helper that calls `store.set`), otherwise the first test written will fail for
  a reason unrelated to the feature.
- **Component**: the context menu opens on right-click, activates the
  right-clicked tab, disables Close Other Tabs with one tab, closes on Escape and
  on blur. Also assert it is **not** inside `.tabbar`, so arrow keys cannot reach
  the tablist handler.
- **Unit**: caret formatting, including 1-based line/column, a selection spanning
  lines, and the cap/ellipsis for a very large readout.
- **`check:ui`**: the readout appears in Edit Mode and updates when the caret
  moves; it is absent in Read Mode; and the status bar still fits at 1024 px with
  the **true** maximum (`Ln 10485760, Col 20971520 · 20971520 selected` plus a
  20 MB document's statistics and a long path), asserting also that
  `.statusbar-path` has not collapsed to zero width. That last pair exists
  because 1.1.2 already lost this fight once, and a shorter sample string would
  pass while the real case overflows.
- **Rust** (`cargo test menu::`): the new ids exist, and the renumbered ranges
  cover every command in order (the existing test does this once the constants
  are right — no new test needed for the ordering). The enablement command is
  exercised through `check:app`, which can read the native menu's enabled state
  over UI Automation; the smoke assertion is that Close All Tabs is disabled with
  one tab open and enabled with two. If UI Automation cannot read enabled state
  reliably — it hung on submenus once — fall back to asserting the command is
  called with the right booleans from the frontend and record the gap in
  `ROADMAP.md` §3 rather than claim it was verified.



## Verification before calling it done

`npm test`, `npm run test:rust`, `npm run typecheck`, `npm run lint`,
`npm run build`, then `check:ui` and the packaged `check:app` / `check:e2e` /
`check:security`.

The enablement path adds a command to `capabilities/default.json`'s implicit set —
it is `core:default` plus the app's own commands, which need no permission entry,
so no capability change is expected. Confirm on the first packaged run rather than
assuming: an ACL refusal shows up as `not allowed by ACL` in the WebView2 console,
not as a test failure.

## Left to the builder

Icon choice for the context-menu items (none, matching the viewer's), and the
exact `title` truncation threshold for the readout. Two things are settled
deliberately: the readout reports the *editor's* caret in Split Mode (the preview
has none, so there is nothing to report), and it is cleared by the editor's
unmount rather than by `App`.
