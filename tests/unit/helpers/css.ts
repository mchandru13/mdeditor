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

/**
 * Reads the body of every `@media (…)` block whose condition contains `condition`,
 * and returns the rules inside it as a map of selector to body.
 *
 * Needed because a selector can legitimately appear twice with different meaning —
 * `.app-header` is `nowrap` by default and `wrap` inside a narrow-width media
 * query — and `readCssRules` cannot tell the two apart. Matching on the condition
 * text keeps the helper honest: a test that asks for a rule which only exists
 * inside a media query fails loudly rather than matching the base rule.
 */
export function readMediaRules(path: string, condition: string): Map<string, string> {
  const css = readFileSync(path, 'utf8');
  const rules = new Map<string, string>();

  let from = 0;
  for (;;) {
    const at = css.indexOf('@media', from);
    if (at === -1) break;

    const condOpen = css.indexOf('(', at);
    const condClose = css.indexOf(')', condOpen);
    if (condOpen === -1 || condClose === -1) break;
    const blockOpen = css.indexOf('{', condClose);
    if (blockOpen === -1) break;

    const matches = css.slice(condOpen, condClose).includes(condition);
    // Media blocks here are not nested, so the first `}` at depth zero ends it.
    let depth = 0;
    let blockClose = blockOpen;
    for (let i = blockOpen; i < css.length; i += 1) {
      if (css[i] === '{') depth += 1;
      else if (css[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          blockClose = i;
          break;
        }
      }
    }

    if (matches) {
      // Strip comments first: a comment between two rules otherwise becomes part of
      // the next selector, and the rule after it is never matched. That is how the
      // first version of this helper silently missed `.toolbar`.
      const inner = css.slice(blockOpen + 1, blockClose).replace(/\/\*[\s\S]*?\*\//g, '');
      const selectorPattern = /([^{}]+)\{([^{}]*)\}/g;
      let rule: RegExpExecArray | null;
      while ((rule = selectorPattern.exec(inner)) !== null) {
        const selector = (rule[1] ?? '').trim();
        const body = rule[2] ?? '';
        if (selector.length === 0) continue;
        const existing = rules.get(selector);
        rules.set(selector, existing ? `${existing}\n${body}` : body);
      }
    }

    from = blockClose + 1;
  }

  return rules;
}
