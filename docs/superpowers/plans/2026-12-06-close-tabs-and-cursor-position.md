# Close Tabs in Bulk and Show the Caret Position — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add "Close Other Tabs" / "Close All Tabs" to the File menu and a tab right-click menu, and show line/column/selection in the status bar while editing.

**Architecture:** One new reducer action (`closeMany`) generalises the existing `close`; a thin tab context menu component mirrors the existing `SelectionContextMenu`; the caret readout lives in a module-level store that only `StatusBar` subscribes to, so `App` and the panes never re-render on caret movement. Native menu enablement is set by a small Rust command that owns two stored `MenuItem` handles.

**Tech Stack:** React 18 + TypeScript, Vitest, CodeMirror 6, Tauri 2 (Rust), Playwright-core checks against Edge and the packaged app.

**Spec:** `docs/superpowers/specs/2026-12-06-close-tabs-and-cursor-position-design.md`

## Global Constraints

- Tests before code. Every task starts with a failing test and ends green.
- `npm run lint` must pass with `--max-warnings 0`. No `any`; the repo uses explicit types.
- Comments explain *why*, never restate the line. Match the surrounding style.
- Do not reformat or refactor adjacent code.
- No new npm or cargo dependencies.
- Status-bar additions must not push the zoom controls off the bar at the 1024 px minimum width (the 1.1.2 defect).
- The caret readout must not re-render `App`, `Viewer` or `Toc` when the caret moves.
- Labels are exactly `Close Other Tabs` and `Close All Tabs`.
- Menu ids are exactly `file.closeOthers` and `file.closeAll`.
- Line and column are 1-based; column is in characters, not display columns.

## Review Focus

1. **A batch close with several dirty tabs** — expect exactly one confirmation naming every dirty document, and cancelling leaves *all* tabs open and unmodified.
2. **Closing tabs you are actually reading** — Close Other Tabs must keep the tab you are looking at, including when it was reached by right-clicking a background tab.
3. **The status bar with a long path and a large document** — the file path must still be readable; it must not collapse to nothing because a wide readout was added.
4. **Typing and arrowing in a large document** — no perceptible slowdown, and the readout must not survive into Read Mode or after the last tab closes.
5. **Right-clicking a tab, then pressing arrow keys** — the arrow keys must not switch the active tab behind the open menu.

---

### Task 1: `closeMany` reducer action

**Files:**
- Modify: `src/state/documents.ts` (action union near line 49; reducer near the `close` case at line 111)
- Test: `tests/unit/documents.test.ts`

**Interfaces:**
- Produces: `{ type: 'closeMany'; ids: DocId[] }` on `DocumentsAction`. Later tasks dispatch it from `App.tsx`.

- [ ] **Step 1: Write the failing tests**

Append to `tests/unit/documents.test.ts`, inside the existing `describe('documents reducer', ...)`:

```ts
  it('closes every listed tab at once', () => {
    const a = fileDoc('a.md', 'A');
    const b = fileDoc('b.md', 'B');
    const c = fileDoc('c.md', 'C');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: a });
    state = documentsReducer(state, { type: 'open', doc: b });
    state = documentsReducer(state, { type: 'open', doc: c });

    state = documentsReducer(state, { type: 'closeMany', ids: [a.id, b.id, c.id] });

    expect(state.docs).toHaveLength(0);
    expect(state.activeId).toBeNull();
  });

  it('keeps the active tab active when it is not in the batch', () => {
    const a = fileDoc('a.md', 'A');
    const b = fileDoc('b.md', 'B');
    const c = fileDoc('c.md', 'C');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: a });
    state = documentsReducer(state, { type: 'open', doc: b });
    state = documentsReducer(state, { type: 'open', doc: c });
    state = documentsReducer(state, { type: 'activate', id: b.id });

    state = documentsReducer(state, { type: 'closeMany', ids: [a.id, c.id] });

    expect(state.docs.map((doc) => doc.title)).toEqual(['b.md']);
    expect(state.activeId).toBe(b.id);
  });

  it('activates the nearest surviving tab when the active tab is closed', () => {
    const a = fileDoc('a.md', 'A');
    const b = fileDoc('b.md', 'B');
    const c = fileDoc('c.md', 'C');
    const d = fileDoc('d.md', 'D');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: a });
    for (const doc of [b, c, d]) state = documentsReducer(state, { type: 'open', doc });

    // b is dropped with c; the successor of the first removed index wins.
    state = documentsReducer(state, { type: 'closeMany', ids: [b.id, c.id] });

    expect(state.docs.map((doc) => doc.title)).toEqual(['a.md', 'd.md']);
    expect(state.activeId).toBe(a.id);
  });

  it('returns the same state when the batch closes nothing', () => {
    const a = fileDoc('a.md', 'A');
    const state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: a });

    expect(documentsReducer(state, { type: 'closeMany', ids: [] })).toBe(state);
    expect(documentsReducer(state, { type: 'closeMany', ids: ['nope'] })).toBe(state);
  });

  it('matches the single close for a one-tab batch', () => {
    const a = fileDoc('a.md', 'A');
    const b = fileDoc('b.md', 'B');
    let base = documentsReducer(emptyDocumentsState(), { type: 'open', doc: a });
    base = documentsReducer(base, { type: 'open', doc: b });
    base = documentsReducer(base, { type: 'activate', id: a.id });

    const single = documentsReducer(base, { type: 'close', id: a.id });
    const many = documentsReducer(base, { type: 'closeMany', ids: [a.id] });

    expect(many).toEqual(single);
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/documents.test.ts`
Expected: FAIL — the `closeMany` cases match no branch, so the reducer hits its default and returns the state unchanged, failing the first four assertions; the fifth fails because `many` still has both docs.

- [ ] **Step 3: Add the action to the union**

In `src/state/documents.ts`, add to `DocumentsAction` immediately after the `close` variant:

```ts
  | { type: 'closeMany'; ids: DocId[] }
```

- [ ] **Step 4: Implement the reducer case**

In `documentsReducer`, immediately after the `close` case block, add:

```ts
    case 'closeMany': {
      // Generalises `close`: the minimum removed index is where the remaining
      // tabs close up, so the same successor-then-predecessor choice applies.
      // A non-contiguous set has no single "position"; min-index is the only
      // reading consistent with closing them one at a time from the front.
      const removed = new Set(action.ids);
      const indices = state.docs
        .map((doc, index) => (removed.has(doc.id) ? index : -1))
        .filter((index) => index >= 0);
      if (indices.length === 0) return state;

      const at = indices[0]!;
      const docs = state.docs.filter((doc) => !removed.has(doc.id));
      if (state.activeId !== null && !removed.has(state.activeId)) {
        return { ...state, docs };
      }
      const nextActive = docs[at] ?? docs[at - 1] ?? null;
      return { docs, activeId: nextActive?.id ?? null };
    }
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/documents.test.ts`
Expected: PASS, all tests in the file.

- [ ] **Step 6: Commit**

```bash
git add src/state/documents.ts tests/unit/documents.test.ts
git commit -m "Add a closeMany reducer action for closing tabs in bulk"
```

---

### Task 2: Caret store and its formatting

**Files:**
- Create: `src/lib/caretStore.ts`
- Create: `src/lib/caret.ts`
- Test: `tests/unit/caret.test.ts`

**Interfaces:**
- Produces:
  - `interface CaretReadout { line: number; column: number; selected: number }`
  - `setCaret(readout: CaretReadout | null): void`
  - `subscribeToCaret(listener: () => void): () => void`
  - `getCaret(): CaretReadout | null`
  - `formatCaret(readout: CaretReadout): { text: string; title: string }`
  - `CARET_TEXT_LIMIT = 24`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/caret.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { CARET_TEXT_LIMIT, formatCaret } from '../../src/lib/caret';
import { getCaret, setCaret, subscribeToCaret } from '../../src/lib/caretStore';

describe('formatCaret', () => {
  it('reports a bare position with no selection', () => {
    expect(formatCaret({ line: 12, column: 48, selected: 0 })).toEqual({
      text: 'Ln 12, Col 48',
      title: 'Line 12, column 48',
    });
  });

  it('appends the selection length', () => {
    expect(formatCaret({ line: 12, column: 48, selected: 124 }).text).toBe(
      'Ln 12, Col 48 · 124 selected',
    );
  });

  it('caps a very large readout and keeps the full value in the title', () => {
    const formatted = formatCaret({ line: 10485760, column: 20971520, selected: 20971520 });
    expect(formatted.text.length).toBeLessThanOrEqual(CARET_TEXT_LIMIT);
    expect(formatted.text.endsWith('…')).toBe(true);
    expect(formatted.title).toBe('Line 10485760, column 20971520; 20971520 characters selected');
  });

  it('leaves a readout that exactly fits uncapped', () => {
    const formatted = formatCaret({ line: 1, column: 1, selected: 0 });
    expect(formatted.text).toBe('Ln 1, Col 1');
  });
});

describe('caretStore', () => {
  it('starts empty and notifies subscribers on change', () => {
    setCaret(null);
    let calls = 0;
    const unsubscribe = subscribeToCaret(() => {
      calls += 1;
    });

    setCaret({ line: 2, column: 3, selected: 0 });
    expect(getCaret()).toEqual({ line: 2, column: 3, selected: 0 });
    expect(calls).toBe(1);

    unsubscribe();
    setCaret(null);
    expect(calls).toBe(1);
    expect(getCaret()).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/caret.test.ts`
Expected: FAIL — `Cannot find module '../../src/lib/caret'`.

- [ ] **Step 3: Create `src/lib/caret.ts`**

```ts
/**
 * Caret readout formatting, shared by the store and the status bar.
 *
 * Kept out of the component so the cap can be tested without rendering, and so
 * the "a long readout must not steal the file path's width" rule (design §6)
 * has one owner.
 */

export interface CaretReadout {
  line: number;
  column: number;
  selected: number;
}

/**
 * Longest text the status bar will show. The status bar holds the only
 * shrinkable item — the document path — so an uncapped readout would ellipsis
 * the file's identity before it ellipsised the numbers.
 */
export const CARET_TEXT_LIMIT = 24;

export function formatCaret(readout: CaretReadout): { text: string; title: string } {
  const position = `Ln ${readout.line}, Col ${readout.column}`;
  const selection = readout.selected > 0 ? ` · ${readout.selected} selected` : '';
  const text = `${position}${selection}`;
  const title =
    `Line ${readout.line}, column ${readout.column}` +
    (readout.selected > 0 ? `; ${readout.selected} characters selected` : '');

  if (text.length <= CARET_TEXT_LIMIT) return { text, title };
  return { text: `${text.slice(0, CARET_TEXT_LIMIT - 1)}…`, title };
}
```

- [ ] **Step 4: Create `src/lib/caretStore.ts`**

```ts
/**
 * Where the editor publishes the caret position.
 *
 * Deliberately outside React state in `App`: the readout changes on every arrow
 * key, and lifting it into `App` re-renders `Viewer` and `Toc` — neither is
 * memoised, and Split Mode shows both. Only `StatusBar` subscribes.
 */

import type { CaretReadout } from './caret';

let current: CaretReadout | null = null;
const listeners = new Set<() => void>();

export function getCaret(): CaretReadout | null {
  return current;
}

export function setCaret(next: CaretReadout | null): void {
  if (next === null && current === null) return;
  if (
    next !== null &&
    current !== null &&
    next.line === current.line &&
    next.column === current.column &&
    next.selected === current.selected
  ) {
    return;
  }
  current = next;
  for (const listener of listeners) listener();
}

export function subscribeToCaret(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/unit/caret.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/caret.ts src/lib/caretStore.ts tests/unit/caret.test.ts
git commit -m "Add a caret store that only the status bar subscribes to"
```

---

### Task 3: Editor publishes the caret

**Files:**
- Modify: `src/components/Editor/Editor.tsx` (the `updateListener` at line 120 and the mount effect's cleanup)

**Interfaces:**
- Consumes: `setCaret` from `src/lib/caretStore.ts` (Task 2).
- Produces: nothing consumed by later tasks; the store is the seam.

- [ ] **Step 1: Write the failing test**

Create `tests/unit/editor-caret.test.tsx`. It drives the real editor and reads the store:

```tsx
import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';

import { Editor } from '../../src/components/Editor/Editor';
import { getCaret } from '../../src/lib/caretStore';

function renderEditor(value: string) {
  return render(
    <Editor docId="doc-caret" value={value} onChange={() => undefined} initialScroll={0} />,
  );
}

describe('editor caret reporting', () => {
  it('reports the caret on mount and clears it on unmount', () => {
    const view = renderEditor('one\ntwo\nthree');
    expect(getCaret()).toEqual({ line: 1, column: 1, selected: 0 });

    view.unmount();
    expect(getCaret()).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/editor-caret.test.tsx`
Expected: FAIL — `getCaret()` is `null`, so the first assertion fails.

- [ ] **Step 3: Implement the reporting**

In `src/components/Editor/Editor.tsx`:

Add the import next to the existing `DocId` type import:

```ts
import { setCaret } from '../../lib/caretStore';
```

Above the `useEffect` that creates the view, add one helper so the position maths lives in one place:

```ts
  // One helper for both the mount report and the listener: the mount effect runs
  // before the tab-swap effect resets the selection, so duplicating the maths
  // would report a stale position on a restored tab.
  const reportCaret = useCallback((view: EditorView) => {
    const head = view.state.selection.main.head;
    const line = view.state.doc.lineAt(head);
    const selected = view.state.selection.ranges.reduce(
      (total, range) => total + (range.to - range.from),
      0,
    );
    setCaret({ line: line.number, column: head - line.from + 1, selected });
  }, []);
```

In the existing `EditorView.updateListener.of((update) => { ... })`, add before the closing brace:

```ts
          if (update.selectionSet || update.docChanged) reportCaret(update.view);
```

In the mount effect, after `const view = new EditorView({ state, parent: host });`, add:

```ts
    reportCaret(view);
```

In the same effect's cleanup, before `view.destroy();`, add:

```ts
      setCaret(null);
```

Add `reportCaret` to the eslint-disable comment's justification by including it in the (still empty) dependency array comment — the effect stays `[]`-dep, which is correct because `reportCaret` is stable.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/unit/editor-caret.test.tsx`
Expected: PASS.

- [ ] **Step 5: Verify nothing else broke**

Run: `npx vitest run tests/unit/editorHistory.test.tsx tests/integration/app.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/Editor/Editor.tsx tests/unit/editor-caret.test.tsx
git commit -m "Publish the editor caret position to the caret store"
```

---

### Task 4: Status bar shows the readout

**Files:**
- Modify: `src/components/Toolbar/StatusBar.tsx`
- Test: `tests/unit/statusbar.test.tsx` (extend)

**Interfaces:**
- Consumes: `getCaret`, `subscribeToCaret` (Task 2); `formatCaret` (Task 2).

- [ ] **Step 1: Write the failing tests**

Append to `tests/unit/statusbar.test.tsx`:

```tsx
import { act } from '@testing-library/react';
import { setCaret } from '../../src/lib/caretStore';

describe('StatusBar caret readout', () => {
  const props = {
    doc: createDocument({ title: 'a.md', source: 'x', savedSource: 'x' }),
    stats: null,
    mode: 'edit' as const,
    rendering: false,
    zoom: 1,
    zoomEnabled: false,
    page: { paper: 'a4' as const, margin: 'normal' as const },
    onPageChange: () => undefined,
    onZoomIn: () => undefined,
    onZoomOut: () => undefined,
    onZoomReset: () => undefined,
  };

  it('shows the caret position while editing', () => {
    render(<StatusBar {...props} />);
    act(() => setCaret({ line: 7, column: 3, selected: 0 }));
    expect(screen.getByText('Ln 7, Col 3')).toBeInTheDocument();
    act(() => setCaret(null));
  });

  it('says nothing when the editor has not reported', () => {
    render(<StatusBar {...props} />);
    expect(screen.queryByText(/^Ln /)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/statusbar.test.tsx`
Expected: FAIL — no element matches `Ln 7, Col 3`.

- [ ] **Step 3: Implement the readout**

In `src/components/Toolbar/StatusBar.tsx`, add imports:

```ts
import { useSyncExternalStore } from 'react';
import { formatCaret } from '../../lib/caret';
import { getCaret, subscribeToCaret } from '../../lib/caretStore';
```

Inside the component, before `return`:

```ts
  const caret = useSyncExternalStore(subscribeToCaret, getCaret);
  const caretText = caret ? formatCaret(caret) : null;
```

Render it immediately before the `<span className="statusbar-spacer" />`:

```tsx
      {caretText ? (
        <span className="statusbar-item statusbar-caret" title={caretText.title}>
          {caretText.text}
        </span>
      ) : null}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/statusbar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/Toolbar/StatusBar.tsx tests/unit/statusbar.test.tsx
git commit -m "Show line, column and selection in the status bar"
```

---

### Task 5: Rust menu items and enablement command

**Files:**
- Modify: `src-tauri/src/menu.rs` (COMMANDS at line 33; range constants at line 76; `build` at line 122)
- Modify: `src-tauri/src/lib.rs` (setup at line 204; `generate_handler!` at line 192)

**Interfaces:**
- Produces: menu ids `file.closeOthers`, `file.closeAll`; Tauri command `set_close_menu_enabled(has_tabs: bool, has_other_tabs: bool) -> Result<(), String>`.

- [ ] **Step 1: Write the failing test**

Append to `mod tests` in `src-tauri/src/menu.rs`:

```rust
    #[test]
    fn close_items_exist_and_act_on_the_active_tab() {
        // Bulk close is only unambiguous against the active tab, so both items
        // must be present and must not claim an accelerator that the editor
        // might already use.
        for id in ["file.closeOthers", "file.closeAll"] {
            let command = COMMANDS
                .iter()
                .find(|command| command.id == id)
                .unwrap_or_else(|| panic!("{id} is declared"));
            assert!(command.accelerator.is_none(), "{id} must not take a key");
        }
    }
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cargo test --manifest-path src-tauri/Cargo.toml menu::`
Expected: FAIL — `file.closeOthers is declared` panics.

- [ ] **Step 3: Add the two commands**

In `COMMANDS`, after the `file.saveAs` line:

```rust
    Command { id: "file.closeOthers", label: "Close Other Tabs", accelerator: None },
    Command { id: "file.closeAll", label: "Close All Tabs", accelerator: None },
```

- [ ] **Step 4: Renumber the seven range constants**

Replace lines 76–82 with:

```rust
const FILE: Range<usize> = 0..14;
const EDIT_UNDO: Range<usize> = 14..16;
const EDIT_FIND: Range<usize> = 16..18;
const EDIT_COMMENTS: Range<usize> = 18..22;
const THEMES: Range<usize> = 22..25;
const VIEW: Range<usize> = 25..34;
const HELP: Range<usize> = 34..36;
```

- [ ] **Step 5: Run the Rust tests**

Run: `cargo test --manifest-path src-tauri/Cargo.toml menu::`
Expected: PASS, including `every_command_belongs_to_exactly_one_group`.

- [ ] **Step 6: Return the close items from `build`**

Add above `build`:

```rust
/// The two items whose enablement follows the tab count.
///
/// Held rather than looked up: `Menu::get` searches only the menu's own
/// top-level items, and these live inside the File submenu.
pub struct MenuHandles<R: Runtime> {
    pub close_others: MenuItem<R>,
    pub close_all: MenuItem<R>,
}
```

Change `build`'s signature and body to return both:

```rust
pub fn build<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<(Menu<R>, MenuHandles<R>)> {
```

Inside `items()`, the handles are not available, so build the File submenu the same way and then read the two items back from it. `Submenu::get` searches the submenu's own items, which is where they are:

```rust
    let file_items = items(app, &[&COMMANDS[FILE]])?;
    let file = Submenu::with_items(app, "File", true, &refs(&file_items))?;
    // Both exist by construction: they are in COMMANDS[FILE], and
    // `every_command_belongs_to_exactly_one_group` pins that they stay there.
    // A panic here means the source is inconsistent, which the test catches first.
    let close_others = match file.get("file.closeOthers") {
        Some(tauri::menu::MenuItemKind::MenuItem(item)) => item,
        _ => panic!("File submenu lost file.closeOthers"),
    };
    let close_all = match file.get("file.closeAll") {
        Some(tauri::menu::MenuItemKind::MenuItem(item)) => item,
        _ => panic!("File submenu lost file.closeAll"),
    };
```

and end with:

```rust
    let menu = Menu::with_items(app, &[&file, &edit, &view, &help])?;
    Ok((menu, MenuHandles { close_others, close_all }))
```

- [ ] **Step 7: Add the enablement command in `src-tauri/src/lib.rs`**

```rust
/// Keeps the native close items in step with the tab count. Called by the
/// frontend whenever tabs open, close or switch, not on every keystroke.
#[tauri::command]
fn set_close_menu_enabled(
    state: State<'_, menu::MenuHandles<tauri::Wry>>,
    has_tabs: bool,
    has_other_tabs: bool,
) -> Result<(), String> {
    state
        .close_all
        .set_enabled(has_tabs)
        .and_then(|_| state.close_others.set_enabled(has_other_tabs))
        .map_err(|err| err.to_string())
}
```

Register it in `generate_handler!` after `close_window`, and in `setup` store the handles:

```rust
            let (menu, handles) = menu::build(app.handle())?;
            app.manage(handles);
```

- [ ] **Step 8: Verify it builds and all Rust tests pass**

Run: `npm run test:rust`
Expected: PASS, 43 tests plus the new one.

- [ ] **Step 9: Commit**

```bash
git add src-tauri/src/menu.rs src-tauri/src/lib.rs
git commit -m "Add close-other-tabs and close-all-tabs to the File menu, with enablement"
```

---

### Task 6: Frontend wiring for the menu items

**Files:**
- Modify: `src/platform/index.ts` (interface), `src/platform/tauri.ts`, `src/platform/fake.ts`
- Modify: `src/App.tsx` (dispatch at line 1232; new batch handler near `closeDocument` at line 337)
- Test: `tests/unit/menu.test.ts` (should pass unchanged), `tests/integration/app.test.tsx` (extend)

**Interfaces:**
- Consumes: `{ type: 'closeMany' }` (Task 1); command `set_close_menu_enabled` (Task 5).
- Produces: `Platform.setCloseMenuEnabled(hasTabs: boolean, hasOtherTabs: boolean): Promise<void>`.

- [ ] **Step 1: Write the failing integration tests**

In `tests/integration/app.test.tsx`, the editor is a mock (`app.test.tsx:9`) whose props are a closed list; it needs no new prop for these tests.

**First, extend the fake platform** (`src/platform/fake.ts`) to record confirmations, since nothing does today. Above `return {` in `createFakePlatform`, add `const confirmCalls: string[][] = [];`, change `confirmDiscard` to take a parameter and push it:

```ts
    async confirmDiscard(names: string[]) {
      confirmCalls.push(names);
      return options.confirmResult ?? true;
    },
```

and expose it on the returned object as `confirmCalls`.

**Then add these two tests**, in the existing `describe('tabs and dirty state', ...)` block (after the "marks a tab as modified" test at line 162), using the file's established helpers:

```tsx
  it('closes every tab from the menu after one confirmation', async () => {
    const { platform } = renderApp({
      files: { 'C:\\docs\\a.md': 'A\n', 'C:\\docs\\b.md': 'B\n', 'C:\\docs\\c.md': 'C\n' },
    });
    await act(async () => {
      platform.dragDrop(['C:\\docs\\a.md', 'C:\\docs\\b.md', 'C:\\docs\\c.md']);
    });
    await screen.findByRole('tab', { name: /c\.md/ });

    // Make two of the three dirty; a clean tab must not appear in the prompt.
    fireEvent.change(screen.getByLabelText('Markdown source editor'), {
      target: { value: 'changed C' },
    });
    fireEvent.click(await screen.findByRole('tab', { name: /a\.md/ }));
    fireEvent.change(screen.getByLabelText('Markdown source editor'), {
      target: { value: 'changed A' },
    });

    platform.emitMenu('file.closeAll');

    await waitFor(() => expect(screen.queryAllByRole('tab')).toHaveLength(0));
    expect(platform.confirmCalls).toHaveLength(1);
    expect(platform.confirmCalls[0]).toEqual(expect.arrayContaining(['a.md', 'c.md']));
    expect(platform.confirmCalls[0]).not.toContain('b.md');
  });

  it('keeps every tab open when the batch confirmation is declined', async () => {
    const { platform } = renderApp({
      files: { 'C:\\docs\\a.md': 'A\n', 'C:\\docs\\b.md': 'B\n' },
      confirmResult: false,
    });
    await act(async () => {
      platform.dragDrop(['C:\\docs\\a.md', 'C:\\docs\\b.md']);
    });
    await screen.findByRole('tab', { name: /b\.md/ });
    fireEvent.change(screen.getByLabelText('Markdown source editor'), {
      target: { value: 'edited' },
    });

    platform.emitMenu('file.closeAll');

    await waitFor(() => expect(platform.confirmCalls).toHaveLength(1));
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });

  it('keeps the active tab when closing the others', async () => {
    const { platform } = renderApp({
      files: { 'C:\\docs\\a.md': 'A\n', 'C:\\docs\\b.md': 'B\n', 'C:\\docs\\c.md': 'C\n' },
    });
    await act(async () => {
      platform.dragDrop(['C:\\docs\\a.md', 'C:\\docs\\b.md', 'C:\\docs\\c.md']);
    });
    await screen.findByRole('tab', { name: /c\.md/ });

    platform.emitMenu('file.closeOthers');

    await waitFor(() => expect(screen.getAllByRole('tab')).toHaveLength(1));
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('c.md');
  });
```

The caret readout is **not** tested here — the mock editor has no caret. It is covered by `tests/unit/editor-caret.test.tsx` (Task 3) against the real editor, and `tests/unit/statusbar.test.tsx` (Task 4) for rendering.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/integration/app.test.tsx -t "closes every tab"`
Expected: FAIL — the command has no `case`, so nothing happens.

- [ ] **Step 3: Add the platform method**

In `src/platform/index.ts`, after `closeWindow()`:

```ts
  /** Keeps the native File > Close items enabled only when they can act. */
  setCloseMenuEnabled(hasTabs: boolean, hasOtherTabs: boolean): Promise<void>;
```

In `src/platform/tauri.ts`:

```ts
    async setCloseMenuEnabled(hasTabs, hasOtherTabs) {
      await invoke('set_close_menu_enabled', { hasTabs, hasOtherTabs });
    },
```

In `src/platform/fake.ts`, add a recorder so tests can assert on it:

```ts
    async setCloseMenuEnabled(hasTabs, hasOtherTabs) {
      this.closeMenuStates.push({ hasTabs, hasOtherTabs });
    },
```

with `closeMenuStates: { hasTabs: boolean; hasOtherTabs: boolean }[] = [];` on the returned object.

- [ ] **Step 4: Add the batch close handler in `App.tsx`**

Next to `closeDocument`:

```ts
  /** Closes every tab except the given one. Caller resolves the survivor. */
  const closeOthers = useCallback(
    async (keepId: DocId | null) => {
      const state = stateRef.current;
      const ids = state.docs.filter((doc) => doc.id !== keepId).map((doc) => doc.id);
      if (ids.length === 0) return;
      const dirty = state.docs.filter((doc) => ids.includes(doc.id) && isDirty(doc));
      if (dirty.length > 0) {
        const proceed = await platform.confirmDiscard(dirty.map((entry) => entry.title));
        if (!proceed) return;
      }
      dispatch({ type: 'closeMany', ids });
    },
    [platform],
  );

  const closeAll = useCallback(async () => {
    const state = stateRef.current;
    if (state.docs.length === 0) return;
    const dirty = state.docs.filter(isDirty);
    if (dirty.length > 0) {
      const proceed = await platform.confirmDiscard(dirty.map((entry) => entry.title));
      if (!proceed) return;
    }
    dispatch({ type: 'closeMany', ids: state.docs.map((doc) => doc.id) });
  }, [platform]);
```

- [ ] **Step 5: Dispatch the two ids**

In the `onMenuCommand` switch, after `case 'file.saveAs':` handling:

```ts
        case 'file.closeOthers':
          void closeOthers(stateRef.current.activeId);
          break;
        case 'file.closeAll':
          void closeAll();
          break;
```

Add `closeOthers` and `closeAll` to that effect's dependency array.

- [ ] **Step 6: Call the enablement command**

Add a new effect in `App.tsx`, after the persistence effect:

```ts
  // The native items cannot read the tab count themselves, and a menu that
  // offers an action which cannot run is worse than one item too few.
  useEffect(() => {
    void platform
      .setCloseMenuEnabled(documents.docs.length > 0, documents.docs.length > 1)
      .catch((error: unknown) => {
        // A failed refresh leaves a stale enabled state, not a broken action;
        // report it rather than throwing into the render path.
        console.warn('Could not update the close menu', error);
      });
  }, [documents.docs.length, platform]);
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `npx vitest run tests/integration/app.test.tsx tests/unit/menu.test.ts`
Expected: PASS. `tests/unit/menu.test.ts` passes because both new ids now have a `case`.

- [ ] **Step 8: Commit**

```bash
git add src/platform src/App.tsx tests/integration/app.test.tsx
git commit -m "Wire close-other-tabs and close-all-tabs into the frontend"
```

---

### Task 7: Tab context menu

**Files:**
- Create: `src/components/DocumentTabs/TabContextMenu.tsx`
- Modify: `src/components/DocumentTabs/DocumentTabs.tsx`
- Modify: `src/App.tsx` (mount at App level, beside `SelectionContextMenu`)
- Test: `tests/unit/tab-context-menu.test.tsx`

**Interfaces:**
- Consumes: `closeOthers`, `closeAll`, `closeDocument` from `App.tsx` (Tasks 6 and existing).
- Produces: `<TabContextMenu scope, onClose, onCloseOthers, onCloseAll />` where `scope` is the tab strip element and the three callbacks receive the right-clicked `DocId`.

- [ ] **Step 1: Write the failing test**

Create `tests/unit/tab-context-menu.test.tsx`:

```tsx
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { TabContextMenu } from '../../src/components/DocumentTabs/TabContextMenu';

function setup(options: { tabCount?: number; docId?: string } = {}) {
  const tabCount = options.tabCount ?? 3;
  const docId = options.docId ?? 'doc-b';
  const scope = document.createElement('div');
  document.body.appendChild(scope);
  const buttons = Array.from({ length: tabCount }, (_, index) => {
    const button = document.createElement('button');
    button.textContent = `tab-${index}`;
    button.dataset.docId = `doc-${index}`;
    scope.appendChild(button);
    return button;
  });

  const onClose = vi.fn();
  const onCloseOthers = vi.fn();
  const onCloseAll = vi.fn();
  const view = render(
    <TabContextMenu
      scope={scope}
      onClose={onClose}
      onCloseOthers={onCloseOthers}
      onCloseAll={onCloseAll}
    />,
  );

  const open = () => {
    const target = buttons[Number(docId.slice('doc-'.length))]!;
    fireEvent.contextMenu(target, { clientX: 40, clientY: 40 });
  };

  return { scope, buttons, open, onClose, onCloseOthers, onCloseAll, view, docId, tabCount };
}

describe('TabContextMenu', () => {
  it('opens on right-click and reports the tab that was clicked', () => {
    const { open, onClose } = setup();
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledWith('doc-1');
  });

  it('reports the right-clicked tab, not the active one, for Close Other Tabs', () => {
    const { open, onCloseOthers } = setup({ docId: 'doc-2' });
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close Other Tabs' }));
    expect(onCloseOthers).toHaveBeenCalledWith('doc-2');
  });

  it('disables Close Other Tabs when there is only one tab', () => {
    const { open } = setup({ tabCount: 1, docId: 'doc-0' });
    open();
    expect(screen.getByRole('menuitem', { name: 'Close Other Tabs' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Close All Tabs' })).toBeEnabled();
  });

  it('closes on Escape without acting', () => {
    const { open, onCloseAll } = setup();
    open();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onCloseAll).not.toHaveBeenCalled();
  });

  it('is not rendered inside the tab strip, so arrow keys cannot reach it', () => {
    const { open, view } = setup();
    open();
    // The caller mounts this at App level; the component itself must never
    // render into the element it observes.
    const menu = screen.getByRole('menu');
    expect(menu.closest('[role="tablist"]')).toBeNull();
    expect(view.container.contains(menu)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/unit/tab-context-menu.test.tsx`
Expected: FAIL — `Cannot find module '.../TabContextMenu'`.

- [ ] **Step 3: Implement `src/components/DocumentTabs/TabContextMenu.tsx`**

```tsx
import { useCallback, useEffect, useState } from 'react';

import type { DocId } from '../../lib/types';

interface TabContextMenuProps {
  /** Element whose tabs are watched for right-clicks. */
  scope: HTMLElement | null;
  onClose: (id: DocId) => void;
  onCloseOthers: (id: DocId) => void;
  onCloseAll: () => void;
}

interface Target {
  x: number;
  y: number;
  id: DocId;
  tabCount: number;
}

/**
 * Right-click menu for the tab strip.
 *
 * Mounted at App level, not inside `.tabbar`: the tablist owns a keydown handler
 * that switches tabs on arrow keys, so a menu rendered inside it would let those
 * keys move the selection underneath an open menu that still acts on the tab
 * that was right-clicked.
 *
 * Which tab was clicked comes from the element's `data-doc-id`, set by
 * `DocumentTabs`. Position and tab count are captured at open time so the menu
 * cannot disagree with the strip if a tab closes while it is open.
 */
export function TabContextMenu({ scope, onClose, onCloseOthers, onCloseAll }: TabContextMenuProps) {
  const [at, setAt] = useState<Target | null>(null);

  useEffect(() => {
    if (!scope) return undefined;

    const onContextMenu = (event: MouseEvent) => {
      const node = event.target instanceof Element ? event.target : null;
      const tab = node?.closest<HTMLElement>('[data-doc-id]');
      const id = tab?.dataset.docId;
      if (!tab || !id) return;

      event.preventDefault();
      const tabCount = scope.querySelectorAll('[data-doc-id]').length;
      setAt({ x: event.clientX, y: event.clientY, id, tabCount });
    };

    const dismiss = () => setAt(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };

    scope.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', dismiss);
    return () => {
      scope.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', dismiss);
    };
  }, [scope]);

  const run = useCallback((action: () => void) => {
    setAt(null);
    action();
  }, []);

  if (!at) return null;

  // Clamp with this menu's own height (three 26 px items plus 8 px padding)
  // rather than copying the viewer menu's `innerHeight - 90`, which is short
  // for three items.
  const MENU_HEIGHT = 86;
  const left = Math.min(at.x, window.innerWidth - 200);
  const top = Math.min(at.y, window.innerHeight - MENU_HEIGHT);

  return (
    <div
      className="context-menu"
      role="menu"
      aria-label="Tab actions"
      tabIndex={-1}
      style={{ left, top }}
      onMouseLeave={() => setAt(null)}
    >
      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => run(() => onClose(at.id))}
      >
        Close
      </button>
      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        disabled={at.tabCount < 2}
        onClick={() => run(() => onCloseOthers(at.id))}
      >
        Close Other Tabs
      </button>
      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => run(onCloseAll)}
      >
        Close All Tabs
      </button>
    </div>
  );
}
```

`disabled` on the item needs a style so it reads as disabled: add to `src/styles/app.css` after `.context-menu-item:hover`:

```css
.context-menu-item:disabled {
  color: var(--text-muted);
  cursor: default;
  background: none;
}
```

- [ ] **Step 4: Add the `data-doc-id` attribute to `DocumentTabs`**

In `src/components/DocumentTabs/DocumentTabs.tsx`, on the `role="tab"` div (line 65), add:

```tsx
            data-doc-id={doc.id}
```

No prop is added; `TabContextMenu` reads the attribute through its `scope`, which keeps `DocumentTabs` unaware of right-clicking.

- [ ] **Step 5: Mount it in `App.tsx`**

`DocumentTabs`' keydown handler lives on the `role="tablist"`, so the menu must render outside it. Add a ref to the tab strip's container:

```ts
  const tabStripRef = useRef<HTMLDivElement | null>(null);
```

Pass it to `DocumentTabs` via a new `containerRef` prop and attach it to the `.tabbar` div, replacing `ref`-less usage at `DocumentTabs.tsx:59`.

Render the menu immediately after `<DocumentTabs … />` in `App.tsx` — still outside `.tabbar`:

```tsx
          <TabContextMenu
            scope={tabStripRef.current}
            onClose={(id) => void closeDocument(id)}
            onCloseOthers={(id) => void closeOthers(id)}
            onCloseAll={() => void closeAll()}
          />
```

The right-clicked tab need not be activated: both callbacks take the id explicitly, so "Close Other Tabs" keeps the clicked tab whether or not it is active. That is why no `activate` dispatch happens here — the reducer already keeps a surviving active tab active, and `closeOthers(id)` keeps `id` regardless.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/tab-context-menu.test.tsx tests/integration/app.test.tsx`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/components/DocumentTabs src/styles/app.css src/App.tsx tests/unit/tab-context-menu.test.tsx
git commit -m "Add a right-click menu to the tab strip"
```

---

### Task 8: Browser check for the layout and the readout

**Files:**
- Modify: `scripts/browser-check.mjs`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Add the assertions**

`scripts/browser-check.mjs` drives the app through the clipboard, so the caret is placed by clicking the editor. Add three checks after the existing zoom/print block, following the file's `check(name, condition, detail)` pattern:

```js
  // The caret readout must appear where there is a caret, and only there.
  await page.click('.cm-content');
  await page.keyboard.press('End');
  const caretText = await page.locator('.statusbar-caret').innerText();
  check('the status bar reports the caret while editing', /^Ln \d+, Col \d+/.test(caretText), caretText);

  await page.keyboard.press('Control+1');
  const readoutGone = (await page.locator('.statusbar-caret').count()) === 0;
  check('the caret readout is absent in Read Mode', readoutGone);
```

For width, add to the existing 1024 px block, after the header assertions, using the same viewport switch it already performs:

```js
  const bar = await page.evaluate(() => {
    const statusbar = document.querySelector('.statusbar');
    const path = document.querySelector('.statusbar-path');
    return {
      scrollWidth: statusbar.scrollWidth,
      clientWidth: statusbar.clientWidth,
      pathWidth: path ? Math.round(path.getBoundingClientRect().width) : null,
    };
  });
  check('the status bar fits with the caret readout present', bar.scrollWidth === bar.clientWidth, bar);
  check('the readout does not collapse the document path', bar.pathWidth === null || bar.pathWidth > 0, bar);
```

The check must be in Edit Mode (the file already switches modes) so `.statusbar-caret` exists when the widths are measured.

The readout's worst case cannot be forced from the UI (it needs a 20 MB document), so the numeric cap is pinned by `tests/unit/caret.test.ts` instead; the browser check proves the bar tolerates a real one.

- [ ] **Step 2: Run it**

Run: `npm run preview` in one terminal (port 4173), then `npm run check:ui -- http://localhost:4173`
Expected: 42 passes (39 existing + 3 new). The bare `npm run check:ui` defaults to port 1420 and will fail with `ERR_CONNECTION_REFUSED` against a preview server.

- [ ] **Step 3: Commit**

```bash
git add scripts/browser-check.mjs
git commit -m "Assert the status bar fits with the caret readout present"
```

---

### Task 9: Documentation and the packaged checks

**Files:**
- Modify: `README.md` (§Menu bar table, §Keyboard shortcuts if needed, §Known limitations, §Performance no change)
- Modify: `ROADMAP.md` (§Current state counts, §3 unverified list)

- [ ] **Step 1: Update the docs**

Add the two File items to the README's menu table; document the status-bar readout under §Workspace modes or a new short paragraph; note in §Known limitations that the caret readout appears in Edit and Split Mode only.

- [ ] **Step 2: Run the full local verification**

Run, in order: `npm test`, `npm run test:rust`, `npm run typecheck`, `npm run lint`, `npm run build`.
Expected: all green; record the new test count.

- [ ] **Step 3: Run the packaged checks**

Run: `npm run tauri:build`, then `check:app`, `check:e2e`, `check:security`, `check:menu`.
Expected: all pass. Confirm in the WebView2 console that `set_close_menu_enabled` is **not** refused by the ACL — a refusal appears as `not allowed by ACL`, not as a test failure.

- [ ] **Step 4: Commit**

```bash
git add README.md ROADMAP.md
git commit -m "Document the close-tabs menu items and the caret readout"
```

---

## Notes for the executor

- Repository conventions live in `AGENTS.md`; read it before Task 1.
- `npm run tauri:build` takes ~4–8 minutes and grows `src-tauri/target/` by ~340 MB. Run `npm run clean -- --dry-run` first.
- Do not touch the Markdown pipeline, the sanitizer, the filesystem allowlist or the network policy. Nothing in this plan should.
