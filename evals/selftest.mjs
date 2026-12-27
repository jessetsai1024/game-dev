/**
 * Runs every tool of this skill once and checks that it finds what it has to find. About a minute, no key, no cost, nothing is published.
 *
 *   npm i --no-save puppeteer-core && node evals/selftest.mjs [name of one check]
 *
 * The practice game in evals/files/moth-cellar is full of mistakes, so most tools have to fail here, each for the right reason: a tool that
 * reports nothing on that game is broken. Needs Chrome, ffmpeg and puppeteer-core, like the tools themselves.
 * It says nothing about whether the skill helps anybody; that is what evals.json is for.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lanes } from '../scripts/lib/page.mjs';

const here = dirname(fileURLToPath(import.meta.url)),
  tool = n => join(here, '../scripts', n + '.mjs'),
  room = await mkdtemp(join(tmpdir(), 'game-dev-')),
  at = (...p) => join(room, ...p),
  start = "document.getElementById('start').click()";

// The practice game with the openings the tools need: __did next to each effect, and handles for the end and for the sounds
await cp(join(here, 'files/moth-cellar'), at('game'), { recursive: true });
async function open(file, pairs) {
  let s = (await readFile(at('game/src', file), 'utf8')).replaceAll('\r\n', '\n');
  for (const [a, b] of pairs) {
    if (!s.includes(a)) throw new Error(`${file} has changed, not found: ${a}`);
    s = s.replace(a, b);
  }
  await writeFile(at('game/src', file), s);
}
await open('game.js', [
  ['if (l > 0.2) h.face =', "if (l > 0.2) globalThis.__did?.push(input.run ? 'run' : 'walk');\n    if (l > 0.2) h.face ="],
  ["this.emit('swing', h);", "this.emit('swing', h);\n      globalThis.__did?.push('swing');"],
]);
await open('main.js', [["    toast('Paused');", "    toast('Paused');\n    globalThis.__did?.push('pause');"]]);
await writeFile(
  at('game/src/main.js'),
  (await readFile(at('game/src/main.js'), 'utf8')) +
    '\nif (globalThis.__test) Object.assign(__test, { sound, finish: () => game.finish() });\n',
);
const json = (n, v) => writeFile(at(n), JSON.stringify(v));
await json('controls.json', [
  { name: 'walk', expect: 'walk', key: 'KeyD', stick: [1, 0, 0, 0], drag: ['#thumb', 40, 0], hold: 300 },
  { name: 'swing the net', expect: 'swing', key: 'Space', pad: 0, tap: '#swing' },
  { name: 'show the way', expect: 'guide', key: 'KeyQ', wait: 300 },
  { name: 'pause', expect: 'pause', key: 'KeyP', pad: 9 },
]);
// The same stick twice. The first takes a negative number for "no finger": fine in Chrome, dead after every second start of an iPhone's browser
const stick = (none, free, held) => `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;touch-action:none">
<div id="thumb" style="position:fixed;left:40px;bottom:60px;width:90px;height:90px;background:#446"></div><script>
let id = ${none}, x = 0;
addEventListener('pointerdown', e => { if (${free}) { id = e.pointerId; x = e.clientX; } });
addEventListener('pointermove', e => { if (${held} && e.pointerId === id && e.clientX - x > 20) globalThis.__did?.push('walk'); });
addEventListener('pointerup', e => { if (e.pointerId === id) id = ${none}; });
</script>`;
for (const [n, ...how] of [
  ['stick-bad', '-1', 'id < 0', 'id >= 0'],
  ['stick-good', 'null', 'id === null', 'id !== null'],
]) {
  await mkdir(at(n));
  await writeFile(at(n, 'index.html'), stick(...how));
}
await json('stick.json', [{ name: 'walk', expect: 'walk', drag: ['#thumb', 60, 0], hold: 300 }]);
const cover = "getComputedStyle(document.querySelector('#cover')).display";
await json('stranger.json', {
  start: '#start',
  playing: cover + " === 'none'",
  finish: '__test.finish()',
  result: cover + " !== 'none' && /out/.test(document.querySelector('#cover h1').textContent)",
});
await json('shots.json', [{ name: 'title' }, { name: 'room', do: start }, { name: 'end', do: '__test.finish()' }]);
await json('sounds.json', [
  { name: 'hit', do: "__test.sound.play('hit')", sec: 0.6 },
  { name: 'nothing', do: '0', sec: 0.3 },
]);

const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a]);
// Two seconds of moving picture that stand still for half a second and flash once
ff(
  ...['-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=2', '-filter_complex'],
  "[0]trim=0:1,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=0.5[a];[0]trim=1:2,setpts=PTS-STARTPTS,drawbox=c=white:t=fill:enable='eq(n,15)'[b];[a][b]concat=n=2",
  ...['-pix_fmt', 'yuv420p', at('odd.mp4')],
);
ff('-f', 'lavfi', '-i', 'nullsrc=size=256x256,geq=random(1)*255:128:128', '-frames:v', '1', at('noise.png'));
await mkdir(at('sounds'));
ff('-f', 'lavfi', '-i', 'sine=440:duration=1', at('sounds/beep.wav'));
ff('-f', 'lavfi', '-i', 'anullsrc=duration=1', at('sounds/silence.wav'));

// A web host on this computer, and an "upload" that copies into it
for (const v of ['v1', 'v2']) {
  await mkdir(at(v, v), { recursive: true });
  await writeFile(at(v, v, 'a.js'), `/* ${v} */`);
  await writeFile(at(v, 'index.html'), `<script src="${v}/a.js"></script>`);
}
await cp(at('v1'), at('host'), { recursive: true });
await writeFile(at('upload.mjs'), "import { cpSync } from 'node:fs';\ncpSync(process.argv[2], process.argv[3], { recursive: true });\n");
const host = createServer((q, r) => {
  try {
    r.end(readFileSync(at('host', q.url.split('?')[0].replace(/^\/$/, '/index.html'))));
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise(ok => host.listen(0, '127.0.0.1', ok));

const bed = join(here, '../examples/bug-under-the-bed.mjs');
// name, tool, arguments, exit code, what the output must contain, and files that must exist afterwards
const CHECKS = [
  ['clumsy finds the creature under the bed', 'clumsy', [bed, '--secs', '5'], 1, [/UNDER THE BED/, /[1-9]\d* stuck or broken/]],
  ['a careful player does not find it', 'clumsy', [bed, '--secs', '2', '--careful'], 0, [/ 0 stuck or broken/]],
  ['the repaired version has no dead end', 'clumsy', [bed, '--secs', '4', '--fixed'], 0, [/ 0 stuck or broken/]],
  [
    'controls: a key that is connected to nothing',
    'controls',
    [at('game'), at('controls.json'), '--setup', start],
    1,
    [/ok +walk +\[key/, /ok +walk +\[stick/, /ok +pause +\[pad/, /DEAD show the way/],
  ],
  [
    'controls: a touch button under something else',
    'controls',
    [at('game'), at('controls.json'), '--screen', 'phone', '--setup', start],
    1,
    [/ok +walk +\[drag/, /DEAD swing the net +\[tap.*covered by DIV#toast/, /with a finger there is no way to: .*pause/],
  ],
  [
    'controls: a stick that is dead when the finger has a negative number',
    'controls',
    [at('stick-bad'), at('stick.json'), '--screen', 'phone'],
    1,
    [/DEAD walk +\[drag/],
  ],
  ['controls: the same stick, repaired', 'controls', [at('stick-good'), at('stick.json'), '--screen', 'phone'], 0, [/ok +walk +\[drag/]],
  [
    'stranger: silence, and a result that vanishes',
    'stranger',
    [at('game'), at('stranger.json')],
    1,
    [
      /FAULT sound after the first tap/,
      /FAULT result while a pad button is on auto-fire/,
      /FAULT result while a finger rests/,
      /ok +three games in a row/,
    ],
  ],
  [
    'shots: a title that is cut off',
    'shots',
    [at('game'), at('shots.json'), at('shots')],
    1,
    [/desktop: 3 pictures.*nothing sticks out/, /cut off by \d+ px: h1/],
    ['shots/sheet-small.jpg'],
  ],
  ['film', 'film', [at('game'), at('film/run.mp4'), '--setup', start, '--sec', '1'], 0, [/30 frames/], ['film/run.mp4']],
  ['look: a freeze and a flash', 'look', [at('odd.mp4')], 0, [/FREEZE/, /FLASH/]],
  [
    'loudness: a sound that is silent',
    'loudness',
    [at('game'), at('sounds.json'), '--setup', '__test.sound.toggle()'],
    1,
    [/^hit +-\d/m, /nothing .*SILENT/],
  ],
  ['loudness: music that is still on', 'loudness', [at('game'), at('sounds.json')], 1, [/MIXED/]],
  ['pace', 'pace', [at('game'), '--sec', '3', '--setup', start], 0, [/your page: .*frames a second/]],
  ['preflight: a key in the page', 'preflight', [at('game')], 1, [/API key/, /elevenlabs/, /one single colour/]],
  ['image: a texture and its normal map', 'image', ['texture', at('noise.png'), at('texture')], 0, [/seams/], ['texture/noise-3x3.jpg']],
  ['sound: measuring', 'sound', ['measure', at('sounds')], 0, [/beep\.wav/, /silence\.wav/]],
  ['keys: what to ask for', 'keys', [], 0, [/no +ElevenLabs/, /elevenlabs\.io/, /openrouter\.ai/]],
  [
    'two_step_deploy',
    'two_step_deploy',
    [at('v2'), `http://127.0.0.1:${host.address().port}`, '--', process.execPath, at('upload.mjs'), '{dir}', at('host')],
    0,
    [/up to date/],
    ['host/v2/a.js'],
  ],
];

// Nobody's real keys: the test must come out the same on every computer
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/_API_KEY$/.test(k)));
const run = args =>
  new Promise(done => {
    const c = spawn(process.execPath, args, { env });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', b => (out += b));
    const late = setTimeout(() => c.kill(), 240000);
    c.on('close', code => {
      clearTimeout(late);
      done({ code, out });
    });
  });

const queue = CHECKS.filter(c => !process.argv[2] || c[0].includes(process.argv[2]) || c[1] === process.argv[2]);
let bad = 0;
await Promise.all(
  Array.from({ length: lanes(3) }, async () => {
    for (let c; (c = queue.shift());) {
      const [name, script, args, code, words, files = []] = c,
        t = Date.now(),
        r = await run([tool(script), ...args]),
        wrong = [
          ...(r.code === code ? [] : [`exit code ${r.code}, expected ${code}`]),
          ...words.filter(w => !w.test(r.out)).map(w => `missing in the output: ${w}`),
          ...files.filter(f => !existsSync(at(f))).map(f => `was not written: ${f}`),
        ];
      console.log(`${wrong.length ? 'WRONG' : 'ok   '} ${name}  (${((Date.now() - t) / 1000).toFixed(0)} s)`);
      if (!wrong.length) continue;
      bad++;
      for (const w of wrong) console.log('      ' + w);
      console.log(
        r.out
          .trim()
          .split('\n')
          .slice(-14)
          .map(l => '      | ' + l.slice(0, 220))
          .join('\n'),
      );
    }
  }),
);
host.close();
await rm(room, { recursive: true, force: true, maxRetries: 5 });
console.log(bad ? `${bad} of the tools do not work here` : `every tool works on ${process.platform}`);
process.exit(bad ? 1 : 0);
