import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { createFakePlatform } from '../../src/platform/fake';

const { App } = await import('../../src/App');

/**
 * The native menu channel must be subscribed once and then left alone.
 *
 * Two separate defects lived here. The listener leaked outright when the
 * teardown beat the asynchronous registration (see `platform-subscription`), and
 * the effect re-ran constantly because handlers depended on values that change
 * every render or mode switch — `render.output`, `zoomEnabled` and the current
 * mode. Each re-subscription was both churn and a window where a click could be
 * missed; the first defect turned that churn into duplicated documents, which is
 * what a user saw as "File → New opens two, then four".
 *
 * `tests/unit/platform-subscription` proves unsubscribe-before-register is
 * honoured. This test pins the other half: the subscription is stable.
 */
describe('menu listener stability', () => {
  async function settle(ms: number) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }

  it('subscribes once and never re-registers while the app is used', async () => {
    const platform = createFakePlatform({ clipboard: '# One\n\nbody\n' });
    let subscriptions = 0;
    const original = platform.onMenuCommand.bind(platform);
    platform.onMenuCommand = (handler) => {
      subscriptions += 1;
      return original(handler);
    };

    render(<App platform={platform} initialMode="split" />);
    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByRole('tab', { name: /Pasted document/ });
    await waitFor(() =>
      expect(screen.getByRole('article', { name: 'Document preview' })).toBeInTheDocument(),
    );
    await settle(1200);

    // Entering and leaving Edit Mode changes `zoomEnabled`; Read ↔ Split does
    // not. Both used to rebuild the menu handlers.
    for (const key of ['1', '2', '3', '1', '3']) {
      fireEvent.keyDown(window, { key, ctrlKey: true });
      await settle(300);
    }

    // Opening and closing a document replaces the whole document list.
    await act(async () => {
      platform.emitMenu('file.new');
    });
    await settle(600);
    fireEvent.keyDown(window, { key: 'w', ctrlKey: true });
    await settle(600);

    expect(subscriptions).toBe(1);
  });

  it('still runs one action per click after all of that', async () => {
    const platform = createFakePlatform({ clipboard: '# One\n' });
    render(<App platform={platform} initialMode="split" />);

    fireEvent.click(await screen.findByRole('button', { name: 'From clipboard' }));
    await screen.findByRole('tab', { name: /Pasted document/ });
    await waitFor(() =>
      expect(screen.getByRole('article', { name: 'Document preview' })).toBeInTheDocument(),
    );
    await settle(1200);

    for (const expected of [2, 3, 4]) {
      await act(async () => {
        platform.emitMenu('file.new');
      });
      await settle(200);
      await waitFor(() => expect(screen.getAllByRole('tab')).toHaveLength(expected));
    }
  });
});
