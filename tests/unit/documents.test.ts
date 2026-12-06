import { describe, expect, it } from 'vitest';

import { isDirty, createDocument, documentsReducer, emptyDocumentsState } from '../../src/state/documents';

const fileDoc = (path: string, source: string) =>
  createDocument({
    title: path,
    origin: { kind: 'file', path, dir: 'C:\\docs' },
    source,
    savedSource: source,
  });

describe('documents reducer', () => {
  it('opens documents and activates the newest by default', () => {
    const first = fileDoc('a.md', '# A');
    const second = fileDoc('b.md', '# B');

    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: first });
    state = documentsReducer(state, { type: 'open', doc: second });

    expect(state.docs).toHaveLength(2);
    expect(state.activeId).toBe(second.id);
  });

  it('focuses an existing tab instead of duplicating the same path', () => {
    const first = fileDoc('C:\\docs\\a.md', '# A');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: first });

    const reopened = fileDoc('c:\\docs\\A.MD', '# different');
    state = documentsReducer(state, { type: 'open', doc: reopened });

    expect(state.docs).toHaveLength(1);
    expect(state.activeId).toBe(first.id);
  });

  it('keeps source state independent between tabs', () => {
    const first = fileDoc('a.md', 'one');
    const second = fileDoc('b.md', 'two');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: first });
    state = documentsReducer(state, { type: 'open', doc: second });

    state = documentsReducer(state, { type: 'edit', id: first.id, source: 'edited' });

    expect(state.docs.find((doc) => doc.id === first.id)?.source).toBe('edited');
    expect(state.docs.find((doc) => doc.id === second.id)?.source).toBe('two');
  });

  it('derives dirty state from source versus saved content', () => {
    const doc = fileDoc('a.md', 'original');
    expect(isDirty(doc)).toBe(false);

    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc });
    state = documentsReducer(state, { type: 'edit', id: doc.id, source: 'changed' });
    expect(isDirty(state.docs[0]!)).toBe(true);

    state = documentsReducer(state, {
      type: 'saved',
      id: doc.id,
      savedSource: 'changed',
    });
    expect(isDirty(state.docs[0]!)).toBe(false);
  });

  it('treats an empty untitled document as clean and a filled one as dirty', () => {
    const blank = createDocument({ title: 'Untitled' });
    expect(isDirty(blank)).toBe(false);

    const filled = createDocument({ title: 'Untitled', source: 'x', savedSource: null });
    expect(isDirty(filled)).toBe(true);
  });

  it('selects a neighbouring tab when the active one closes', () => {
    const first = fileDoc('a.md', 'a');
    const second = fileDoc('b.md', 'b');
    const third = fileDoc('c.md', 'c');

    let state = emptyDocumentsState();
    for (const doc of [first, second, third]) {
      state = documentsReducer(state, { type: 'open', doc });
    }
    state = documentsReducer(state, { type: 'activate', id: second.id });
    state = documentsReducer(state, { type: 'close', id: second.id });

    expect(state.activeId).toBe(third.id);
    expect(state.docs).toHaveLength(2);
  });

  it('keeps the active tab when a different tab closes', () => {
    const first = fileDoc('a.md', 'a');
    const second = fileDoc('b.md', 'b');

    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc: first });
    state = documentsReducer(state, { type: 'open', doc: second });
    state = documentsReducer(state, { type: 'close', id: first.id });

    expect(state.activeId).toBe(second.id);
  });

  it('clears the active tab when the last document closes', () => {
    const doc = fileDoc('a.md', 'a');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc });
    state = documentsReducer(state, { type: 'close', id: doc.id });

    expect(state.docs).toHaveLength(0);
    expect(state.activeId).toBeNull();
  });

  it('does not resurrect a closed document when editing it', () => {
    const doc = fileDoc('a.md', 'a');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc });
    state = documentsReducer(state, { type: 'close', id: doc.id });
    const after = documentsReducer(state, { type: 'edit', id: doc.id, source: 'ghost' });

    expect(after.docs).toHaveLength(0);
  });

  it('tracks scroll positions per document', () => {
    const doc = fileDoc('a.md', 'a');
    let state = documentsReducer(emptyDocumentsState(), { type: 'open', doc });
    state = documentsReducer(state, { type: 'scroll', id: doc.id, preview: 120 });

    expect(state.docs[0]?.scroll.preview).toBe(120);
    expect(state.docs[0]?.scroll.editor).toBe(0);
  });
});

/** Batch closing generalises `close`; the active-tab rule must agree with it. */
describe('closing tabs in bulk', () => {
  function fourDocs() {
    const docs = [fileDoc('a.md', '# A'), fileDoc('b.md', '# B'), fileDoc('c.md', '# C'), fileDoc('d.md', '# D')];
    let state = emptyDocumentsState();
    for (const doc of docs) state = documentsReducer(state, { type: 'open', doc });
    return { state, docs };
  }

  it('closes every listed tab at once', () => {
    const { state, docs } = fourDocs();

    const closed = documentsReducer(state, {
      type: 'closeMany',
      ids: docs.map((doc) => doc.id),
    });

    expect(closed.docs).toHaveLength(0);
    expect(closed.activeId).toBeNull();
  });

  it('keeps the active tab active when it is not in the batch', () => {
    const { state, docs } = fourDocs();
    const activated = documentsReducer(state, { type: 'activate', id: docs[1]!.id });

    const closed = documentsReducer(activated, {
      type: 'closeMany',
      ids: [docs[0]!.id, docs[2]!.id],
    });

    expect(closed.docs.map((doc) => doc.title)).toEqual(['b.md', 'd.md']);
    expect(closed.activeId).toBe(docs[1]!.id);
  });

  it('activates the nearest surviving tab when the active tab is closed', () => {
    const { state, docs } = fourDocs();
    // d is active; close b and c so the successor of the first removed index is d.
    const activated = documentsReducer(state, { type: 'activate', id: docs[3]!.id });

    const closed = documentsReducer(activated, {
      type: 'closeMany',
      ids: [docs[1]!.id, docs[2]!.id],
    });

    expect(closed.docs.map((doc) => doc.title)).toEqual(['a.md', 'd.md']);
    expect(closed.activeId).toBe(docs[3]!.id);
  });

  it('falls back to the predecessor when nothing survives after the batch', () => {
    const { state, docs } = fourDocs();
    const activated = documentsReducer(state, { type: 'activate', id: docs[2]!.id });

    const closed = documentsReducer(activated, {
      type: 'closeMany',
      ids: [docs[2]!.id, docs[3]!.id],
    });

    expect(closed.docs.map((doc) => doc.title)).toEqual(['a.md', 'b.md']);
    expect(closed.activeId).toBe(docs[1]!.id);
  });

  it('returns the same state when the batch closes nothing', () => {
    const { state } = fourDocs();

    expect(documentsReducer(state, { type: 'closeMany', ids: [] })).toBe(state);
    expect(documentsReducer(state, { type: 'closeMany', ids: ['nope'] })).toBe(state);
  });

  it('matches the single close for a one-tab batch', () => {
    const { state, docs } = fourDocs();

    const single = documentsReducer(state, { type: 'close', id: docs[2]!.id });
    const many = documentsReducer(state, { type: 'closeMany', ids: [docs[2]!.id] });

    expect(many).toEqual(single);
  });

  it('matches the single close when no tab is active', () => {
    const { state, docs } = fourDocs();
    // `close` keeps a null activeId; `closeMany` must not invent one. No action
    // produces this state today, but the two must agree if one ever does.
    const inactive = { ...state, activeId: null };

    const single = documentsReducer(inactive, { type: 'close', id: docs[1]!.id });
    const many = documentsReducer(inactive, { type: 'closeMany', ids: [docs[1]!.id] });

    expect(many).toEqual(single);
    expect(many.activeId).toBeNull();
  });
});

/**
 * Tab order is the `docs` array and nothing else, so reordering is a splice. It
 * must not disturb the active tab, the contents, or identity when it is a no-op —
 * callers skip re-render on an unchanged state object.
 */
describe('reordering tabs', () => {
  /** Three documents in a known order: a, b, c. */
  function threeDocs() {
    const docs = [fileDoc('a.md', '# A'), fileDoc('b.md', '# B'), fileDoc('c.md', '# C')];
    let state = emptyDocumentsState();
    for (const doc of docs) state = documentsReducer(state, { type: 'open', doc });
    return { state, docs };
  }

  const order = (state: ReturnType<typeof emptyDocumentsState>) =>
    state.docs.map((doc) => doc.title);

  it('moves the active tab right by one', () => {
    const { state, docs } = threeDocs();
    const moved = documentsReducer(state, { type: 'move', id: docs[0]!.id, to: 1 });

    expect(order(moved)).toEqual(['b.md', 'a.md', 'c.md']);
  });

  it('moves the active tab left by one', () => {
    const { state, docs } = threeDocs();
    const moved = documentsReducer(state, { type: 'move', id: docs[2]!.id, to: 1 });

    expect(order(moved)).toEqual(['a.md', 'c.md', 'b.md']);
  });

  it('moves a tab to the first and last position', () => {
    const { state, docs } = threeDocs();
    const toFirst = documentsReducer(state, { type: 'move', id: docs[2]!.id, to: 0 });
    expect(order(toFirst)).toEqual(['c.md', 'a.md', 'b.md']);

    const toLast = documentsReducer(state, { type: 'move', id: docs[0]!.id, to: 2 });
    expect(order(toLast)).toEqual(['b.md', 'c.md', 'a.md']);
  });

  it('clamps a target below zero to the first position', () => {
    const { state, docs } = threeDocs();
    const moved = documentsReducer(state, { type: 'move', id: docs[1]!.id, to: -5 });

    expect(order(moved)).toEqual(['b.md', 'a.md', 'c.md']);
  });

  it('clamps a target past the end to the last position', () => {
    const { state, docs } = threeDocs();
    const moved = documentsReducer(state, { type: 'move', id: docs[0]!.id, to: 99 });

    expect(order(moved)).toEqual(['b.md', 'c.md', 'a.md']);
  });

  it('returns the identical state for a move that changes nothing', () => {
    const { state, docs } = threeDocs();

    // Identity, not just equality: `App` re-renders on a new object, and the
    // other no-op branches in this reducer all return `state` itself.
    expect(documentsReducer(state, { type: 'move', id: docs[1]!.id, to: 1 })).toBe(state);
    // A clamped move that lands where the tab already is must be a no-op too.
    expect(documentsReducer(state, { type: 'move', id: docs[0]!.id, to: -1 })).toBe(state);
    expect(documentsReducer(state, { type: 'move', id: docs[2]!.id, to: 99 })).toBe(state);
  });

  it('returns the identical state for an unknown id', () => {
    const { state } = threeDocs();
    expect(documentsReducer(state, { type: 'move', id: 'doc-nope', to: 0 })).toBe(state);
  });

  it('keeps the same tab active after a move', () => {
    const { state, docs } = threeDocs();
    const activeBefore = state.activeId;
    expect(activeBefore).toBe(docs[2]!.id);

    const moved = documentsReducer(state, { type: 'move', id: docs[2]!.id, to: 0 });

    expect(moved.activeId).toBe(activeBefore);
    // ...and it is now first, so the id and the index have diverged.
    expect(moved.docs[0]?.id).toBe(activeBefore);
  });

  it('carries document contents with their ids', () => {
    const { state, docs } = threeDocs();
    const moved = documentsReducer(state, { type: 'move', id: docs[0]!.id, to: 2 });

    // The source must travel with the document, not stay at the old index.
    expect(moved.docs.map((doc) => [doc.title, doc.source])).toEqual([
      ['b.md', '# B'],
      ['c.md', '# C'],
      ['a.md', '# A'],
    ]);
  });

  it('preserves dirty state across a move', () => {
    const { state, docs } = threeDocs();
    const edited = documentsReducer(state, { type: 'edit', id: docs[0]!.id, source: '# A changed' });
    const moved = documentsReducer(edited, { type: 'move', id: docs[0]!.id, to: 2 });

    const movedFirst = moved.docs[2];
    expect(movedFirst?.title).toBe('a.md');
    expect(isDirty(movedFirst!)).toBe(true);
  });

  it('leaves a single-document list unchanged', () => {
    const doc = fileDoc('only.md', '# only');
    const state = documentsReducer(emptyDocumentsState(), { type: 'open', doc });

    expect(documentsReducer(state, { type: 'move', id: doc.id, to: 0 })).toBe(state);
    expect(documentsReducer(state, { type: 'move', id: doc.id, to: 3 })).toBe(state);
  });
});
