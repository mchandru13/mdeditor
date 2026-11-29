import { describe, expect, it, vi } from 'vitest';

/**
 * The asset origin is the part of every local image URL that has to match what
 * Tauri actually serves. Tauri picks it with a compile-time check, not with
 * anything the frontend can read:
 *
 *   Windows and Android → `http://asset.localhost`
 *   everything else     → `asset://localhost`
 *
 * (tauri-2.12.7/src/protocol/mod.rs, `origin()`). The app used to read
 * `navigator.userAgent` and treat Linux as Windows, so on Linux every relative
 * image named an origin nothing served. These cases use the URL shapes those
 * platforms produce rather than a user-agent string, so the mapping is what is
 * under test.
 */

vi.mock('@tauri-apps/api/core', () => ({
  convertFileSrc: vi.fn(),
  invoke: vi.fn(async () => null),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));
vi.mock('@tauri-apps/api/webview', () => ({
  getCurrentWebview: () => ({ onDragDropEvent: vi.fn(async () => () => undefined) }),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));
vi.mock('@tauri-apps/plugin-clipboard-manager', () => ({
  readText: vi.fn(),
  writeText: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));

const { assetOrigin } = await import('../../src/platform/tauri');

/** `convertFileSrc` as Tauri implements it, for the given platform. */
function convertFileSrcFor(os: 'windows' | 'android' | 'linux' | 'macos') {
  return (path: string) =>
    os === 'windows' || os === 'android'
      ? `http://asset.localhost/${encodeURIComponent(path)}`
      : `asset://localhost/${encodeURIComponent(path)}`;
}

describe('assetOrigin', () => {
  it('uses the localhost form on Windows and Android', () => {
    expect(assetOrigin(convertFileSrcFor('windows'))).toBe('http://asset.localhost');
    expect(assetOrigin(convertFileSrcFor('android'))).toBe('http://asset.localhost');
  });

  it('uses the asset scheme on Linux and macOS', () => {
    // This is the case that was broken: Linux was grouped with Windows.
    expect(assetOrigin(convertFileSrcFor('linux'))).toBe('asset://localhost');
    expect(assetOrigin(convertFileSrcFor('macos'))).toBe('asset://localhost');
  });

  it('strips the probed path, so the origin ends after the host', () => {
    for (const os of ['windows', 'linux'] as const) {
      const origin = assetOrigin(convertFileSrcFor(os));
      expect(origin).not.toMatch(/\/$/);
      expect(origin).not.toContain('probe');
    }
  });

  it('agrees with the URL that convertFileSrc builds', () => {
    // The origin is only useful if prefixing it reproduces the real URL, which
    // is exactly the invariant that broke across platforms.
    for (const os of ['windows', 'android', 'linux', 'macos'] as const) {
      const convert = convertFileSrcFor(os);
      expect(convert('/home/x/a.png')).toBe(
        `${assetOrigin(convert)}/${encodeURIComponent('/home/x/a.png')}`,
      );
    }
  });
});
