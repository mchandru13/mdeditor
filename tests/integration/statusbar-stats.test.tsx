import { forwardRef, useImperativeHandle, useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { createFakePlatform } from '../../src/platform/fake';

// The statistics are app state derived from the render, so the editor is mocked
// to keep this about the status bar rather than CodeMirror's DOM.
vi.mock('../../src/components/Editor/Editor', () => {
  const MockEditor = forwardRef(function MockEditor(
    { value, onChange }: { value: string; onChange: (value: string) => void },
    ref,
  ) {
    const valueRef = useRef(value);
    valueRef.current = value;
    useImperativeHandle(ref, () => ({
      focus: () => undefined,
      scrollTo: () => undefined,
      selectRange: () => undefined,
      getSelection: () => ({ from: 0, to: 0 }),
      replaceRange: (from: number, to: number, text: string) =>
        onChange(`${valueRef.current.slice(0, from)}${text}${valueRef.current.slice(to)}`),
      getScrollTop: () => 0,
      restoreScroll: () => undefined,
      lineAtScrollTop: () => 1,
      scrollToLine: () => undefined,
      undo: () => undefined,
      redo: () => undefined,
    }));
    return (
      <textarea
        aria-label="Markdown source editor"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  });
  return { Editor: MockEditor };
});

const { App } = await import('../../src/App');

/**
 * Word and character counts come from the rendered tree, and Split Mode renders
 * on a 150 ms debounce. A first attempt at suppressing stale counts compared the
 * rendered source with the editor text unconditionally, which blanked the
 * statistics on every keystroke — the fix was worse than the bug it prevented.
 * They are now hidden only in Edit Mode, where no render will ever catch up.
 */
describe('status bar statistics', () => {
  async function openInSplit() {
    const platform = createFakePlatform({ clipboard: '# One\n\nalpha body\n' });
    render(<App platform={platform} initialMode="split" />);
    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByRole('tab', { name: /Pasted document/ });
    await waitFor(() => expect(screen.getByText('3 words')).toBeInTheDocument());
  }

  it('stays visible while typing in Split Mode and then catches up', async () => {
    await openInSplit();

    fireEvent.change(screen.getByLabelText('Markdown source editor'), {
      target: { value: '# One\n\nalpha body more\n' },
    });

    // Not blanked mid-debounce; a moment stale is better than a flicker.
    expect(screen.queryByText(/words/)).not.toBeNull();
    await waitFor(() => expect(screen.getByText('4 words')).toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it('hides stale numbers in Edit Mode, where nothing will re-render', async () => {
    await openInSplit();

    fireEvent.keyDown(window, { key: '2', ctrlKey: true });
    const editor = await screen.findByLabelText('Markdown source editor');
    fireEvent.change(editor, { target: { value: '# One\n\nalpha body more words\n' } });

    expect(screen.queryByText('3 words')).toBeNull();
  });

  it('comes back when returning to a preview mode', async () => {
    await openInSplit();

    fireEvent.keyDown(window, { key: '2', ctrlKey: true });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });

    await waitFor(() => expect(screen.getByText('3 words')).toBeInTheDocument(), {
      timeout: 3000,
    });
  });
});
