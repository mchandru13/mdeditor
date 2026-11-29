import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  buildStandaloneHtml,
  formatReport,
} from '../../src/lib/exportHtml';
import { KATEX_CSS, KATEX_FONTS } from '../../src/lib/katexAssets';
import { renderMarkdown } from '../../src/lib/markdownPipeline';
import type { RenderOptions } from '../../src/lib/types';

/**
 * The export dialog cannot be automated, but almost everything behind it can.
 *
 * `export.test.ts` covers the exporter with synthetic trees. This covers the real
 * `manual-check/native-dialogs.md` fixture — an actual file with a sibling image,
 * KaTeX, one valid and one deliberately invalid Mermaid diagram — through the
 * same `renderMarkdown` → `buildStandaloneHtml` path the Export command uses.
 *
 * What this pins, and what it cannot:
 *   - pinned: the artifact a user would get is complete, self-contained and
 *     opens with no network (its CSP is `default-src 'none'`);
 *   - not pinned: that the OS "Save as" dialog appears and writes where asked.
 *     That is the only part still needing a human.
 *
 * If this file changes, the manual checklist's expectations change with it.
 */

const FIXTURE = join('manual-check', 'native-dialogs.md');
const SIBLING = join('manual-check', 'sibling-image.png');

/** Stand-in for `fetchAsDataUrl`, reading the sibling file off disk. */
async function fetchLocalAsDataUrl(url: string): Promise<string | null> {
  if (!url.includes('sibling-image.png')) return null;
  if (!existsSync(SIBLING)) return null;
  return `data:image/png;base64,${readFileSync(SIBLING).toString('base64')}`;
}

function exportFixture() {
  const source = readFileSync(FIXTURE, 'utf8');
  const options: RenderOptions = {
    base: { kind: 'file', dir: 'manual-check' },
    // The real origin on Windows; the exporter only needs the prefix to
    // recognise a local asset URL.
    assetOrigin: 'http://asset.localhost',
    disableRichContent: false,
  };
  const { hast } = renderMarkdown(source, options);

  return buildStandaloneHtml({
    tree: hast,
    title: 'native-dialogs',
    theme: 'light',
    css: 'body{}',
    katexCss: KATEX_CSS,
    fonts: KATEX_FONTS,
    assetOrigins: ['http://asset.localhost', 'asset://localhost'],
    renderMermaid: async (sourceText: string) => {
      // Mermaid is not loaded in jsdom; a recognisable marker is enough to prove
      // the exporter embedded the result rather than the source.
      if (!sourceText.includes('graph TD')) throw new Error('not a diagram');
      if (sourceText.includes('not valid mermaid')) throw new Error('Parse error on line 2');
      return '<svg role="img" data-diagram="stub"></svg>';
    },
    fetchAsDataUrl: fetchLocalAsDataUrl,
  });
}

describe('exporting the manual-check fixture', () => {
  it('produces a standalone file that needs no network', async () => {
    const { html, report } = await exportFixture();

    expect(html.startsWith('<!doctype html>')).toBe(true);
    // The CSP is what makes "opens with the network disabled" true rather than
    // hopeful: nothing may be fetched, so nothing can silently fail offline.
    expect(html).toContain("default-src 'none'");
    expect(report.bytes).toBe(new TextEncoder().encode(html).length);
    expect(report.bytes).toBeGreaterThan(1000);
  });

  it('carries every page marker, so no section is dropped', async () => {
    const { html } = await exportFixture();

    // The markers exist in the fixture precisely so drift is visible here.
    for (const marker of ['Marker ONE', 'Marker TWO', 'Marker THREE']) {
      expect(html).toContain(marker);
    }
    // The closing line is the tell for a truncated body.
    expect(html).toContain('End of fixture');
  });

  it('embeds the sibling image rather than linking to it', async () => {
    const { html, report } = await exportFixture();

    expect(report.imagesEmbedded).toBe(1);
    // A linked image would open broken on a machine without that folder.
    expect(html).toContain('data:image/png;base64,');
    expect(html).not.toMatch(/src="[^"]*sibling-image\.png"/);
  });

  it('renders math and embeds the valid diagram', async () => {
    const { html, report } = await exportFixture();

    expect(report.mathRendered).toBe(2);
    expect(html).toContain('katex');
    expect(report.diagramsRendered).toBe(1);
    expect(html).toContain('data-diagram="stub"');
  });

  it('degrades the invalid diagram to source plus a note, not silence', async () => {
    const { html, report } = await exportFixture();

    // The fixture contains one bad diagram on purpose; it must be visible in the
    // artifact as source, because a silently dropped block loses the author's
    // text.
    expect(report.diagramsFailed).toBe(1);
    expect(html).toContain('not valid mermaid');
  });

  it('keeps formatting: table, task list, quote and code', async () => {
    const { html } = await exportFixture();

    expect(html).toContain('<table>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('<blockquote>');
    expect(html).toMatch(/<code[^>]*class="[^"]*language-js/);
  });

  it('describes what it did, so the size is explicable', async () => {
    const { report } = await exportFixture();
    const summary = formatReport(report);

    expect(summary).toContain('image');
    expect(summary).toContain('diagram');
  });
});
