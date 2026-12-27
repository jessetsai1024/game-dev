/**
 * Measures how loud each sound really is in the running page, and how much of it a phone speaker can play. For sounds that are computed
 * in the page as well as for files. Nothing is played aloud.
 *
 *   node loudness.mjs <folder or address> <sounds.json> [--setup "music.off()"] [--path "?test"]
 *
 * sounds.json, in the order in which they SHOULD be loud:
 *   [ { "name": "kill", "do": "sound.play('kill')", "sec": 1.2 }, { "name": "step", "do": "sound.play('step')" } ]
 *   do    JavaScript that plays it, through everything the player hears it through        sec   how long to listen (default 1)
 *
 * The number is the loudest tenth of a second, weighted roughly like the ear (LUFS). The second one is the same without everything below
 * 280 Hz. Compare the numbers with each other, not with those of another tool. Switch the music off first, or you measure the music; the
 * script listens for a moment before each sound, and says so when something else was sounding already.
 * Anything that is out of order gets a remark; whether it is meant that way is up to you.
 */
import { readFile } from 'node:fs/promises';
import { cli, knock, open, site, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (rest.length < 2) await usage(import.meta.url);
const list = JSON.parse(await readFile(rest[1], 'utf8')),
  S = await site(rest[0], opt('path', '')),
  B = await open(),
  nap = ms => new Promise(r => setTimeout(r, ms));

// Runs in the page before the game: whatever goes to the loudspeaker passes here first
function wire() {
  const heard = (window.__heard = { on: false, all: [], phone: [], rate: 48000 });
  for (const n of ['AudioContext', 'webkitAudioContext']) {
    const A = window[n];
    if (!A) continue;
    window[n] = class extends A {
      constructor(...a) {
        super(...a);
        heard.rate = this.sampleRate;
        const filter = (type, f, more = {}) => {
            const b = this.createBiquadFilter();
            b.type = type;
            b.frequency.value = f;
            for (const k in more) b[k].value = more[k];
            return b;
          },
          gate = this.createGain(),
          // The two filters of the loudness standard, near enough for comparing sounds with each other. Q is in dB here
          shelf = filter('highshelf', 1682, { gain: 4 }),
          low = filter('highpass', 38, { Q: -6 }),
          cut1 = filter('highpass', 280, { Q: -3 }),
          cut2 = filter('highpass', 280, { Q: -3 });
        gate.connect(super.destination);
        gate.connect(shelf).connect(low);
        low.connect(cut1).connect(cut2);
        for (const [from, to] of [
          [low, heard.all],
          [cut2, heard.phone],
        ]) {
          const p = this.createScriptProcessor(1024, 2, 1);
          p.onaudioprocess = e => {
            if (!heard.on) return;
            const l = e.inputBuffer.getChannelData(0),
              r = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : l;
            let s = 0,
              top = 0;
            for (let i = 0; i < l.length; i++) {
              s += l[i] * l[i] + r[i] * r[i];
              top = Math.max(top, Math.abs(l[i]), Math.abs(r[i]));
            }
            to.push([s / l.length, top]);
          };
          from.connect(p).connect(super.destination);
        }
        Object.defineProperty(this, 'destination', { value: gate });
      }
    };
  }
}

// Loudest tenth of a second, from the energies of blocks of 1024 samples
const loudest = (blocks, rate) => {
  const n = Math.max(1, Math.round((0.1 * rate) / 1024));
  let best = 0;
  for (let i = 0; i + n <= blocks.length; i++) best = Math.max(best, blocks.slice(i, i + n).reduce((s, b) => s + b[0], 0) / n);
  return -0.691 + 10 * Math.log10(best + 1e-10);
};

const got = [];
let trouble = [];
try {
  const p = await B.page();
  await p.evaluateOnNewDocument(wire);
  await p.goto(S.url, { waitUntil: 'load' });
  await nap(600);
  await knock(p, B);
  await nap(500);
  if (opt('setup')) await p.evaluate(opt('setup'));
  await nap(500);
  for (const s of list) {
    const h = await p.evaluate(
      async (js, ms) => {
        const H = window.__heard,
          listen = async ms => {
            H.all.length = H.phone.length = 0;
            H.on = true;
            await new Promise(r => setTimeout(r, ms));
            H.on = false;
            return { all: [...H.all], phone: [...H.phone] };
          },
          before = await listen(250);
        (0, eval)(js);
        return { ...(await listen(ms)), before: before.all, rate: H.rate };
      },
      s.do,
      (s.sec || 1) * 1000,
    );
    got.push({
      name: s.name,
      db: loudest(h.all, h.rate),
      phone: loudest(h.phone, h.rate),
      before: loudest(h.before, h.rate),
      peak: Math.max(0, ...h.all.map(b => b[1])),
    });
    await nap(250);
  }
  trouble = p.trouble;
} finally {
  await B.close();
  S.close();
}
const rank = key => new Map([...got].sort((a, b) => b[key] - a[key]).map((g, i) => [g.name, i + 1])),
  R = rank('db'),
  P = rank('phone');
console.log('sound'.padEnd(22), 'loudness'.padStart(9), 'on a phone'.padStart(11), ' place wanted, here, on a phone');
got.forEach((g, i) => {
  const here = R.get(g.name),
    phone = P.get(g.name),
    say = [];
  if (g.db < -70) say.push('SILENT');
  else if (g.before > g.db - 10)
    say.push(`MIXED with something that was sounding before (${g.before.toFixed(1)}): switch it off with --setup`);
  if (g.peak >= 0.99) say.push('clips');
  if (g.db > -70 && here - (i + 1) >= 3) say.push('quieter than it should be');
  if (g.db > -70 && phone - here >= 3) say.push('disappears on a phone: give it more between 300 and 2,000 Hz');
  console.log(
    g.name.padEnd(22),
    g.db.toFixed(1).padStart(9),
    g.phone.toFixed(1).padStart(11),
    `  ${i + 1}, ${here}, ${phone}`.padEnd(14),
    say.join('; '),
  );
});
for (const x of new Set(trouble)) console.log('the page said:', x);
process.exit(got.some(g => g.db < -70 || g.before > g.db - 10) ? 1 : 0);
