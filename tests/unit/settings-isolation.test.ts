import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createSettingsIsolation } from '../../scripts/settings-isolation.mjs';

/**
 * `linux-check.mjs` moves `settings.json` aside so the packaged check reads its
 * own fixture, then puts it back. That is the only code here that deletes a file
 * it did not create, and it runs against a real saved session.
 *
 * The regression these guard: an earlier version set "the file existed" *before*
 * attempting the rename, both inside one try block. A rename failure therefore
 * fell into the catch that means "no file was there", and the restore step then
 * deleted the real settings. Verified before the fix: the file was destroyed.
 * On Windows that failure is an ordinary EPERM from a locked file.
 */
/**
 * Runs `run` in a fresh temp directory, then removes it.
 *
 * @param {(dir: string) => void} run
 */
function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'mdeditor-settings-test-'));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** A settings file path inside a fresh directory, plus its expected backup. */
function paths(dir: string): { path: string; backup: string } {
  const path = join(dir, 'settings.json');
  return { path, backup: `${path}.linux-check-backup` };
}

describe('settings isolation', () => {
  it('restores an existing session verbatim, discarding what the run wrote', () => {
    withTempDir((dir) => {
      const { path } = paths(dir);
      writeFileSync(path, '{"real":"session"}');

      const isolation = createSettingsIsolation(path);
      isolation.hide();
      // The app under test writes its own session during the run.
      writeFileSync(path, '{"app":"wrote this"}');
      isolation.restore();

      expect(readFileSync(path, 'utf8')).toBe('{"real":"session"}');
    });
  });

  it('leaves no file behind when there was none to begin with', () => {
    withTempDir((dir) => {
      const { path } = paths(dir);

      const isolation = createSettingsIsolation(path);
      isolation.hide();
      writeFileSync(path, '{"app":"wrote this"}');
      isolation.restore();

      expect(existsSync(path)).toBe(false);
    });
  });

  it('does not lose the session when a stale backup exists from an earlier run', () => {
    withTempDir((dir) => {
      const { path, backup } = paths(dir);
      writeFileSync(path, '{"real":"session"}');
      writeFileSync(backup, '{"stale":true}');

      const isolation = createSettingsIsolation(path);
      isolation.hide();
      isolation.restore();

      expect(readFileSync(path, 'utf8')).toBe('{"real":"session"}');
    });
  });

  it('never deletes the session when the file cannot be moved', () => {
    // The bug this pins: a failed rename used to look like "there was no file",
    // so the restore step removed the very file it failed to protect. Making the
    // backup path a directory forces the rename to fail on every platform.
    withTempDir((dir) => {
      const { path, backup } = paths(dir);
      writeFileSync(path, '{"real":"session"}');
      mkdirSync(backup);

      const isolation = createSettingsIsolation(path);
      isolation.hide();
      isolation.restore();

      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path, 'utf8')).toBe('{"real":"session"}');
    });
  });

  it('is safe to hide twice without losing the original', () => {
    // `check:linux` only hides once, but a second hide must not treat the backup
    // as the live file and move it over itself.
    withTempDir((dir) => {
      const { path } = paths(dir);
      writeFileSync(path, '{"real":"session"}');

      const isolation = createSettingsIsolation(path);
      isolation.hide();
      isolation.hide();
      isolation.restore();

      expect(readFileSync(path, 'utf8')).toBe('{"real":"session"}');
    });
  });

  it('does nothing on restore when hide never ran', () => {
    withTempDir((dir) => {
      const { path } = paths(dir);
      writeFileSync(path, '{"real":"session"}');

      createSettingsIsolation(path).restore();

      expect(readFileSync(path, 'utf8')).toBe('{"real":"session"}');
    });
  });
});
