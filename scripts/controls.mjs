/**
 * Presses every control the game promises and checks that something really happens. Reading the code does not find a key that is
 * listed on the help page, has a handler, and is connected to nothing; the player finds it.
 *
 *   node controls.mjs <folder or address> <controls.json> [--screen desktop|phone] [--setup "startLevel(1)"] [--path "?test"] [--wait 900]
 *
 * controls.json lists what the help page says, not what the code says:
 *   [ { "name": "walk", "expect": "walk", "key": "KeyD", "stick": [1, 0, 0, 0], "drag": ["#thumb", 40, 0], "hold": 300 },
 *     { "name": "show the way", "expect": "guide", "key": "KeyQ", "pad": 11, "tap": "#guide" },
 *     { "name": "run", "expect": "run", "key": "ShiftLeft", "with": ["KeyW"] },
 *     { "name": "swing while walking", "expect": "swing", "tap": "#swing", "while": ["#thumb", 40, 0] } ]
 *   expect  the word the game writes when the EFFECT happens       hold    how long to press, in ms (wait: how long to wait for it)
 *   key     KeyboardEvent.code                                     with    keys held at the same time
 *   pad     standard gamepad button number                         stick   gamepad axes: left x, left y, right x, right y
 *   tap     selector of a touch button                             drag    a finger goes down on this element and moves so many pixels
 *   while   the same, held by a first finger while the second one taps. Buttons that listen for "click" fail here: a second finger has none
 *   setup   JavaScript that brings the game into the state in which this control should work; --setup is the same for the whole list,
 *           for example --setup "document.querySelector('#start').click()"
 *
 * In the game, one line per effect, next to the effect itself and never in the key handler. For real visitors it does nothing:
 *   globalThis.__did?.push('guide');
 *
 * Before a control is called DEAD it is tried again on a freshly loaded page, so that a state left over from the control before
 * (the game is already paused, the menu is still open) does not count. Every control first gets a moment in which nothing is
 * pressed: an effect that happens by itself proves nothing. Touch is only tested on a screen with touch (--screen phone).
 * The fingers have negative numbers, as after every second start of the browser on an iPhone or iPad (FINGER=plus: small positive ones). A stick
 * that is DEAD here and works with FINGER=plus takes a negative number for "no finger".
 * At the end it names the actions that have no way at all on this device; whether that is meant so is up to you.
 */
import { readFile } from 'node:fs/promises';
import { cli, knock, open, site, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (rest.length < 2) await usage(import.meta.url);
const list = JSON.parse(await readFile(rest[1], 'utf8')),
  wait = +opt('wait', 900),
  S = await site(rest[0], opt('path', '')),
  B = await open({ screen: opt('screen', 'desktop') }),
  p = await B.page(),
  cdp = await p.createCDPSession(),
  nap = ms => new Promise(r => setTimeout(r, ms));

async function enter() {
  await p.goto(S.url, { waitUntil: 'load' });
  await knock(p, B);
  await nap(400);
  if (opt('setup')) await p.evaluate(opt('setup'));
  await nap(400);
}

async function seen(word, ms) {
  for (const t = Date.now(); Date.now() - t < ms; await nap(40)) if (await p.evaluate(w => window.__did.includes(w), word)) return true;
  return false;
}
// Empties the list without replacing it: the game may have kept a reference
const forget = () => p.evaluate(() => void (window.__did.length = 0));

const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
async function middle(selector) {
  const e = await p.$(selector),
    box = e && (await e.boundingBox());
  if (!box) throw new Error('not on this screen: ' + selector);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, small: Math.min(box.width, box.height) };
}
// Puts a finger down and moves it in steps, as fingers do. Returns where it is now
async function finger(id, [selector, dx, dy]) {
  const m = await middle(selector),
    at = k => ({ id, x: m.x + (dx * k) / 6, y: m.y + (dy * k) / 6 });
  await touch('touchStart', at(0));
  for (let k = 1; k <= 6; k++) {
    await nap(16);
    await touch('touchMove', at(k));
  }
  return at(6);
}

// What lies on top of the button that was tapped last
let over = '';

// Each way of pressing returns a remark, or throws the reason why it cannot be done
const PRESS = {
  async key(c, hold) {
    await p.keyboard.down(c.key);
    await nap(hold);
    await p.keyboard.up(c.key);
  },
  async pad(c, hold) {
    await p.evaluate(() => __pad());
    await nap(80);
    await p.evaluate(b => __pad([0, 0, 0, 0], { [b]: 1 }), c.pad);
    await nap(hold);
    await p.evaluate(() => __pad());
  },
  async stick(c, hold) {
    await p.evaluate(() => __pad());
    await nap(80);
    await p.evaluate(a => __pad(a), c.stick);
    await nap(hold);
    await p.evaluate(() => __pad());
  },
  async drag(c, hold) {
    await finger(1, c.drag);
    await nap(hold);
    await touch('touchEnd');
  },
  async tap(c, hold) {
    const m = await middle(c.tap),
      top = await p.evaluate(
        (x, y, s) => {
          const t = document.elementFromPoint(x, y);
          return !!t?.closest(s) || (t ? t.tagName + (t.id ? '#' + t.id : '') : 'nothing');
        },
        m.x,
        m.y,
        c.tap,
      );
    // Some games find out by themselves which button is nearest, so a covered one is only dead when nothing happens either
    over = top === true ? '' : top;
    const first = c.while ? [await finger(1, c.while)] : [];
    await touch('touchStart', ...first, { id: 2, x: m.x, y: m.y });
    await nap(hold);
    await touch('touchEnd');
    return m.small < 44 ? `(only ${m.small.toFixed(0)} px, fingers need 44)` : '';
  },
};

// '' or a remark when it works; an Error with the reason when it does not
async function attempt(c, how) {
  if (c.setup) await p.evaluate(c.setup);
  await forget();
  const alone = await seen(c.expect, 300);
  await forget();
  over = '';
  for (const k of c.with || []) await p.keyboard.down(k);
  try {
    const remark = await PRESS[how](c, c.hold || 90);
    if (!(await seen(c.expect, c.wait || wait))) throw new Error(over ? 'covered by ' + over : 'nothing happened');
    if (alone) throw new Error('happens by itself, so this proves nothing');
    return [remark, over && `(lies under ${over}, but answers)`].filter(Boolean).join(' ');
  } finally {
    for (const k of c.with || []) await p.keyboard.up(k);
    await p.evaluate(() => __pad(null));
  }
}

let bad = 0;
try {
  await enter();
  for (const c of list)
    for (const how of Object.keys(PRESS)) {
      if (c[how] === undefined || ((how === 'tap' || how === 'drag') && !B.view.hasTouch)) continue;
      let remark;
      try {
        remark = await attempt(c, how);
      } catch {
        await enter();
        try {
          remark = await attempt(c, how);
        } catch (e) {
          remark = e;
        }
      }
      const dead = remark instanceof Error;
      if (dead) bad++;
      console.log(`${dead ? 'DEAD' : 'ok  '} ${c.name}  [${how} ${c[how]}] ${dead ? String(remark.message).slice(0, 160) : remark}`);
    }
  // An action may stand in the list several times; one way is enough
  const no = (...ways) => {
    const can = new Set(list.filter(c => ways.some(w => c[w] !== undefined)).map(c => c.expect));
    return can.size || ways.includes('tap') ? [...new Set(list.map(c => c.expect))].filter(e => !can.has(e)) : [];
  };
  for (const [device, left] of B.view.hasTouch
    ? [['with a finger', no('tap', 'drag')]]
    : [
        ['on the keyboard', no('key')],
        ['on the gamepad', no('pad', 'stick')],
      ])
    if (left.length) console.log(`note ${device} there is no way to: ${left.join(', ')}`);
  for (const x of [...new Set(p.trouble)].slice(0, 6)) {
    // A missing file is worth knowing, but it does not make a control dead
    if (!/^\d{3} /.test(x)) bad++;
    console.log('page said:', x);
  }
} finally {
  await B.close();
  S.close();
}
console.log(bad ? `${bad} problem(s)` : 'every promised control does something');
process.exit(bad ? 1 : 0);
