/**
 * Puts a new version online without anybody ever catching it half finished.
 *
 *   node two_step_deploy.mjs <build folder> <https://public-address> [--keep .cache/releases] -- <deploy command with {dir}>
 *   example: ... -- npx wrangler pages deploy {dir} --project-name my-game --branch main
 *
 * Why: right after a deploy the new index.html is often reachable a minute before the files it needs. Whoever opens the game in
 * that minute gets missing models and silent music. So: first upload everything new under the OLD index.html, wait until every
 * new file really arrives, only then switch index.html, then compare every file with this folder.
 * Needs builds whose file names change with their content (a hash in the name or in the folder), so old and new can sit side by side.
 *
 *   --keep   folder that remembers the files of the last three releases and uploads them too. Without it, somebody who is in the
 *            middle of a game when you deploy cannot load the next level, because its files are gone.
 *
 * Publishing is visible to the whole world: run this only after the person you work for said yes to this release.
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { cli, usage } from './lib/page.mjs';

const { rest, opt } = cli(),
  cmd = opt('--');
if (rest.length < 2 || !cmd?.length) await usage(import.meta.url);
const [src, address] = rest,
  url = address.replace(/\/$/, ''),
  sha = b => createHash('sha1').update(b).digest('hex'),
  nap = ms => new Promise(r => setTimeout(r, ms));
const list = async d => {
  const out = [],
    go = async x => {
      for (const e of await readdir(x, { withFileTypes: true }))
        e.isDirectory() ? await go(join(x, e.name)) : out.push(relative(d, join(x, e.name)).split(sep).join('/'));
    };
  await go(d);
  return out.filter(f => !/(^|\/)(_headers|_redirects|404\.html|\.DS_Store)$/.test(f));
};
const get = async f => {
  try {
    const r = await fetch(`${url}/${f === 'index.html' ? '' : f}`, { cache: 'no-store' });
    return r.status === 200 ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
};
const same = async (files, minutes = 5) => {
  let left = files;
  for (const end = Date.now() + minutes * 60000; left.length && Date.now() < end;) {
    const todo = [...left],
      again = [];
    await Promise.all(
      Array.from({ length: 14 }, async () => {
        for (let f; (f = todo.pop());) {
          const b = await get(f);
          if (!b || sha(b) !== sha(await readFile(join(dir, f)))) again.push(f);
        }
      }),
    );
    left = again;
    if (left.length) await nap(8000);
  }
  return left;
};
const put = () => {
  const a = cmd.map(c => c.replaceAll('{dir}', dir)),
    // On Windows npx and wrangler are .cmd files, which only a shell can start; there every part needs its own quotes
    win = process.platform === 'win32',
    r = win
      ? spawnSync(a.map(x => (/[\s"&|<>^]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(' '), {
          encoding: 'utf8',
          cwd: tmp,
          shell: true,
        })
      : spawnSync(a[0], a.slice(1), { encoding: 'utf8', cwd: tmp });
  if (r.status !== 0) {
    console.error((r.stdout + r.stderr).split('\n').slice(-20).join('\n'));
    throw new Error('the deploy command failed; nothing was switched');
  }
};

const tmp = await mkdtemp(join(tmpdir(), 'deploy-')),
  dir = join(tmp, 'site');
let code = 0;
try {
  await cp(resolve(src), dir, { recursive: true });
  const mine = await list(dir),
    keep = opt('keep') && resolve(opt('keep'));
  if (keep && existsSync(keep))
    for (const old of (await readdir(keep)).sort().slice(-3))
      for (const f of await list(join(keep, old)))
        if (!existsSync(join(dir, f))) {
          await mkdir(join(dir, f, '..'), { recursive: true });
          await cp(join(keep, old, f), join(dir, f));
        }
  const fresh = await readFile(join(dir, 'index.html')),
    old = await get('index.html'),
    rest2 = mine.filter(f => f !== 'index.html');
  if (old && sha(old) !== sha(fresh)) {
    console.log('1/2  uploading the new files, the old page stays');
    await writeFile(join(dir, 'index.html'), old);
    put();
    const late = await same(rest2);
    if (late.length) throw new Error(`still not reachable, so the page was NOT switched: ${late.slice(0, 5).join(', ')}`);
    await writeFile(join(dir, 'index.html'), fresh);
    console.log('2/2  every new file arrives, switching the page');
  }
  put();
  const off = await same(mine);
  if (off.length) throw new Error('different online: ' + off.slice(0, 8).join(', '));
  console.log(`${url} is up to date, ${mine.length} files compared`);
  if (keep) {
    const d = join(keep, new Date().toISOString().replace(/\D/g, '').slice(0, 14));
    await mkdir(d, { recursive: true });
    for (const f of rest2) {
      await mkdir(join(d, f, '..'), { recursive: true });
      await cp(join(resolve(src), f), join(d, f));
    }
    for (const x of (await readdir(keep)).sort().slice(0, -3)) await rm(join(keep, x), { recursive: true });
  }
} catch (e) {
  code = 1;
  console.error(String(e.message || e));
} finally {
  await rm(tmp, { recursive: true, force: true });
}
process.exit(code);
