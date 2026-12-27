/**
 * Lets you see a film although you can only look at still pictures: contact sheets, plus numbers that say where to look closely.
 *
 *   node look.mjs <film.mp4> [--out sheet.jpg]                         the whole film as 24 small pictures, and what looks suspicious
 *   node look.mjs <film.mp4> --from 3.2 --to 4.4 [--cols 6]            every frame between two times, large enough to judge
 *
 * Marked in the numbers: JUMP (one frame differs far more than its neighbours: a cut, a teleport, a camera snap), FREEZE (nothing
 * moves for a while although it moved before and after), FLASH (brightness leaps and comes back). It finds mistakes, not beauty,
 * and it hears nothing. Open the sheets and look at them yourself; small previews hide things, so check anything odd at full size.
 * Needs ffmpeg and ffprobe.
 */
import { execFileSync } from 'node:child_process';
import { cli, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (!rest[0]) await usage(import.meta.url);
const film = rest[0],
  sh = (c, a) => execFileSync(c, a, { maxBuffer: 1 << 30 });
const info = JSON.parse(
    sh('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,avg_frame_rate:format=duration',
      '-of',
      'json',
      film,
    ]),
  ),
  { width: W, height: H } = info.streams[0],
  [a, b] = info.streams[0].avg_frame_rate.split('/').map(Number),
  fps = a / b,
  len = +info.format.duration;
const sheet = (from, to, count, cols, out) => {
  const rate = count / Math.max(0.01, to - from),
    wide = Math.min(W, Math.floor(2400 / cols));
  sh('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-ss',
    String(from),
    '-t',
    String(to - from),
    '-i',
    film,
    '-vf',
    `fps=${rate},scale=${wide}:-2,tile=${cols}x${Math.ceil(count / cols)}:padding=4`,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    out,
  ]);
  return out;
};

if (opt('from') !== undefined) {
  const from = +opt('from'),
    to = Math.min(len, +opt('to', from + 1)),
    n = Math.max(1, Math.min(60, Math.round((to - from) * fps))),
    cols = +opt('cols', 6);
  console.log(
    sheet(from, to, n, cols, opt('out', film.replace(/\.\w+$/, '') + `-${from}-${to}.jpg`)),
    `: ${n} frames, ${(((to - from) / n) * 1000).toFixed(0)} ms apart, left to right, top to bottom`,
  );
  process.exit(0);
}

const w = 96,
  h = Math.round((w * H) / W / 2) * 2,
  raw = sh('ffmpeg', ['-loglevel', 'error', '-i', film, '-vf', `scale=${w}:${h}`, '-pix_fmt', 'gray', '-f', 'rawvideo', '-']),
  size = w * h,
  N = Math.floor(raw.length / size),
  move = new Float32Array(N),
  light = new Float32Array(N);
for (let i = 0; i < N; i++) {
  let d = 0,
    s = 0;
  for (let j = 0; j < size; j++) {
    const v = raw[i * size + j];
    s += v;
    if (i) d += Math.abs(v - raw[(i - 1) * size + j]);
  }
  move[i] = d / size;
  light[i] = s / size;
}
const median = (i, r) => {
    const l = [];
    for (let k = Math.max(1, i - r); k <= Math.min(N - 1, i + r); k++) if (k !== i) l.push(move[k]);
    return l.sort((x, y) => x - y)[l.length >> 1] || 0;
  },
  marks = [],
  add = (kind, i, j, n) => {
    const m = marks.at(-1);
    if (m && m.kind === kind && i - m.j < fps * 0.2) {
      m.j = j;
      m.n = Math.max(m.n, n);
    } else marks.push({ kind, i, j, n });
  };
for (let i = 1; i < N; i++) {
  const m = median(i, Math.round(fps / 4));
  if (move[i] > 5 && move[i] > m * 4 + 2) add('JUMP', i, i, move[i] / (m || 0.1));
}
for (let i = 1; i < N; i++)
  if (move[i] < 0.02) {
    let j = i;
    while (j + 1 < N && move[j + 1] < 0.02) j++;
    if ((j - i + 1) / fps >= 0.25 && i > 2 && j < N - 3) add('FREEZE', i, j, (j - i + 1) / fps);
    i = j;
  }
for (let i = 2; i < N - 2; i++)
  for (const s of [1, 2, 3, 4])
    if (i + s < N) {
      const up = light[i] - light[i - 1],
        back = light[i + s - 1] - light[i + s];
      if (Math.abs(up) > 14 && Math.abs(back) > 14 && up * back > 0) {
        add('FLASH', i, i + s, Math.abs(up));
        break;
      }
    }
const T = i => (i / fps).toFixed(2) + ' s',
  out = sheet(0, len, 24, 6, opt('out', film.replace(/\.\w+$/, '') + '-sheet.jpg'));
console.log(`${out}: 24 pictures, one every ${(len / 24).toFixed(2)} s\n${W}x${H}, ${fps.toFixed(0)} frames a second, ${len.toFixed(1)} s`);
if (!marks.length) console.log('Nothing suspicious in the numbers.');
for (const m of marks.sort((x, y) => x.i - y.i).slice(0, 24))
  console.log(
    `${m.kind.padEnd(6)} ${T(m.i)}${m.j > m.i ? ' to ' + T(m.j) : ''}  ${m.kind === 'JUMP' ? m.n.toFixed(0) + ' times its neighbours' : m.kind === 'FREEZE' ? m.n.toFixed(2) + ' s without any movement' : 'brightness leaps by ' + m.n.toFixed(0) + ' of 255'}   look: --from ${Math.max(0, m.i / fps - 0.2).toFixed(2)} --to ${Math.min(len, m.j / fps + 0.2).toFixed(2)}`,
  );
