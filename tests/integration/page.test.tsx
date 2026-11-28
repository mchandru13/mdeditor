import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { createFakePlatform } from '../../src/platform/fake';

const { App } = await import('../../src/App');

/**
 * The reading page: paper size and margin produce a sheet with a measurable
 * width, and the two controls are independent of each other and of the zoom.
 */
describe('reading page', () => {
  async function openRead() {
    const result = render(
      <App platform={createFakePlatform({ clipboard: '# Page\n\nSome text.\n' })} initialMode="read" />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    const article = await screen.findByRole('article', { name: 'Document preview' });
    return { article, ...result };
  }

  it('offers both selectors with the documented options', async () => {
    await openRead();

    const paper = screen.getByLabelText('Paper size');
    expect([...paper.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'A5',
      'A4',
      'US Letter',
      'A3',
    ]);
    expect(paper).toHaveValue('a3');

    const margin = screen.getByLabelText('Page margin');
    expect([...margin.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'Narrow',
      'Normal',
      'Wide',
    ]);
    expect(margin).toHaveValue('normal');
  });

  it('changes the sheet width when the paper changes', async () => {
    const { article } = await openRead();
    // jsdom has no layout, so the geometry falls back to the nominal page and the
    // inline width is the contract that matters. The default is A3, the widest.
    const width = () => parseFloat(article.style.width);
    const a3 = width();
    expect(a3).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Paper size'), { target: { value: 'a4' } });
    await waitFor(() => expect(width()).toBeLessThan(a3));

    fireEvent.change(screen.getByLabelText('Paper size'), { target: { value: 'a5' } });
    await waitFor(() => expect(width()).toBeLessThan(794));
  });

  it('changes the side margin when the margin changes', async () => {
    const { article } = await openRead();
    // The margin is written as the `padding-inline` shorthand; jsdom keeps that
    // longhand-only property, so reading `paddingLeft` returns nothing.
    const margin = () => parseFloat(article.style.paddingInline);
    const normal = margin();
    expect(normal).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Page margin'), { target: { value: 'wide' } });
    await waitFor(() => expect(margin()).toBeGreaterThan(normal));

    fireEvent.change(screen.getByLabelText('Page margin'), { target: { value: 'narrow' } });
    await waitFor(() => expect(margin()).toBeLessThan(normal));
  });

  it('keeps paper and margin independent', async () => {
    const { article } = await openRead();

    fireEvent.change(screen.getByLabelText('Paper size'), { target: { value: 'letter' } });
    fireEvent.change(screen.getByLabelText('Page margin'), { target: { value: 'narrow' } });

    await waitFor(() => {
      // Setting the margin does not reset the paper, and vice versa.
      expect(screen.getByLabelText('Paper size')).toHaveValue('letter');
      expect(screen.getByLabelText('Page margin')).toHaveValue('narrow');
    });
    expect(parseFloat(article.style.width)).toBeGreaterThan(0);
  });

  it('persists the choice', async () => {
    const platform = createFakePlatform({ clipboard: '# Page\n' });
    render(<App platform={platform} initialMode="read" />);
    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByRole('article', { name: 'Document preview' });

    fireEvent.change(screen.getByLabelText('Paper size'), { target: { value: 'a3' } });
    fireEvent.change(screen.getByLabelText('Page margin'), { target: { value: 'wide' } });

    await waitFor(
      () => {
        const latest = platform.settingsWrites.at(-1);
        expect(JSON.parse(latest ?? '{}')).toMatchObject({ paper: 'a3', margin: 'wide' });
      },
      { timeout: 4000 },
    );
  });

  it('disables both selectors in Edit Mode, where there is no preview', async () => {
    render(<App platform={createFakePlatform({ clipboard: '# Page\n' })} initialMode="edit" />);
    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByLabelText('Markdown source editor');

    expect(screen.getByLabelText('Paper size')).toBeDisabled();
    expect(screen.getByLabelText('Page margin')).toBeDisabled();
  });
});
