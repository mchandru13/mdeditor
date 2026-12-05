import { describe, expect, it } from 'vitest';
import { visit as referenceVisit } from 'unist-util-visit';

import { visit } from '../../src/lib/treeWalk';

interface Node {
  type: string;
  children?: Node[];
  tagName?: string;
  value?: string;
}

function tree(): Node {
  return {
    type: 'root',
    children: [
      { type: 'element', tagName: 'h1', children: [{ type: 'text', value: 'Title' }] },
      {
        type: 'element',
        tagName: 'p',
        children: [
          { type: 'text', value: 'one ' },
          { type: 'element', tagName: 'em', children: [{ type: 'text', value: 'two' }] },
        ],
      },
    ],
  };
}

describe('visit', () => {
  it('walks every node in preorder, root first', () => {
    const seen: string[] = [];
    visit(tree(), (node: Node) => {
      seen.push(node.type === 'element' ? `${node.type}:${node.tagName}` : node.type);
    });
    expect(seen).toEqual(['root', 'element:h1', 'text', 'element:p', 'text', 'element:em', 'text']);
  });

  it('passes each node its index and its parent', () => {
    const found: string[] = [];
    visit(tree(), 'element', (node: Node, index?: number, parent?: Node) => {
      found.push(`${node.tagName}@${index}<${parent?.tagName ?? parent?.type}`);
    });
    expect(found).toEqual(['h1@0<root', 'p@1<root', 'em@1<p']);
  });

  it('reports the root with no parent', () => {
    let parentSeen: unknown = 'unset';
    visit(tree(), (node: Node, _index?: number, parent?: Node) => {
      if (node.type === 'root') parentSeen = parent;
    });
    expect(parentSeen).toBeUndefined();
  });

  it('visits only nodes matching a string test', () => {
    const tags: string[] = [];
    visit(tree(), 'element', (node: Node) => tags.push(node.tagName!));
    expect(tags).toEqual(['h1', 'p', 'em']);
  });

  it('visits only nodes matching a function test', () => {
    const values: string[] = [];
    visit(tree(), (node: Node) => node.type === 'text', (node: Node) => {
      values.push(node.value!);
    });
    expect(values).toEqual(['Title', 'one ', 'two']);
  });

  it('treats a numeric visitor return as a sibling resume index', () => {
    // The reference implementation interprets any number as "resume at this
    // index", so `push()` — which returns the new length — silently stops the
    // descent. Asserted because it is a trap for future visitors, not a feature.
    const values: string[] = [];
    visit(tree(), (node: Node) => node.type === 'text', (node: Node) => values.push(node.value!));
    expect(values).toEqual(['Title', 'one ']);
  });

  it('re-examines the same index when the visitor returns a number', () => {
    // Mirrors stripCommentBlocks: after splicing out a sibling, the node that
    // slid into that slot must still be examined.
    const root: Node = {
      type: 'root',
      children: [
        { type: 'element', tagName: 'drop' },
        { type: 'element', tagName: 'drop' },
        { type: 'element', tagName: 'keep' },
      ],
    };

    visit(root, 'element', (node: Node, index?: number, parent?: Node) => {
      if (node.tagName !== 'drop' || index === undefined || !parent) return;
      parent.children!.splice(index, 1);
      return index;
    });

    expect(root.children!.map((child) => child.tagName)).toEqual(['keep']);
  });

  it('does not revisit nodes a visitor replaced in place', () => {
    const root: Node = { type: 'root', children: [{ type: 'text', value: 'raw' }] };
    const seen: string[] = [];

    visit(root, 'text', (node: Node, index?: number, parent?: Node) => {
      seen.push(node.value!);
      if (parent && index !== undefined) parent.children![index] = { type: 'text', value: `${node.value!}!` };
    });

    expect(seen).toEqual(['raw']);
    expect(root.children![0]!.value).toBe('raw!');
  });

  it('matches unist-util-visit on a real rendered tree', async () => {
    const { renderMarkdown } = await import('../../src/lib/markdownPipeline');
    const output = renderMarkdown(
      [
        '# Heading',
        '',
        'Text with **bold**, `code`, a [link](https://example.com) and $x^2$.',
        '',
        '| a | b |',
        '| - | - |',
        '| 1 | 2 |',
        '',
        '- [x] done',
        '',
        '```js',
        'const x = 1;',
        '```',
        '',
        '> a quote',
      ].join('\n'),
      { base: { kind: 'none' }, assetOrigin: null, disableRichContent: false },
    );

    const collect = (walker: typeof visit, test?: string) => {
      const rows: string[] = [];
      const enter = (node: Node, index?: number, parent?: Node) => {
        rows.push(`${node.type}|${node.tagName ?? ''}|${index ?? ''}|${parent?.type ?? ''}`);
      };
      if (test) walker(output.hast as never, test, enter as never);
      else walker(output.hast as never, enter as never);
      return rows;
    };

    // `referenceVisit` has richer types; the call shapes we use are the same.
    const reference = referenceVisit as unknown as typeof visit;

    expect(collect(visit)).toEqual(collect(reference));
    expect(collect(visit, 'element')).toEqual(collect(reference, 'element'));
  });
});
