/** Tauri implementation of the platform seam. The only module that imports
 * `@tauri-apps/*` for capabilities (React bindings live in components). */

import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { ask, open, save } from '@tauri-apps/plugin-dialog';
import { readText, writeText } from '@tauri-apps/plugin-clipboard-manager';
import { openUrl } from '@tauri-apps/plugin-opener';

import { fileTitle, type Platform } from './index';

const MARKDOWN_FILTER = [{ name: 'Markdown', extensions: ['md', 'markdown'] }];

/**
 * Subscribes now, unsubscribes whenever the caller asks — including if it asks
 * before the asynchronous registration has finished.
 *
 * Tauri's `listen()` and `onDragDropEvent()` both resolve the unlisten function
 * asynchronously. Storing it in a local and returning `() => unlisten?.()` looks
 * correct but leaks: when a React effect cleans up before the promise settles,
 * `unlisten` is still undefined, the optional call does nothing, and the listener
 * outlives the effect forever. Those leaked listeners are what made one File →
 * New click create several documents.
 *
 * Delivery is gated on `cancelled` as well, so "unsubscribed" means "the handler
 * never runs again" even for an event that arrives between the call and the
 * registration being removed.
 */
function subscription<P>(
  handler: (payload: P) => void,
  register: (notify: (payload: P) => void) => Promise<() => void>,
): () => void {
  let unlisten: (() => void) | null = null;
  let cancelled = false;

  const notify = (payload: P) => {
    if (!cancelled) handler(payload);
  };

  void register(notify).then(
    (dispose) => {
      if (cancelled) dispose();
      else unlisten = dispose;
    },
    // A failed registration is not retryable from here; the caller still gets a
    // working unsubscribe, which is all it can do with a failure.
    () => undefined,
  );

  return () => {
    cancelled = true;
    unlisten?.();
    unlisten = null;
  };
}

/** A path no document can be: only its origin is read back. */
const ORIGIN_PROBE = '/mdeditor-asset-origin-probe';

/**
 * The origin `convertFileSrc` will use, discovered by asking it.
 *
 * Tauri chooses that origin with a compile-time check, not anything the
 * frontend can read: `http://{protocol}.localhost` on Windows and Android,
 * `{protocol}://localhost` everywhere else (`tauri/src/protocol/mod.rs`).
 * Reading `navigator.userAgent` guessed wrong for Linux — it took the Windows
 * form, so every relative image URL named an origin Linux does not serve.
 *
 * Probing with the same function that builds the real URLs keeps the two from
 * disagreeing; it is pure string formatting, so there is no failure to handle.
 */
export function assetOrigin(convert: (path: string) => string = convertFileSrc): string {
  const url = convert(ORIGIN_PROBE);
  return url.slice(0, url.lastIndexOf('/'));
}

export function createTauriPlatform(): Platform {
  return {
    kind: 'tauri',

    async openFileDialog() {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: MARKDOWN_FILTER,
      });
      return typeof selected === 'string' ? selected : null;
    },

    async saveFileDialog(defaultPath, kind = 'markdown') {
      const selected = await save({
        defaultPath,
        filters:
          kind === 'html'
            ? [{ name: 'HTML', extensions: ['html', 'htm'] }]
            : MARKDOWN_FILTER,
      });
      return typeof selected === 'string' ? selected : null;
    },

    async readFile(path) {
      const result = await invoke<{ text: string; bom: boolean }>('read_document', { path });
      return result;
    },

    async writeFile(path, text, bom) {
      await invoke('write_document', { path, text, bom });
    },

    async modifiedTime(path) {
      try {
        return await invoke<number>('modified_time', { path });
      } catch {
        return null;
      }
    },

    async fetchRemote(url) {
      return invoke<{ text: string; finalUrl: string }>('fetch_remote', { url });
    },

    async allowAssetDir(dir) {
      await invoke('allow_asset_dir', { dir });
    },

    assetUrl(path) {
      return convertFileSrc(path);
    },

    assetOrigin() {
      return assetOrigin();
    },

    async copyText(text) {
      await writeText(text);
    },

    async readClipboard() {
      return readText();
    },

    async openExternal(url) {
      await openUrl(url);
    },

    async loadSettings() {
      return invoke<string | null>('load_settings');
    },

    async saveSettings(json) {
      await invoke('save_settings', { json });
    },

    onDragDrop(handler) {
      return subscription<{ type: string; paths: string[] }>(
        (payload) => handler(payload.paths),
        (notify) =>
          getCurrentWebview().onDragDropEvent((event) => {
            if (event.payload.type === 'drop') notify(event.payload);
          }),
      );
    },

    onCloseRequested(handler) {
      return subscription<null>(() => handler(), (notify) =>
        listen('mdeditor://close-requested', () => notify(null)),
      );
    },

    onMenuCommand(handler) {
      return subscription<string>(handler, (notify) =>
        listen<string>('mdeditor://menu', (event) => notify(event.payload)),
      );
    },

    onOpenFile(handler) {
      return subscription<string>(handler, (notify) =>
        listen<string>('mdeditor://open-file', (event) => notify(event.payload)),
      );
    },

    async confirmDiscard(names) {
      const label = names.length === 1 ? `"${fileTitle(names[0] ?? '')}"` : `${names.length} documents`;
      return ask(`Discard unsaved changes in ${label}?`, {
        title: 'Unsaved changes',
        kind: 'warning',
      });
    },

    async confirmAction(message) {
      return ask(message, { title: 'Markdown Editor', kind: 'warning' });
    },

    async startupUrl() {
      return invoke<string | null>('startup_url');
    },

    async startupFile() {
      return invoke<string | null>('startup_file');
    },

    async closeWindow() {
      await invoke('close_window');
    },

    async setCloseMenuEnabled(hasTabs, hasOtherTabs) {
      await invoke('set_close_menu_enabled', { hasTabs, hasOtherTabs });
    },

    print() {
      window.print();
    },
  };
}
