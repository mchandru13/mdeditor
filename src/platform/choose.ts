import type { Platform } from './index';
import { createFakePlatform } from './fake';
import { createTauriPlatform } from './tauri';

/** Tauri exposes `__TAURI_INTERNALS__` on the window. In a plain browser or in
 * tests the in-memory platform is used instead, so the UI stays runnable. */
export function createPlatform(): Platform {
  const hasTauri =
    typeof window !== 'undefined' &&
    typeof (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ === 'object';

  if (hasTauri) return createTauriPlatform();

  const fake = createFakePlatform();
  // The browser smoke check drives a real file-backed document to assert the
  // status bar's path behaviour, which a pasted document cannot exercise. Only
  // reached outside Tauri, so the packaged app never exposes this.
  (window as { __fakePlatform?: unknown }).__fakePlatform = fake;
  return fake;
}
