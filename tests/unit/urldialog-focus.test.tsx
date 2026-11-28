import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { UrlDialog } from '../../src/components/Dialogs/UrlDialog';

/**
 * A modal captures the element that had focus before it opened and restores it on
 * unmount. Reading `document.activeElement` *after* moving focus into the dialog
 * stored the dialog's own input, so closing it returned focus to a removed node —
 * focus fell back to `<body>` and keyboard users lost their place.
 */
describe('UrlDialog focus handling', () => {
  it('returns focus to the opener, not to the inside of the dialog', () => {
    const opener = document.createElement('button');
    opener.textContent = 'Open URL';
    document.body.append(opener);
    try {
      opener.focus();
      expect(document.activeElement).toBe(opener);

      const view = render(<UrlDialog onCancel={() => undefined} onOpen={() => undefined} />);
      expect(document.activeElement).toBe(screen.getByLabelText('HTTPS URL'));

      view.unmount();
      expect(document.activeElement).toBe(opener);
    } finally {
      opener.remove();
    }
  });

  it('keeps focus in the field while the parent re-renders', () => {
    // `onCancel` is an inline arrow in App, so it is a new function on every
    // render. Depending the effect on it tore the effect down and re-ran it,
    // which moved the caret out of the field the user was typing in.
    const { rerender } = render(<UrlDialog onCancel={() => undefined} onOpen={() => undefined} />);
    const input = screen.getByLabelText('HTTPS URL');
    fireEvent.change(input, { target: { value: 'https://example.com/a.md' } });
    input.focus();
    expect(document.activeElement).toBe(input);

    rerender(<UrlDialog onCancel={() => undefined} onOpen={() => undefined} />);

    expect(document.activeElement).toBe(input);
    expect(input).toHaveValue('https://example.com/a.md');
  });

  it('closes on Escape, including with text already typed', () => {
    // Escape dismisses the dialog whether or not the field holds a URL; the
    // implementation must not depend on the (ref-held) cancel callback changing.
    let closed = 0;
    render(<UrlDialog onCancel={() => { closed += 1; }} onOpen={() => undefined} />);
    fireEvent.change(screen.getByLabelText('HTTPS URL'), {
      target: { value: 'https://example.com/x.md' },
    });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(closed).toBe(1);
  });
});
