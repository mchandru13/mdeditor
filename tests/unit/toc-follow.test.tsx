import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

import { Toc } from '../../src/components/Toc/Toc';
import type { HeadingEntry } from '../../src/lib/types';

function headings(count: number): HeadingEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `h-${index}`,
    text: `Heading ${index}`,
    depth: 1,
    line: index + 1,
  }));
}

/**
 * The outline only works on a document long enough to scroll, which is exactly
 * the case it used to fail: the active link went below the fold and stayed there,
 * because nothing scrolled the sidebar to follow it.
 */
describe('Toc follows the active heading', () => {
  it('scrolls the active link into view when the active heading changes', () => {
    const list = headings(40);
    const spy = vi.fn();
    // jsdom does not implement scrollIntoView at all.
    Element.prototype.scrollIntoView = spy;

    const view = render(<Toc headings={list} activeId="h-0" onNavigate={() => undefined} />);
    spy.mockClear();

    view.rerender(<Toc headings={list} activeId="h-30" onNavigate={() => undefined} />);

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('scrolls only when the active heading actually changes', () => {
    const list = headings(10);
    const spy = vi.fn();
    Element.prototype.scrollIntoView = spy;

    const view = render(<Toc headings={list} activeId="h-2" onNavigate={() => undefined} />);
    spy.mockClear();

    // A re-render with the same active id — a scroll that has not changed section
    // yet — must not fight the user by re-centring the list.
    view.rerender(<Toc headings={list} activeId="h-2" onNavigate={() => undefined} />);
    expect(spy).not.toHaveBeenCalled();

    view.rerender(<Toc headings={list} activeId="h-3" onNavigate={() => undefined} />);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('does not scroll the page, only the outline', () => {
    const list = headings(10);
    // `scrollIntoView` can walk up to any scrollable ancestor; the workspace is
    // `overflow: clip` precisely so this one cannot escape. Assert the call is
    // constrained to the nearest block, which keeps the page still.
    const spy = vi.fn();
    Element.prototype.scrollIntoView = spy;

    const view = render(<Toc headings={list} activeId="h-0" onNavigate={() => undefined} />);
    spy.mockClear();
    view.rerender(<Toc headings={list} activeId="h-5" onNavigate={() => undefined} />);

    expect(spy).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('does not throw when there is no active heading', () => {
    const spy = vi.fn();
    Element.prototype.scrollIntoView = spy;

    const view = render(<Toc headings={headings(5)} activeId={null} onNavigate={() => undefined} />);
    spy.mockClear();

    expect(() =>
      view.rerender(<Toc headings={headings(5)} activeId={null} onNavigate={() => undefined} />),
    ).not.toThrow();
    expect(spy).not.toHaveBeenCalled();
  });
});
