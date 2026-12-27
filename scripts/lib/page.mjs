/**
 * Shared by every script here that opens a browser.
 * Needs Node 20+, a Chrome / Chromium / Edge on this computer, and `npm i -D puppeteer-core` in the game's folder.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PLACES = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ],
  linux: [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
    '/usr/bin/microsoft-edge',
  ],
  win32: [
    `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ],
};
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

/** Path of a Chromium-family browser: $CHROME if set, else the usual places. Throws when there is none. */
export function findChrome() {
  const p = [process.env.CHROME, ...(PLACES[process.platform] || [])].find(p => p && existsSync(p));
  if (!p) throw new Error('No Chrome found. Set the CHROME environment variable to a Chrome, Chromium or Edge binary.');
  return p;
}

async function puppeteer() {
  for (const base of [process.cwd() + '/', new URL('.', import.meta.url)])
    try {
      return (await import(pathToFileURL(createRequire(base).resolve('puppeteer-core')).href)).default;
    } catch {
      /* try the next place */
    }
  throw new Error('puppeteer-core is missing. Run this in the game folder: npm i -D puppeteer-core');
}

/** How many browsers may run side by side here: `most` on a fast computer, one on a small one, where more of them only make each other wait. */
export const lanes = most => Math.max(1, Math.min(most, Math.floor(availableParallelism() / 2)));

/** Screens to test on. A phone here is only a phone-sized window on this computer: it finds layout bugs, never speed problems. */
export const SCREENS = {
  desktop: { width: 1280, height: 720, deviceScaleFactor: 1 },
  phone: { width: 852, height: 393, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true },
  small: { width: 568, height: 320, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true },
  'phone-upright': { width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { width: 1133, height: 744, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true },
};

/**
 * Opens an invisible browser. Returns { browser, page(), close() }.
 * page() gives a tab that cannot disturb the person at this computer (see tame below).
 * Sound is muted, but the rule "no sound before the first tap" stays on: switching it off hides the most common sound bug on the web.
 * close() never hangs, and leaves no browser behind that would go on using the graphics card.
 */
export async function open({ screen = 'desktop', width, height } = {}) {
  const view = { ...(SCREENS[screen] || SCREENS.desktop) };
  if (width) view.width = +width;
  if (height) view.height = +height;
  const browser = await (
    await puppeteer()
  ).launch({
    executablePath: findChrome(),
    headless: true,
    protocolTimeout: 300000,
    defaultViewport: view,
    args: [
      '--enable-unsafe-webgpu',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
      // Chrome refuses to run as root with its sandbox on, which is how most containers and build servers work
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      // On macOS every start leaves a copy of the whole browser in the temporary folder when it is not closed by hand: 7,000 after a week
      ...(process.platform === 'darwin' ? ['--disable-features=MacAppCodeSignClone'] : []),
      '--mute-audio',
      '--hide-scrollbars',
      '--no-first-run',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  const kill = () => {
    try {
      browser.process()?.kill('SIGKILL');
    } catch {
      /* already gone */
    }
  };
  process.once('exit', kill);
  return {
    browser,
    view,
    page: async () => tame(await browser.newPage()),
    close: async () => {
      await Promise.race([browser.close(), new Promise(r => setTimeout(r, 4000))]).catch(() => {});
      kill();
    },
  };
}

/**
 * Makes a tab harmless, before the game's own code runs:
 * - pointer lock is faked. On macOS even an invisible Chrome really moves the user's mouse pointer when a page locks it.
 * - real gamepads are hidden. Otherwise the buttons somebody presses in the game they are playing end up in your test.
 *   window.__pad(axes, buttons) plugs in a fake one: __pad([0, 0, 0, 0], { 0: 1 }) holds button 0, __pad(null) unplugs it.
 * - fingers get large negative numbers (pointerId, touch.identifier), as after every second start of the browser on an iPhone or iPad. Chrome
 *   itself always begins with small positive ones and hides this kind of mistake. FINGER=plus in the environment brings those back.
 * And two ways in, which exist only on a test page:
 *   window.__did   a list; the game writes a word into it next to each effect:   globalThis.__did?.push('jump')
 *   window.__test  an empty object; the game may put handles there:             if (globalThis.__test) __test.finish = () => game.win()
 * Errors, console errors and missing files are collected in page.trouble.
 */
export async function tame(page) {
  page.trouble = [];
  // The usual 30 seconds are not enough for a big game, or for a slow computer that has just started its browser
  page.setDefaultNavigationTimeout(120000);
  page.on('pageerror', e => page.trouble.push('error: ' + String(e.stack || e).slice(0, 600)));
  page.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.trouble.push('console: ' + m.text().slice(0, 400));
  });
  page.on('response', r => {
    if (r.status() >= 400 && !/favicon/.test(r.url())) page.trouble.push(r.status() + ' ' + r.url());
  });
  await page.evaluateOnNewDocument(() => {
    let held = null;
    const tell = () => queueMicrotask(() => document.dispatchEvent(new Event('pointerlockchange')));
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => held });
    Element.prototype.requestPointerLock = function () {
      held = this;
      tell();
      return Promise.resolve();
    };
    Document.prototype.exitPointerLock = function () {
      if (held) {
        held = null;
        tell();
      }
    };
    window.__did = [];
    window.__test = {};
    let pad = null;
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = (axes = [0, 0, 0, 0], on = {}) => {
      const was = pad;
      pad = axes && {
        id: 'Fake pad (STANDARD GAMEPAD)',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!on[i], touched: !!on[i], value: +(on[i] || 0) })),
      };
      if (!was !== !pad) {
        const e = new Event(pad ? 'gamepadconnected' : 'gamepaddisconnected');
        e.gamepad = pad || was;
        window.dispatchEvent(e);
      }
    };
  });
  if (process.env.FINGER !== 'plus') await page.evaluateOnNewDocument(negativeFingers);
  return page;
}

// Runs in the page, before the game
function negativeFingers() {
  const far = 1463423654,
    shift = (proto, key, wanted) => {
      const own = Object.getOwnPropertyDescriptor(proto, key).get;
      Object.defineProperty(proto, key, {
        configurable: true,
        enumerable: true,
        get() {
          const n = own.call(this);
          return wanted(this, n) ? n - far : n;
        },
      });
    };
  shift(PointerEvent.prototype, 'pointerId', (e, n) => e.pointerType === 'touch' && n > 0);
  if (globalThis.Touch) shift(Touch.prototype, 'identifier', () => true);
  for (const k of ['setPointerCapture', 'releasePointerCapture', 'hasPointerCapture']) {
    const own = Element.prototype[k];
    Element.prototype[k] = function (n) {
      return own.call(this, n < 0 ? n + far : n);
    };
  }
}

/**
 * The first touch of a visitor, in the middle of the screen: a finger on a touch screen, a click elsewhere. Browsers allow sound only after
 * this, and many games show their touch buttons only after a real touch, so a mouse click on a phone screen tests the wrong thing.
 */
export const knock = (page, { view }) =>
  view.hasTouch ? page.touchscreen.tap(view.width / 2, view.height / 2) : page.mouse.click(view.width / 2, view.height / 2);

/** Serves a folder on a free port. Returns { url, close() }. Answers range requests, because Safari will not play a video without them. */
export async function serve(dir) {
  const root = resolve(dir),
    srv = createServer(async (q, r) => {
      try {
        let p = join(root, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
        if (!p.startsWith(root)) throw 0;
        if ((await stat(p)).isDirectory()) p = join(p, 'index.html');
        const b = await readFile(p),
          m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''),
          head = { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-store' };
        if (m) {
          const a = +m[1],
            z = m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1;
          r.writeHead(206, { ...head, 'content-range': `bytes ${a}-${z}/${b.length}` });
          r.end(b.subarray(a, z + 1));
        } else {
          r.writeHead(200, head);
          r.end(b);
        }
      } catch {
        r.writeHead(404);
        r.end();
      }
    }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  return { url: `http://localhost:${srv.address().port}/`, close: () => srv.close() };
}

/** Where to test: a http(s) address as it is, or a folder that gets served. `path` is added at the end ("?test", "#dev"). Returns { url, close() }. */
export const site = async (what, path = '') => {
  const S = /^https?:/.test(what) ? { url: what, close() {} } : await serve(what);
  return { ...S, url: S.url + (path === true ? '' : path) };
};

/** Command line: `rest` is what has no --name, `opt(name, fallback)` is what has. */
export function cli(argv = process.argv.slice(2)) {
  const map = {},
    rest = [];
  for (let i = 0; i < argv.length; i++)
    if (argv[i] === '--') {
      map['--'] = argv.slice(i + 1);
      break;
    } else if (argv[i].startsWith('--')) {
      const [k, v] = argv[i].slice(2).split(/=(.*)/s);
      map[k] = v ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : true);
    } else rest.push(argv[i]);
  return { rest, opt: (k, d) => map[k] ?? d };
}

/** How many other invisible browsers are running now. Anything above zero makes every speed measurement worthless. */
export function strangers() {
  try {
    return execFileSync('ps', ['-axo', 'command'], { encoding: 'utf8', maxBuffer: 1 << 26 })
      .split('\n')
      .filter(l => /(chrome|chromium|edge|firefox|zen)/i.test(l) && /--headless/.test(l) && !/--type=/.test(l)).length;
  } catch {
    return 0;
  }
}

/** Prints the usage text at the top of a script and stops. */
export async function usage(file) {
  const s = await readFile(new URL(file), 'utf8');
  console.log(
    s
      .slice(s.indexOf('/**') + 3, s.indexOf('*/'))
      .replace(/^ \* ?/gm, '')
      .trim(),
  );
  process.exit(2);
}
