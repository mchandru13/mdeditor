/**
 * Browser smoke test for the real application UI.
 *
 * Runs the built (or dev) frontend in Edge — the same Chromium engine WebView2
 * uses — loads a document through the clipboard and asserts that the preview,
 * editor, search, mode switching and debounced updates actually work.
 *
 * Usage: node scripts/browser-check.mjs [url]
 */

import { chromium } from 'playwright-core';

const URL = process.argv[2] ?? 'http://localhost:1420';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const SAMPLE = `# Rendering check

A paragraph with **bold**, *italic* and \`inline code\`.

> a quoted paragraph, so the print stylesheet's page-break rule for blockquotes
> has something to apply to.

## Table

| A | B |
| - | - |
| 1 | 2 |

- [x] task done
- [ ] task pending

\`\`\`js
const x = 1;
\`\`\`

Inline math $a^2+b^2=c^2$ and a diagram:

\`\`\`mermaid
graph TD;
  A-->B;
\`\`\`
`;

const checks = [];
function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext();
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });

const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(`${error.message} @ ${error.stack?.split('\n')[1] ?? ''}`));
page.on('console', (message) => {
  if (message.type() === 'error' && !message.text().includes('404')) {
    errors.push(message.text());
  }
});

await page.addInitScript((text) => {
  void window.navigator.clipboard.writeText(text);
}, SAMPLE);

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'From clipboard', exact: true }).click();

// ---- split mode: editor + preview ------------------------------------------
// The mode is set explicitly rather than assumed: the app's first-run default is
// Read Mode, so a check that relied on starting in Split broke as soon as that
// default changed. A saved session would decide it too.
await page.keyboard.press('Control+3');
await page.waitForSelector('.markdown-body h1', { timeout: 15000 });
await page.waitForSelector('.cm-content', { timeout: 15000 });

const h1 = await page.locator('.markdown-body h1').first().innerText();
check('heading renders', h1.includes('Rendering check'), h1);
check('table renders', (await page.locator('.markdown-body table').count()) === 1);
check('syntax highlighting applies', (await page.locator('.markdown-body .hljs-keyword').count()) > 0);
check('task list checkbox renders', (await page.locator('.markdown-body input[type=checkbox]').count()) === 2);
check(
  'code copy button renders',
  (await page.getByRole('button', { name: 'Copy', exact: true }).count()) === 1,
);

await page.waitForSelector('.katex', { timeout: 15000 });
check('KaTeX renders', (await page.locator('.katex').count()) > 0);

await page.waitForSelector('.mermaid-svg svg', { timeout: 20000 });
check('Mermaid renders SVG', (await page.locator('.mermaid-svg svg').count()) > 0);

const viewerBox = await page.locator('.viewer').boundingBox();
check('preview has non-zero height', (viewerBox?.height ?? 0) > 200, JSON.stringify(viewerBox));

// ---- live editing updates the preview (debounce) ----------------------------
await page.locator('.cm-content').click();
await page.keyboard.press('Control+End');
await page.keyboard.type('\n\n## Typed live\n\nfresh paragraph\n');

await page.waitForFunction(
  () => document.querySelector('.markdown-body')?.textContent?.includes('Typed live') ?? false,
  undefined,
  { timeout: 8000 },
);
check('preview updates after typing', true);

// ---- mode switching ---------------------------------------------------------
await page.keyboard.press('Control+1');
await page.waitForSelector('.markdown-body h1', { timeout: 8000 });
await page.waitForSelector('.cm-editor', { state: 'detached', timeout: 8000 });
check('read mode hides the editor', (await page.locator('.cm-editor').count()) === 0);
check('read mode keeps the document', (await page.locator('.markdown-body h1').count()) > 0);

await page.keyboard.press('Control+2');
await page.waitForSelector('.cm-editor', { timeout: 8000 });
check('edit mode hides the preview', (await page.locator('.markdown-body').count()) === 0);
const editorText = await page.locator('.cm-content').innerText();
check('edit mode keeps typed text', editorText.includes('Typed live'));

// ---- search -----------------------------------------------------------------
await page.keyboard.press('Control+3');
await page.waitForSelector('.markdown-body', { timeout: 8000 });
await page.keyboard.press('Control+f');
await page.locator('input[aria-label="Search text"]').fill('diagram');
// Match counting is asynchronous: the status reads "No matches" until the first
// result arrives, so poll for the count instead of reading a transient state.
await page
  .waitForFunction(
    () => /\d+ of \d+/.test(document.querySelector('#search-status')?.textContent ?? ''),
    undefined,
    { timeout: 8000 },
  )
  .catch(() => undefined);
const status = await page.locator('#search-status').innerText();
check('search reports a match count', /\d+ of \d+/.test(status), status);

// ---- TOC --------------------------------------------------------------------
const tocLinks = await page.locator('.toc-link').count();
check('table of contents lists headings', tocLinks >= 3, String(tocLinks));

// ---- replace (Ctrl+H) -------------------------------------------------------
await page.keyboard.press('Control+h');
await page.locator('input[aria-label="Search text"]').fill('diagram');
await page.locator('input[aria-label="Replace with"]').fill('chart');
await page.getByRole('button', { name: 'Replace all' }).click();

await page.waitForFunction(
  () => document.querySelector('.cm-content')?.textContent?.includes('chart:') ?? false,
  undefined,
  { timeout: 8000 },
);
check('replace all edits the source', true);

await page.keyboard.press('Escape');
await page.waitForSelector('.searchbar', { state: 'detached', timeout: 5000 }).catch(() => undefined);

const bodyText = await page.locator('.markdown-body').innerText();
check('content survived every transition', bodyText.includes('Rendering check') && bodyText.includes('Typed live'));

// ---- document zoom -----------------------------------------------------
// Ctrl+= and Ctrl+- scale the rendered article, not the application: `zoom`
// multiplies layout, so the computed font-size stays 15px. Measure heights, and
// leave the editor in the comparison as the control.
//
// The sheet animates its width and padding (`transition: width 120ms, padding
// 120ms` in viewer.css), and a width change re-wraps the text, so the height is
// still moving for ~80ms after a keypress. Measuring straight away read a
// mid-transition value: Ctrl+0 reported 961px against a 912px baseline when the
// settled value was exactly 912px. Measured independently: with transitions
// disabled the height is stable from the first sample.
//
// Waiting for the height to stop changing beats waiting a fixed 120ms — it costs
// nothing when the sheet is already settled (reduced motion, for instance) and
// still holds if the transition is ever retimed. It requires several consecutive
// identical frames rather than one: mid-animation the height can plateau for a
// frame or two, and a single match returned 936px against a 912px baseline.
const settleArticle = () =>
  page.evaluate(async () => {
    const article = document.querySelector('.markdown-body');
    if (!article) return;
    const height = () => Math.round(article.getBoundingClientRect().height);
    const STABLE_FRAMES = 5;
    let previous = height();
    let stable = 0;
    for (let frame = 0; frame < 90; frame += 1) {
      await new Promise((done) => requestAnimationFrame(done));
      const current = height();
      stable = current === previous ? stable + 1 : 0;
      previous = current;
      if (stable >= STABLE_FRAMES) return;
    }
  });

const measureArticle = async () => {
  await settleArticle();
  return page.evaluate(() => {
    const article = document.querySelector('.markdown-body');
    // Rects, not computed font sizes: a computed font-size is unchanged by CSS
    // zoom, transform: scale and whole-webview zoom alike, so it cannot tell the
    // document zoom from an application-wide one.
    const size = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return 'absent';
      const rect = element.getBoundingClientRect();
      return `${Math.round(rect.width)}x${Math.round(rect.height)}`;
    };
    return {
      zoom: article.style.zoom,
      height: Math.round(article.getBoundingClientRect().height),
      editorSize: size('.cm-content'),
      headerHeight: size('.app-header'),
      label: document.querySelector('.zoom-value')?.textContent ?? 'absent',
    };
  });
};

const zoomBase = await measureArticle();
check(
  'zoom starts at actual size',
  zoomBase.zoom === '1' && zoomBase.label === '100%',
  JSON.stringify(zoomBase),
);

await page.keyboard.press('Control+Equal');
await page.keyboard.press('Control+Equal');
const zoomedIn = await measureArticle();
check(
  'Ctrl+= enlarges the rendered page',
  zoomedIn.zoom === '1.25' && zoomedIn.height > zoomBase.height && zoomedIn.label === '125%',
  JSON.stringify(zoomedIn),
);
check(
  'zoom leaves the editor and the chrome alone',
  zoomedIn.editorSize === zoomBase.editorSize && zoomedIn.headerHeight === zoomBase.headerHeight,
  `editor ${zoomBase.editorSize} -> ${zoomedIn.editorSize}, header ${zoomBase.headerHeight} -> ${zoomedIn.headerHeight}`,
);

await page.keyboard.press('Control+0');
const zoomReset = await measureArticle();
check(
  'Ctrl+0 restores actual size exactly',
  zoomReset.zoom === '1' && Math.abs(zoomReset.height - zoomBase.height) <= 1,
  `${zoomBase.height}px -> ${zoomReset.height}px`,
);

// ---- print ignores the reading zoom -------------------------------------
// Print styles change the same article (11pt, no max-width), so the two print
// samples are compared with each other, never with the screen baseline.
const printArticle = async () => {
  // Give the article time to reflow after switching media. `settleArticle` watches
  // the screen layout and would return immediately once that is stable, which is
  // not what is being waited for here. The reflow produced an intermittent ~20px
  // difference between the 100% and 200% samples — nothing to do with the zoom
  // override this check exists to verify.
  await page.emulateMedia({ media: 'print' });
  try {
    await page.waitForTimeout(250);
    return await page.evaluate(() => {
      const article = document.querySelector('.markdown-body');
      return {
        zoom: getComputedStyle(article).zoom,
        height: Math.round(article.getBoundingClientRect().height),
      };
    });
  } finally {
    await page.emulateMedia({ media: null });
  }
};

const printAtActual = await printArticle();
for (let step = 0; step < 5; step += 1) await page.keyboard.press('Control+Equal');
// The screen level must really be 200% first, or both samples would be at 100%
// and this check would pass with the print override removed.
const zoomedForPrint = await measureArticle();
const printAtDouble = await printArticle();
check(
  'print ignores the reading zoom',
  zoomedForPrint.zoom === '2' &&
    printAtDouble.zoom === '1' &&
    Math.abs(printAtDouble.height - printAtActual.height) <= 1,
  `screen ${zoomedForPrint.zoom}, 100%: ${printAtActual.height}px, 200%: ${printAtDouble.height}px, print computed ${printAtDouble.zoom}`,
);
await page.keyboard.press('Control+0');

// ---- print output -------------------------------------------------------
// The File menu advertises "Print / Export PDF", and the dialog prints whatever
// the page looks like under print media. Verify that here, since the dialog
// itself is a native modal that cannot be driven.
//
// Read `innerText` as well as computed styles: display checks alone let a
// stylesheet that hides the *document* pass, and they miss a regression that
// leaves the source editor visible (which happened: `.pane` further down the
// file beat `.pane-editor` at equal specificity, so printing from Split Mode
// included the editor gutter and raw Markdown).
await page.emulateMedia({ media: 'screen' });
const onScreen = await page.evaluate(() => {
  const style = (selector) => {
    const element = document.querySelector(selector);
    return element ? getComputedStyle(element) : null;
  };
  return {
    header: style('.app-header')?.display ?? 'absent',
    blockRule: style('.markdown-body blockquote')?.breakInside ?? 'absent',
  };
});

try {
  await page.emulateMedia({ media: 'print' });
  const print = await page.evaluate(() => {
    const display = (selector) => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).display : 'absent';
    };
    const body = document.querySelector('.markdown-body');
    const rect = body?.getBoundingClientRect();
    return {
      displays: {
        '.app-header': display('.app-header'),
        '.tabbar': display('.tabbar'),
        '.statusbar': display('.statusbar'),
        '.pane-editor': display('.pane-editor'),
      },
      // Read-mode/Split-mode chrome is conditional, so assert what is present.
      bodyTop: rect ? Math.round(rect.top) : null,
      bodyHeight: rect ? Math.round(rect.height) : null,
      colour: body ? getComputedStyle(body).color : 'absent',
      text: document.body.innerText ?? '',
      pageBreak: document.querySelector('.markdown-body blockquote')
        ? getComputedStyle(document.querySelector('.markdown-body blockquote')).breakInside
        : 'absent',
    };
  });

  check(
    'print media is actually applied',
    onScreen.header !== 'none' && print.displays['.app-header'] === 'none',
    `screen=${onScreen.header} print=${print.displays['.app-header']}`,
  );
  check(
    'print hides every piece of chrome',
    Object.entries(print.displays)
      .filter(([selector]) => selector !== '.pane-editor')
      .every(([, value]) => value === 'none') && print.displays['.pane-editor'] === 'none',
    JSON.stringify(print.displays),
  );
  check(
    'print shows the document, at the top of the page',
    print.bodyHeight !== null && print.bodyHeight > 0 && print.bodyTop === 0,
    `top=${print.bodyTop} height=${print.bodyHeight}`,
  );
  // The rendered document, not its source: no gutter numbers, no Markdown
  // syntax. This is the assertion that catches the editor leaking into print.
  check(
    'print contains rendered text, not source',
    print.text.includes('Rendering check') && !/\*\*bold\*\*/.test(print.text) && !/\|\s*A\s*\|/.test(print.text),
    JSON.stringify(print.text.slice(0, 80)),
  );
  check(
    'print applies the light colour scheme',
    print.colour === 'rgb(0, 0, 0)',
    print.colour,
  );
  check(
    'print keeps blocks from splitting across pages',
    print.pageBreak === 'avoid' && onScreen.blockRule === 'auto',
    `print=${print.pageBreak} screen=${onScreen.blockRule}`,
  );
} finally {
  await page.emulateMedia({ media: null });
}

// ---- minimum window width ----------------------------------------------
// The zoom stepper lives in the status bar so it has room at every supported
// width: check it is inside the viewport and the bar does not overflow.
await page.setViewportSize({ width: 1024, height: 700 });
const narrow = await page.evaluate(() => {
  const bar = document.querySelector('.statusbar');
  const group = document.querySelector('.zoom-group');
  return {
    barScroll: bar.scrollWidth,
    barClient: bar.clientWidth,
    zoomRight: Math.round(group.getBoundingClientRect().right),
    viewport: window.innerWidth,
  };
});
check(
  'zoom controls fit at the 1024px minimum width',
  narrow.barScroll <= narrow.barClient && narrow.zoomRight <= narrow.viewport,
  JSON.stringify(narrow),
);

// ---- header at narrow widths (ROADMAP 1.4) --------------------------------
// Before this fix the header's content needed 1208px at a 1024px viewport, so
// Sync scroll and the theme selector sat off-screen behind a horizontal scroll.
// jsdom cannot lay out, so this is the only place the bug can actually be caught.
const headerAt = (width) =>
  page.evaluate((w) => {
    const header = document.querySelector('.app-header');
    const toolbar = document.querySelector('.toolbar');
    const headerBox = header.getBoundingClientRect();
    const controls = [...header.querySelectorAll('button, select')]
      .map((el) => ({
        label: (el.getAttribute('aria-label') || el.textContent || '').trim(),
        right: Math.round(el.getBoundingClientRect().right),
        // Measured against the header's own box, not the window: a control that
        // spills past the header's bottom edge is clipped by its border.
        escapesHeader: el.getBoundingClientRect().bottom > headerBox.bottom + 1,
      }))
      .filter((c) => c.label);
    return {
      width: w,
      headerOverflow: header.scrollWidth - header.clientWidth,
      toolbarOverflow: toolbar.scrollWidth - toolbar.clientWidth,
      headerHeight: header.clientHeight,
      escaped: controls.filter((c) => c.escapesHeader).map((c) => c.label),
      furthestRight: Math.max(...controls.map((c) => c.right)),
      viewport: window.innerWidth,
      controlCount: controls.length,
    };
  }, width);

await page.setViewportSize({ width: 1024, height: 700 });
await page.waitForTimeout(300);
const h1024 = await headerAt(1024);
check(
  'header does not overflow at the 1024px minimum width',
  h1024.headerOverflow <= 0 && h1024.toolbarOverflow <= 0,
  `header +${h1024.headerOverflow}px, toolbar +${h1024.toolbarOverflow}px`,
);
check(
  'every header control is inside the viewport at 1024px',
  h1024.furthestRight <= h1024.viewport,
  `furthest right ${h1024.furthestRight} of ${h1024.viewport}`,
);
check(
  'the header actually wraps at 1024px rather than shrinking',
  h1024.headerHeight >= 50,
  `${h1024.headerHeight}px tall`,
);
check(
  'no control escapes the header box at 1024px',
  h1024.escaped.length === 0,
  h1024.escaped.length ? h1024.escaped.join(', ') : 'all inside',
);

await page.setViewportSize({ width: 1280, height: 700 });
await page.waitForTimeout(300);
const h1280 = await headerAt(1280);
check(
  'the header stays a single row at 1280px',
  h1280.headerHeight <= 40 && h1280.headerOverflow <= 0,
  `${h1280.headerHeight}px tall, +${h1280.headerOverflow}px overflow`,
);
check(
  'no control is lost at either width',
  h1024.controlCount === h1280.controlCount && h1024.controlCount > 10,
  `${h1024.controlCount} at 1024, ${h1280.controlCount} at 1280`,
);

// Restore the default window so the tab checks below run at a normal size.
await page.setViewportSize({ width: 1280, height: 720 });
await page.waitForTimeout(200);

check('no page errors', errors.length === 0, errors.join(' | '));

// ---- reordering tabs by keyboard -------------------------------------------
// jsdom models focus but not layout, so this is the only place that proves the
// moved tab really lands in its new position with focus still on it. Opened last
// so it cannot disturb the assertions above.
async function tabTitles() {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="tab"]')].map((tab) =>
      (tab.textContent ?? '').replace('×', '').trim(),
    ),
  );
}

// One more document, so there are two tabs to reorder. The toolbar button is
// labelled "New" ("New document" is the empty-state button, not this one).
await page.getByRole('button', { name: 'New', exact: true }).click();
await page.waitForTimeout(400);
const beforeMove = await tabTitles();

await page.locator('[role="tab"]').first().click();
await page.locator('[role="tab"]').first().focus();
await page.keyboard.press('Alt+Shift+ArrowRight');
await page.waitForTimeout(300);
const afterMove = await tabTitles();

check(
  'Alt+Shift+ArrowRight reorders the tab strip',
  beforeMove.length >= 2 &&
    afterMove[0] === beforeMove[1] &&
    afterMove[1] === beforeMove[0] &&
    afterMove.length === beforeMove.length,
  `${JSON.stringify(beforeMove)} -> ${JSON.stringify(afterMove)}`,
);

const movedFocus = await page.evaluate(() => {
  const active = document.activeElement;
  return {
    isTab: active?.getAttribute('role') === 'tab',
    selected: active?.getAttribute('aria-selected'),
    text: (active?.textContent ?? '').replace('×', '').trim(),
  };
});
check(
  'focus stays on the moved tab',
  movedFocus.isTab && movedFocus.selected === 'true' && movedFocus.text === afterMove[1],
  JSON.stringify(movedFocus),
);

// Put the order back so a repeat run starts from the same state.
await page.keyboard.press('Alt+Shift+ArrowLeft');
await page.waitForTimeout(300);
check(
  'Alt+Shift+ArrowLeft restores the original order',
  JSON.stringify(await tabTitles()) === JSON.stringify(beforeMove),
  JSON.stringify(await tabTitles()),
);

// ---- caret readout ---------------------------------------------------------
// The status bar reports the caret where a caret exists, and nowhere else. The
// readout lives in a store outside React state so that moving the caret does not
// re-render the panes; this is the only check that it reaches the screen.
await page.keyboard.press('Control+2');
await page.waitForSelector('.cm-content', { timeout: 8000 });
await page.locator('.cm-content').click();
await page.keyboard.press('Control+Home');
await page.waitForSelector('.statusbar-caret', { timeout: 5000 });
const caretStart = await page.locator('.statusbar-caret').innerText();
check(
  'the status bar reports the caret while editing',
  /^Ln 1, Col 1$/.test(caretStart),
  caretStart,
);

// Wait for the readout to change rather than sleeping: a fixed delay here would
// be the same guessed-duration flake the print check already had removed.
await page.keyboard.press('End');
await page
  .locator('.statusbar-caret', { hasText: /^Ln 1, Col ([2-9]|\d{2,})$/ })
  .waitFor({ timeout: 5000 });
const caretEnd = await page.locator('.statusbar-caret').innerText();
check(
  'the readout follows the caret',
  /^Ln 1, Col ([2-9]|\d{2,})$/.test(caretEnd) && caretEnd !== caretStart,
  `${caretStart} -> ${caretEnd}`,
);

await page.keyboard.press('Control+1');
await page.waitForSelector('.statusbar-caret', { state: 'detached', timeout: 8000 });
check('the caret readout is absent in Read Mode', true);

// Width: the readout must not starve the document path, the only item that can
// shrink. This has to run against a *file-backed* document, because a pasted one
// has no `.statusbar-path` at all and the assertion would pass vacuously — the
// bug it exists to catch (1.1.2) is precisely the path being pushed off the bar.
await page.keyboard.press('Control+2');
await page.waitForSelector('.cm-content', { timeout: 8000 });

// Give the fake platform a real document with a long path, then drag it in.
const LONG_PATH = `C:\\Users\\example\\projects\\a-rather-long-folder-name\\${'nested\\'.repeat(6)}document-with-a-long-name.md`;
await page.evaluate((path) => {
  const platform = window.__fakePlatform;
  platform.files.set(path, '# Long path\n\nbody\n');
  platform.dragDrop([path]);
}, LONG_PATH);
await page.waitForSelector('.statusbar-path', { timeout: 8000 });

// Put the caret at the *widest* readout the store will accept: a long line with
// a long selection. A `Ln 1, Col 1` sample would let this check pass while the
// real worst case overflowed, which is the failure it exists to catch.
//
// The selection is made with Ctrl+A rather than a DOM Range: CodeMirror keeps
// its own selection state, and a Range over its content nodes does not reach it,
// so the readout stayed "Ln 4, Col 1". That passed locally and failed on CI,
// which is exactly why the precondition below asserts the selection exists
// before the width measurements draw a conclusion from it.
await page.locator('.cm-content').click();
await page.keyboard.press('Control+a');
await page.waitForSelector('.statusbar-caret', { timeout: 8000 });
await page.waitForFunction(
  () => document.querySelector('.statusbar-caret')?.textContent?.includes('selected') ?? false,
  undefined,
  { timeout: 8000 },
);

await page.setViewportSize({ width: 1024, height: 700 });
const bar = await page.evaluate(() => {
  const statusbar = document.querySelector('.statusbar');
  const path = document.querySelector('.statusbar-path');
  const caret = document.querySelector('.statusbar-caret');
  const zoom = document.querySelector('.zoom-group');
  return {
    scrollWidth: statusbar.scrollWidth,
    clientWidth: statusbar.clientWidth,
    pathWidth: path ? Math.round(path.getBoundingClientRect().width) : null,
    caretWidth: caret ? Math.round(caret.getBoundingClientRect().width) : null,
    caretText: caret ? caret.textContent : null,
    zoomRight: zoom ? Math.round(zoom.getBoundingClientRect().right) : null,
    viewport: window.innerWidth,
  };
});
check(
  'the width check actually exercised a document path',
  bar.pathWidth !== null,
  JSON.stringify(bar),
);
check(
  'the width check used a readout with a selection in it',
  typeof bar.caretText === 'string' && bar.caretText.includes('selected'),
  JSON.stringify(bar),
);
// The bar is `overflow: hidden`, so an over-wide row does not scroll: it shrinks
// the only shrinkable item, the path, and then pushes the zoom controls out.
// Measured with no cap and the true-maximum readout, the path reaches 0 and the
// controls sit at x=1035 of a 1024 viewport — the 1.1.2 defect exactly.
//
// This check proves a real file-backed document survives a real selection
// readout. It cannot prove the cap holds at the true maximum: producing a
// >32-character readout needs line/column/selection counts that only a ~10 MB
// document reaches, which this harness does not load. That case is pinned by
// `tests/unit/caret.test.ts` ("caps a very large readout"), which asserts the
// formatted length against CARET_TEXT_LIMIT for exactly those values. Do not
// read this check as covering it.
check(
  'the status bar fits with the caret readout present',
  bar.scrollWidth <= bar.clientWidth && (bar.zoomRight ?? 0) <= bar.viewport,
  JSON.stringify(bar),
);
check(
  'the readout does not collapse the document path',
  bar.pathWidth !== null && bar.pathWidth > 0,
  JSON.stringify(bar),
);

// ---- the outline follows the reader (README "Table of contents") ----------
// The sidebar shows roughly 20 headings, so on a long document the active link
// used to scroll below the fold and the highlight was lost. It has to move the
// sidebar *and* leave the page where the reader put it — the 1.1.4 bug was
// `scrollIntoView` dragging the whole workspace.
const LONG_DOC = [
  '# Outline follow',
  '',
  ...Array.from({ length: 40 }, (_, i) => `## Section ${i}\n\nBody for section ${i}.\n`),
].join('\n');

await page.evaluate((text) => {
  const platform = window.__fakePlatform;
  const path = 'C:\\Users\\example\\outline-follow.md';
  platform.files.set(path, text);
  platform.dragDrop([path]);
}, LONG_DOC);

// Read Mode is what shows the outline; wait for that document, not just the
// element, because the drag loads its contents asynchronously.
await page.keyboard.press('Control+1');
await page.waitForFunction(
  () => document.querySelectorAll('.toc-link').length >= 40,
  undefined,
  { timeout: 15000 },
);

await page.evaluate(() => {
  // Index 0 is the H1, so [38] is the 39th heading; it is far enough down that
  // the outline has to scroll to reach it.
  document.querySelectorAll('.toc-link')[38]?.click();
});

// Wait for the sidebar to have scrolled and the active link to be visible in it.
// Do NOT wait for a specific heading to become active: scroll-spy marks the
// topmost heading in view, which after a jump is above the one clicked, so an
// equality wait would hang on a working feature.
await page.waitForFunction(
  () => {
    const sidebar = document.querySelector('.sidebar');
    const active = document.querySelector('.toc-link.active');
    if (!sidebar || !active) return false;
    const box = active.getBoundingClientRect();
    const view = sidebar.getBoundingClientRect();
    return (
      sidebar.scrollTop > 0 && box.top >= view.top - 1 && box.bottom <= view.bottom + 1
    );
  },
  undefined,
  { timeout: 10000 },
);

const followed = await page.evaluate(() => {
  const sidebar = document.querySelector('.sidebar');
  const active = document.querySelector('.toc-link.active');
  const workspace = document.querySelector('.workspace');
  const box = active.getBoundingClientRect();
  const view = sidebar.getBoundingClientRect();
  return {
    activeText: active.textContent,
    sidebarScrollTop: sidebar.scrollTop,
    activeVisible: box.top >= view.top - 1 && box.bottom <= view.bottom + 1,
    workspaceScrollTop: workspace.scrollTop,
    // The precondition: this only proves anything if the list really overflowed.
    sidebarOverflows: sidebar.scrollHeight > sidebar.clientHeight,
  };
});
check(
  'the outline is long enough to overflow its sidebar',
  followed.sidebarOverflows,
  JSON.stringify(followed),
);
check(
  'the outline scrolls to keep the active heading visible',
  followed.activeVisible && followed.sidebarScrollTop > 0,
  JSON.stringify(followed),
);
check(
  'scrolling the outline leaves the workspace still',
  followed.workspaceScrollTop === 0,
  JSON.stringify(followed),
);

await browser.close();

const failed = checks.filter((entry) => !entry.ok);
for (const entry of checks) {
  console.log(`${entry.ok ? 'PASS' : 'FAIL'}  ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
