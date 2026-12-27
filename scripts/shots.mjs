/**
 * Takes a picture of every moment you name on every screen you name, lays each screen out on one sheet, and checks the layout.
 *
 *   node shots.mjs <folder or address> <shots.json> <out folder> [--screens desktop,phone,phone-upright,small] [--path "?test"]
 *
 * shots.json:  [ { "name": "title" }, { "name": "boss", "do": "startLevel(3); boss.arrive()", "after": 1.5 },
 *                { "name": "pause", "do": "pause()", "after": 4 } ]      (4 seconds: does it still say "Paused"?)
 *   do      JavaScript that brings the game there; the moments follow each other on the same page
 *   after   seconds to wait before the picture, so that fog, shadows and fades have settled (default 0.8)
 *
 * It reports text and buttons that stick out of the screen, buttons that lie on each other, text under 11 px, and errors of the page.
 * It does not see text that is drawn into a canvas. Then look at the pictures themselves, full size, one by one; the sheet is only for
 * finding your way. The same questions every time: where is the hero, can every word be read, what holds this up, what should have
 * disappeared by now? Needs ffmpeg for the sheets.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cli, knock, lanes, open, site, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (rest.length < 3) await usage(import.meta.url);
const list = JSON.parse(await readFile(rest[1], 'utf8')),
  out = rest[2],
  screens = String(opt('screens', 'desktop,phone,phone-upright,small')).split(','),
  S = await site(rest[0], opt('path', '')),
  nap = ms => new Promise(r => setTimeout(r, ms));
await mkdir(out, { recursive: true });

// Runs in the page: everything a person would notice at the edges
function layout() {
  const said = [],
    w = innerWidth,
    h = innerHeight,
    name = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}"`,
    shown = e => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true,
    all = [...document.body.querySelectorAll('*')].filter(e => shown(e) && !e.closest('svg')),
    worded = all.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())),
    buttons = all.filter(e => e.matches('button, a[href], input, select, [role=button]'));
  for (const e of new Set([...worded, ...buttons])) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const over = Math.max(-r.left, -r.top, r.right - w, r.bottom - h),
      gone = r.right <= 0 || r.bottom <= 0 || r.left >= w || r.top >= h;
    if (gone) said.push(`outside the screen: ${name(e)}`);
    else if (over > 2) said.push(`cut off by ${over.toFixed(0)} px: ${name(e)}`);
    const size = parseFloat(getComputedStyle(e).fontSize);
    if (worded.includes(e) && size < 11) said.push(`${size.toFixed(0)} px text: ${name(e)}`);
  }
  // Radius of a round button, else 0. The corners of two round buttons may overlap without the buttons touching
  const round = e => {
    const r = e.getBoundingClientRect(),
      small = Math.min(r.width, r.height),
      c = getComputedStyle(e).borderTopLeftRadius;
    return (c.endsWith('%') ? parseFloat(c) / 100 : parseFloat(c) / small) >= 0.45 && Math.max(r.width, r.height) < small * 1.15
      ? small / 2
      : 0;
  };
  buttons.forEach((a, i) => {
    for (const b of buttons.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const p = a.getBoundingClientRect(),
        q = b.getBoundingClientRect(),
        x = Math.min(p.right, q.right) - Math.max(p.left, q.left),
        y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      const apart = Math.hypot((p.left + p.right - q.left - q.right) / 2, (p.top + p.bottom - q.top - q.bottom) / 2);
      if (round(a) && round(b) && apart > round(a) + round(b) - 4) continue;
      if (x > 4 && y > 4) said.push(`${name(a)} and ${name(b)} lie on each other`);
    }
  });
  return said;
}

let bad = 0;
const queue = [...screens];
await Promise.all(
  Array.from({ length: lanes(2) }, async () => {
    for (let screen; (screen = queue.shift());) {
      const B = await open({ screen }),
        files = [],
        found = [],
        missing = [];
      try {
        const p = await B.page();
        await p.goto(S.url, { waitUntil: 'load' });
        await nap(800);
        for (const [i, m] of list.entries()) {
          if (i === 1) await knock(p, B);
          if (m.do)
            await p.evaluate(m.do).catch(e => {
              found.push(
                `${m.name}: ${String(e.message || e)
                  .split('\n')[0]
                  .slice(0, 160)}`,
              );
            });
          await nap((m.after ?? 0.8) * 1000);
          const f = join(out, `${screen}-${m.name}.png`);
          await p.screenshot({ path: f });
          files.push(f);
          for (const x of await p.evaluate(layout)) found.push(`${m.name}: ${x}`);
        }
        for (const x of new Set(p.trouble)) (/^\d{3} /.test(x) ? missing : found).push('the page said: ' + x);
      } catch (e) {
        found.push(String(e.message || e).slice(0, 200));
      } finally {
        await B.close();
      }
      if (files.length) {
        const cols = B.view.width > B.view.height ? 3 : 6,
          w = B.view.width > B.view.height ? 640 : 300,
          h = Math.round((w * B.view.height) / B.view.width);
        execFileSync('ffmpeg', [
          ...['-v', 'error', '-y'],
          ...files.flatMap(f => ['-i', f]),
          '-filter_complex',
          files.map((_, i) => `[${i}]scale=${w}:${h},setsar=1[s${i}]`).join(';') +
            ';' +
            files.map((_, i) => `[s${i}]`).join('') +
            (files.length > 1
              ? `xstack=inputs=${files.length}:fill=black:layout=${files.map((_, i) => `${(i % cols) * (w + 6)}_${Math.floor(i / cols) * (h + 6)}`).join('|')}`
              : 'null'),
          ...['-frames:v', '1', '-q:v', '3', join(out, `sheet-${screen}.jpg`)],
        ]);
      }
      bad += found.length;
      console.log(`${screen}: ${files.length} pictures, ${join(out, `sheet-${screen}.jpg`)}${found.length ? '' : ', nothing sticks out'}`);
      for (const x of new Set([...found, ...missing])) console.log('  ' + x);
    }
  }),
);
S.close();
process.exit(bad ? 1 : 0);
