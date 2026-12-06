import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * NSIS templates cannot be unit-tested here, so this pins the *contract* the
 * hook has with Tauri's installer template, which is what makes the fix work.
 *
 * Installing 1.1.8 silently put the app in `%LOCALAPPDATA%\Temp\nsis-extract\
 * payload`. The cause is in tauri-bundler's `installer.nsi`, not in this app:
 * it sets the `currentUser` default and then calls `RestorePreviousInstallLocation`,
 * which overwrites `$INSTDIR` from `SHCTX\Software\Chandrasekaran Mohandoss\
 * Markdown Editor` unless `/D=` was passed. A path left there by an earlier run
 * therefore outranks the documented location, forever.
 *
 * A `PREINSTALL` hook runs after `SetOutPath` but before any `File` command,
 * before `WriteUninstaller`, and before the path is saved to the registry — so
 * correcting `$INSTDIR` and re-issuing `SetOutPath` there fixes the install
 * directory, the uninstaller and the saved value together.
 */
const hook = readFileSync('src-tauri/nsis/hooks.nsh', 'utf8');

/** The body of a `!macro` in the hook file. */
function macroBody(name: string): string {
  const start = hook.indexOf(`!macro ${name}`);
  expect(start, `${name} is declared`).toBeGreaterThan(-1);
  const end = hook.indexOf('!macroend', start);
  expect(end).toBeGreaterThan(start);
  return hook.slice(start, end);
}

describe('installer hook', () => {
  it('corrects an install directory left under %TEMP% before copying files', () => {
    const body = macroBody('NSIS_HOOK_PREINSTALL');

    // The hook must notice a temp path and redirect to the documented one.
    expect(body).toContain('$INSTDIR');
    expect(body).toContain('$TEMP');
    expect(body).toContain('SetOutPath');
    expect(body).toContain('$LOCALAPPDATA');
  });

  it('only overrides a temp path, never a path the user chose', () => {
    const body = macroBody('NSIS_HOOK_PREINSTALL');

    // An explicit /D= or an ordinary custom location is the user's choice, so
    // the correction has to be conditional on $INSTDIR starting with $TEMP\.
    expect(body).toMatch(/\$\{If\}.*\$\{EndIf\}/s);
    expect(body).toMatch(/StrCpy \$R2 \$INSTDIR \$R1/);
    expect(body).toMatch(/\$\{If\} \$R2 == \$R0/);
  });

  it('uses the hook-safe registers, not $1-$3', () => {
    const body = macroBody('NSIS_HOOK_PREINSTALL');

    // $R0-$R9 are the registers NSIS reserves for callbacks; $1-$3 are global
    // and a hook that overwrote them could corrupt its caller.
    expect(body).not.toMatch(/\$[123]\b/);
    expect(body).toMatch(/\$R\d/);
  });

  it('uses core NSIS instructions only, not an instantiated StrFunc', () => {
    const body = macroBody('NSIS_HOOK_PREINSTALL');

    // StrFunc.nsh is included by the template but needs a StrFunc declaration to
    // use ${StrContains}; core StrLen/StrCpy avoid that coupling entirely.
    expect(body).not.toContain('${StrContains}');
    expect(body).toContain('StrLen');
  });

  it('keeps the shell-icon refresh it already had', () => {
    // Regression guard: this hook is the only reason an icon change reaches
    // Explorer, and it must not be lost to the new logic.
    expect(macroBody('NSIS_HOOK_POSTINSTALL')).toContain('SHChangeNotify');
    expect(macroBody('NSIS_HOOK_POSTUNINSTALL')).toContain('SHChangeNotify');
  });
});
