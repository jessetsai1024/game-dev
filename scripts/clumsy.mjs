/**
 * Finds the places where a player can get stuck for ever. No browser, dozens of whole playthroughs a minute.
 *
 *   node clumsy.mjs <adapter.mjs> [--secs 50] [--level normal] [--stuck 300] [--seed 1] [--runs 0] [--patience 15] [--careful] [--balance]
 *
 * A bot that plays well never gets stuck: it takes the straight path, hits what it aims at and never turns back. People do all
 * of that. So this one follows the good bot most of the time, but also freezes, wanders, walks back the way it came and mashes
 * buttons. When nothing new has happened for --stuck game seconds, that run counts as stuck and is printed with its seed. After --patience
 * deaths without getting any further it gives up; that is no dead end, but a place that is too hard for somebody.
 * --stuck has to be longer than the longest honest fight. Better: let where() contain the health of the boss, then every hit is progress.
 *
 *   --careful   play well all the time, to see the difference
 *   --balance   another question: how hard is it? Three players take turns, made of the same good bot: one plays as it is, one is an
 *               eighth of a second late and a little off, one is twice as late, further off, and hesitates. Finding dead ends says
 *               nothing about this: a game that nobody can lose has none. When all three always win, it is too easy; when the good one
 *               loses, it is unfair. They are models, not people. Use them to compare two versions, not to promise how hard it feels;
 *               and where the game is about aiming they are too clumsy, because a person leads the target and a late copy overshoots.
 *               Then somebody does nothing at all, and somebody holds one button from beginning to end. Neither may win
 *
 * The adapter tells this script how to play your game without a screen; examples/bug-under-the-bed.mjs shows one:
 *   create({ seed, level, emit })  a fresh game      idle()                nothing pressed, but EVERY stick and button named:
 *                                                                          { mx: 0, my: 0, jump: false }. What is missing is never mashed
 *   step(game, input, dt)    one frame               bot(game, dt)         what a good player presses now
 *   where(game)              a string that changes whenever the player gets somewhere (level, section, goal)
 *   won(game)                true at the end         look(game)            one line for the report: who is alive, what it waits for
 *   dead(game), again(game)  optional: is the player dead, and what the game does next (back to the checkpoint). Without again() the
 *                            round is lost at that point
 *   levels                   optional: ['easy', 'normal', 'hard'], played in turn
 * emit(name, data) is a listener for your game's events. Give it to the game in place of sound and effects: it stops the run when an event
 * carries a number that is not a number. In the browser a sound panned to NaN throws, and the game freezes; without a screen nobody notices.
 * Exit code 1 when any run got stuck or the numbers went bad.
 */
import { pathToFileURL } from 'node:url';
import { cli, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (!rest[0]) await usage(import.meta.url);
const A = (
    await import(pathToFileURL(rest[0]).href).catch(e => {
      if (e instanceof SyntaxError)
        console.error(
          'Hint: with "type": "commonjs" in the nearest package.json (npm init writes that) Node cannot import the .js files of a web page. Make it "module".\n',
        );
      throw e;
    })
  ).default,
  secs = +opt('secs', 50),
  limit = +opt('stuck', 300),
  first = +opt('seed', 1),
  max = +opt('runs', 0) || Infinity,
  careful = !!opt('careful', false),
  balance = !!opt('balance', false),
  patience = +opt('patience', 15),
  levels = opt('level') ? [opt('level')] : A.levels || [undefined];

// The same seed always gives the same run, also for code that calls Math.random itself
const dice = a => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// [how often, name, what it does to the good player's input]. Numbers in the input are sticks (-1 to 1), true/false are buttons
const MOODS = [
  [0.58, 'good', i => i],
  [0.13, 'freeze', (i, none, r) => tap(none, r, 0.02)],
  [
    0.12,
    'wander',
    (i, none, r, t) =>
      tap(
        sticks(none, k => Math.sin(t * (1.1 + k * 0.7) + k * 2)),
        r,
        0.04,
      ),
  ],
  [0.08, 'back', i => sticks(i, (k, v) => -v)],
  [0.09, 'mash', (i, none, r) => tap(i, r, 0.25)],
];
const sticks = (i, f) => {
  const o = { ...i };
  let k = 0;
  for (const n in o)
    if (typeof o[n] === 'number') {
      o[n] = f(k, o[n]);
      k++;
    }
  return o;
};
const tap = (i, r, p) => {
  const o = { ...i };
  for (const n in o) if (typeof o[n] === 'boolean' && r() < p) o[n] = !o[n];
  return o;
};

// Buttons that the good player uses and idle() does not name
const forgotten = new Set();

// Listens in place of sound and effects, and remembers the first broken number
const ear = box => (name, data) => {
  const look = (v, path, deep) => {
    if (typeof v === 'number' && !Number.isFinite(v)) box.bad ||= `event ${path} is ${v}`;
    else if (v && typeof v === 'object' && deep < 3) for (const k in v) look(v[k], path + '.' + k, deep + 1);
  };
  look(data, String(name), 0);
};

// Three kinds of hands for --balance: how late they notice, how far off they are, how much of the time they do nothing
const HANDS = [
  { name: 'good', late: 0, off: 0, idle: 0 },
  { name: 'average', late: 0.12, off: 0.15, idle: 0.05 },
  { name: 'beginner', late: 0.25, off: 0.3, idle: 0.15 },
];
function hands(h, r, none) {
  if (h.only) return () => ({ ...none, ...h.only });
  const queue = [];
  let drift = [],
    until = 0,
    rest = 0;
  return (good, t) => {
    queue.push([t, good]);
    while (queue.length > 1 && queue[1][0] <= t - h.late) queue.shift();
    if (t >= until) {
      until = t + 0.3 + r() * 0.5;
      drift = Array.from({ length: 6 }, () => (r() * 2 - 1) * h.off);
      if (r() < h.idle) rest = until;
    }
    const seen = queue[0][0] <= t - h.late ? queue[0][1] : none;
    if (t < rest) return none;
    const i = sticks({ ...none, ...seen }, (k, v) => Math.max(-1, Math.min(1, v + (v ? drift[k % 6] : 0))));
    // A slow hand misses some presses, for as long as the wrong moment lasts
    for (const n in i) if (i[n] === true && Math.abs(drift[n.length % 6]) > 0.3) i[n] = false;
    return i;
  };
}

function play(seed, level, who) {
  const r = dice(seed * 7919),
    real = Math.random;
  Math.random = dice(seed * 104729);
  try {
    const heard = {},
      g = A.create({ seed, level, emit: ear(heard) }),
      none = A.idle(),
      hand = who && hands(who, r, none);
    let t = 0,
      since = 0,
      at = A.where(g),
      mood = MOODS[0],
      left = 0,
      deaths = 0,
      tries = 0;
    // Coming back to a place is no progress, or a run that goes round in circles would never end
    const been = new Set([at]);
    while (!A.won(g)) {
      if ((left -= 1 / 60) < 0 && !careful && !who) {
        left = 0.4 + r() * 2.2;
        let q = r();
        mood = MOODS.find(m => (q -= m[0]) < 0) || MOODS[0];
      }
      const dt = !careful && !who && r() < 0.02 ? 1 / 20 : 1 / 60,
        good = A.bot(g, dt);
      for (const k in good) if (!(k in none)) forgotten.add(k);
      A.step(g, hand ? hand(good, t) : mood[2]({ ...none, ...good }, none, r, t), dt);
      t += dt;
      if (A.dead?.(g)) {
        deaths++;
        since = t;
        if (!A.again || ++tries >= patience) return { lost: true, at, t, deaths };
        A.again(g);
      }
      const now = A.where(g);
      if (now !== at) {
        at = now;
        if (!been.has(now)) {
          been.add(now);
          since = t;
          tries = 0;
        }
      }
      if (heard.bad || /NaN|Infinity/.test(A.look(g)))
        return { why: 'broken number', at, t, deaths, look: (heard.bad ? heard.bad + '   ' : '') + A.look(g) };
      if (t - since > limit) return { why: 'stuck', at, t, deaths, look: A.look(g) };
    }
    return { t, deaths };
  } finally {
    Math.random = real;
  }
}
const mean = l => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(0) : '-');

if (balance) {
  let bad = 0;
  const none = A.idle(),
    lazy = [
      { name: 'doing nothing', only: {} },
      ...Object.keys(none)
        .filter(k => none[k] === false)
        .map(k => ({ name: `only holding ${k}`, only: { [k]: true } })),
    ],
    rounds = (who, level, most, ms) => {
      const got = [],
        t0 = performance.now();
      while (got.length < most && (!got.length || performance.now() - t0 < ms)) got.push(play(first + got.length, level, who));
      const won = got.filter(g => !g.lost && !g.why);
      return { got, won: won.length, odd: got.filter(g => g.why).length, t: mean(got.map(g => g.t)) };
    };
  for (const level of levels) {
    const ms = (secs * 1000) / levels.length,
      name = level ? level + '  ' : '';
    for (const who of HANDS) {
      const R = rounds(who, level, Math.min(max, 200), (ms * 0.8) / 3),
        n = R.got.length;
      bad += R.odd;
      console.log(
        `${name}${who.name.padEnd(9)} ${n} rounds: ${R.won} won (${Math.round((R.won / n) * 100)} %), ${n - R.won - R.odd} lost or given up, ${R.odd} stuck. ${R.t} s and ${(R.got.reduce((a, g) => a + g.deaths, 0) / n).toFixed(1)} deaths on average`,
      );
    }
    const easy = lazy.map(who => ({ who, R: rounds(who, level, 5, (ms * 0.2) / lazy.length) })).filter(x => x.R.won);
    for (const { who, R } of easy) console.log(`${name}WINS WITHOUT PLAYING: ${who.name}, ${R.won} of ${R.got.length} rounds`);
    if (!easy.length) console.log(`${name}nobody wins by doing nothing or by holding one button`);
    bad += easy.length;
  }
  if (forgotten.size) console.log(`idle() does not name ${[...forgotten].join(', ')}`);
  process.exit(bad ? 1 : 0);
}

const t0 = performance.now(),
  bad = [],
  ok = [];
let n = 0;
while (n < max && (n < 1 || performance.now() - t0 < secs * 1000)) {
  const seed = first + n,
    level = levels[n % levels.length],
    r = play(seed, level);
  n++;
  (r.why ? bad : ok).push({ seed, level, ...r });
}
for (const b of bad.slice(0, 8))
  console.log(
    `${b.why.toUpperCase()}  seed ${b.seed}${b.level ? ' ' + b.level : ''}  at "${b.at}" after ${b.t.toFixed(0)} s, ${b.deaths} deaths\n    ${b.look}`,
  );
if (forgotten.size)
  console.log(`idle() does not name ${[...forgotten].join(', ')}: nobody lets go of it, and nobody presses it by accident`);
const by = {};
for (const b of bad) by[b.at] = (by[b.at] || 0) + 1;
const lost = ok.filter(r => r.lost).length;
console.log(
  `${careful ? 'careful' : 'clumsy'}: ${n} runs, ${bad.length} stuck or broken${
    bad.length
      ? ' (' +
        Object.entries(by)
          .map(([k, v]) => `${v} at "${k}"`)
          .join(', ') +
        ')'
      : ''
  }${lost ? `, ${lost} lost or given up` : ''}. Finished runs took ${mean(ok.map(r => r.t))} s and ${mean(ok.map(r => r.deaths))} deaths on average.`,
);
process.exit(bad.length ? 1 : 0);
