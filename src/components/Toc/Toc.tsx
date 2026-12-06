import { useEffect, useRef } from 'react';

import type { HeadingEntry } from '../../lib/types';

interface TocProps {
  headings: HeadingEntry[];
  activeId: string | null;
  onNavigate: (id: string) => void;
}

/** Collapsible table of contents with depth styling and current-section state. */
export function Toc({ headings, activeId, onNavigate }: TocProps) {
  const listRef = useRef<HTMLUListElement | null>(null);

  /**
   * Keep the current section visible.
   *
   * The outline is the one feature you reach for on a long document, and a long
   * document is exactly when it overflows: the sidebar shows about 20 headings,
   * so the active link scrolls below the fold and the highlight is lost.
   *
   * `block: 'nearest'` moves the list only when the link is actually out of
   * view, and never when it is already visible — a scroll that has not changed
   * section yet must not yank the list around. The nearest scrollable ancestor
   * is the sidebar (`.workspace` is `overflow: clip` since 1.1.4), so this
   * cannot drag the page.
   */
  useEffect(() => {
    if (!activeId) return;
    const link = listRef.current?.querySelector<HTMLElement>(`[data-heading-id="${activeId}"]`);
    link?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  return (
    <nav className="toc" aria-label="Table of contents">
      <h2 className="toc-title">Contents</h2>
      {headings.length === 0 ? (
        <p className="toc-empty">No headings in this document.</p>
      ) : (
        <ul className="toc-list" ref={listRef}>
          {headings.map((heading) => (
            <li
              key={heading.id}
              className="toc-item"
              data-depth={heading.depth}
              style={{ paddingInlineStart: `${(heading.depth - 1) * 12}px` }}
            >
              <a
                href={`#${heading.id}`}
                data-heading-id={heading.id}
                className={heading.id === activeId ? 'toc-link active' : 'toc-link'}
                aria-current={heading.id === activeId ? 'location' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate(heading.id);
                }}
              >
                {heading.text}
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
