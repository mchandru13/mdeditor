import { describe, expect, it, vi } from 'vitest';

import { buildStandaloneHtml, pageContentChars } from '../../src/lib/exportHtml';
import { marginWidth, paperWidth } from '../../src/lib/page';
import { renderMarkdown } from '../../src/lib/markdownPipeline';
import { EXPORT_CSS } from '../../src/lib/exportStyles';

function tree(source = '# Title\n\nbody\n') {
  return renderMarkdown(source, {
    base: { kind: 'none' },
    assetOrigin: null,
    disableRichContent: false,
  }).hast;
}

async function build(page?: { paper: 'a5' | 'a4' | 'letter' | 'a3'; margin: 'narrow' | 'normal' | 'wide' }) {
  return buildStandaloneHtml({
    tree: tree(),
    title: 'Page',
    theme: 'light',
    css: EXPORT_CSS,
    katexCss: '',
    fonts: {},
    assetOrigins: [],
    fetchAsDataUrl: async () => null,
    renderMermaid: async () => '',
    page,
  });
}

/**
 * Extracts the non-print `.markdown-body` rule the exporter emitted.
 *
 * The page rule now ends with its own `@media print` reset, and that block also
 * matches `.markdown-body{...}`, so the naive "last match" picked up the reset
 * instead of the page.
 */
function bodyRule(html: string): string {
  const matches = [...html.matchAll(/(^|[^\w-])\.markdown-body\{(?!max-width:none)([^}]*)\}/g)]
    .map((match) => match[2]!);
  return matches[matches.length - 1] ?? '';
}

/**
 * Export HTML used to ignore the reading page entirely: the stylesheet carried a
 * fixed `78ch` column, so a file exported from an A3 or A5 page opened at the old
 * width. The figure is the page's text width in characters, because the export
 * is read in a browser whose width is unknown.
 */
describe('exported page width', () => {
  it('converts each paper and margin to characters, not to a fixed column', () => {
    // 1ch is 8.078px inside a generated export file, which is where the value is
    // used. Every case is derived from the pixel definitions, so the two cannot
    // drift apart.
    const cases: Parameters<typeof pageContentChars>[0][] = [
      { paper: 'a4', margin: 'normal' },
      { paper: 'a5', margin: 'normal' },
      { paper: 'letter', margin: 'normal' },
      { paper: 'a3', margin: 'normal' },
      { paper: 'a4', margin: 'narrow' },
      { paper: 'a4', margin: 'wide' },
    ];

    for (const page of cases) {
      const px = paperWidth(page.paper) - marginWidth(page.margin) * 2;
      expect(pageContentChars(page)).toBe(Math.round(px / 8.078));
    }

    // Spot-check the absolute figures, so a wrong constant is caught.
    expect(pageContentChars({ paper: 'a4', margin: 'normal' })).toBe(83);
    expect(pageContentChars({ paper: 'a5', margin: 'normal' })).toBe(54);
    expect(pageContentChars({ paper: 'a3', margin: 'normal' })).toBe(124);
  });

  it('orders the exports the way the papers are ordered', () => {
    const a5 = pageContentChars({ paper: 'a5', margin: 'normal' });
    const a4 = pageContentChars({ paper: 'a4', margin: 'normal' });
    const a3 = pageContentChars({ paper: 'a3', margin: 'normal' });

    expect(a5).toBeLessThan(a4);
    expect(a4).toBeLessThan(a3);
  });

  it('writes the chosen page into the exported stylesheet', async () => {
    const a3 = await build({ paper: 'a3', margin: 'normal' });
    const a5 = await build({ paper: 'a5', margin: 'normal' });

    expect(bodyRule(a3.html)).toContain(`max-width:${pageContentChars({ paper: 'a3', margin: 'normal' })}ch`);
    expect(bodyRule(a5.html)).toContain(`max-width:${pageContentChars({ paper: 'a5', margin: 'normal' })}ch`);
    // And they genuinely differ, so the setting is not being ignored.
    expect(bodyRule(a3.html)).not.toBe(bodyRule(a5.html));
  });

  it('uses a maximum, not a fixed width, so a narrow window still reflows', async () => {
    const html = (await build({ paper: 'a3', margin: 'normal' })).html;
    const rule = bodyRule(html);
    expect(rule).toContain('max-width:');
    expect(rule).not.toMatch(/(^|;)width:/);
  });

  it('writes no page rule when no page was given', async () => {
    const html = (await build()).html;
    // The static fallback still applies, otherwise the export would be unpadded.
    expect(html).toContain('max-width:78ch');
    // The static 78ch rule is the only body rule, so the exporter added no page
    // of its own.
    expect(bodyRule(html)).toBe('max-width:78ch;margin:0 auto;padding:32px 24px 64px;overflow-wrap:break-word');
  });

  it('keeps the page out of the printed output', async () => {
    // The page rule is appended after the base stylesheet, so at equal
    // specificity it would win over the base `@media print` reset and shrink the
    // printed page. It therefore carries its own reset — this failed in a real
    // exported file before that was added.
    const html = (await build({ paper: 'a3', margin: 'normal' })).html;
    // The stylesheet ends with a newline, so the anchor cannot be bare `$`.
    expect(html).toMatch(/@media print\{\.markdown-body\{max-width:none;padding:0\}\}\s*<\/style>/);

    // And the static stylesheet still resets on its own for a page-less export.
    expect(EXPORT_CSS).toContain('@media print{.markdown-body{max-width:none;padding:0}');
  });

  it('does not fetch anything to size the page', async () => {
    const fetchAsDataUrl = vi.fn(async () => null);
    await buildStandaloneHtml({
      tree: tree(),
      title: 'Page',
      theme: 'light',
      css: EXPORT_CSS,
      katexCss: '',
      fonts: {},
      assetOrigins: [],
      fetchAsDataUrl,
      renderMermaid: async () => '',
      page: { paper: 'a3', margin: 'normal' },
    });
    expect(fetchAsDataUrl).not.toHaveBeenCalled();
  });
});
