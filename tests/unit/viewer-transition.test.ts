import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';

/**
 * `.markdown-body` animates its width and padding, and a width change re-wraps
 * the text, so the sheet's height keeps moving for ~80ms after a page or zoom
 * change.
 *
 * This matters because `scripts/browser-check.mjs` compares that height across
 * zoom steps. Measuring immediately read a mid-transition value and produced a
 * flake that passed and failed on identical code: `Ctrl+0 restores actual size
 * exactly — 912px -> 936px`, where the settled value was exactly 912px. Sampled
 * at 20ms intervals the height went 886 → 836 → 787 → 737; with transitions
 * disabled it was 737 from the first sample.
 *
 * The fix belongs in the check (it waits for the height to stop changing), not
 * in the stylesheet: the animation is deliberate. This test is here so that if
 * the transition is ever removed or retimed, whoever does it knows the check
 * depends on waiting rather than on the animation being short.
 */
describe('sheet transition and the zoom check', () => {
  const css = readFileSync('src/styles/viewer.css', 'utf8');
  const check = readFileSync('scripts/browser-check.mjs', 'utf8');

  it('still animates the sheet width and padding', () => {
    // If this ever fails because the transition was removed, the settle logic in
    // the browser check becomes unnecessary rather than wrong — but re-read the
    // comment above `settleArticle` before deleting it.
    expect(css).toMatch(/\.markdown-body\s*\{[^}]*transition:\s*width[^;]*padding/s);
  });

  it('keeps the transition off when the user asks for reduced motion', () => {
    // The animation is inside a media query; a page-level transition would break
    // that promise and would also make every measurement in the check racy.
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/);
  });

  it('waits for the layout to settle before measuring', () => {
    // The regression this guards is removing the wait, which reintroduces the
    // flake without failing anything else. The check must sample until the
    // height stops changing, not sleep for a guessed duration.
    //
    // Assert the *call*, not just the identifier: defining `settleArticle` and
    // forgetting to await it reads as fixed and behaves as broken, which is
    // exactly the mistake this test exists to catch.
    expect(check).toMatch(/await settleArticle\(\)/);
    expect(check).toMatch(/STABLE_FRAMES/);
    // A fixed sleep was the tempting fix and is not what is there: 120ms is the
    // transition's current duration, so a hard-coded delay would rot on retiming.
    expect(check).not.toMatch(/waitForTimeout\(\s*1[0-9]{2}\s*\)/);
  });
});
