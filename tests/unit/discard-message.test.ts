import { describe, expect, it } from 'vitest';

import { discardMessage } from '../../src/platform';

/**
 * The batch-close prompt is the only place a user learns *which* documents are
 * about to be discarded, so the names have to be in the text, not a bare count.
 */
describe('discardMessage', () => {
  it('names a single document in quotes', () => {
    expect(discardMessage(['notes.md'])).toBe('Discard unsaved changes in "notes.md"?');
  });

  it('names every document in a batch', () => {
    const message = discardMessage(['a.md', 'b.md', 'c.md']);
    expect(message).toContain('a.md');
    expect(message).toContain('b.md');
    expect(message).toContain('c.md');
  });

  it('truncates a long list rather than growing without bound', () => {
    const names = Array.from({ length: 12 }, (_, index) => `document-${index}.md`);
    const message = discardMessage(names);

    expect(message).toContain('document-0.md');
    expect(message).toContain('document-1.md');
    expect(message).toContain('document-2.md');
    // The count is the honest summary of the remainder.
    expect(message).toContain('and 9 more');
    expect(message.length).toBeLessThan(220);
  });

  it('states the real total when it truncates', () => {
    const names = Array.from({ length: 5 }, (_, index) => `d${index}.md`);
    expect(discardMessage(names)).toContain('and 2 more');
  });
});
