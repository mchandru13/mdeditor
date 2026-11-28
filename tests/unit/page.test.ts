import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PAGE,
  MARGINS,
  PAPER_SIZES,
  clampMargin,
  clampPaper,
  marginWidth,
  pageGeometry,
  paperWidth,
} from '../../src/lib/page';

/**
 * The reading page is a screen aid built from paper sizes at 96 dpi. These tests
 * pin the numbers, because a plausible-looking conversion (inches vs mm, or 72
 * dpi) would give a page that is subtly the wrong size and nothing else would
 * catch it.
 */
describe('paper sizes', () => {
  it('converts ISO and ANSI sizes to CSS pixels at 96 dpi', () => {
    // 210 mm / 25.4 * 96 = 793.7; 297 mm = 1122.5; 8.5 in = 816.
    expect(paperWidth('a5')).toBe(559);
    expect(paperWidth('a4')).toBe(794);
    expect(paperWidth('letter')).toBe(816);
    expect(paperWidth('a3')).toBe(1123);
  });

  it('orders the sizes from smallest to largest', () => {
    const widths = PAPER_SIZES.map((entry) => entry.width);
    expect([...widths].sort((a, b) => a - b)).toEqual(widths);
  });

  it('labels US Letter rather than ANSI A', () => {
    expect(PAPER_SIZES.find((entry) => entry.id === 'letter')?.label).toBe('US Letter');
  });
});

describe('margins', () => {
  it('uses 12, 16 and 25 mm', () => {
    expect(marginWidth('narrow')).toBe(45);
    expect(marginWidth('normal')).toBe(60);
    expect(marginWidth('wide')).toBe(94);
  });

  it('keeps Normal smaller than a word processor default', () => {
    // 25 mm is the common default and would leave 604 px of text at A4 — less
    // than the 630 px fixed column this replaced.
    const a4 = paperWidth('a4');
    expect(a4 - marginWidth('normal') * 2).toBeGreaterThan(a4 - marginWidth('wide') * 2);
    expect(a4 - marginWidth('normal') * 2).toBeGreaterThan(630);
  });
});

describe('stored values', () => {
  it('keeps a known paper and margin', () => {
    expect(clampPaper('a3')).toBe('a3');
    expect(clampMargin('wide')).toBe('wide');
  });

  it('falls back to the default for anything unknown', () => {
    for (const bad of ['A4', 'legal', '', null, undefined, 42, {}, []]) {
      expect(clampPaper(bad)).toBe(DEFAULT_PAGE.paper);
      expect(clampMargin(bad)).toBe(DEFAULT_PAGE.margin);
    }
  });
});

describe('page geometry', () => {
  it('gives a full A4 sheet with normal margins when there is room', () => {
    const geometry = pageGeometry({ paper: 'a4', margin: 'normal' }, 1020);
    expect(geometry).toEqual({ width: 794, margin: 60, text: 674 });
  });

  it('shrinks the sheet instead of overflowing a narrow pane', () => {
    // Split Mode at the 1280 default: the preview pane is about 430 px.
    const geometry = pageGeometry({ paper: 'a4', margin: 'normal' }, 430);
    expect(geometry.width).toBe(430);
    expect(geometry.margin).toBeLessThan(60);
    expect(geometry.text).toBe(430 - geometry.margin * 2);
    expect(geometry.text).toBeGreaterThan(200);
  });

  it('scales the margin with the sheet, not just the sheet', () => {
    const half = pageGeometry({ paper: 'a4', margin: 'wide' }, paperWidth('a4') / 2);
    expect(half.margin).toBeLessThan(marginWidth('wide'));
    expect(half.margin).toBeGreaterThan(0);
    // The text still gets the majority of the pane.
    expect(half.text).toBeGreaterThan(half.width * 0.7);
  });

  it('survives a zero or nonsense available width', () => {
    for (const width of [0, -50, Number.NaN]) {
      const geometry = pageGeometry(DEFAULT_PAGE, width);
      expect(geometry.text).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(geometry.text)).toBe(true);
    }
  });

  it('never returns more text than page width', () => {
    for (const paper of PAPER_SIZES) {
      for (const margin of MARGINS) {
        for (const available of [200, 500, 794, 2000]) {
          const geometry = pageGeometry({ paper: paper.id, margin: margin.id }, available);
          expect(geometry.text).toBeLessThanOrEqual(geometry.width);
          expect(geometry.text).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});
