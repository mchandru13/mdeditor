import { describe, expect, it } from 'vitest';

import { createHighlighter, findTextMatches } from '../../src/lib/search';

/**
 * Two matches in one text node, applied through the <mark> fallback.
 *
 * `applyFallback` wraps from the end so earlier offsets stay valid, but it
 * mutates the DOM as it goes: wrapping the later match splits the node, so the
 * earlier match's offsets may no longer address the text they were measured
 * against. That is the shape that threw IndexSizeError in the full suite.
 */
describe('highlight fallback with several matches in one node', () => {
  function host(text: string): HTMLElement {
    const element = document.createElement('p');
    element.textContent = text;
    document.body.appendChild(element);
    return element;
  }

  function clear() {
    document.body.innerHTML = '';
  }

  it('wraps two matches in one text node without throwing', () => {
    clear();
    const root = host('alpha beta alpha');
    const matches = findTextMatches(root, 'alpha');
    expect(matches).toHaveLength(2);

    const highlighter = createHighlighter();
    expect(() => highlighter.apply(matches, 0)).not.toThrow();
    expect(root.querySelectorAll('mark')).toHaveLength(2);

    highlighter.clear();
    expect(root.querySelectorAll('mark')).toHaveLength(0);
  });

  it('keeps the text intact after highlighting and clearing', () => {
    clear();
    const root = host('alpha beta alpha');
    const highlighter = createHighlighter();
    highlighter.apply(findTextMatches(root, 'alpha'), 0);
    highlighter.clear();

    expect(root.textContent).toBe('alpha beta alpha');
  });

  it('survives applying twice over the same matches', () => {
    clear();
    const root = host('x needle y needle z');
    const matches = findTextMatches(root, 'needle');
    const highlighter = createHighlighter();

    // The second apply sees nodes the first apply already split.
    highlighter.apply(matches, 0);
    expect(() => highlighter.apply(matches, 1)).not.toThrow();
    highlighter.clear();
  });

  it('does not throw when clear() rewrote the text nodes it was given', () => {
    clear();
    const root = host('alpha beta alpha');
    const highlighter = createHighlighter();
    const matches = findTextMatches(root, 'alpha');

    // Stepping through matches re-applies, and `clear` calls `parent.normalize()`
    // — which merges the text nodes `matches` still points at. The next apply
    // then addresses offsets that no longer exist in the node it holds, which is
    // where `setStart` throws IndexSizeError.
    highlighter.apply(matches, 0);
    highlighter.clear();
    expect(() => highlighter.apply(matches, 1)).not.toThrow();
  });
});
