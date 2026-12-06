/**
 * Caret readout formatting, shared by the store and the status bar.
 *
 * Kept out of the component so the cap can be tested without rendering, and so
 * the "a long readout must not steal the document path's width" rule has one
 * owner: `.statusbar-path` is the only shrinkable item in the bar, so an
 * uncapped readout would ellipsis the file's identity before its own numbers.
 */

export interface CaretReadout {
  line: number;
  column: number;
  selected: number;
}

/**
 * Longest text the status bar will show. Sized to keep an ordinary selection
 * ("Ln 12, Col 48 · 124 selected", 28 characters) intact while truncating the
 * absurd ones a 20 MB document can produce.
 */
export const CARET_TEXT_LIMIT = 32;

export function formatCaret(readout: CaretReadout): { text: string; title: string } {
  const position = `Ln ${readout.line}, Col ${readout.column}`;
  const selection = readout.selected > 0 ? ` · ${readout.selected} selected` : '';
  const text = `${position}${selection}`;
  const title =
    `Line ${readout.line}, column ${readout.column}` +
    (readout.selected > 0 ? `; ${readout.selected} characters selected` : '');

  if (text.length <= CARET_TEXT_LIMIT) return { text, title };
  return { text: `${text.slice(0, CARET_TEXT_LIMIT - 1)}…`, title };
}
