/**
 * Films a web game frame by frame, so the picture is perfectly smooth however slow this computer is.
 *
 *   node film.mjs <folder or address> <out.mp4> [--sec 12] [--fps 30] [--screen desktop|phone|phone-upright|tablet] [--size 1280x720]
 *                 [--setup "startLevel(2)"] [--skip 5] [--keys "KeyD:0-4,Space:1.5-1.7"] [--every "autoplay.step()"]
 *
 *   --setup   JavaScript run once in the page before filming (press start, choose a level, switch the autopilot on)
 *   --skip    game seconds to run without filming
 *   --keys    hold keys during these seconds: code:from-to, comma separated
 *   --every   JavaScript run before each frame
 *   --path    added to the address, for test entrances such as "?test"
 *
 * It replaces the page's clocks (performance.now, Date, requestAnimationFrame, timers, CSS animations) and turns them by hand:
 * one frame of game time, one picture. Not under its control: sound, video elements, clocks inside workers.
 * Afterwards look at the film with look.mjs. Needs ffmpeg.
 */
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { cli, knock, open, site, usage } from './lib/page.mjs';

/** Runs in the page before the game does: one queue for frames and timers, turned by the real clock until __hold(), after that only by __turn(ms). */
export function clock() {
  const raf = requestAnimationFrame.bind(window),
    now0 = performance.now.bind(performance),
    D = Date,
    base = D.now() - now0();
  let held = false,
    t = 0,
    id = 0,
    frames = new Map(),
    timers = new Map();
  const now = () => (held ? t : now0()),
    run = (f, ...a) => {
      try {
        typeof f === 'function' ? f(...a) : (0, eval)(f);
      } catch (e) {
        setTimeout0(() => {
          throw e;
        });
      }
    },
    setTimeout0 = setTimeout.bind(window);
  performance.now = now;
  window.Date = class extends D {
    constructor(...a) {
      a.length ? super(...a) : super(base + now());
    }
    static now() {
      return base + now();
    }
  };
  window.requestAnimationFrame = f => {
    frames.set(++id, f);
    return id;
  };
  window.cancelAnimationFrame = i => {
    frames.delete(i);
  };
  const later =
    every =>
    (f, ms = 0, ...a) => {
      ms = Math.max(+ms || 0, every ? 4 : 0);
      timers.set(++id, { f, a, at: now() + ms, every: every ? ms : 0 });
      return id;
    };
  window.setTimeout = later(false);
  window.setInterval = later(true);
  window.clearTimeout = window.clearInterval = i => {
    timers.delete(i);
  };
  const due = () => {
    for (let n = 0; n < 1000; n++) {
      let k = 0,
        b = null;
      for (const [i, x] of timers)
        if (x.at <= now() && (!b || x.at < b.at)) {
          b = x;
          k = i;
        }
      if (!b) return;
      if (b.every) b.at += b.every;
      else timers.delete(k);
      run(b.f, ...b.a);
    }
  };
  const paint = () => {
    const l = [...frames.values()];
    frames.clear();
    for (const f of l) run(f, now());
  };
  (function live() {
    if (held) return;
    raf(live);
    due();
    paint();
  })();
  const tick = setInterval0 => {
    if (!held) {
      due();
      setTimeout0(tick, 4);
    }
  };
  tick();
  window.__hold = () => {
    t = now0();
    held = true;
  };
  window.__turn = async ms => {
    t += ms;
    due();
    for (const a of document.getAnimations?.() || []) {
      a.pause();
      if (a.currentTime !== null) a.currentTime = +a.currentTime + ms;
    }
    paint();
    await new Promise(r => raf(r));
  };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const { rest, opt } = cli();
  if (rest.length < 2) await usage(import.meta.url);
  const [w, h] = String(opt('size', '')).split('x'),
    fps = +opt('fps', 30),
    n = Math.round(+opt('sec', 12) * fps),
    ms = 1000 / fps,
    dir = await mkdtemp(join(tmpdir(), 'film-'));
  const holds = String(opt('keys', ''))
    .split(',')
    .filter(Boolean)
    .map(k => {
      const [code, span] = k.split(':'),
        [a, b] = span.split('-').map(Number);
      return { code, a, b, on: false };
    });
  await mkdir(dirname(rest[1]), { recursive: true });
  const S = await site(rest[0], opt('path', '')),
    B = await open({ screen: opt('screen', 'desktop'), width: w, height: h });
  let failed = null;
  try {
    const p = await B.page();
    await p.evaluateOnNewDocument(clock);
    await p.goto(S.url, { waitUntil: 'load' });
    await knock(p, B);
    if (opt('setup')) await p.evaluate(opt('setup'));
    await new Promise(r => setTimeout(r, 1200));
    await p.evaluate(() => __hold());
    for (let s = 0; s < +opt('skip', 0) * 30; s++) {
      if (opt('every')) await p.evaluate(opt('every'));
      await p.evaluate(() => __turn(1000 / 30));
    }
    // Two half steps per picture at 30 pictures a second, because most games are tuned at 60 steps a second
    const parts = Math.max(1, Math.round(60 / fps));
    for (let i = 0; i < n; i++) {
      const t = i / fps;
      for (const k of holds) {
        const want = t >= k.a && t < k.b;
        if (want !== k.on) {
          await p.keyboard[want ? 'down' : 'up'](k.code);
          k.on = want;
        }
      }
      for (let j = 0; j < parts; j++) {
        if (opt('every')) await p.evaluate(opt('every'));
        await p.evaluate(m => __turn(m), ms / parts);
      }
      await p.screenshot({ path: join(dir, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 });
    }
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-framerate',
      String(fps),
      '-i',
      join(dir, '%05d.jpg'),
      '-vf',
      'pad=ceil(iw/2)*2:ceil(ih/2)*2',
      '-c:v',
      'libx264',
      '-crf',
      '19',
      '-pix_fmt',
      'yuv420p',
      rest[1],
    ]);
    console.log(`${rest[1]}: ${n} frames, ${(n / fps).toFixed(1)} s`);
    for (const x of [...new Set(p.trouble)].slice(0, 6)) console.log('  page said:', x);
  } catch (e) {
    failed = e;
  } finally {
    await B.close();
    S.close();
    await rm(dir, { recursive: true, force: true });
  }
  if (failed) {
    console.error(String(failed.stack || failed));
    process.exit(1);
  }
  process.exit(0);
}
