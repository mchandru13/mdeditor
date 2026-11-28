import { describe, expect, it } from 'vitest';

import { readCssRules, readCssRule } from './helpers/css';

/**
 * `.workspace` must not be programmatically scrollable.
 *
 * The bug this guards: `.workspace` used `overflow: hidden`, which hides overflow
 * *and* leaves the box scrollable. `scrollIntoView` — used by the table of
 * contents, search navigation and `#anchor` links — scrolls every scrollable
 * ancestor, so clicking a late heading also scrolled the workspace. The panes and
 * the sidebar, which are its children, slid up out of the window while the sheet
 * stayed put, so the page appeared to shrink.
 *
 * Reproduced on the packaged build before the fix: clicking "Licence" left the
 * workspace at `scrollTop: 559` and the viewer pane at `top: -490`.
 *
 * `overflow: clip` cannot be scrolled, so the workspace stays fixed and only the
 * viewer moves. jsdom does not lay out, so this asserts the declaration rather
 * than the behaviour; the behaviour was verified in Edge against the real file.
 */
describe('workspace overflow', () => {
  it('uses `clip` so scrollIntoView cannot drag the layout', () => {
    // The box rule is the one that sets overflow, not the top-of-file flex rule.
    const box = readCssRules('src/styles/app.css', '.workspace').find((rule) =>
      rule.includes('overflow:'),
    );
    expect(box).toBeDefined();

    // Both declarations must be present: `hidden` is the fallback for a browser
    // without `clip`, and `clip` must come later so it wins. Getting this order
    // backwards silently reverts the fix — which is how the first attempt failed.
    const hiddenAt = box!.indexOf('overflow: hidden');
    const clipAt = box!.indexOf('overflow: clip');
    expect(hiddenAt).toBeGreaterThan(-1);
    expect(clipAt).toBeGreaterThan(-1);
    expect(clipAt).toBeGreaterThan(hiddenAt);
  });

  it('keeps the layout that made the panes fill the workspace', () => {
    // A regression that dropped these would break the height chain independent of
    // the overflow question.
    const rule = readCssRule('src/styles/app.css', '.workspace');
    expect(rule).toContain('display: flex');
    expect(rule).toContain('min-height: 0');
  });

  it('does not fall back to a scrollable overflow', () => {
    const rule = readCssRule('src/styles/app.css', '.workspace');
    // `visible`, `auto` and `scroll` all leave the box reachable by scrollIntoView,
    // or fail to hide the overflow at all.
    expect(rule).not.toMatch(/overflow:\s*(visible|auto|scroll)/);
  });
});
