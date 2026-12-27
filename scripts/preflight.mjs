/**
 * Checks a finished build before the world sees it.
 *
 *   node preflight.mjs <build folder> [--url https://the-public-address] [--forbid "my name,my-account,secret level"] [--online]
 *
 *   --url      the public address; share pictures must use it in full
 *   --forbid   words that must not appear anywhere (names, account names, test addresses, spoilers)
 *   --online   also download every file from --url and compare it with this folder, byte by byte
 *
 * Looks for: keys and personal paths in any file, a first page too big for link previews, missing or wrong share tags, a blank share
 * picture (needs ffmpeg), files too big for common hosts, files that are mentioned but missing, leftovers of testing. Exit code 1 when
 * something must be fixed.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { homedir, userInfo } from 'node:os';
import { existsSync } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { cli, usage } from './lib/page.mjs';

const { rest, opt } = cli();
if (!rest[0]) await usage(import.meta.url);
const dir = rest[0],
  url = String(opt('url', '')).replace(/\/$/, ''),
  must = [],
  should = [],
  MB = 1048576;
const files = [];
const walk = async d => {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.name === '.DS_Store' || e.name === '.git' || e.name === 'node_modules') {
      must.push(`${relative(dir, p)} does not belong in a build`);
      continue;
    }
    e.isDirectory() ? await walk(p) : files.push(p);
  }
};
await walk(dir);
const name = p => relative(dir, p).split(sep).join('/');
// How much the brightness varies in a picture, 0 to 255; null without ffmpeg
const spread = f => {
  try {
    const b = execFileSync('ffmpeg', [
        '-v',
        'error',
        '-i',
        f,
        '-vf',
        'scale=48:27',
        '-frames:v',
        '1',
        '-pix_fmt',
        'gray',
        '-f',
        'rawvideo',
        '-',
      ]),
      mean = b.reduce((s, v) => s + v, 0) / b.length;
    return Math.sqrt(b.reduce((s, v) => s + (v - mean) ** 2, 0) / b.length);
  } catch {
    return null;
  }
};
const KEYS = [
  [/sk-(?:proj-|or-v1-|ant-)?[A-Za-z0-9_-]{20,}/, 'an API key (sk-...)'],
  [/\bsk_[A-Za-z0-9_]{24,}/, 'an API key (sk_...)'],
  [/AIza[0-9A-Za-z_-]{30,}/, 'a Google API key'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
  [/xi-api-key["']?\s*[:,]\s*["'][^"']{12,}/, 'an ElevenLabs key'],
  [/AKIA[0-9A-Z]{16}/, 'an AWS key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY/, 'a private key'],
  [/["'](?:Authorization|authorization)["']\s*:\s*["']Bearer [^"'$]{12,}/, 'a Bearer token'],
];
const user = userInfo().username,
  // The home folder as it stands, and as Windows paths look inside JavaScript
  home = [homedir(), homedir().replaceAll('\\', '/'), homedir().replaceAll('\\', '\\\\')],
  words = [...new Set(home), user.length > 3 ? user : '', ...String(opt('forbid', '')).split(',')].map(s => s.trim()).filter(Boolean),
  text = /\.(html|js|mjs|css|json|svg|txt|map|webmanifest|xml|wgsl|glsl|md)$/;
let total = 0;
for (const p of files) {
  const b = await readFile(p),
    n = name(p);
  total += b.length;
  const s = b.toString('latin1'),
    low = s.toLowerCase();
  for (const [re, what] of KEYS)
    if (re.test(s))
      must.push(
        `${n} contains ${what}. Anybody who opens the game can take it. Make the assets beforehand and ship files; and revoke this key`,
      );
  const utf = text.test(n) ? b.toString('utf8').toLowerCase() : low;
  for (const w of words) if (utf.includes(w.toLowerCase())) must.push(`${n} contains "${home.includes(w) ? 'your home folder path' : w}"`);
  if (b.length > 25 * MB) must.push(`${n} is ${(b.length / MB).toFixed(1)} MB; Cloudflare Pages refuses files over 25 MB`);
  if (/\.map$/.test(n)) should.push(`${n}: source maps show your source code; leave them out unless you want that`);
  if (/\.(m?js|html)$/.test(n))
    for (const h of new Set(
      s.match(/api\.(?:elevenlabs\.io|openai\.com|anthropic\.com)|openrouter\.ai\/api|generativelanguage\.googleapis\.com/g) || [],
    ))
      must.push(
        `${n} calls ${h} from the player's browser. That needs a key every player can read, and every player spends your money: generate the files beforehand`,
      );
  if (extname(n) === '.js' && /localhost:\d+|127\.0\.0\.1/.test(s)) should.push(`${n} mentions localhost`);
}
const index = join(dir, 'index.html');
if (!existsSync(index)) must.push('no index.html');
else {
  const h = await readFile(index, 'utf8'),
    size = Buffer.byteLength(h),
    tag = k =>
      new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)`, 'i').exec(h)?.[1] ??
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i').exec(h)?.[1];
  if (size > 1.8 * MB)
    must.push(
      `index.html is ${(size / MB).toFixed(1)} MB. X reads at most 2 MB of a page, so the link gets no picture: move the data into separate files`,
    );
  for (const k of ['og:title', 'og:description', 'og:image'])
    if (!tag(k)) must.push(`index.html has no ${k}: the link looks empty when somebody shares it`);
  if (tag('twitter:card') !== 'summary_large_image') must.push('twitter:card is not summary_large_image: the picture stays small');
  const img = tag('og:image');
  if (img && !/^https:\/\//.test(img))
    (url ? must : should).push(
      'og:image must be a full https address, not a relative path; you can fill it in as soon as the address is known',
    );
  if (img && url && !img.startsWith(url)) must.push(`og:image does not point to ${url}`);
  if (img) {
    const f = join(dir, img.replace(/^https?:\/\/[^/]+/, '').split('?')[0]);
    if (!existsSync(f)) must.push(`the share picture ${name(f)} is missing`);
    else if ((await stat(f)).size > 5 * MB) must.push('the share picture is over 5 MB');
    else {
      const flat = spread(f);
      if (flat !== null && flat < 8) must.push('the share picture is almost one single colour: open it and look');
    }
  }
  if (/noindex/i.test(h)) should.push('index.html says noindex: search engines will skip it');
  if (!/<title>[^<]+/.test(h)) must.push('index.html has no title');
  if (!/name=["']viewport/.test(h)) must.push('index.html has no viewport tag: phones will show a tiny desktop page');
  if (!/<html[^>]+lang=/.test(h)) should.push('html has no lang attribute');
}
const have = new Set(files.map(name));
for (const p of files.filter(p => /\.(html|css|js|mjs|json|webmanifest)$/.test(p))) {
  const s = await readFile(p, 'utf8'),
    base = name(p).split('/').slice(0, -1);
  for (const m of s.matchAll(/(?:src|href)=["']([^"'#?:]+\.[a-z0-9]{2,5})["'?]|url\(["']?([^"')#?:]+\.[a-z0-9]{2,5})/g)) {
    const r = m[1] || m[2],
      q = r.startsWith('/')
        ? r.slice(1)
        : [...base, ...r.split('/')].reduce((a, x) => (x === '..' ? a.slice(0, -1) : x === '.' ? a : [...a, x]), []).join('/');
    if (!/\$\{|^\/\//.test(r) && !have.has(q)) must.push(`${name(p)} asks for ${r}, which is not in the build`);
  }
}
if (opt('online')) {
  if (!url) must.push('--online needs --url');
  else {
    let k = 0;
    const left = [...files],
      work = async () => {
        for (let p; (p = left.pop());) {
          const n = name(p);
          if (/^(_headers|_redirects|404\.html)$/.test(n)) continue;
          try {
            const r = await fetch(`${url}/${n === 'index.html' ? '' : n}`, { cache: 'no-store' }),
              b = Buffer.from(await r.arrayBuffer()),
              sha = x => createHash('sha1').update(x).digest('hex');
            if (r.status !== 200 || sha(b) !== sha(await readFile(p))) must.push(`${n} is different online (${r.status})`);
            else k++;
          } catch (e) {
            must.push(`${n} cannot be reached online: ${e.message}`);
          }
        }
      };
    await Promise.all(Array.from({ length: 12 }, work));
    const no = await fetch(url + '/no-such-file-' + Date.now());
    if (no.status === 200)
      should.push('the host answers 200 for files that do not exist, so a missing file will look like a broken one; add a 404.html');
    console.log(`${k} files are the same online`);
  }
}
console.log(`${files.length} files, ${(total / MB).toFixed(1)} MB`);
for (const m of [...new Set(must)]) console.log('FIX    ' + m);
for (const s of [...new Set(should)]) console.log('maybe  ' + s);
if (!must.length) console.log('ready');
process.exit(must.length ? 1 : 0);
