/** The single seam between the UI and native capabilities.
 *
 * Components and hooks must never import `@tauri-apps/*` directly: tests inject
 * a fake implementation and `npm run dev` in a plain browser falls back to it. */

export interface Platform {
  readonly kind: 'tauri' | 'fake';
  openFileDialog(): Promise<string | null>;
  saveFileDialog(defaultPath?: string, kind?: 'markdown' | 'html'): Promise<string | null>;
  readFile(path: string): Promise<{ text: string; bom: boolean }>;
  writeFile(path: string, text: string, bom: boolean): Promise<void>;
  /** Milliseconds since the epoch, or null when the file is gone. */
  modifiedTime(path: string): Promise<number | null>;
  fetchRemote(url: string): Promise<{ text: string; finalUrl: string }>;
  allowAssetDir(dir: string): Promise<void>;
  /** Absolute path to a URL the webview may load through the asset protocol. */
  assetUrl(path: string): string;
  /** e.g. `http://asset.localhost`; null when the asset protocol is unavailable. */
  assetOrigin(): string | null;
  copyText(text: string): Promise<void>;
  readClipboard(): Promise<string>;
  openExternal(url: string): Promise<void>;
  loadSettings(): Promise<string | null>;
  saveSettings(json: string): Promise<void>;
  onDragDrop(handler: (paths: string[]) => void): () => void;
  onCloseRequested(handler: () => void): () => void;
  /** Native menu commands, identified by stable ids such as `file.save`. */
  onMenuCommand(handler: (commandId: string) => void): () => void;
  /** A second launch asked this instance to open a file (file association). */
  onOpenFile(handler: (path: string) => void): () => void;
  confirmDiscard(names: string[]): Promise<boolean>;
  /** Generic confirmation used for non-destructive limits such as tab count. */
  confirmAction(message: string): Promise<boolean>;
  startupUrl(): Promise<string | null>;
  startupFile(): Promise<string | null>;
  closeWindow(): Promise<void>;
  /** Keeps the native File > Close items enabled only when they can act. */
  setCloseMenuEnabled(hasTabs: boolean, hasOtherTabs: boolean): Promise<void>;
  print(): void;
}

export const MD_EXTENSIONS = ['.md', '.markdown'] as const;

export function isMarkdownPath(path: string): boolean {
  const lower = path.toLowerCase();
  return MD_EXTENSIONS.some((extension) => lower.endsWith(extension));
}

export function fileTitle(path: string): string {
  const normalised = path.replace(/\\/g, '/');
  const name = normalised.slice(normalised.lastIndexOf('/') + 1);
  return name.length > 0 ? name : path;
}

/**
 * The text of the "discard unsaved changes?" prompt.
 *
 * A batch has to say *which* documents are at stake: a bare count leaves the
 * user deciding whether to lose work with no idea whose. Past three names the
 * list is summarised, because the dialog does not wrap gracefully and the count
 * is the part that matters by then.
 */
export function discardMessage(names: string[]): string {
  if (names.length === 1) {
    return `Discard unsaved changes in "${fileTitle(names[0] ?? '')}"?`;
  }

  const shown = names.slice(0, 3).map((name) => `"${fileTitle(name)}"`);
  const rest = names.length - shown.length;
  const list = rest > 0 ? `${shown.join(', ')} and ${rest} more` : shown.join(', ');
  return `Discard unsaved changes in ${list}?`;
}

/**
 * The folder containing `path`, in the separator style the path was written in.
 *
 * The two roots have to come out as real folders because the result is handed to
 * `allow_asset_dir`, which grants the webview the asset protocol for it:
 * `C:\notes.md` is `C:\`, and `/notes.md` is `/`, never the path itself. `C:` is
 * also a directory to Windows, but it means *the current directory on drive C*,
 * so granting it would scope the images next to the document to whatever folder
 * the process happened to start in. A bare name has no folder to name, so the
 * current directory is used.
 */
export function parentDir(path: string): string {
  const normalised = path.replace(/\\/g, '/');
  const index = normalised.lastIndexOf('/');

  if (index < 0) return '.';
  if (index === 0) return '/';
  // `C:/notes.md` → the root of the drive, separating with the original style.
  if (index === 2 && normalised[1] === ':') return `${normalised.slice(0, 2)}\\`;
  return path.slice(0, index);
}
