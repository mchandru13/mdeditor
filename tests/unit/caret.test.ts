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

  it('leaves a readout that fits uncapped', () => {
    expect(formatCaret({ line: 1, column: 1, selected: 0 }).text).toBe('Ln 1, Col 1');
  });

  it('does not report a zero-length selection', () => {
    expect(formatCaret({ line: 3, column: 9, selected: 0 }).text).toBe('Ln 3, Col 9');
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

  it('does not notify for an unchanged readout', () => {
    setCaret({ line: 5, column: 1, selected: 0 });
    let calls = 0;
    const unsubscribe = subscribeToCaret(() => {
      calls += 1;
    });

    setCaret({ line: 5, column: 1, selected: 0 });
    expect(calls).toBe(0);

    unsubscribe();
    setCaret(null);
  });
});
