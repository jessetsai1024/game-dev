/**
 * Pictures: concept art, textures, icons. And what a texture needs before it can cover a wall.
 *
 *   node image.mjs make    <prompt.txt> <out.png> [--size 1536x1024] [--quality medium] [--from ref.png,other.png] [--dry]
 *   node image.mjs texture <texture.png> <out folder> [--height height.png] [--depth 2.5]      does it tile? plus a normal map and small files
 *
 *   --from   change these pictures instead of starting from nothing (the first one is the one that changes)
 *   --model  another model, by default OpenAI's gpt-image-2.6-flare; --via openai or openrouter when both keys are there
 *
 * The key comes from OPENROUTER_API_KEY or OPENAI_API_KEY; the same model costs the same in both places. `texture` is free: it measures
 * the seams, computes a normal map from the brightness (or from a height map you asked for), and lays the texture out 3 x 3, which shows
 * the real problem: repetition. Needs ffmpeg for `texture`.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, parse } from 'node:path';
import { cli, usage } from './lib/page.mjs';

const { rest, opt } = cli(),
  [what, from, to] = rest;
if (!to || !['make', 'texture'].includes(what)) await usage(import.meta.url);

// Both return the answer of the service: { data: [{ b64_json }], usage }
async function send(url, key, body) {
  const head = { Authorization: 'Bearer ' + key };
  if (!(body instanceof FormData)) {
    body = JSON.stringify(body);
    head['Content-Type'] = 'application/json';
  }
  const r = await fetch(url, { method: 'POST', headers: head, body }),
    d = await r.json().catch(() => ({}));
  if (!r.ok || !d.data?.[0]?.b64_json) {
    console.error(r.status, JSON.stringify(d.error || d).slice(0, 400));
    process.exit(1);
  }
  return d;
}
const kind = f => (/\.jpe?g$/i.test(f) ? 'image/jpeg' : /\.webp$/i.test(f) ? 'image/webp' : 'image/png');

async function openrouter(o, refs) {
  const pics = await Promise.all(refs.map(async f => `data:${kind(f)};base64,${(await readFile(f)).toString('base64')}`)),
    body = { ...o, model: o.model.includes('/') ? o.model : 'openai/' + o.model };
  if (pics.length) body.input_references = pics.map(url => ({ type: 'image_url', image_url: { url } }));
  return send('https://openrouter.ai/api/v1/images', process.env.OPENROUTER_API_KEY, body);
}
async function openai(o, refs) {
  if (!refs.length) return send('https://api.openai.com/v1/images/generations', process.env.OPENAI_API_KEY, o);
  const body = new FormData();
  for (const [k, v] of Object.entries(o)) body.append(k, v);
  for (const f of refs) body.append('image[]', new Blob([await readFile(f)], { type: kind(f) }), basename(f));
  return send('https://api.openai.com/v1/images/edits', process.env.OPENAI_API_KEY, body);
}

if (what === 'make') {
  const o = {
      model: String(opt('model', 'gpt-image-2.6-flare')),
      prompt: await readFile(from, 'utf8'),
      size: String(opt('size', '1024x1024')),
      quality: String(opt('quality', 'medium')),
    },
    refs = String(opt('from', '')).split(',').filter(Boolean),
    via = opt('via') || (process.env.OPENAI_API_KEY ? 'openai' : 'openrouter');
  console.log(`${o.model}, ${o.size}, ${o.quality}, through ${via}`);
  if (opt('dry')) {
    console.log('Nothing was spent. In December 2026 a medium 1024x1024 cost 0.04 USD, the best quality in 1792x1008 0.15 USD.');
    process.exit(0);
  }
  if (!process.env[via === 'openai' ? 'OPENAI_API_KEY' : 'OPENROUTER_API_KEY']) {
    console.error('No key for pictures is set. Run keys.mjs and ask the person you work for.');
    process.exit(1);
  }
  const d = await (via === 'openai' ? openai : openrouter)(o, refs);
  await mkdir(dirname(to), { recursive: true });
  await writeFile(to, Buffer.from(d.data[0].b64_json, 'base64'));
  const paid = d.usage?.cost !== undefined ? `${(+d.usage.cost).toFixed(3)} USD` : `${d.usage?.output_tokens ?? '?'} output tokens`;
  console.log(`${to}, ${paid}. Now open it and look at it.`);
  process.exit(0);
}
const FF = (a, input) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { input, maxBuffer: 1 << 30 }),
  S = 1024,
  load = (f, pix, n) => {
    const b = FF(['-i', f, '-vf', `scale=${S}:${S}`, '-pix_fmt', pix, '-f', 'rawvideo', '-']);
    if (b.length !== S * S * n) throw new Error('cannot read ' + f);
    return b;
  };
await mkdir(to, { recursive: true });
const rgb = load(from, 'rgb24', 3),
  g = new Float32Array(S * S);
for (let i = 0; i < S * S; i++) g[i] = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 765;
const at = (h, x, y) => h[((y + S) % S) * S + ((x + S) % S)];
let ex = 0,
  ey = 0,
  nx = 0,
  ny = 0;
for (let k = 0; k < S; k++) {
  ex += Math.abs(at(g, 0, k) - at(g, S - 1, k));
  ey += Math.abs(at(g, k, 0) - at(g, k, S - 1));
  for (let j = 1; j < S; j += 7) {
    nx += Math.abs(at(g, j, k) - at(g, j - 1, k));
    ny += Math.abs(at(g, k, j) - at(g, k, j - 1));
  }
}
const n7 = Math.ceil((S - 1) / 7),
  sx = ex / (nx / n7),
  sy = ey / (ny / n7);
console.log(
  `seams: ${sx.toFixed(2)} left-right, ${sy.toFixed(2)} top-bottom (1 = like any other place in the picture; up to 1.5 nobody sees it; above 2 ask for a new one)`,
);
let h = g;
if (opt('height')) {
  const b = load(opt('height'), 'gray', 1);
  h = Float32Array.from(b, v => v / 255);
}
const soft = new Float32Array(S * S);
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    let s = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += at(h, x + i, y + j) * (2 - Math.abs(i)) * (2 - Math.abs(j));
    soft[y * S + x] = s / 16;
  }
const k = +opt('depth', 2.5) * 4,
  nm = Buffer.alloc(S * S * 3);
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const a = (at(soft, x - 1, y) - at(soft, x + 1, y)) * k,
      b = (at(soft, x, y + 1) - at(soft, x, y - 1)) * k,
      l = Math.hypot(a, b, 1),
      i = (y * S + x) * 3;
    nm[i] = ((a / l) * 0.5 + 0.5) * 255;
    nm[i + 1] = ((b / l) * 0.5 + 0.5) * 255;
    nm[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
  }
// Many ffmpeg builds (Homebrew's, for one) come without WebP; JPEG without colour subsampling is the next best thing, also for normal maps
const webp = / libwebp /.test(execFileSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' })),
  ext = webp ? 'webp' : 'jpg',
  enc = q => (webp ? ['-c:v', 'libwebp', '-quality', q] : ['-pix_fmt', 'yuvj444p', '-q:v', q > 85 ? '2' : '4']);
const name = parse(from).name,
  raw = ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${S}x${S}`, '-i', '-'];
for (const s of [1024, 512]) {
  FF([...raw, '-vf', `scale=${s}:${s}`, ...enc('80'), join(to, `${name}-${s}.${ext}`)], rgb);
  FF([...raw, '-vf', `scale=${s}:${s}`, ...enc('88'), join(to, `${name}-normal-${s}.${ext}`)], nm);
}
FF(
  [...raw, '-vf', 'scale=420:420,tile=3x3', '-frames:v', '1', '-q:v', '3', join(to, name + '-3x3.jpg')],
  Buffer.concat(Array(9).fill(rgb)),
);
console.log(
  `${to}: colour and normal map (${ext}) in 1024 and 512, and ${name}-3x3.jpg. Open that one: if you can see where the pattern repeats, so will the player.`,
);
