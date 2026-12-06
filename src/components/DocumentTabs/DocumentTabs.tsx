import type { RefObject } from 'react';

import type { DocId, DocState } from '../../lib/types';
import { isDirty } from '../../state/documents';

interface DocumentTabsProps {
  docs: DocState[];
  activeId: DocId | null;
  onSelect: (id: DocId) => void;
  onClose: (id: DocId) => void;
  /**
   * Move a tab to an absolute index. Out-of-range values are clamped by the
   * reducer; the component only filters out moves that would change nothing.
   */
  onMove: (id: DocId, to: number) => void;
  /** Handed to the tab context menu, which watches this strip for right-clicks. */
  containerRef?: RefObject<HTMLDivElement | null>;
}

/** ARIA tablist with roving tabindex and per-tab modified indicators. */
export function DocumentTabs({
  docs,
  activeId,
  onSelect,
  onClose,
  onMove,
  containerRef,
}: DocumentTabsProps) {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (docs.length === 0) return;
    const index = docs.findIndex((doc) => doc.id === activeId);
    if (index < 0) return;

    // Alt+Shift+Arrow reorders the active tab. This must come first, or the
    // plain-arrow branch below would also treat it as navigation and move focus
    // to a neighbouring tab at the same time as reordering.
    //
    // Scope note: this lives here rather than in useShortcuts because the editor
    // binds Shift-Alt-ArrowLeft to selectSyntaxLeft. Reordering only makes sense
    // while the tab strip has focus, so keeping it here avoids a guard for "not
    // in the editor" and cannot fire mid-selection.
    const isMoveKey =
      event.altKey && event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
    if (isMoveKey) {
      event.preventDefault();
      const current = docs[index];
      if (!current) return;
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      // The reducer clamps too, but skipping the dispatch at the ends keeps a
      // "move left" on the leftmost tab from re-rendering for nothing.
      const to = index + delta;
      if (to >= 0 && to < docs.length) onMove(current.id, to);
      return;
    }

    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % docs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + docs.length) % docs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = docs.length - 1;
    else return;

    event.preventDefault();
    const next = docs[nextIndex];
    if (next) onSelect(next.id);
    document.getElementById(`tab-${next?.id ?? ''}`)?.focus();
  };

  return (
    <div className="tabbar" role="tablist" aria-label="Open documents" tabIndex={-1} onKeyDown={onKeyDown} ref={containerRef}>
      {docs.map((doc) => {
        const active = doc.id === activeId;
        const dirty = isDirty(doc);

        return (
          <div
            key={doc.id}
            id={`tab-${doc.id}`}
            role="tab"
            data-doc-id={doc.id}
            aria-selected={active}
            aria-controls="workspace"
            tabIndex={active ? 0 : -1}
            className={active ? 'tab active' : 'tab'}
            onClick={() => onSelect(doc.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(doc.id);
              }
            }}
          >
            <span className="tab-title">{doc.title}</span>
            {dirty ? (
              <span className="tab-dirty" aria-label="Unsaved changes" title="Unsaved changes">
                ●
              </span>
            ) : null}
            <button
              type="button"
              className="tab-close"
              aria-label={`Close ${doc.title}`}
              onClick={(event) => {
                event.stopPropagation();
                onClose(doc.id);
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
