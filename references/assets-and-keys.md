# Sound, music, voices, pictures: what you need, what it costs, how to ask

Read this before you plan the game, not when you get to the sound. What you can promise depends on what is in the user's pocket.

1. [Take stock first](#1-take-stock-first)
2. [Ask the user](#2-ask-the-user)
3. [Handle the key safely](#3-handle-the-key-safely)
4. [Talk about money](#4-talk-about-money)
5. [What each service is good for](#5-what-each-service-is-good-for)
6. [Without any key](#6-without-any-key)
7. [Licences](#7-licences)

## 1. Take stock first

```bash
node scripts/keys.mjs --balance        # names and yes/no, never a key; and what is left on the account
```

An agent without keys tends to settle quietly for beeps from an oscillator and grey boxes, and to mention it in the last line of the final report. By then the user has judged the game by its sound and its pictures and put it away. Whether the game gets real sound is their decision, so they have to hear about it at the beginning.

## 2. Ask the user

If something is missing, ask for it. Do not be shy about it: twenty dollars can make the difference between a demo and a game, and most people have simply never been told that. Ask **once, early, with everything they need to decide in one message**: what it is for, which service, roughly how much, where to get it, how to hand it over safely, and what happens without it.

**Start with the game, not with the bill.** They wrote to you because they have a picture in their head. First show that you see it too: two or three sentences of the game you would make, something they can say yes to or correct. Then what you assume (device, controls, how hard, what never appears). Then the services, as the reason why the game will sound the way you have just described it. Put your real questions last, three at most, each with your recommendation, so that "go" is a complete answer.

`keys.mjs` prints the part about the services; adapt it to the game. For example:

> For the mine to sound like that, I would like to use two services.
> **ElevenLabs**, for about 150 sounds and 40 spoken lines: about 5 USD on top of the smallest paid plan (6 USD for a month, you can cancel it afterwards; the free plan forbids commercial use and wants its name in your title).
> **OpenRouter**, prepaid, for the music and for ten pictures, so that we agree on the look before I build it: about 5 USD.
> If you can only do one, take the sound.
> Without them the game still works, with free recordings and sounds computed in code, and you would notice the difference.
> Please do not paste a key into this chat. Put it into a `.env` file or your password manager, set a spending limit on the site, and tell me when it is there. I will tell you the expected cost each time before I spend anything.

- **As few accounts as possible.** Each one is a form, a card and a password. The two above cover everything in this chapter. If they already have a Gemini key, it covers music and pictures and OpenRouter can be left out; an OpenAI key covers the pictures, not the music.
- **Recommend, do not list.** Name others only when they ask or already have an account somewhere. The ones named here are the ones we used, not the only good ones; prices and models change every few months, so check the current page before you quote.
- **Say honestly what it changes.** Our order, a belief and not a measurement: effects first, then concept pictures, because "make it look like this picture" is something you can check, then music. Generated textures are optional; we shipped four games without a single one.
- **Take no for an answer**, then follow section 6 and say in the hand-over which parts are computed.
- Do not wait for the answer with your hands in your lap: the first playable slice needs no key at all.

## 3. Handle the key safely

- Never in the chat, never printed, never in the code, never on a command line (it lands in the shell history and in the process list), never in a commit. Read it from the environment, a `.env` file that git ignores, or the user's password manager. When you check, check only whether it is there.
- **Never in the page.** Whatever a web game contains, every player can read, including "hidden" strings in minified code. Generate everything beforehand and ship files. If the game truly has to generate something while it runs, that needs a small server of the user's own, with a limit per player; tell them that the cost then has no upper end.
- A key that was once in a commit, an upload or a log is burnt. Deleting it is not enough: ask the user to revoke it.
- Suggest a spending limit on the provider's site, and a separate key for this project.

`scripts/preflight.mjs` looks for keys, and for calls to paid services, in the finished build.

## 4. Talk about money

**A quote has three parts: what it will cost, what is left, and whether it can be refilled.** We once had a clear yes to 500 credits, spent 457, and stayed inside the budget. What we had not said, although we had seen it that morning: it was a monthly subscription without top-up, and those 457 were three quarters of what was left until the next month. The user had agreed to a number without knowing what it meant.

- Quote before you spend, report the real amount afterwards. Keep a table in the project (date, what, model, cost); balances on the provider's site can lag behind by some minutes.
- Drafts in the cheapest quality, the final version only of what was chosen.
- Set a stop rule before you start choosing. Recording eight songs took 20 minutes, picking and cutting them another 50, until the user asked whether songs need that long.

What it really cost us (December 2026, will change):

| what | service | price |
|---|---|---|
| sound effect | ElevenLabs `eleven_text_to_sound_v3` | 0.12 USD per minute of sound, on every plan; 3 to 4 takes for each one you keep, so about 0.02 USD each |
| spoken line | ElevenLabs `eleven_v4` | 0.08 USD per 1,000 letters; 2 to 5 takes |
| music draft, 1 to 2 minutes | Google Lyria 4 through OpenRouter | 0.10 USD; of 70 drafts we used 12 |
| letting a model listen and compare | Gemini Flash class through OpenRouter | 1 to 23 USD per game in ours: set a limit first |
| concept picture, best quality | OpenAI `gpt-image-2.6`, directly or through OpenRouter | 0.15 USD |
| texture 1024 x 1024 | the same, medium quality | 0.04 USD, height map 0.05 USD |
| **a whole game** with 300 effects, 136 spoken lines, 20 tracks (some of them composed by code), 12 concept pictures | | **about 20 USD**, half of it for effects and voices |
| **another** with 216 effects, 40 announcer lines, 10 tracks | | about 40 USD, 23 of it for models that listened and compared |

For a game of about 20 minutes (120 to 150 sounds, 40 spoken lines, a few tracks, ten pictures) we would quote about 5 USD for each of the two services; that is an estimate, not a measurement. OpenRouter adds a card fee (5.5 %, at least 0.80 USD in December 2026).

ElevenLabs counts in credits, and what a credit is worth depends on the plan: a second of sound cost 5.5 credits on ours, and works out at about 10 on the smallest one. Quote dollars, and read the balance before and after a batch.

## 5. What each service is good for

**Concept pictures come first.** Before anybody models anything, make one picture for each place, each enemy and the hero (8 to 12 in all) and show them to the user. They are the cheapest way to find out that you two imagine different games, and afterwards they are the standard: put a screenshot next to the picture and list the differences. Give the first hero picture as a reference for all later ones (`--from hero.png`), otherwise it is a different person every time.

**Sound effects**: see [sound.md](sound.md). In short: describe what makes the noise, how close, how dry, "no music, no voices"; ask for the length you need; several takes; then check with numbers, because text-to-sound likes to hide a bird or a voice in the noise.

**Music**: describe the scene, the instruments, the tempo, what must not be there, the length, and "even level from beginning to end so that it can loop; no fade-out, no ending" when it has to loop. If the model accepts audio, give it a rough sketch computed by your own code: then key, tempo and loop length are already right.

**Voices**: write how the line is played, not only the words (`[whispers]`, `[out of breath]`), and record several takes. The text that is spoken and the subtitle must come from the same file.

**Textures**: we tried this on purpose for this skill, five textures and two height maps for 0.33 USD, lit by a lamp next to a wall:

- Ask for "seamless tileable, photographed straight on, perfectly flat even lighting, no shadows, no single eye-catching feature". The seams came out at 1.0 to 1.5 times the normal difference between two neighbouring pixels; nobody sees that. Do not repair seams by cross-fading: on strong patterns it leaves ghosts.
- **The real problem is repetition.** From three tiles upwards the same blotches stand in rows like wallpaper. The cure costs one more texture read: let slow noise choose between shifted copies and fade from one to the next.

```glsl
// k: smooth noise over the wall, a few cells per tile, times 8. off(): a fixed random shift for each whole number
float i = floor(k), f = smoothstep(0.35, 0.65, k - i);
color = mix(texture(tex, uv + off(i)), texture(tex, uv + off(i + 1.0)), f);   // take the gradients from uv (textureGrad), or thin lines appear where i changes
```

- Colour alone looks like printed paper as soon as a lamp moves past it. A normal map from the brightness of the same picture is free and gives most of the effect. A height map from the model (5 cents, "remove the lighting, stains without depth stay flat") was better on painted and stained surfaces, and no better on rock.
- `scripts/image.mjs texture` measures the seams, writes the normal map and small files, and lays the tile out 3 x 3 so that you see the repetition. At 1024 pixels expect about 300 KB each as WebP, at 512 about 80 KB.

**The share picture and the icon** come out of the real game, not from an image model: freeze the best moment and add the title.

## 6. Without any key

- **Sound effects** in code (Web Audio, or rendered to files beforehand): a hit is a very short click, a body (a tone that falls quickly in pitch) and a tail of filtered noise, each with its own envelope. Three thin layers beat one fat one. Vary pitch by a few percent on each play.
- **Music**: compose by code and play it with recorded instruments that are in the public domain, such as VSCO 2 Community Edition and VCSL (both CC0). We used them in a finished game.
- **Free collections** of CC0 effects, sprites and models exist; check the licence of each file, not of the site.
- **Voices**: subtitles alone are fine. The browser's built-in speech sounds different on every device; do not build a character on it.
- **Look**: collect photographs of the real thing for yourself (do not ship them), write down the palette and the light in three sentences, and compare your screenshots with the photographs side by side.

## 7. Licences

- Read the terms for exactly your plan and your kind of asset. Example, as of December 2026: ElevenLabs does not allow commercial use of what is made on the free plan and asks for attribution ([their page about it](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)), and its music has separate terms about games. Tell the user, it may decide which plan they need.
- Do not ask any model for the voice, face, song or style of a real person, or for the look, sounds or music of the game you admire. Borrow methods, never things.
- Keep a CREDITS file from the first day: which file, from where, under which licence.
