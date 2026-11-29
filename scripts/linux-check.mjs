/**
 * Linux equivalent of the packaged checks (`check:app`, `check:e2e`,
 * `check:security`), as far as one can exist.
 *
 * Those three connect over CDP, which Linux cannot do: CDP is a Chromium
 * protocol and Linux runs WebKitGTK. Tauri's supported route there is WebDriver
 * — `tauri-driver` in front of `WebKitWebDriver` — so this drives the same
 * packaged binary through that instead of trying to reuse the CDP scripts.
 *
 * It is deliberately a smoke check, not a port of the three scripts: it asserts
 * what the packaging and the Linux asset-origin fix actually change, and leaves
 * the deep behavioural coverage to the Windows suite.
 *
 * Requirements:
 *   - `tauri-driver` (cargo install tauri-driver --locked)
 *   - `WebKitWebDriver` on PATH (`webkit2gtk-driver` on Debian/Ubuntu)
 *   - a display; use `xvfb-run -a` on a headless machine
 *
 * Usage: node scripts/linux-check.mjs [document.md]
 */

import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXE = resolve(process.env.MDEDITOR_EXE ?? 'src-tauri/target/release/mdeditor');
const DRIVER_PORT = Number(process.env.TAURI_DRIVER_PORT ?? 4444);
const BASE = `http://127.0.0.1:${DRIVER_PORT}`;
/** A 1×1 PNG: any non-zero decoded width proves the asset protocol served it. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * The document is written next to its image on purpose: a relative image is
 * exactly what the Linux asset origin broke, and a remote one would be blocked
 * by design and prove nothing.
 */
function writeFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'mdeditor-linux-'));
  writeFileSync(join(dir, 'pixel.png'), PNG);
  const doc = join(dir, 'linux-check.md');
  writeFileSync(
    doc,
    [
      '# Linux packaging check',
      '',
      'A paragraph so the preview has body content to assert on.',
      '',
      '![a local image](pixel.png)',
      '',
      '## Second heading',
      '',
      '- a list item',
      '',
    ].join('\n'),
  );
  return doc;
}

/**
 * The WebDriver wire format is untyped JSON by definition, so the one place that
 * parses it is also the one place that asserts a shape. Keeping the assertion
 * here means the rest of the file never has to handle `any`.
 *
 * @param {string} method
 * @param {string} path
 * @param {unknown} [body]
 * @returns {Promise<Record<string, any> | null>}
 */
async function wd(method, path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  /** @type {Record<string, any> | null} */
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`${method} ${path} returned non-JSON: ${text.slice(0, 200)}`);
  }
  if (!response.ok) {
    throw new Error(`${method} ${path} → ${response.status}: ${text.slice(0, 300)}`);
  }
  return json;
}

/**
 * Runs `script` in the page and returns its value, unwrapping WebDriver's shape.
 *
 * @param {string} sessionId
 * @param {string} script
 * @param {unknown[]} [args]
 * @returns {Promise<unknown>}
 */
async function execute(sessionId, script, args = []) {
  const result = await wd('POST', `/session/${sessionId}/execute/sync`, { script, args });
  /** @type {unknown} */
  const value = result?.value ?? result;
  // WebDriver wraps a script error as a value with an `error` key rather than a
  // non-2xx status, so the presence of the key is the failure signal.
  if (value !== null && typeof value === 'object' && 'error' in value) {
    const message = 'message' in value ? String(value.message) : 'script error';
    throw new Error(message);
  }
  return value;
}

/**
 * @param {unknown} value
 * @returns {{ titles: string[], index: number }}
 */
function asTabInfo(value) {
  if (!value || typeof value !== 'object') return { titles: [], index: -1 };
  const source = /** @type {Record<string, unknown>} */ (value);
  // `||` here would be a bug: a tab found at index 0 is a real match, and 0 is
  // falsy. The fixture is usually the only tab, so index 0 is the common case.
  const index = typeof source.index === 'number' && source.index >= 0 ? source.index : -1;
  return {
    titles: Array.isArray(source.titles) ? source.titles.map((title) => String(title)) : [],
    index,
  };
}

/**
 * @param {unknown} value
 * @returns {{ hasApi: boolean, registrySize: number }}
 */
function asHighlightSupport(value) {
  if (!value || typeof value !== 'object') return { hasApi: false, registrySize: -1 };
  const source = /** @type {Record<string, unknown>} */ (value);
  return {
    hasApi: source.hasApi === true,
    registrySize: Number(source.registrySize ?? -1),
  };
}

/**
 * Stringifies a value that is expected to be a primitive, so an unexpected
 * object does not silently become "[object Object]".
 *
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function asText(value, fallback) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

/**
 * @param {unknown} value
 * @returns {{ marks: number, ranges: number, status: string }}
 */
function asSearchHighlight(value) {
  if (!value || typeof value !== 'object') return { marks: 0, ranges: 0, status: '' };
  const source = /** @type {Record<string, unknown>} */ (value);
  return {
    marks: Number(source.marks) || 0,
    ranges: Number(source.ranges) || 0,
    status: asText(source.status, ''),
  };
}

/**
 * @param {unknown} value
 * @returns {{ overflowY: string, scrolled: number, scrollHeight: number, clientHeight: number }}
 */
function asOverflow(value) {
  if (!value || typeof value !== 'object') {
    return { overflowY: 'absent', scrolled: -1, scrollHeight: 0, clientHeight: 0 };
  }
  const source = /** @type {Record<string, unknown>} */ (value);
  return {
    overflowY: asText(source.overflowY, 'absent'),
    scrolled: Number(source.scrolled) || 0,
    scrollHeight: Number(source.scrollHeight) || 0,
    clientHeight: Number(source.clientHeight) || 0,
  };
}

const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });

/** The preview state this check reads out of the page. */
const EMPTY_STATE = { paragraphs: 0, headings: 0, tabs: 0, images: [] };

/**
 * @param {any} value
 * @returns {{ paragraphs: number, headings: number, tabs: number,
 *   images: Array<{ src: string, width: number }> }}
 */
function asPreviewState(value) {
  if (!value || typeof value !== 'object') return EMPTY_STATE;
  return {
    paragraphs: Number(value.paragraphs) || 0,
    headings: Number(value.headings) || 0,
    tabs: Number(value.tabs) || 0,
    images: Array.isArray(value.images)
      ? value.images.map((image) => ({
          src: String(image?.src ?? ''),
          width: Number(image?.width) || 0,
        }))
      : [],
  };
}

/**
 * Where the app keeps `settings.json` (`app_data_dir`).
 *
 * The app restores the previous session on launch, which would otherwise put the
 * user's own tabs in front of the fixture and make this check read the wrong
 * document. Moving the file aside for the run is the same thing `check:security`
 * does, and it keeps the check from writing over a real session.
 */
function settingsPath() {
  const identifier = 'com.rea.mdeditor';
  if (process.platform === 'win32') return join(process.env.APPDATA ?? '', identifier, 'settings.json');
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', identifier, 'settings.json');
  }
  return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), identifier, 'settings.json');
}

let settingsBackup = null;
/**
 * True only when the move *succeeded*. It must not be set before the rename: if
 * the rename fails and this stays true, `restoreSettings` concludes the file did
 * not exist and deletes the real one. That is how a Windows `EPERM` from a locked
 * file — or any other rename failure — would destroy a user's saved session.
 */
let settingsMoved = false;
/** Whether a settings file existed when the run started. */
let settingsExistedBefore = false;

/** Hides the saved session so the fixture is the only document restored. */
function hideSettings() {
  const path = settingsPath();
  const backup = `${path}.linux-check-backup`;
  try {
    readFileSync(path);
    settingsExistedBefore = true;
  } catch {
    // No settings file, which is the clean case.
    settingsExistedBefore = false;
    settingsMoved = false;
    settingsBackup = null;
    return;
  }

  try {
    renameSync(path, backup);
    settingsMoved = true;
    settingsBackup = backup;
  } catch {
    // Could not move it. Leave the file alone and restore nothing, rather than
    // reporting it as absent and then deleting it.
    settingsMoved = false;
    settingsBackup = null;
  }
}

/** Puts the saved session back exactly as it was, including its absence. */
function restoreSettings() {
  const path = settingsPath();
  try {
    if (settingsMoved && settingsBackup) {
      renameSync(settingsBackup, path);
    } else if (!settingsExistedBefore) {
      // There was no file to begin with, so remove whatever this run created.
      // When a file did exist but could not be moved, nothing is deleted.
      rmSync(path, { force: true });
    }
  } catch {
    // Nothing to restore, or the file was already gone.
  }
}

let driver = null;
let sessionId = null;

/**
 * Ends any running copy first.
 *
 * `tauri-plugin-single-instance` makes a second launch hand its arguments to the
 * first and exit immediately, which closes the WebDriver session out from under
 * the check. `check:security` clears Windows with `taskkill` for the same
 * reason.
 */
function killRunningCopies() {
  const name = EXE.split(/[\\/]/).pop() ?? 'mdeditor';
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill.exe', ['/F', '/IM', `${name}.exe`], { stdio: 'ignore' });
    } else {
      // `-f` matches against the full command line and treats the pattern as a
      // regex, so a binary name containing `.` would over-match. Anchor it and
      // escape the metacharacters; `-x` alone is not enough because the command
      // line still carries the `--file` argument.
      const pattern = `(^|/)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`;
      execFileSync('pkill', ['-f', pattern], { stdio: 'ignore' });
    }
  } catch {
    // Nothing was running, which is the normal case.
  }
}

try {
  const doc = process.argv[2] ? resolve(process.argv[2]) : writeFixture();
  killRunningCopies();
  hideSettings();
  // The killed process releases its window asynchronously; give it a moment so
  // the new launch takes the single-instance lock instead of forwarding to a
  // dying one.
  await sleep(800);

  try {
    driver = spawn('tauri-driver', ['--port', String(DRIVER_PORT)], {
      // Detached on POSIX so the process is its own group leader; then killing
      // `-pid` takes WebKitWebDriver down with it instead of leaving it holding
      // the display.
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw new Error(`could not start tauri-driver: ${error.message}`);
  }

  let driverError = '';
  let driverFailedToStart = '';
  driver.stderr.on('data', (chunk) => {
    driverError += chunk.toString();
  });
  // A missing `tauri-driver` arrives as an 'error' event, not as a throw, and an
  // unhandled 'error' event terminates the process with a stack trace instead of
  // the actionable message below.
  driver.on('error', (error) => {
    driverFailedToStart = String(error.message ?? error);
  });

  // tauri-driver exits immediately when WebKitWebDriver is missing; surface that
  // as the actionable message it is rather than a bare connection timeout.
  let ready = false;
  for (let attempt = 0; attempt < 40 && !ready; attempt += 1) {
    if (driverFailedToStart) {
      throw new Error(
        `could not start tauri-driver: ${driverFailedToStart}\n` +
          'Install it with `cargo install tauri-driver --locked`.',
      );
    }
    if (driver.exitCode !== null) {
      throw new Error(
        `tauri-driver exited (${driver.exitCode}). ${driverError.trim() || 'No output.'}\n` +
          'Install WebKitWebDriver (webkit2gtk-driver) and retry under `xvfb-run -a` if headless.',
      );
    }
    try {
      await wd('GET', '/status');
      ready = true;
    } catch {
      await sleep(250);
    }
  }
  if (!ready) throw new Error('tauri-driver did not become reachable.');

  const session = await wd('POST', '/session', {
    capabilities: {
      alwaysMatch: {
        'tauri:options': { application: EXE, args: ['--file', doc] },
      },
    },
  });
  sessionId = session.value?.sessionId ?? session.sessionId;
  if (!sessionId) throw new Error(`session creation returned no id: ${JSON.stringify(session)}`);

  // The app restores the previous session, so the launched document is not
  // necessarily the active tab — and it is certainly not there immediately:
  // `--file` is handled after the window is up, so the first probe can see no
  // tabs at all. Poll for the tab instead of reading once.
  const wanted = doc.split(/[\\/]/).pop() ?? doc;
  let tabInfo = asTabInfo(null);
  for (let attempt = 0; attempt < 120; attempt += 1) {
    tabInfo = asTabInfo(
      await execute(
        sessionId,
        `const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
         const wanted = arguments[0];
         const index = tabs.findIndex((tab) => (tab.textContent || '').includes(wanted));
         if (index >= 0) tabs[index].click();
         return { titles: tabs.map((tab) => (tab.textContent || '').trim()), index };`,
        [wanted],
      ),
    );
    if (tabInfo.index >= 0) break;
    await sleep(500);
  }
  check(
    'the launched document has a tab',
    tabInfo.index >= 0,
    `wanted ${wanted}; tabs: ${tabInfo.titles.join(' | ') || 'none'}`,
  );

  // Poll until the preview is rendered *and* the fixture's image has decoded.
  // The fixed-attempt cut-off this used to have would report a broken image on
  // a slow machine; only the overall limit decides now, and it is generous.
  let state = EMPTY_STATE;
  let imagesLoaded = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    state = asPreviewState(
      await execute(
        sessionId,
        `const body = document.querySelector('.markdown-body');
         if (!body) return null;
         return {
           paragraphs: body.querySelectorAll('p').length,
           headings: body.querySelectorAll('h1, h2').length,
           tabs: document.querySelectorAll('[role="tab"]').length,
           images: Array.from(body.querySelectorAll('img')).map((image) => ({
             src: image.currentSrc || image.src,
             width: image.naturalWidth,
           })),
         };`,
      ),
    );
    // Stop as soon as the image has decoded. Waiting out the rest of the budget
    // after a successful load only slows the check down.
    if (state.images.length > 0 && state.images.every((image) => image.width > 0)) {
      imagesLoaded = true;
      break;
    }
    await sleep(500);
  }

  check('a document is open in a tab', state.tabs > 0, String(state.tabs));
  check('the preview rendered', state.paragraphs > 0, `${state.paragraphs} paragraphs`);
  check('headings rendered', state.headings >= 2, String(state.headings));

  // The point of this check. The asset origin was wrong for Linux, so the URL
  // named an origin WebKitGTK does not serve and the image silently stayed
  // broken. `src` being present is not enough; the decoded width is.
  const image = state.images[0];
  check(
    'the relative image was served by the asset protocol',
    imagesLoaded && Boolean(image) && image.width > 0,
    image ? `${image.src} → width ${image.width}` : 'no img element in the preview',
  );
  check(
    'the asset URL uses the Linux origin',
    Boolean(image?.src?.startsWith('asset://localhost/')),
    image?.src ?? 'no image',
  );

  // ---- WebKit-specific behaviour ------------------------------------------
  // Both of these are in ROADMAP §4a.6 as "needs a real WebKitGTK to check",
  // because each has a documented engine difference. This is that check.

  // 1. The search highlight uses the CSS Custom Highlight API, with a <mark>
  //    fallback. Which one runs here matters: if the API is missing the
  //    fallback mutates the DOM, and a bug there would be invisible.
  const highlightSupport = await execute(
    sessionId,
    `return {
       hasApi: typeof CSS !== 'undefined' && !!CSS.highlights,
       registrySize: (typeof CSS !== 'undefined' && CSS.highlights) ? CSS.highlights.size : -1,
     };`,
  );
  const support = asHighlightSupport(highlightSupport);
  check(
    'the CSS Custom Highlight API is available in this webview',
    support.hasApi,
    `hasApi=${support.hasApi} registrySize=${support.registrySize}`,
  );

  // Drive a real search and assert a highlight actually appears, by whichever
  // path the engine takes. The search bar has to be opened first (Ctrl+F) - an
  // earlier version of this check looked for the input without opening it, got
  // null and reported "no matches", which said nothing about the engine.
  //
  // WebDriver has no keyboard-press primitive here, so dispatch the same
  // keydown the shortcut handler listens for.
  await execute(
    sessionId,
    `document.dispatchEvent(new KeyboardEvent('keydown', {
       key: 'f', code: 'KeyF', ctrlKey: true, bubbles: true, cancelable: true,
     }));
     return true;`,
  );
  await sleep(400);
  const opened = await execute(
    sessionId,
    `return {
       bar: !!document.querySelector('.searchbar'),
       input: !!document.querySelector('input[aria-label="Search text"]'),
     };`,
  );
  check(
    'Ctrl+F opens the search bar',
    Boolean(opened && opened.input),
    JSON.stringify(opened),
  );

  // Set the value the way React sees it: the native setter plus an input event,
  // because assigning `.value` directly does not notify a controlled input.
  await execute(
    sessionId,
    `const input = document.querySelector('input[aria-label="Search text"]');
     if (!input) return false;
     input.focus();
     const setter = Object.getOwnPropertyDescriptor(
       window.HTMLInputElement.prototype, 'value').set;
     setter.call(input, 'Linux');
     input.dispatchEvent(new Event('input', { bubbles: true }));
     return true;`,
  );

  // Match counting is asynchronous; poll rather than reading a transient state.
  let hit = asSearchHighlight(null);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    hit = asSearchHighlight(
      await execute(
        sessionId,
        `const body = document.querySelector('.markdown-body');
         const marks = body ? body.querySelectorAll('mark.search-hit').length : 0;
         const ranges = (typeof CSS !== 'undefined' && CSS.highlights)
           ? ['mdeditor-search', 'mdeditor-search-active']
               .reduce((total, name) => {
                 const hl = CSS.highlights.get(name);
                 return total + (hl ? Array.from(hl).length : 0);
               }, 0)
           : 0;
         const status = document.querySelector('#search-status')?.textContent ?? '';
         return { marks, ranges, status };`,
      ),
    );
    if (hit.marks > 0 || hit.ranges > 0) break;
    await sleep(300);
  }
  check(
    'searching marks at least one match',
    hit.marks > 0 || hit.ranges > 0,
    `marks=${hit.marks} ranges=${hit.ranges} status="${hit.status}"`,
  );
  // The fallback path must not be silently taken when the API exists, or the
  // engine difference is being masked rather than tested.
  check(
    'the highlight path matches what the engine supports',
    support.hasApi ? hit.ranges > 0 : hit.marks > 0,
    `hasApi=${support.hasApi} marks=${hit.marks} ranges=${hit.ranges}`,
  );

  // 2. `.workspace` uses `overflow: hidden; overflow: clip`. The clip is what
  //    stops scrollIntoView dragging the layout; if this engine does not honour
  //    `clip` it falls back to `hidden`, which is still scrollable and would
  //    reintroduce the 1.1.4 bug on Linux.
  const overflow = await execute(
    sessionId,
    `const workspace = document.querySelector('.workspace');
     if (!workspace) return null;
     const computed = getComputedStyle(workspace);
     const before = workspace.scrollTop;
     workspace.scrollTop = 500;
     const scrolled = workspace.scrollTop;
     workspace.scrollTop = before;
     return {
       overflowX: computed.overflowX,
       overflowY: computed.overflowY,
       scrolled,
       scrollHeight: workspace.scrollHeight,
       clientHeight: workspace.clientHeight,
     };`,
  );
  const flow = asOverflow(overflow);
  check(
    'the workspace reports a non-scrollable overflow',
    flow.overflowY === 'clip',
    `overflowY=${flow.overflowY}`,
  );
  check(
    'the workspace cannot be scrolled programmatically',
    flow.scrolled === 0,
    `setting scrollTop=500 left it at ${flow.scrolled} (scrollHeight ${flow.scrollHeight}, clientHeight ${flow.clientHeight})`,
  );
} catch (error) {
  check('linux packaged check', false, String(error));
} finally {
  if (sessionId) {
    await wd('DELETE', `/session/${sessionId}`).catch(() => undefined);
  }
  if (driver && driver.exitCode === null) {
    // tauri-driver owns the WebKitWebDriver child; killing the group is the only
    // way to be sure neither survives the check.
    const pid = driver.pid;
    try {
      if (process.platform === 'win32' && pid !== undefined) {
        execFileSync('taskkill.exe', ['/F', '/T', '/PID', String(pid)]);
      } else if (pid !== undefined) {
        process.kill(-pid, 'SIGKILL');
      }
    } catch {
      driver.kill('SIGKILL');
    }
  }
  // The app writes settings on exit, so this has to happen after the session is
  // gone or the restore is immediately overwritten.
  killRunningCopies();
  restoreSettings();
}

for (const entry of checks) {
  console.log(`${entry.ok ? 'PASS' : 'FAIL'}  ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
const failed = checks.filter((entry) => !entry.ok).length;
console.log(`\n${checks.length - failed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
