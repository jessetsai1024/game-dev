/**
 * Measures how smoothly the real page runs, and when it stutters.
 *
 *   node pace.mjs <folder or address> [--sec 20] [--screen desktop|phone|tablet] [--size 1920x1080] [--setup "startLevel(2)"] [--slow 4]
 *
 *   --setup   JavaScript run in the page before measuring (go to the busiest fight, switch the autopilot on)
 *   --slow 4  pretend the processor is four times slower (the graphics card is not affected)
 *
 * Read the worst frame first, then the 99th percentile; the average hides exactly what players complain about.
 * The numbers are only good for comparing two versions on this computer, one after the other, with nothing else running.
 * They say little about a phone: a phone-sized window here still has this computer's graphics card behind it.
 */
import { cli, knock, open, site, strangers, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (!rest[0]) await usage(import.meta.url);
const sec = +opt('sec', 20),
  [w, h] = String(opt('size', '')).split('x'),
  others = strangers();
if (others)
  console.log(
    `WARNING: ${others} other invisible browser(s) are running and share the graphics card. Close them first, or do not trust this.`,
  );
const S = await site(rest[0], opt('path', '')),
  B = await open({ screen: opt('screen', 'desktop'), width: w, height: h });
try {
  const watch = sec =>
    new Promise(done => {
      const l = [];
      let a = 0;
      const t0 = performance.now(),
        f = n => {
          if (a) l.push([n - a, n - t0]);
          a = n;
          n - t0 < sec * 1000 ? requestAnimationFrame(f) : done(l);
        };
      requestAnimationFrame(f);
    });
  const report = l => {
    const s = l.map(x => x[0]).sort((a, b) => a - b),
      q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0;
    return { fps: (1000 * s.length) / s.reduce((a, b) => a + b, 0), mid: q(0.5), p95: q(0.95), p99: q(0.99), worst: s.at(-1) };
  };
  const blank = await B.page();
  await blank.goto('about:blank');
  const base = report(await blank.evaluate(watch, 1.5));
  await blank.close();
  const p = await B.page();
  const t0 = Date.now();
  await p.goto(S.url, { waitUntil: 'load' });
  await knock(p, B);
  if (opt('setup')) await p.evaluate(opt('setup'));
  if (opt('slow')) await p.emulateCPUThrottling(+opt('slow'));
  const loaded = (Date.now() - t0) / 1000;
  await new Promise(r => setTimeout(r, 1500));
  const l = await p.evaluate(watch, sec),
    r = report(l),
    n = v => v.toFixed(1),
    long = l.filter(x => x[0] > base.mid * 2.2);
  console.log(
    `empty page here: ${n(base.fps)} frames a second, worst ${n(base.worst)} ms\nyour page:       ${n(r.fps)} frames a second   middle ${n(r.mid)}  95% ${n(r.p95)}  99% ${n(r.p99)}  WORST ${n(r.worst)} ms   (page open after ${n(loaded)} s)`,
  );
  console.log(
    long.length
      ? `${long.length} frames took more than twice the normal time. The longest: ` +
          long
            .sort((a, b) => b[0] - a[0])
            .slice(0, 8)
            .map(x => `${x[0].toFixed(0)} ms at ${(x[1] / 1000).toFixed(1)} s`)
            .join(', ')
      : 'No frame took more than twice the normal time.',
  );
  for (const x of [...new Set(p.trouble)].slice(0, 6)) console.log('page said:', x);
} finally {
  await B.close();
  S.close();
}
process.exit(0);
