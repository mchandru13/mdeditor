/**
 * Types for `scripts/settings-isolation.mjs`.
 *
 * The scripts are plain ESM with JSDoc, and `tsconfig.json` deliberately does not
 * enable `allowJs` — the app and its tests are TypeScript. This declaration keeps
 * that boundary while still letting a test import the logic it needs to pin,
 * rather than asserting against the source as a string.
 *
 * Wildcarded because TypeScript does not accept a relative specifier in a module
 * declaration; it matches the one `.mjs` module a test imports.
 */
declare module '*/settings-isolation.mjs' {
  export function createSettingsIsolation(path: string): {
    hide(): void;
    restore(): void;
  };
}
