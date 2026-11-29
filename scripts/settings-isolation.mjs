/**
 * Moving `settings.json` aside for the duration of a packaged check, then
 * putting it back.
 *
 * Extracted from `linux-check.mjs` so it can be tested. It is short, but it is
 * the only code in this repository that deletes a file it did not create, and it
 * runs against a real user's saved session — which is exactly the combination
 * that deserves a test rather than a code reading.
 *
 * The failure this guards against: an earlier version set "the file existed" and
 * attempted the rename in the same try block, so a rename failure fell into the
 * catch that means "there was no file" — and the restore step then deleted the
 * real settings. On Windows that is an ordinary `EPERM` from a locked file.
 */

import { readFileSync, renameSync, rmSync } from 'node:fs';

/**
 * @param {string} path Absolute path to the settings file.
 * @returns {{ hide: () => void, restore: () => void }}
 */
export function createSettingsIsolation(path) {
  const backup = `${path}.linux-check-backup`;
  /** Set only after the rename succeeds — never before. */
  let moved = false;
  let backupPath = null;
  let existedBefore = false;
  /**
   * Whether `hide` has run at all. Without this, `restore` cannot distinguish
   * "there was no file to begin with" from "nobody asked me to move anything" —
   * and it would delete the settings of a caller that only ever called `restore`.
   */
  let hidden = false;

  return {
    /** Moves the file aside, or leaves it alone if it cannot be moved. */
    hide() {
      // A second hide must be a no-op: the live file is already moved, so
      // reading it again would find nothing and the restore would then discard a
      // perfectly good backup.
      if (hidden) return;
      hidden = true;

      try {
        readFileSync(path);
        existedBefore = true;
      } catch {
        // No settings file, which is the clean case.
        existedBefore = false;
        moved = false;
        backupPath = null;
        return;
      }

      try {
        renameSync(path, backup);
        moved = true;
        backupPath = backup;
      } catch {
        // Could not move it. Leave the file where it is and restore nothing,
        // rather than reporting it as absent and then deleting it.
        moved = false;
        backupPath = null;
      }
    },

    /** Puts the file back, including the case where there was none. */
    restore() {
      if (!hidden) return;
      hidden = false;

      try {
        if (moved && backupPath) {
          renameSync(backupPath, path);
        } else if (!existedBefore) {
          // Nothing was there to begin with, so remove whatever the run wrote.
          // When a file did exist but could not be moved, nothing is deleted.
          rmSync(path, { force: true });
        }
      } catch {
        // Nothing to restore, or the file was already gone.
      }
    },
  };
}
