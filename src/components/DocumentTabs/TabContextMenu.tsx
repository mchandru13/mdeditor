import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

import type { DocId } from '../../lib/types';

interface TabContextMenuProps {
  /**
   * The tab strip. Taken as a ref object, not its `.current`: this component's
   * effect runs after refs are attached, so reading `.current` here sees the
   * element, while a value captured at render time would be null on the first
   * render and never updated.
   */
  scopeRef: RefObject<HTMLElement | null>;
  onClose: (id: DocId) => void;
  onCloseOthers: (id: DocId) => void;
  onCloseAll: () => void;
}

interface Target {
  x: number;
  y: number;
  id: DocId;
  tabCount: number;
}

/** Three items plus the menu's own padding; used to keep it on screen. */
const MENU_HEIGHT = 86;
const MENU_WIDTH = 200;

/**
 * Right-click menu for the tab strip.
 *
 * Mounted at App level rather than inside `.tabbar`: the tablist owns a keydown
 * handler that switches tabs on arrow keys and Home/End, so a menu rendered
 * inside it would let those keys move the selection underneath an open menu that
 * still acts on the tab that was right-clicked.
 *
 * The clicked tab comes from `data-doc-id`, which `DocumentTabs` sets. Position
 * and tab count are captured when the menu opens, so it cannot disagree with the
 * strip if a tab closes while it is showing.
 */
export function TabContextMenu({ scopeRef, onClose, onCloseOthers, onCloseAll }: TabContextMenuProps) {
  const [at, setAt] = useState<Target | null>(null);
  const openRef = useRef(false);
  openRef.current = at !== null;

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return undefined;

    const onContextMenu = (event: MouseEvent) => {
      const node = event.target instanceof Element ? event.target : null;
      const tab = node?.closest<HTMLElement>('[data-doc-id]');
      const id = tab?.dataset.docId;
      if (!tab || !id) return;

      event.preventDefault();
      setAt({
        x: event.clientX,
        y: event.clientY,
        id,
        tabCount: scope.querySelectorAll('[data-doc-id]').length,
      });
    };

    const dismiss = () => setAt(null);
    /**
     * While the menu is open, stop the keys the tab strip would act on.
     *
     * Rendering outside the tablist is not enough: the right-click leaves focus
     * inside it, so a keydown still bubbles through the tablist's own handler
     * and switches the active tab underneath the menu. A capture-phase listener
     * on `window` runs before that, so the strip never sees the key.
     */
    const onKeyDown = (event: KeyboardEvent) => {
      // The listener is always installed so it can capture before the strip;
      // it must be inert until the menu is actually open.
      if (!openRef.current) return;
      if (event.key === 'Escape') {
        dismiss();
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.stopPropagation();
      } else if (event.key === 'Home' || event.key === 'End') {
        event.stopPropagation();
      }
    };

    scope.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', dismiss);
    return () => {
      scope.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', dismiss);
    };
  }, [scopeRef]);

  const run = useCallback((action: () => void) => {
    setAt(null);
    action();
  }, []);

  if (!at) return null;

  const left = Math.min(at.x, window.innerWidth - MENU_WIDTH);
  const top = Math.min(at.y, window.innerHeight - MENU_HEIGHT);

  return (
    <div
      className="context-menu"
      role="menu"
      aria-label="Tab actions"
      tabIndex={-1}
      style={{ left, top }}
      onMouseLeave={() => setAt(null)}
    >
      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => run(() => onClose(at.id))}
      >
        Close
      </button>
      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        disabled={at.tabCount < 2}
        onClick={() => run(() => onCloseOthers(at.id))}
      >
        Close Other Tabs
      </button>
      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => run(onCloseAll)}
      >
        Close All Tabs
      </button>
    </div>
  );
}
