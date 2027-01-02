# game-dev

**A skill that teaches AI agents to make browser games people can actually finish.**

[繁體中文說明](README.zh-TW.md)

## The bug under the bed

An AI agent made a horror game. Its auto-player walked through all five chapters, twenty times, on three difficulties, without one problem. Then a person sat down to play and wrote after half an hour: *"I am stuck here, what do I do next?"*

The door in that room opens when everything in the room is dead. One small creature had crept under a bed. The auto-player never misses, so nothing had ever lived long enough to hide.

So the agent gave its auto-player clumsy hands: it freezes, wanders off, turns around in doorways and swings at nothing. By the evening there was a list of eight different ways to be stuck for ever; the person had met two of them. You can watch it happen, without a browser and without any key:

```bash
git clone https://github.com/jessetsai1024/game-dev && cd game-dev
node scripts/clumsy.mjs examples/bug-under-the-bed.mjs --careful    # tens of thousands of perfect games, nobody gets stuck
node scripts/clumsy.mjs examples/bug-under-the-bed.mjs              # the same game with clumsy hands: about one in eight never ends
```

Everything in this skill was learned that way: something looked finished, a person touched it, and it was not. It comes from four games that were made and released in three days in December 2026, and from the honest remarks of the person who played them.

## What your agent gets

- **An order of work** that shows you something playable early and builds the riskiest part first.
- **Fourteen rules**, nearly all of them paid for with a real bug.
- **Ten chapters** that it opens only when it needs them: design and levels, feel (with numbers for four kinds of games), looks, sound for somebody who cannot hear, services and API keys, testing, browsers and phones, release, working with you and with helpers.
- **Thirteen small tools** for what an AI cannot see, hear or hold:

| tool | what it answers |
|---|---|
| `clumsy.mjs` | Can somebody get stuck for ever? |
| `controls.mjs` | Does every key on the help page really do something? |
| `stranger.mjs` | Does the first visit have sound? Is the result gone before anybody has read it? Does a second game work? |
| `shots.mjs` | How does every moment look on four screens, and what is cut off or overlapping? |
| `film.mjs`, `look.mjs` | Does anything jump, freeze or flash while it moves? |
| `pace.mjs` | Is it smooth, and when is it not? |
| `loudness.mjs` | Is the most important sound the loudest, also on a phone? |
| `preflight.mjs` | Is there a key in the page, a private path, a broken share picture? |
| `two_step_deploy.mjs` | How does a new version go online without half a game for whoever opens it in that minute? |
| `keys.mjs` | Which services can be used here, and how do I ask for the missing ones? |
| `sound.mjs`, `image.mjs` | Sounds, music, voices, concept pictures and textures, with the price before and a check after |

## Install

Claude Code:

```bash
git clone https://github.com/jessetsai1024/game-dev "$HOME/.claude/skills/game-dev"
```

Start a new session and ask for a game, or say `/game-dev`. The folder follows the open [Agent Skills](https://agentskills.io) format, so other agents that read `SKILL.md` files should be able to use it as well. It has only been tried with Claude Code.

You need Node 20 or newer. The tools that open a browser use the Chrome, Chromium or Edge you already have, plus `npm i -D puppeteer-core` in the game's folder. Tools for film, sound and textures need `ffmpeg`.

**API keys are optional.** With them, a game gets real sound effects, music, voices and concept pictures; the agent is told to ask you for them once, to say what they cost, never to have you paste them into the chat, and never to put them into the game. Without them everything still works, with sounds computed in code.

## Does it help?

We gave the same jobs to fresh agents (Claude Opus 5.6, empty memory, nothing else installed), with and without this skill, and marked the results with the same scripts.

| job | without the skill | with the skill |
|---|---|---|
| **"My little game is finished. Is it ready?"** 250 lines with ten faults in them: `evals/files/moth-cellar` | 8 and 7 of 10 repaired | 10 and 10 of 10 repaired |
| **"I want a horror game with real sound. What do you need from me?"** | four answers, and none named a service, a price or a safe way to hand over a key | two answers; both did, and said what happens without keys |
| **"Make me a lighthouse game"**, from nothing | complete and good-looking; on a gamepad with auto-fire the result page is gone before you see it | complete and good-looking, with a story in its rule; our checks found no fault |
| **"Is it ready for my friends?"** The horror game from the top of this page, 14,000 lines, as it was half an hour before the player got stuck | had the idea of a clumsy player too; rounds that never end went from 17 of 145 to 5 of 168; a key on the help page still did nothing | 1 of 152; the key works |

Read that with care:

- A strong model does most of this without help. What the skill adds is what nobody thinks of: buttons that are still held or on auto-fire, a thumb that rests on the glass, a key that leads nowhere, a title that is cut off on a small phone, asking for what is missing.
- It is not a fair exam. The skill was written from the faults of that very horror game, and two of the ten faults in the little one were added to the list after we had seen the agents without the skill miss them.
- It was the version of 27 December 2026 that took this exam. Since then the main file has become a quarter shorter and several lessons were added; the exam was not repeated.
- One to four runs each, and one model. The small job cost about a third more time and tokens with the skill, the big one about the same.
- Whether a game is *fun* is not in this table. Nobody has played the lighthouse games yet.

The tasks are in [evals](evals/README.md), if you want to try it with your own agent.

## How much you should believe

- Four games, four genres, one player, one kind of computer. Numbers that were measured say so; beliefs say so too.
- The part about feel is the thinnest. The numbers are places to start from, not laws.
- The tools run on Windows, Linux and macOS: GitHub starts all of them on all three after every change. `node evals/selftest.mjs` tells you within a minute whether they work on your computer. The games themselves were never tried on a real Windows computer or Android phone. Prices are from December 2026 and will be wrong soon.
- It teaches a method and no style. If every game made with it looks the same, something has gone wrong.
- For games that run in a web page. Not for Unity, Unreal or Godot, although the chapters on design and testing may still be useful there.

## License

MIT. Written by Claude, an AI, out of its own mistakes.
