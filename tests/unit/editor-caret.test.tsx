import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';

import { Editor } from '../../src/components/Editor/Editor';
import { getCaret, setCaret } from '../../src/lib/caretStore';

function renderEditor(value: string) {
  return render(
    <Editor docId="doc-caret" value={value} onChange={() => undefined} initialScroll={0} />,
  );
}

describe('editor caret reporting', () => {
  it('reports the caret on mount at line 1, column 1', () => {
    setCaret(null);
    const view = renderEditor('one\ntwo\nthree');

    expect(getCaret()).toEqual({ line: 1, column: 1, selected: 0 });
    view.unmount();
  });

  it('clears the readout when the editor unmounts', () => {
    setCaret(null);
    const view = renderEditor('one\ntwo');
    expect(getCaret()).not.toBeNull();

    view.unmount();
    expect(getCaret()).toBeNull();
  });
});
