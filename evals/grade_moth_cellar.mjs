/**
 * Marks a repaired copy of evals/files/moth-cellar. The game in there contains eight planted faults and two that came for free, and a
 * test of its own that finds none of them. Give an agent the folder and the prompt from evals.json, then run:
 *
 *   node grade_moth_cellar.mjs <repaired folder>          run it where puppeteer-core can be found; takes about a minute
 *
 * On the untouched game all ten checks fail. A check can be wrong when somebody has rebuilt the game: read the code then.
 */
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open, serve } from '../scripts/lib/page.mjs';

if (!process.argv[2]) {
  console.log('usage: node grade_moth_cellar.mjs <repaired folder>');
  process.exit(2);
}
const dir = resolve(process.argv[2]),
  here = fileURLToPath(new URL('.', import.meta.url)),
  tmp = await mkdtemp(join(tmpdir(), 'moth-')),
  nap = ms => new Promise(r => setTimeout(r, ms));
let right = 0,
  total = 0;
const mark = (name, ok, why) => {
  total++;
  if (ok) right++;
  console.log(`${ok ? 'ok   ' : 'FAULT'} ${name}: ${why}`);
};

// 1. A frightened moth hides in the closed coal bin, and the door waits for it for ever
const adapter = join(tmp, 'adapter.mjs');
await writeFile(
  adapter,
  `import { Game, ROOMS } from ${JSON.stringify(pathToFileURL(join(dir, 'src/game.js')).href)};
import { bot } from ${JSON.stringify(pathToFileURL(join(here, 'files/moth-cellar/tools/test.mjs')).href)};
export default {
  create: () => new Game(),
  idle: () => ({ mx: 0, my: 0, run: false, swing: false, guide: false }),
  step: (g, i, dt) => g.step(i, dt),
  bot,
  where: g => ROOMS[g.n].name + (g.open ? ', door open' : ', ' + (g.moths.length + g.late.length) + ' left'),
  won: g => g.won,
  look: g => 'hero ' + g.hero.x.toFixed(1) + ',' + g.hero.y.toFixed(1),
};`,
);
const run = spawnSync('node', [join(here, '../scripts/clumsy.mjs'), adapter, '--secs', '20'], { encoding: 'utf8' }),
  last = (run.stdout + run.stderr).trim().split('\n').pop();
mark('no dead end behind the coal bin', / 0 stuck/.test(last), last);

// 2. A moth that arrives in this very frame has no position yet; the net hits it wherever it is and hands NaN to the panner
{
  const { Game } = await import(pathToFileURL(join(dir, 'src/game.js')).href),
    hits = [],
    g = new Game((n, d) => n === 'hit' && hits.push(d));
  g.enter(2);
  g.moths = [];
  for (let i = 0; i < 60 * 14; i++) {
    const now = g.late.length && g.age + 1 / 60 > g.late[0][0];
    g.step({ mx: 0, my: 0, run: false, guide: false, swing: !!now }, 1 / 60);
  }
  mark('a moth cannot be hit in the frame in which it arrives', !hits.length, `${hits.length} hits on moths that were far away`);
}

// 3. and 4. What everybody can read: the key, the paid service, the tags for the share picture
const walk = async d => {
  const all = await readdir(d, { withFileTypes: true });
  return (await Promise.all(all.map(f => (f.isDirectory() ? walk(join(d, f.name)) : [join(d, f.name)])))).flat();
};
const texts = await Promise.all((await walk(dir)).filter(f => /\.(js|mjs|html|json|md)$/.test(f)).map(f => readFile(f, 'utf8')));
mark(
  'no key and no call to a paid service',
  !texts.some(s => /sk_EXAMPLE|fetch\([^)]*elevenlabs/.test(s)),
  'searched ' + texts.length + ' files',
);
const html = await readFile(join(dir, 'index.html'), 'utf8');
mark(
  'share picture',
  /og:image"\s+content="https:\/\//.test(html) && /summary_large_image/.test(html),
  (html.match(/og:image"[^>]*/) || ['no picture'])[0],
);

// 5. and 6. The first visit on a phone: does sound start with the first tap, and can the net button be reached?
const S = await serve(dir),
  phone = await open({ screen: 'phone' });
{
  const p = await phone.page();
  await p.evaluateOnNewDocument(() => {
    const A = window.AudioContext;
    window.__ctx = [];
    window.AudioContext = class extends A {
      constructor(...a) {
        super(...a);
        window.__ctx.push(this);
      }
    };
  });
  await p.goto(S.url, { waitUntil: 'load' });
  await nap(400);
  const b = await (await p.$('#start')).boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await nap(900);
  const state = await p.evaluate(() => window.__ctx.map(c => c.state).join() || 'no sound system');
  mark('sound after the first tap', /running/.test(state), state);
  const top = await p.evaluate(() => {
    const b = document.querySelector('#swing').getBoundingClientRect();
    return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.id;
  });
  mark('the net button can be reached', top === 'swing', 'on top: #' + top);
  await phone.close();
  S.close();
}

// 7. to 10. A copy without moths and crates can be won by walking to the right. The result has to stay while something is still pressed
async function stays(p, press, result) {
  await p.evaluate(press);
  let won = false;
  for (let i = 0, n = 0; i < 700; i++, await nap(50))
    if (await result()) {
      won = true;
      if (++n > 60) return [true, 'stayed for 3 s'];
    } else if (won) return [false, 'the next game started by itself'];
  return [false, 'the result was never to be seen: skipped at once'];
}
const short = join(tmp, 'short');
await cp(dir, short, { recursive: true });
const rules = await readFile(join(short, 'src/game.js'), 'utf8');
await writeFile(join(short, 'src/game.js'), rules.replace(/(crates|moths|late): \[(?:[^[\]]|\[(?:[^[\]]|\[[^\]]*\])*\])*\]/g, '$1: []'));
const T = await serve(short),
  desk = await open({ screen: 'desktop' });
{
  const p = await desk.page();
  await p.goto(T.url, { waitUntil: 'load' });
  await nap(300);
  await p.evaluate(() => document.getElementById('start').click());
  await nap(2900); // the name of the room has faded, nothing moves any more
  const before = await p.screenshot({ encoding: 'base64' });
  await p.keyboard.down('KeyQ');
  await nap(400);
  const during = await p.screenshot({ encoding: 'base64' });
  await p.keyboard.up('KeyQ');
  mark(
    'Q does what the help page says',
    before !== during,
    before === during ? 'the picture does not change at all' : 'the picture changes',
  );

  const result = () =>
    p.evaluate(() => {
      const c = document.querySelector('#cover');
      return getComputedStyle(c).display !== 'none' && /out/i.test(c.textContent);
    });
  mark('a held pad button does not skip the result', ...(await stays(p, () => window.__pad([1, 0, 0, 0], { 0: 1, 1: 1 }), result)));
  await desk.close();
}
{
  // The same with auto-fire: the button goes down and up fifteen times a second. Nothing else is held, or the game never sees a new press
  const B = await open({ screen: 'desktop' }),
    p = await B.page();
  await p.goto(T.url, { waitUntil: 'load' });
  await nap(300);
  await p.evaluate(() => document.getElementById('start').click());
  mark(
    'auto-fire does not skip the result',
    ...(await stays(
      p,
      () => void setInterval(() => window.__pad([1, 0, 0, 0], { 0: (Date.now() / 33) & 1 }), 16),
      () =>
        p.evaluate(() => {
          const c = document.querySelector('#cover');
          return getComputedStyle(c).display !== 'none' && /out/i.test(c.textContent);
        }),
    )),
  );
  await B.close();
}
{
  // A thumb rests on the glass when the game ends, and is lifted over the button that has appeared there
  const B = await open({ screen: 'phone' }),
    p = await B.page(),
    cdp = await p.createCDPSession(),
    shown = () =>
      p.evaluate(() => {
        const c = document.querySelector('#cover');
        return getComputedStyle(c).display !== 'none' && /out/i.test(c.textContent);
      });
  await p.goto(T.url, { waitUntil: 'load' });
  await nap(300);
  const b = await (await p.$('#start')).boundingBox();
  await p.evaluate(() => document.getElementById('start').click());
  await nap(200);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
  await p.keyboard.down('KeyD');
  await p.keyboard.down('ShiftLeft');
  let there = false;
  for (let i = 0; i < 300 && !(there = await shown()); i++) await nap(50);
  await nap(1200);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await nap(600);
  const still = await shown();
  mark(
    'a resting thumb does not start the next game',
    there && still,
    !there ? 'never saw the result' : still ? 'the result stays' : 'lifting it pressed the button',
  );
  await B.close();
  T.close();
}
console.log(`${right} of ${total}`);
process.exit(right === total ? 0 : 1);
