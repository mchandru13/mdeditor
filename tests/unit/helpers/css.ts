import { readFileSync } from 'node:fs';

/**
 * Reads the bodies of every CSS rule for `selector`, in source order.
 *
 * More than one rule can target the same selector — the app stylesheet declares
 * `.workspace` once for its flex behaviour and again for its box — so a helper
 * that returned only the first match silently checked the wrong block.
 */
export function readCssRules(path: string, selector: string): string[] {
  const css = readFileSync(path, 'utf8');
  const bodies: string[] = [];
  let from = 0;

  for (;;) {
    const start = css.indexOf(`${selector} {`, from);
    if (start === -1) break;
    const open = css.indexOf('{', start);
    const close = css.indexOf('}', open);
    if (open === -1 || close === -1) break;
    bodies.push(css.slice(open + 1, close));
    from = close + 1;
  }

  return bodies;
}

/** All matching rule bodies joined, for assertions that span both blocks. */
export function readCssRule(path: string, selector: string): string | null {
  const bodies = readCssRules(path, selector);
  return bodies.length > 0 ? bodies.join('\n') : null;
}
