/**
 * A small preorder tree walker, API-compatible with the subset of
 * `unist-util-visit` this app uses.
 *
 * Why this exists: `unist-util-visit-parents` calls
 * `Object.defineProperty(visit, 'name', ...)` on *every visited node*, purely so
 * stack traces read `node (paragraph<>)`. That single call dominates the
 * traversal: removing it measured 33-40% off the whole render pipeline at
 * 200 KB and 5 MB, with byte-identical output. Renaming a function has no
 * bearing on what the traversal computes, so the reference behaviour is
 * preserved by `tests/unit/treeWalk.test.ts` (which walks a rendered tree with
 * both implementations and compares the call sequences) rather than by the
 * source.
 *
 * Only the shapes used in `src/lib/` are supported: an optional `test` that is a
 * node type string or a predicate, and an enter visitor. Returning an `index`
 * from the visitor makes the parent resume at that index, which is what in-place
 * sibling removal needs. `exit` visitors, `reverse` and the `SKIP`/`EXIT`
 * sentinels are deliberately absent; nothing here uses them, and a silent
 * half-implementation would be worse than a type error.
 */

interface WalkNode {
  type: string;
  children?: WalkNode[];
  value?: string;
}

/** A node that can have children, i.e. a legitimate `parent` argument. */
type WalkParent = WalkNode & { children: WalkNode[] };

/** The node types a tree can contain, one level down — enough for hast/mdast. */
type ChildOf<N> = N extends { children?: (infer C)[] } ? Extract<C, WalkNode> : never;
type NodesOf<N> = N | ChildOf<N>;

export type WalkTest<N extends WalkNode> = string | ((node: N) => boolean);

export type WalkVisitor<N extends WalkNode, P extends WalkNode = WalkParent> = (
  node: N,
  index?: number,
  parent?: P,
) => void | number | undefined;

/**
 * Returns the next sibling offset when the visitor asked for one, otherwise
 * `undefined`. Mirrors `unist-util-visit`, where a visitor's numeric return is
 * threaded back up to the parent's loop.
 */
function walkNode<N extends WalkNode>(
  node: N,
  index: number | undefined,
  parent: WalkParent | undefined,
  test: WalkTest<never> | null,
  enter: WalkVisitor<N>,
): number | undefined {
  let next: number | undefined;

  const matches =
    test === null || (typeof test === 'string' ? node.type === test : test(node as never));

  if (matches) {
    const result = enter(node, index, parent);
    if (typeof result === 'number') next = result;
  }

  const children = node.children;
  if (Array.isArray(children)) {
    let offset = 0;
    while (offset > -1 && offset < children.length) {
      const childNext = walkNode(children[offset] as N, offset, node as WalkParent, test, enter);
      offset = typeof childNext === 'number' ? childNext : offset + 1;
    }
  }

  return next;
}

export function visit<N extends WalkNode>(
  tree: N,
  enter: WalkVisitor<NodesOf<N>>,
): void;
export function visit<N extends WalkNode, T extends WalkNode>(
  tree: N,
  test: WalkTest<T>,
  enter: WalkVisitor<T>,
): void;
export function visit<N extends WalkNode>(
  tree: N,
  testOrEnter: WalkTest<never> | WalkVisitor<NodesOf<N>>,
  maybeEnter?: WalkVisitor<never>,
): void {
  const hasTest = typeof maybeEnter === 'function';
  const test = hasTest ? (testOrEnter as WalkTest<never>) : null;
  const enter = (hasTest ? maybeEnter : testOrEnter) as WalkVisitor<NodesOf<N>>;

  walkNode(tree as NodesOf<N>, undefined, undefined, test, enter);
}
