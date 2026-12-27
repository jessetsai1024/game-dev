/**
 * Visits the page like somebody who has never seen it: is there sound after the first touch, can the result be read while a button is
 * still held, does a second game work? Bots never do any of this, and each of it has gone wrong in a finished game.
 *
 *   node stranger.mjs <folder or address> <stranger.json> [--path "?test"]
 *
 * stranger.json, with JavaScript in the last three:
 *   { "start":   "#start",                                   the button that starts a game; a list when there is more than one to press
 *     "again":   "#again",                                   the same for the next game, if it is another button
 *     "playing": "document.body.className === 'play'",       true while a game runs
 *     "finish":  "__test.finish()",                          brings the running game to its end
 *     "result":  "!document.querySelector('#end').hidden" }  true while the result can be read
 *   Add "silent": true when the game has no sound.
 *
 * For "finish" the page has to let a test in. One line next to your game object; for real visitors it does nothing:
 *   if (globalThis.__test) __test.finish = () => game.win();
 *
 * Every visit gets a browser of its own, because tabs that are not in front stand still. Not possible for a program: a gamepad as the
 * very first input. Try that by hand, with a trigger that you pull slowly.
 */
import { readFile } from 'node:fs/promises';
import { cli, lanes, open, site, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (rest.length < 2) await usage(import.meta.url);
const C = JSON.parse(await readFile(rest[1], 'utf8')),
  S = await site(rest[0], opt('path', '')),
  nap = ms => new Promise(r => setTimeout(r, ms));

// A page whose sound systems can be counted, and a way in for "finish"
async function visit(screen, job) {
  const B = await open({ screen });
  try {
    const p = await B.page();
    await p.evaluateOnNewDocument(() => {
      window.__sound = [];
      for (const n of ['AudioContext', 'webkitAudioContext']) {
        const A = window[n];
        if (A)
          window[n] = class extends A {
            constructor(...a) {
              super(...a);
              window.__sound.push(this);
            }
          };
      }
    });
    await p.goto(S.url, { waitUntil: 'load' });
    await nap(700);
    return await job(p, B);
  } catch (e) {
    return 'could not be tested: ' + String(e.message || e).slice(0, 200);
  } finally {
    await B.close();
  }
}

// Presses one button, or several one after the other ("enter" first, then "start")
async function press(p, B, selectors) {
  for (const [i, one] of [selectors].flat().entries()) {
    if (i) await nap(900);
    const box = await (await p.waitForSelector(one, { visible: true, timeout: 5000 })).boundingBox(),
      x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await (B.view.hasTouch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  }
}
const until = async (p, js, ms) => {
  for (const t = Date.now(); Date.now() - t < ms; await nap(40)) if (await p.evaluate(js)) return true;
  return false;
};

// Each check returns '' when all is well, else one line that says what a visitor would see
const sound = (screen, how) => () =>
  visit(screen, async (p, B) => {
    if (how === 'key') await p.keyboard.press('Enter');
    else await press(p, B, [C.start].flat()[0]);
    await nap(1200);
    const states = await p.evaluate(() => window.__sound.map(c => c.state));
    if (!states.length) return C.silent ? '' : 'no sound system was started at all';
    return states.every(s => s === 'running' || s === 'closed') ? '' : `the game is silent: the sound system is "${states.join(', ')}"`;
  });

const HOLD = {
  pad: { on: p => p.evaluate(() => __pad([0, 0, 0, 0], { 0: 1 })), off: p => p.evaluate(() => __pad()) },
  turbo: {
    on: p => p.evaluate(() => (window.__turbo = setInterval(() => __pad([0, 0, 0, 0], { 0: (Date.now() / 33) & 1 }), 16))),
    off: p => p.evaluate(() => (clearInterval(window.__turbo), __pad())),
  },
  key: { on: p => p.keyboard.down('Space'), off: p => p.keyboard.up('Space') },
};
const held = how => () =>
  visit('desktop', async (p, B) => {
    await press(p, B, C.start);
    if (!(await until(p, C.playing, 8000))) return 'the game did not start';
    await HOLD[how].on(p);
    await nap(300);
    await p.evaluate(C.finish);
    if (!(await until(p, C.result, 8000))) return 'the result was never to be seen';
    const t = Date.now();
    while (Date.now() - t < 3000) {
      if (!(await p.evaluate(C.result))) return `the result disappeared by itself after ${((Date.now() - t) / 1000).toFixed(1)} s`;
      await nap(40);
    }
    await HOLD[how].off(p);
    return '';
  });

// The thumb rests on the glass when the game ends, and lifts over whatever button is there now
const finger = () =>
  visit('phone', async (p, B) => {
    await press(p, B, C.start);
    if (!(await until(p, C.playing, 8000))) return 'the game did not start';
    const cdp = await p.createCDPSession(),
      at = [{ x: B.view.width / 2, y: B.view.height / 2, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at });
    await p.evaluate(C.finish);
    if (!(await until(p, C.result, 8000))) return 'the result was never to be seen';
    await nap(1500);
    if (!(await p.evaluate(C.result))) return 'the result disappeared while the finger was still down';
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await nap(700);
    return (await p.evaluate(C.result)) ? '' : 'lifting the finger pressed a button that was not there before';
  });

const twice = () =>
  visit('desktop', async (p, B) => {
    for (const round of ['first', 'second', 'third']) {
      await press(p, B, round === 'first' ? C.start : C.again || C.start);
      if (!(await until(p, C.playing, 8000))) return `the ${round} game did not start`;
      await nap(1500);
      await p.evaluate(C.finish);
      if (!(await until(p, C.result, 8000))) return `the ${round} game has no result`;
      await nap(1500);
    }
    return p.trouble.length ? 'the page said: ' + p.trouble[0] : '';
  });

const JOBS = [
  ['sound after the first click', sound('desktop', 'click')],
  ['sound after the first tap', sound('phone', 'tap')],
  ['sound after the first key', sound('desktop', 'key')],
  ['result while a pad button is held', held('pad')],
  ['result while a pad button is on auto-fire', held('turbo')],
  ['result while a key is held', held('key')],
  ['result while a finger rests on the glass', finger],
  ['three games in a row', twice],
];
let bad = 0;
const queue = [...JOBS];
await Promise.all(
  Array.from({ length: lanes(3) }, async () => {
    for (let j; (j = queue.shift());) {
      const why = await j[1]();
      if (why) bad++;
      console.log(`${why ? 'FAULT' : 'ok   '} ${j[0]}${why ? ': ' + why : ''}`);
    }
  }),
);
S.close();
console.log(bad ? `${bad} problem(s)` : 'a stranger gets along');
process.exit(bad ? 1 : 0);
