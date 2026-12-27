/**
 * Makes the sound files for a game, and checks them for somebody who cannot hear.
 *
 *   node sound.mjs sfx     <jobs.json> <raw folder> [--dry] [--limit 3000] [--only door,step]     effects, with ElevenLabs
 *   node sound.mjs music   <jobs.json> <raw folder> [--dry] [--limit 3] [--only title]            music, with Lyria through OpenRouter
 *   node sound.mjs say     <jobs.json> <raw folder> [--dry] [--limit 3000]                        spoken lines, with ElevenLabs
 *   node sound.mjs polish  <raw folder> <out folder> [--peak -3] [--loud -18]                     cut the silence, level, save small
 *   node sound.mjs measure <folder>                                                               the numbers of every file, odd ones marked
 *
 * jobs.json for sfx     { "door-open": { "text": "Heavy steel door slides open, close, dry", "sec": 1.2, "takes": 4, "loop": false, "influence": 0.5 } }
 *           for music   { "title": { "text": "Instrumental ... about 1 minute 30 seconds", "takes": 2 } }
 *           for say     { "warn-1": { "voice": "voice id", "text": "[whispers] Do not move.", "takes": 2, "calm": 0.4 } }
 *
 * --dry says what it would cost and spends nothing: show that to the person who pays, then run it. --limit stops before spending
 * more than that (credits, or dollars for music). A file that exists is never made again, so an interrupted run just continues.
 * Keys come from the environment: ELEVENLABS_API_KEY, OPENROUTER_API_KEY. polish and measure are free and need only ffmpeg.
 * Ask for 3 or 4 takes of every effect: in our last game 1,209 takes became 299 sounds.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, parse } from 'node:path';
import { cli, usage } from './lib/page.mjs';

const { rest, opt } = cli(),
  [what, from, to] = rest;
if (!['sfx', 'music', 'say', 'polish', 'measure'].includes(what) || !from) await usage(import.meta.url);
const need = n => {
    if (!process.env[n]) {
      console.error(`${n} is not set. Run keys.mjs and ask the person you work for.`);
      process.exit(1);
    }
    return process.env[n];
  },
  nap = ms => new Promise(r => setTimeout(r, ms));
const FF = a => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { maxBuffer: 1 << 30 }),
  pcm = (f, rate = 24000) => {
    const b = FF(['-i', f, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-']);
    return new Float32Array(b.buffer, b.byteOffset, b.length >> 2);
  };

async function call(url, headers, body) {
  for (let n = 0, last = ''; ; n++) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(e => ({ ok: false, status: 503, text: async () => String(e) }));
    if (r.ok) return r;
    last = `${r.status} ${(await r.text()).slice(0, 300)}`;
    if (![429, 500, 502, 503, 504].includes(r.status) || n > 5) throw new Error(last);
    await nap(1500 * 2 ** Math.min(n, 4) * (0.6 + Math.random() * 0.8));
  }
}
const eleven = async (path, body) => {
  const r = await call(
    `https://api.elevenlabs.io/v1${path}?output_format=mp3_44100_128`,
    { 'xi-api-key': need('ELEVENLABS_API_KEY') },
    body,
  );
  return { data: Buffer.from(await r.arrayBuffer()), cost: +(r.headers.get('character-cost') || 0) };
};
const MAKE = {
  // Measured on 1,209 takes with eleven_text_to_sound_v3: 5.5 credits for each second asked for
  sfx: {
    unit: 'credits',
    guess: j => (j.sec || 4) * 5.5,
    go: j =>
      eleven('/sound-generation', {
        text: j.text,
        model_id: j.model || 'eleven_text_to_sound_v3',
        prompt_influence: j.influence ?? 0.5,
        loop: !!j.loop,
        ...(j.sec ? { duration_seconds: Math.max(0.5, Math.min(30, j.sec)) } : {}),
      }),
  },
  // At most one credit a letter; the one line we tested cost a quarter of that
  say: {
    unit: 'credits',
    guess: j => j.text.length,
    go: (j, take) =>
      eleven(`/text-to-speech/${j.voice}`, {
        text: j.text,
        model_id: j.model || 'eleven_v4',
        voice_settings: { stability: Math.max(0, (j.calm ?? 0.4) - (take % 2 ? 0 : 0.1)) },
        seed: take * 100,
      }),
  },
  music: {
    unit: 'USD',
    guess: () => 0.1,
    go: async j => {
      const r = await call(
        'https://openrouter.ai/api/v1/chat/completions',
        { Authorization: 'Bearer ' + need('OPENROUTER_API_KEY') },
        {
          model: j.model || 'google/lyria-4',
          modalities: ['text', 'audio'],
          stream: true,
          usage: { include: true },
          messages: [{ role: 'user', content: j.text }],
        },
      );
      const parts = [];
      let cost = 0,
        left = '',
        said = '';
      const dec = new TextDecoder();
      for await (const c of r.body) {
        left += dec.decode(c, { stream: true });
        const l = left.split('\n');
        left = l.pop();
        for (const x of l) {
          if (!x.startsWith('data:') || x.includes('[DONE]')) continue;
          const d = JSON.parse(x.slice(5));
          if (d.error) throw new Error(JSON.stringify(d.error).slice(0, 300));
          cost = d.usage?.cost || cost;
          for (const ch of d.choices || []) {
            const m = ch.delta || ch.message || {};
            said += m.content || '';
            if (m.audio?.data) parts.push(Buffer.from(m.audio.data, 'base64'));
          }
        }
      }
      if (!parts.length) throw new Error('no sound came back: ' + said.slice(0, 200));
      return { data: Buffer.concat(parts), cost };
    },
  },
};

if (MAKE[what]) {
  const M = MAKE[what],
    only = String(opt('only', '')).split(',').filter(Boolean),
    list = JSON.parse(await readFile(from, 'utf8')),
    jobs = [];
  if (!to) await usage(import.meta.url);
  await mkdir(to, { recursive: true });
  for (const [n, j] of Object.entries(list))
    for (let t = 1; t <= (j.takes || (what === 'sfx' ? 3 : 1)); t++) {
      const f = join(to, `${n}.${t}.mp3`);
      if ((!only.length || only.some(o => n.startsWith(o))) && !existsSync(f)) jobs.push({ n, j, t, f });
    }
  const cost = jobs.reduce((s, x) => s + M.guess(x.j), 0),
    show = v => (M.unit === 'USD' ? v.toFixed(2) + ' USD' : Math.round(v) + ' credits');
  console.log(`${jobs.length} takes of ${Object.keys(list).length} sounds, about ${show(cost)}${opt('dry') ? '. Nothing was spent.' : ''}`);
  if (opt('dry') || !jobs.length) process.exit(0);
  const limit = +opt('limit', Infinity);
  if (cost > limit) {
    console.error(`That is over the limit of ${show(limit)}. Ask before raising it.`);
    process.exit(1);
  }
  let spent = 0,
    done = 0;
  const bad = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let x; (x = jobs.shift());)
        try {
          const r = await M.go(x.j, x.t);
          await writeFile(x.f, r.data);
          spent += r.cost || M.guess(x.j);
          done++;
        } catch (e) {
          bad.push(`${x.n}.${x.t}: ${e.message}`);
        }
    }),
  );
  console.log(`${done} made, about ${show(spent)} spent`);
  for (const b of bad.slice(0, 8)) console.log('failed ' + b);
  process.exit(bad.length ? 1 : 0);
}

/** start: seconds of silence before the sound; peak, loud in dB; low: share of the energy below 60 Hz, which laptop and phone speakers cannot play. */
function numbers(x, rate = 24000) {
  let peak = 0,
    sum = 0;
  for (const v of x) {
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  if (peak < 1e-4) return { sec: x.length / rate, silent: true };
  let a = 0;
  while (Math.abs(x[a]) < peak * 0.06) a++;
  let z = x.length - 1;
  while (Math.abs(x[z]) < peak * 0.01) z--;
  const w = Math.round(rate * 0.05),
    e = [];
  for (let i = 0; i + w <= x.length; i += w) {
    let s = 0;
    for (let k = i; k < i + w; k++) s += x[k] * x[k];
    e.push(s / w);
  }
  const top = [...e].sort((p, q) => q - p).slice(0, Math.max(1, Math.ceil(e.length * 0.3))),
    loud = 10 * Math.log10(top.reduce((p, q) => p + q, 0) / top.length || 1e-12);
  let lp = 0,
    l2 = 0,
    low = 0;
  const k = 1 - Math.exp((-2 * Math.PI * 60) / rate);
  for (const v of x) {
    lp += (v - lp) * k;
    l2 += (lp - l2) * k;
    low += l2 * l2;
  }
  return { sec: x.length / rate, start: a / rate, tail: (x.length - z) / rate, peak: 20 * Math.log10(peak), loud, low: low / sum };
}
const audio = (await readdir(from)).filter(f => /\.(mp3|wav|ogg|m4a)$/i.test(f)).sort();
if (what === 'measure') {
  const rows = audio.map(f => ({ f, ...numbers(pcm(join(from, f))) })),
    mid =
      [...rows]
        .filter(r => !r.silent)
        .map(r => r.loud)
        .sort((a, b) => a - b)[rows.length >> 1] || 0;
  let odd = 0;
  for (const r of rows) {
    const w = [];
    if (r.silent) w.push('SILENT');
    else {
      if (r.start > 0.03 && !/loop|music/.test(r.f)) w.push(`starts ${(r.start * 1000).toFixed(0)} ms late, which makes a hit feel slow`);
      if (r.peak > -0.1) w.push('clipped');
      if (Math.abs(r.loud - mid) > 9)
        w.push(`${r.loud > mid ? 'louder' : 'quieter'} than the others by ${Math.abs(r.loud - mid).toFixed(0)} dB`);
      if (r.low > 0.5) w.push('mostly below 60 Hz: inaudible on phones and laptops');
      if (/loop/.test(r.f) && r.tail > 0.08) w.push('a loop with a silent tail: you will hear the gap');
    }
    if (w.length) odd++;
    console.log(
      `${r.f.padEnd(30)} ${r.sec.toFixed(2).padStart(6)} s  peak ${r.silent ? '  -  ' : r.peak.toFixed(1).padStart(5)}  loud ${r.silent ? '  -  ' : r.loud.toFixed(1).padStart(5)}  ${w.join('; ')}`,
    );
  }
  console.log(`${rows.length} files, ${odd} worth a look`);
} else {
  await mkdir(to, { recursive: true });
  const cap = +opt('peak', -3),
    want = +opt('loud', -18);
  let kept = 0;
  for (const f of audio) {
    const loop = /loop/.test(f),
      r = numbers(pcm(join(from, f)));
    const gain = Math.min(want - r.loud, cap - r.peak);
    if (r.silent || gain > 24) {
      console.log(`skipped ${f}: almost silent, a failed take. Turning it up would only give you noise`);
      continue;
    }
    kept++;
    const a = loop ? 0 : Math.max(0, r.start - 0.004),
      len = loop ? r.sec : Math.max(0.05, r.sec - a - Math.max(0, r.tail - 0.02)),
      out = join(to, parse(f).name + '.mp3');
    FF([
      '-ss',
      a.toFixed(4),
      '-i',
      join(from, f),
      '-t',
      len.toFixed(4),
      '-af',
      `volume=${gain.toFixed(2)}dB${loop ? '' : `,afade=t=out:st=${Math.max(0, len - 0.03).toFixed(3)}:d=0.03`}`,
      '-codec:a',
      'libmp3lame',
      '-q:a',
      '4',
      out,
    ]);
  }
  console.log(`${kept} of ${audio.length} files in ${to}`);
}
