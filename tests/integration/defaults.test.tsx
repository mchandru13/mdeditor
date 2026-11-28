import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { DEFAULT_PAGE } from '../../src/lib/page';
import { parseSettings } from '../../src/state/session';
import { createFakePlatform } from '../../src/platform/fake';

const { App } = await import('../../src/App');

/**
 * First-run defaults: Read Mode, A3 paper, Normal margin.
 *
 * These are product choices rather than mechanics, so they are pinned in one
 * place — changing one should require changing this test on purpose. A stored
 * session must still win: the defaults only decide what a new install starts
 * with.
 */
describe('first-run defaults', () => {
  it('uses A3 with normal margins on a fresh install', () => {
    expect(DEFAULT_PAGE).toEqual({ paper: 'a3', margin: 'normal' });
  });

  it('starts in Read Mode', async () => {
    render(<App platform={createFakePlatform({ clipboard: '# One\n\nbody\n' })} />);

    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByRole('tab', { name: /Pasted document/ });

    // Read Mode: a rendered document and no editor.
    expect(await screen.findByRole('article', { name: 'Document preview' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Markdown source editor')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Read', checked: true })).toBeInTheDocument();
  });

  it('shows A3 / Normal in the status bar', async () => {
    render(<App platform={createFakePlatform({ clipboard: '# One\n' })} initialMode="read" />);
    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByRole('article', { name: 'Document preview' });

    expect(screen.getByLabelText('Paper size')).toHaveValue('a3');
    expect(screen.getByLabelText('Page margin')).toHaveValue('normal');
  });

  it('still honours a stored session over the defaults', async () => {
    const settings = JSON.stringify({
      version: 1,
      theme: 'system',
      mode: 'split',
      tocVisible: true,
      spellCheck: true,
      syncScroll: true,
      zoom: 1,
      splitRatio: 0.5,
      paper: 'a5',
      margin: 'wide',
      docs: [],
      activeIndex: 0,
    });

    render(<App platform={createFakePlatform({ settings })} />);

    // The restored mode wins over the first-run default.
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Split', checked: true })).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Paper size')).toHaveValue('a5');
  });

  it('treats settings written before the reading page as A3', () => {
    // No paper/margin keys at all: the smallest reasonable upgrade path is the
    // documented default, not a rejection of the file.
    const legacy = JSON.stringify({
      version: 1,
      theme: 'dark',
      mode: 'read',
      docs: [],
      activeIndex: 0,
    });
    const parsed = parseSettings(legacy);
    expect(parsed?.paper).toBe('a3');
    expect(parsed?.margin).toBe('normal');
  });
});
