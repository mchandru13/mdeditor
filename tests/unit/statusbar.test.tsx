import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import { StatusBar } from '../../src/components/Toolbar/StatusBar';
import { createDocument } from '../../src/state/documents';
import { setCaret } from '../../src/lib/caretStore';

/**
 * The status bar used to derive its label from the dirty flag alone, so a file
 * deleted behind the app still read "Saved". `status` is the file's relationship
 * to disk; the dirty flag is the buffer's relationship to `savedSource`. They
 * answer different questions and must not be conflated.
 */
describe('StatusBar status label', () => {
  const props = {
    stats: null,
    mode: 'read' as const,
    rendering: false,
    zoom: 1,
    zoomEnabled: true,
    page: { paper: 'a4' as const, margin: 'normal' as const },
    onPageChange: () => undefined,
    onZoomIn: () => undefined,
    onZoomOut: () => undefined,
    onZoomReset: () => undefined,
  };

  it('reports a missing file instead of calling it saved', () => {
    const doc = createDocument({ title: 'gone.md', source: 'x', savedSource: 'x' });
    render(<StatusBar {...props} doc={{ ...doc, status: 'missing' }} />);
    expect(screen.getByText('File missing')).toBeInTheDocument();
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('reports a file that could not be read', () => {
    const doc = createDocument({ title: 'bad.md', source: '', savedSource: '' });
    render(<StatusBar {...props} doc={{ ...doc, status: 'error' }} />);
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('still distinguishes saved from modified for an ordinary document', () => {
    const clean = createDocument({ title: 'a.md', source: 'x', savedSource: 'x' });
    const view = render(<StatusBar {...props} doc={clean} />);
    expect(screen.getByText('Saved')).toBeInTheDocument();

    view.rerender(<StatusBar {...props} doc={{ ...clean, source: 'edited' }} />);
    expect(screen.getByText('Modified')).toBeInTheDocument();
  });

  it('says no document when there is none', () => {
    render(<StatusBar {...props} doc={null} />);
    expect(screen.getByText('No document')).toBeInTheDocument();
  });
});

/**
 * The readout lives in a store outside React state so that moving the caret
 * re-renders the status bar and nothing else; these assert the bar reflects it.
 */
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
    setCaret(null);
    render(<StatusBar {...props} />);
    act(() => setCaret({ line: 7, column: 3, selected: 0 }));

    expect(screen.getByText('Ln 7, Col 3')).toBeInTheDocument();

    act(() => setCaret(null));
  });

  it('shows the selection length', () => {
    setCaret(null);
    render(<StatusBar {...props} />);
    act(() => setCaret({ line: 4, column: 9, selected: 55 }));

    expect(screen.getByText('Ln 4, Col 9 · 55 selected')).toBeInTheDocument();

    act(() => setCaret(null));
  });

  it('says nothing when the editor has not reported', () => {
    setCaret(null);
    render(<StatusBar {...props} />);
    expect(screen.queryByText(/^Ln /)).toBeNull();
  });
});
