import { describe, expect, it } from 'vitest';

import { fileTitle, isMarkdownPath, parentDir } from '../../src/platform';

/**
 * Path helpers are the only place that turns a document path into its folder,
 * and the folder is then handed to `allow_asset_dir`, which refuses anything
 * that is not an existing directory. A wrong answer therefore does not degrade
 * — it stops the document from opening at all.
 */
describe('parentDir', () => {
  it('returns the folder of an ordinary Windows path', () => {
    expect(parentDir('C:\\docs\\a.md')).toBe('C:\\docs');
    expect(parentDir('C:\\docs\\nested\\a.md')).toBe('C:\\docs\\nested');
  });

  it('keeps the drive root instead of returning a drive-relative path', () => {
    // `C:` is itself a directory to Windows, but it means "the current directory
    // on drive C". Granting the asset scope for it would resolve a sibling image
    // against whatever folder the process started in, not the drive root.
    expect(parentDir('C:\\notes.md')).toBe('C:\\');
    expect(parentDir('D:/notes.md')).toBe('D:\\');
  });

  it('returns the POSIX root for a file directly under it', () => {
    expect(parentDir('/notes.md')).toBe('/');
    expect(parentDir('/home/x/a.md')).toBe('/home/x');
  });

  it('uses the current directory for a bare relative name', () => {
    expect(parentDir('a.md')).toBe('.');
  });

  it('keeps a UNC share intact', () => {
    expect(parentDir('\\\\server\\share\\a.md')).toBe('\\\\server\\share');
  });
});

describe('file title and extension checks', () => {
  it('takes the last segment of either separator style', () => {
    expect(fileTitle('C:\\docs\\a.md')).toBe('a.md');
    expect(fileTitle('C:/docs/a.md')).toBe('a.md');
    expect(fileTitle('a.md')).toBe('a.md');
  });

  it('accepts only Markdown extensions, case-insensitively', () => {
    expect(isMarkdownPath('C:\\a.md')).toBe(true);
    expect(isMarkdownPath('C:\\A.MARKDOWN')).toBe(true);
    expect(isMarkdownPath('C:\\a.txt')).toBe(false);
    expect(isMarkdownPath('C:\\a.md.txt')).toBe(false);
  });
});
