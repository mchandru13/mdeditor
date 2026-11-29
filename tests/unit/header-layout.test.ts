import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

import { readCssRule, readCssRules, readMediaRules } from './helpers/css';

/**
 * The header must not hide controls at the app's own minimum width.
 *
 * Measured on the build before this fix, one document open, production bundle:
 *
 *   viewport 1024 → header content 1208px → Sync scroll and the theme selector
 *                   sat off-screen behind a horizontal scroll
 *   viewport 1280 → fits (theme selector's right edge at 1270 of 1280)
 *
 * Wrapping the header alone did *not* fix it: the `.toolbar` child is given the
 * leftover width (~796px) while its own groups need ~934px, so the overflow
 * happened inside the toolbar. Both levels wrap, and this test pins that, because
 * removing either one reintroduces the bug while looking like a smaller change.
 *
 * jsdom does not lay out, so these assert declarations. The behavioural proof is
 * in `check:ui`, which measures the real geometry at both widths.
 */
describe('header layout at narrow widths', () => {
  const CSS = 'src/styles/app.css';

  it('keeps one row by default', () => {
    // Asserted against the *base* rule specifically, not through `readCssRule`,
    // which joins every matching rule including ones nested in media queries. With
    // the joined form this test would pass on the narrow-width `wrap` rule alone —
    // it happens to fail today only because the media rule says `wrap` and not
    // `nowrap`, which is luck rather than design.
    const bodies = readCssRules(CSS, '.app-header');
    const nowrap = bodies.filter((body) => body.includes('flex-wrap: nowrap'));
    expect(nowrap).toHaveLength(1);
    // And it must be the rule outside any media query, i.e. the default.
    expect(nowrap[0]).not.toMatch(/@media/);
  });

  it('wraps the header below the measured threshold', () => {
    const narrow = readMediaRules(CSS, 'max-width');
    const header = narrow.get('.app-header');
    expect(header).toBeDefined();
    expect(header).toContain('flex-wrap: wrap');
  });

  it('wraps the toolbar, which is the load-bearing rule', () => {
    // Verified by mutation, and the result contradicted the first version of this
    // plan: removing the *header* wrap leaves the bug fixed, because the overflow
    // happens inside the toolbar and wrapping the toolbar alone is enough.
    // Removing this rule restores it — header +170px, rightmost control at 1194 of
    // a 1024px viewport. So this is the assertion that matters, and the header one
    // is about the rows staying inside its box.
    const narrow = readMediaRules(CSS, 'max-width');
    const toolbar = narrow.get('.toolbar');
    expect(toolbar).toBeDefined();
    expect(toolbar).toContain('flex-wrap: wrap');
  });

  it('gives a wrapped row vertical spacing', () => {
    const narrow = readMediaRules(CSS, 'max-width');
    // Without a row gap and block padding the second row is flush against the
    // first, which reads as a misaligned mess rather than two rows.
    expect(narrow.get('.app-header')).toMatch(/row-gap:/);
    expect(narrow.get('.app-header')).toMatch(/padding-block:/);
    expect(narrow.get('.toolbar')).toMatch(/row-gap:/);
  });

  it('hides the spacer only while wrapping', () => {
    // The spacer pushes the last group right on one row. Once rows wrap, an
    // expanding spacer leaves a blank gap and wastes the wrap width.
    const narrow = readMediaRules(CSS, 'max-width');
    expect(narrow.get('.toolbar-spacer')).toContain('display: none');
    // ...and it must still exist at wide widths.
    expect(readCssRule(CSS, '.toolbar-spacer')).toContain('flex: 1');
  });

  it('keeps the horizontal scroll as a fallback narrower than the minimum', () => {
    // Below 1024px — reachable in the browser build, or if the window minimum is
    // ever lowered — a wrapped header can still overflow. A scrollbar beats
    // clipped controls.
    expect(readCssRule(CSS, '.app-header')).toContain('overflow-x: auto');
  });

  it('keeps the declarations wrapping depends on', () => {
    // `.toolbar` must be shrinkable or it refuses to narrow and wrapping cannot
    // help; the brand and mode selector must not shrink or they deform instead.
    expect(readCssRule(CSS, '.toolbar')).toContain('min-width: 0');
    expect(readCssRule(CSS, '.brand')).toContain('flex: none');
    expect(readCssRule(CSS, '.mode-selector')).toContain('flex: none');
  });

  it('uses a threshold above the width the header content needs', () => {
    // The header needs 1208px of content, measured. Wrapping must engage at or
    // above that, or a range of window widths still overflows. Reading the number
    // out of the source keeps this honest if the threshold is ever retuned.
    const source = readFileSync(CSS, 'utf8');
    const match = /@media\s*\(max-width:\s*(\d+)px\)/.exec(source);
    expect(match).not.toBeNull();
    const threshold = Number(match?.[1]);
    expect(threshold).toBeGreaterThanOrEqual(1208);
    // ...but not so far above it that narrow windows keep two rows unnecessarily.
    expect(threshold).toBeLessThanOrEqual(1280);
  });
});
