import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The platform must be able to unsubscribe *before* Tauri's asynchronous
 * `listen()` has resolved.
 *
 * This is the mechanism behind the duplicated File → New documents. The React
 * effect that registers the menu handler subscribes, then tears down and
 * re-subscribes whenever its dependencies change — which includes every finished
 * preview render. If the teardown cannot reach the pending registration, the old
 * listener stays alive and one click runs its action several times.
 *
 * The test drives the real `createTauriPlatform` with a fake `listen` that
 * resolves on a later tick, exactly like the Tauri API around an IPC round-trip.
 */

const listeners = new Map<string, Set<(event: { payload: unknown }) => void>>();
/** Number of registrations whose dispose function was never called. */
let live = 0;

const listenMock = vi.fn((event: string, handler: (e: { payload: unknown }) => void) => {
  listeners.set(event, (listeners.get(event) ?? new Set()).add(handler));
  live += 1;
  // Resolves asynchronously, like the real `listen()`: the caller gets its
  // unlisten function only after an IPC round-trip.
  return Promise.resolve(() => {
    listeners.get(event)?.delete(handler);
    live -= 1;
  });
});

vi.mock('@tauri-apps/api/event', () => ({ listen: listenMock }));
vi.mock('@tauri-apps/api/core', () => ({
  convertFileSrc: (path: string) => `http://asset.localhost/${path}`,
  invoke: vi.fn(async () => null),
}));
vi.mock('@tauri-apps/api/webview', () => ({
  getCurrentWebview: () => ({ onDragDropEvent: vi.fn(async () => () => undefined) }),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));
vi.mock('@tauri-apps/plugin-clipboard-manager', () => ({
  readText: vi.fn(),
  writeText: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));

const { createTauriPlatform } = await import('../../src/platform/tauri');

/** Fires one menu command at every registered handler. */
function emitMenu(command: string): void {
  for (const handler of listeners.get('mdeditor://menu') ?? []) {
    handler({ payload: command });
  }
}

describe('platform subscriptions', () => {
  beforeEach(() => {
    listeners.clear();
    live = 0;
    listenMock.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('unsubscribes a listener that was cancelled before registration resolved', async () => {
    const platform = createTauriPlatform();
    const handler = vi.fn();

    const unsubscribe = platform.onMenuCommand(handler);
    // Cleanup wins the race against the IPC round-trip.
    unsubscribe();
    await Promise.resolve();
    await Promise.resolve();

    emitMenu('file.new');
    expect(handler).not.toHaveBeenCalled();
    expect(live).toBe(0);
  });

  it('delivers one call per command when re-subscribed repeatedly', async () => {
    // Mirrors the effect: subscribe, tear down, subscribe again, several times.
    const platform = createTauriPlatform();
    const handler = vi.fn();

    let unsubscribe = platform.onMenuCommand(handler);
    for (let round = 0; round < 4; round += 1) {
      unsubscribe();
      unsubscribe = platform.onMenuCommand(handler);
      // A render finishes between rounds, giving the promise a chance to settle.
      await Promise.resolve();
      await Promise.resolve();
    }

    emitMenu('file.new');
    expect(handler).toHaveBeenCalledTimes(1);
    expect(live).toBe(1);

    unsubscribe();
    expect(live).toBe(0);
  });

  it('leaves no listener behind when a teardown lands mid-registration', async () => {
    const platform = createTauriPlatform();
    const handler = vi.fn();

    // Subscribe and cancel without ever yielding to the microtask queue: the
    // case that the old `() => unlisten?.()` could not handle at all.
    platform.onMenuCommand(handler)();

    emitMenu('file.new');
    expect(handler).not.toHaveBeenCalled();

    await Promise.resolve();
    await Promise.resolve();
    emitMenu('file.new');
    expect(handler).not.toHaveBeenCalled();
    expect(live).toBe(0);
  });
});
