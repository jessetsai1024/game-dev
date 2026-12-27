/**
 * Shows which services for sound, music, voices and pictures can be used here, before anybody plans a game around them.
 *
 *   node keys.mjs [--env ~/keys.env] [--balance]
 *
 *   --env      also look into this file for names of keys
 *   --balance  ask the services how much credit is left (free)
 *
 * It prints names and yes or no, never a key. When something is missing, it prints what to ask for: as few accounts as possible, with
 * purpose and price. Put that into your own words. A silent game with flat placeholder art is a decision the person you work for should
 * make, not something they find out at the end. Prices are from December 2026: look at the service's page before you quote them.
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { cli } from './lib/page.mjs';

const { opt } = cli(),
  file = opt('env') && String(opt('env')).replace(/^~/, homedir()),
  found = {};
if (file && existsSync(file))
  for (const l of (await readFile(file, 'utf8')).split('\n')) {
    const m = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/.exec(l);
    if (m) found[m[1]] = m[2];
  }
const key = n => process.env[n] || found[n] || '';

// What each service can do for a game. The scripts here use the first three
const SERVICES = [
  { who: 'ElevenLabs', names: ['ELEVENLABS_API_KEY'], gives: ['effects', 'voices', 'music'] },
  { who: 'OpenRouter', names: ['OPENROUTER_API_KEY'], gives: ['music', 'listening', 'pictures'] },
  { who: 'OpenAI', names: ['OPENAI_API_KEY'], gives: ['pictures', 'voices'] },
  { who: 'Google Gemini', names: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], gives: ['music', 'listening', 'pictures'] },
];
const have = SERVICES.filter(s => s.names.some(key)),
  can = new Set(have.flatMap(s => s.gives));
for (const s of SERVICES)
  console.log(`${have.includes(s) ? 'yes' : 'no '}  ${s.who.padEnd(14)} ${s.names[0].padEnd(20)} ${s.gives.join(', ')}`);

const ask = async (u, h) => {
  try {
    const r = await fetch(u, { headers: h });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};
if (opt('balance')) {
  if (key('ELEVENLABS_API_KEY')) {
    const d = await ask('https://api.elevenlabs.io/v1/user/subscription', { 'xi-api-key': key('ELEVENLABS_API_KEY') });
    console.log(
      d
        ? `ElevenLabs: ${d.character_limit - d.character_count} of ${d.character_limit} credits left, plan "${d.tier}"`
        : 'ElevenLabs: could not ask for the balance',
    );
  }
  if (key('OPENROUTER_API_KEY')) {
    const d = (await ask('https://openrouter.ai/api/v1/credits', { Authorization: 'Bearer ' + key('OPENROUTER_API_KEY') }))?.data;
    console.log(d ? `OpenRouter: ${(d.total_credits - d.total_usage).toFixed(2)} USD left` : 'OpenRouter: could not ask for the balance');
  }
}

// Two accounts cover everything, so never ask for more than these two
const wish = [];
if (!can.has('effects'))
  wish.push(
    'ElevenLabs (https://elevenlabs.io, ELEVENLABS_API_KEY), for sound effects and voices: 0.12 USD per minute of sound and 0.08 USD per 1,000 letters, about 10 USD for an hour-long game with 300 effects and 130 spoken lines, half of that for a short one. The free plan forbids commercial use and wants its name in the title of what you publish; the smallest paid plan does not.',
  );
const rest = ['music', 'pictures', 'listening'].filter(n => !can.has(n));
if (rest.length)
  wish.push(
    `OpenRouter (https://openrouter.ai, OPENROUTER_API_KEY), prepaid, for ${rest.map(n => ({ music: 'music (0.10 USD a draft)', pictures: 'concept pictures (0.04 to 0.15 USD each)', listening: 'models that can listen to the sounds, because I cannot' })[n]).join(', ')}: about 10 USD for an hour-long game, half of that for a short one.`,
  );
if (wish.length)
  console.log(`
What is missing, to put into your own words after you have told them about the game itself:

${wish.map(w => '- ' + w).join('\n')}
- If they want only one: the sound effects.
- Without any: free recordings and sounds computed in code, no concept pictures. It works, and they will notice the difference.
- The key goes into a .env file that git ignores, or into their password manager, with a spending limit set on the site. Never into the chat.
- They hear the expected price before anything is spent, and the real one afterwards.`);
