import { describe, expect, it } from 'vitest';

import { createDocument, isDirty } from '../../src/state/documents';
import { parseSettings, serializeSettings } from '../../src/state/session';

const UI = {
  theme: 'dark' as const,
  mode: 'split' as const,
  tocVisible: true,
  spellCheck: true,
  syncScroll: true,
  zoom: 1,
  splitRatio: 0.5,
  paper: 'letter' as const,
  margin: 'wide' as const,
};

function doc() {
  return createDocument({ title: 'a.md', origin: null, source: 'x', savedSource: 'x' });
}

/**
 * Paper size and margin are reading preferences, so they follow the same rules
 * as zoom: persisted, and tolerant of files written by a build that predates
 * them. Rejecting the whole session because one enum is unknown would lose the
 * user's tabs for a cosmetic setting.
 */
describe('reading page preference', () => {
  it('survives a save and load round trip', () => {
    const parsed = parseSettings(serializeSettings([doc()], doc().id, UI, isDirty));
    expect(parsed?.paper).toBe('letter');
    expect(parsed?.margin).toBe('wide');
  });

  it('defaults to A3 with normal margins for an older settings file', () => {
    // A real pre-feature payload: no paper or margin key at all.
    const legacy = JSON.stringify({
      version: 1,
      theme: 'dark',
      mode: 'split',
      tocVisible: true,
      spellCheck: true,
      syncScroll: true,
      zoom: 1.25,
      splitRatio: 0.4,
      docs: [],
      activeIndex: 0,
    });

    const parsed = parseSettings(legacy);
    expect(parsed?.paper).toBe('a3');
    expect(parsed?.margin).toBe('normal');
    // The rest of the file is still honoured, not discarded.
    expect(parsed?.zoom).toBe(1.25);
  });

  it('falls back per field instead of rejecting the file', () => {
    const payload = JSON.parse(
      serializeSettings([doc()], doc().id, UI, isDirty),
    ) as Record<string, unknown>;
    payload.paper = 'legal';
    payload.margin = 42;

    const parsed = parseSettings(JSON.stringify(payload));
    expect(parsed?.paper).toBe('a3');
    expect(parsed?.margin).toBe('normal');
    // The document list survived the bad values.
    expect(parsed?.docs).toHaveLength(1);
  });
});
