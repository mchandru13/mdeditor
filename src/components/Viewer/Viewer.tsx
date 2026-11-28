import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';

import type { HeadingEntry } from '../../lib/types';
import { escapeSelector } from '../../lib/dom';
import { pageGeometry, type PageSetting } from '../../lib/page';

export interface ViewerHandle {
  scrollToHeading(id: string): void;
  scrollToElement(element: Element | null): void;
  scrollToTop(): void;
  getScrollTop(): number;
  restoreScroll(top: number): void;
}

interface ViewerProps {
  headings: HeadingEntry[];
  onScroll?: (scrollTop: number) => void;
  /** Shared with the owner so scroll-spy and search can read the container. */
  containerRef?: RefObject<HTMLDivElement | null>;
  /** Multiplier for the rendered page; `1` is actual size. Not applied to the
   *  scroll container, so its padding and the Back to top button stay fixed. */
  zoom?: number;
  /** Paper size and margin for the reading page. Rendered as a sheet on a desk. */
  page?: PageSetting;
  children: ReactNode;
  empty?: ReactNode;
  error?: string | null;
}

/**
 * Scroll container for rendered Markdown. Owning the scroll element here keeps
 * section navigation, search and synchronized scrolling consistent.
 */
export const Viewer = forwardRef<ViewerHandle, ViewerProps>(function Viewer(
  { headings, onScroll, containerRef: providedRef, children, empty, error, zoom, page },
  ref,
) {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const containerRef = providedRef ?? internalRef;

  // The sheet is laid out in CSS pixels, so it has to be told how much width it
  // actually has: an A4 page is 794 px but a Split Mode preview is about 430.
  // Measured rather than derived from the window, because the sidebar, the
  // divider and the pane padding all vary.
  const [available, setAvailable] = useState(0);
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const style = getComputedStyle(container);
      const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      setAvailable(Math.max(0, Math.floor(container.clientWidth - padding)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef]);

  const geometry = page ? pageGeometry(page, available) : null;

  useImperativeHandle(ref, () => ({
    scrollToHeading(id: string) {
      const container = containerRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(`[id="${escapeSelector(id)}"]`);
      target?.scrollIntoView({ block: 'start', behavior: 'auto' });
    },
    scrollToElement(element: Element | null) {
      if (!element) return;
      (element as HTMLElement).scrollIntoView({ block: 'center', behavior: 'auto' });
    },
    scrollToTop() {
      containerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    },
    getScrollTop() {
      return containerRef.current?.scrollTop ?? 0;
    },
    restoreScroll(top: number) {
      if (containerRef.current && top > 0) containerRef.current.scrollTop = top;
    },
  }));

  return (
    <div
      className="viewer"
      ref={containerRef}
      onScroll={(event) => onScroll?.((event.target as HTMLDivElement).scrollTop)}
      tabIndex={0}
      role="region"
      aria-label="Rendered document"
    >
      {error ? (
        <div className="viewer-error" role="alert">
          <p>This document could not be rendered.</p>
          <p className="viewer-error-detail">{error}</p>
        </div>
      ) : null}

      {empty ? (
        empty
      ) : (
        <article
          className="markdown-body"
          aria-label="Document preview"
          style={
            geometry
              ? {
                  // `zoom` scales layout, so the sheet's own width and margin are
                  // specified in unzoomed units: dividing by the zoom makes the
                  // *rendered* sheet exactly `geometry.width` at any level.
                  width: geometry.width / (zoom ?? 1),
                  maxWidth: 'none',
                  paddingInline: geometry.margin / (zoom ?? 1),
                  zoom,
                }
              : zoom === undefined
                ? undefined
                : { zoom }
          }
        >
          {children}
        </article>
      )}

      {headings.length > 0 ? (
        <button
          type="button"
          className="button ghost back-to-top"
          onClick={() => containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          Back to top
        </button>
      ) : null}
    </div>
  );
});
