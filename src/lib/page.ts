/**
 * Reading page: paper size and margin for the rendered document.
 *
 * This is a screen aid, not a print setting. Print keeps its own layout in
 * `print.css` (11 pt, full width), exactly as it already ignores the reading
 * zoom, so changing the paper here never changes what a printer receives.
 *
 * Sizes are the ISO A series and the ANSI Letter, expressed in CSS pixels at
 * 96 dpi, which is the unit a webview lays out in.
 */

export type PaperSize = 'a5' | 'a4' | 'letter' | 'a3';
export type PageMargin = 'narrow' | 'normal' | 'wide';

/** Size and margin are stored independently so the two selectors compose. */
export interface PageSetting {
  paper: PaperSize;
  margin: PageMargin;
}

// A3 rather than A4: on screen the page only has a width, and A3 is the size
// that fills a large window. It still shrinks to fit a narrow pane (see
// `pageGeometry`), so this is a default for wide windows, not a fixed width.
export const DEFAULT_PAGE: PageSetting = { paper: 'a3', margin: 'normal' };

const MM = 96 / 25.4;
const INCH = 96;

export interface PaperDefinition {
  id: PaperSize;
  label: string;
  /** Page width in CSS pixels, rounded to the nearest pixel. */
  width: number;
}

/**
 * Only the width matters on screen: the page grows as tall as its content, so a
 * fixed sheet height would either clip text or leave a large empty area.
 */
export const PAPER_SIZES: readonly PaperDefinition[] = [
  { id: 'a5', label: 'A5', width: Math.round(148 * MM) },
  { id: 'a4', label: 'A4', width: Math.round(210 * MM) },
  { id: 'letter', label: 'US Letter', width: Math.round(8.5 * INCH) },
  { id: 'a3', label: 'A3', width: Math.round(297 * MM) },
];

export interface MarginDefinition {
  id: PageMargin;
  label: string;
  /** Side margin in CSS pixels, rounded to the nearest pixel. */
  width: number;
}

/**
 * "Normal" is deliberately smaller than a word processor's 1 inch / 25 mm: at
 * 96 dpi a 25 mm margin leaves less text than the previous fixed 78ch column, so
 * a page-shaped reader with default margins would look narrower than before.
 */
export const MARGINS: readonly MarginDefinition[] = [
  { id: 'narrow', label: 'Narrow', width: Math.round(12 * MM) },
  { id: 'normal', label: 'Normal', width: Math.round(16 * MM) },
  { id: 'wide', label: 'Wide', width: Math.round(25 * MM) },
];

function find<T extends { id: string }>(list: readonly T[], id: string): T | undefined {
  return list.find((entry) => entry.id === id);
}

/** Keeps a stored value usable; an unknown one falls back instead of failing. */
export function clampPaper(value: unknown): PaperSize {
  return (typeof value === 'string' ? find(PAPER_SIZES, value)?.id : undefined) ?? DEFAULT_PAGE.paper;
}

export function clampMargin(value: unknown): PageMargin {
  return (typeof value === 'string' ? find(MARGINS, value)?.id : undefined) ?? DEFAULT_PAGE.margin;
}

export function paperWidth(paper: PaperSize): number {
  return find(PAPER_SIZES, paper)?.width ?? 0;
}

export function marginWidth(margin: PageMargin): number {
  return find(MARGINS, margin)?.width ?? 0;
}

export interface PageGeometry {
  /** Sheet width in CSS pixels. */
  width: number;
  /** Side margin in CSS pixels, already reduced for a narrow pane. */
  margin: number;
  /** Width available to the text. */
  text: number;
}

/**
 * Geometry for one page inside a container of `availableWidth`.
 *
 * A page wider than the pane shrinks to fit rather than scrolling sideways: in
 * Split Mode at the 1280 px default the preview is only ~430 px, and A4 is 794,
 * so horizontal scrolling would make the preview unusable. The margin is scaled
 * with the shrink so it never eats the whole sheet.
 */
export function pageGeometry(
  page: PageSetting,
  availableWidth: number,
): PageGeometry {
  const paper = paperWidth(page.paper);
  const margin = marginWidth(page.margin);

  // Never divide by a non-positive width: a hidden or not-yet-laid-out pane.
  const available = Number.isFinite(availableWidth) ? Math.max(0, availableWidth) : 0;
  if (available === 0 || paper <= 0) {
    return { width: paper, margin, text: Math.max(0, paper - margin * 2) };
  }

  if (available >= paper) {
    return { width: paper, margin, text: Math.max(0, paper - margin * 2) };
  }

  const scale = available / paper;
  const scaledMargin = Math.max(0, Math.floor(margin * scale));
  return {
    width: available,
    margin: scaledMargin,
    text: Math.max(0, available - scaledMargin * 2),
  };
}
