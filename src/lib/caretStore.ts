/**
 * Where the editor publishes the caret position.
 *
 * Deliberately outside React state in `App`: the readout changes on every arrow
 * key, and lifting it into `App` re-renders `Viewer` and `Toc` — neither is
 * memoised, and Split Mode shows both. Only `StatusBar` subscribes.
 */

import type { CaretReadout } from './caret';

let current: CaretReadout | null = null;
const listeners = new Set<() => void>();

export function getCaret(): CaretReadout | null {
  return current;
}

export function setCaret(next: CaretReadout | null): void {
  if (next === null && current === null) return;
  if (
    next !== null &&
    current !== null &&
    next.line === current.line &&
    next.column === current.column &&
    next.selected === current.selected
  ) {
    return;
  }
  current = next;
  for (const listener of listeners) listener();
}

export function subscribeToCaret(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
