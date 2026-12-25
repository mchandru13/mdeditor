import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakePlatform } from '../../src/platform/fake';

const { preview } = vi.hoisted(() => ({ preview: { explode: true } }));

vi.mock('../../src/components/Viewer/MarkdownView', () => ({
  MarkdownView: () => {
    if (preview.explode) throw new Error('preview component failed');
    return <p>Recovered preview</p>;
  },
}));

const { App } = await import('../../src/App');

beforeEach(() => {
  preview.explode = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  preview.explode = true;
});

describe('preview error boundary in the workspace', () => {
  it('keeps the tabs alive and lets the preview recover', async () => {
    render(
      <App platform={createFakePlatform({ clipboard: '# Still here\n' })} initialMode="read" />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The preview could not be displayed.',
    );
    expect(screen.getByText('preview component failed')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Pasted document/ })).toBeInTheDocument();

    // The editor still opens and holds the source while the preview is broken.
    fireEvent.keyDown(window, { key: '2', ctrlKey: true });
    expect(await screen.findByLabelText('Markdown source editor')).toHaveTextContent('# Still here');

    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    await screen.findByRole('alert');

    preview.explode = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('Recovered preview')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
