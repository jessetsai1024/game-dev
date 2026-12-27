---
name: game-dev
description: >-
  Design, build, test and release games that run in a web page (JavaScript, canvas, WebGL, WebGPU, three.js, Phaser), learned from
  four finished games and one honest player. Use it whenever somebody wants to make a browser game or playable toy, a tribute to an old
  arcade game, or has a game with problems: players get stuck, it feels sluggish, it stutters, no sound on the phone, awkward gamepad or
  touch controls, is it ready to publish. Also use it to plan levels, bosses, difficulty or story, to get sound effects, music, voices,
  concept art and textures made (which services, which API keys to ask the user for, what it costs), and before handing over or
  publishing any browser game, even if nobody says "test". Comes with scripts: a clumsy test player that finds dead ends, a tool that
  presses every promised control, film and contact sheets, frame times, a check before publishing. Not for Unity, Unreal or Godot
  projects, and not for ordinary web pages.
license: MIT
compatibility: Needs Node 20+. Browser scripts need Chrome, Chromium or Edge and `npm i -D puppeteer-core` in the game's folder. Sound, film and texture scripts need ffmpeg. API keys are optional.
---

# game-dev: browser games that a person can finish

An auto-player finished our horror game twenty times, on three difficulties, without a single stop. Then a person played it and was stuck twice within half an hour. The second time it was a door that opens when everything in the room is dead, and one small creature had crept under a bed. The auto-player never misses, so nothing had ever lived long enough to hide. We gave the same auto-player clumsy hands, and by the evening there was a list of eight different ways to be stuck for ever. The person had met two of them.

That is the pattern behind most of this skill. **You test what you meant. People do everything else.** And you have three handicaps they do not have: you cannot see movement, cannot hear, and cannot hold a phone. For each of them there is something that replaces the missing sense, and there is the person you work for. Use both, and say openly what you could not check.

Nearly everything here comes from four games made in three days, a few pieces made just before them, and one player. Where something was measured, the number is given; the rest is what we believe after these games. The feel numbers are starting points. The *look* of those games is not in here on purpose: borrow the method, not the style.

## How much of this to use

- **A toy or a small game (an hour or less, under about 1,000 lines):** the order below still holds, in small. Read the *fourteen rules* and the *facts you cannot guess*, and run `clumsy`, `controls`, `stranger`, `shots` and `preflight`. Film, loudness and frame times only when you have a reason. Skip concept pictures, helpers and paid sound, but say so in one sentence at the beginning.
- **A real game (levels, sound, publishing):** all of it. Read each reference when you get to that step, not all at once.
- **An existing game to check or repair:** go straight to [Checking a game that already exists](#checking-a-game-that-already-exists).
- **Only a question** ("what do you need from me?", "how much would it cost?"): [assets-and-keys.md](references/assets-and-keys.md), section 2. Start your answer with the game, not with the bill.

## Order of work

**1. Ask little, take stock.** On which devices, with which controls, and who will play it? What must not happen? Then `node scripts/keys.mjs`: which services for sound, music and pictures are available here? If some are missing and the game needs them, **ask the user for them now**, once, with purpose, price, a safe way to hand over the key, and what happens without it. Do not settle silently for beeps and grey boxes; do not make it a condition for starting either. → [assets-and-keys.md](references/assets-and-keys.md)

**2. Find the one rule that is the story.** Research the game they admire (rhythm and rules, measured in frames; never its name, art or music). Write the game as a list of steps with the new question each step raises. → [design.md](references/design.md)

**3. Build the riskiest part first, small and finished.** Is it the hero's look, the feel of one hit, or whether the idea stays interesting? Put that into the user's hands within the first hour or two, online if you can.

**4. Keep the rules free of the screen.** `game.step(input, dt)` moves everything and knows nothing about canvas, sound or page; those listen to events. People, auto-player and tests fill the same input struct. This one decision makes everything in the gate possible, and repairs a player's bug report in minutes. It is very hard to add later.

**5. One complete level**, with sound, pause, all promised controls, and a way to fail and to win. → [feel.md](references/feel.md), [looks.md](references/looks.md), [sound.md](references/sound.md)

**6. The other levels: rough, approved, beautiful.** One after the other, or all at once if helpers build them. Freeze what the user has approved before you make it pretty. With helpers: the whole game runs on placeholders first, then parts are replaced. → [working-together.md](references/working-together.md)

**7. The gate** (below), after every change to levels, enemies, doors or scripts, and before every hand-over.

**8. Hand over**: a link that opens on any device, what is new, what is unfinished or borrowed, what you could not test, the quickest way to look at it.

**9. Publish** when the user says so. → [release.md](references/release.md)

## Fourteen rules, nearly all of them paid for

1. **Everything the game waits for needs its own way out.** "Go on when all enemies are dead" breaks in at least six ways: one hides, falls out of the world, is behind the closed door, is wedged, has no path, or a line of script asks the question by itself. One single function answers "is it over?", and behind it are time limits: hidden for 4 s, it comes out; for 10 s, the player gets a hint; for 30 s, it has fled. Only kinds on a list may flee, or the boss does.
2. **A key on the help page is a promise.** Follow it to its effect. Ours had a handler, a sound and a green test, and nothing read it.
3. **Ask for the next frame first, then work inside try/catch.** Otherwise one exception freezes the game for ever.
4. **Give everything a valid position the moment it is created**, and let the sound layer reject numbers that are not finite. Every `<` and `>` comparison with `undefined` is false, so range checks let it through; a stereo panner throws on NaN.
5. **Clamp the time step at both ends**, `Math.max(.001, Math.min(.1, dt || 0))`, split long steps, and never move anything "per drawn frame".
6. **Assume that a button is still held, or on auto-fire, or that a thumb still rests on the glass when a screen appears.** Results, menus and restarts react only to a press that *began* there, after a short silence; on a gamepad only Start starts. Lifting a finger clicks whatever button lies under it now.
7. **No sound before the first touch, and test with that rule switched on.** Resume the audio context on every key, click, tap and held pad button until it runs. The first visit is the one that fails.
8. **Do not close a door while the player stands in its frame**, and rebuild the whole world on restart, counters and navigation included.
9. **What can be used looks alike, and like nothing else.** And never break a rule that the game has just taught.
10. **Show the decisive step of every change of scene.** No flash, no cut, no black over the moment that explains it.
11. **A finger is not a mouse.** `click` never comes for a second finger; its number can be negative, so `null` means "no finger", never `-1`; thumbs move in arcs and rest; invisible layers swallow taps; buttons need 44 px.
12. **Pause works in every state**: dead, watching, on autopilot, in a cut-scene. No key on the pause screen throws the game away.
13. **Never put a key for a paid service into the page**, not even "hidden". Make files beforehand.
14. **Keep the version the user praised**, and compare every delivery with it: pictures side by side, loudness of every sound.

## Facts you cannot guess from reading code

Found the hard way, and hardly any of them shows up in a normal test on your own machine.

- An invisible Chrome on macOS **moves the user's real mouse pointer** when a page locks it, **reads their real gamepad**, and leaves a copy of itself in the temporary folder every time it is closed from outside: 7,161 copies, almost ten million files, after a week. The scripts here prevent all three.
- A gamepad trigger unlocks sound in Chrome only above 0.9 and on a focused page. Call `resume()` on every frame while a button is held, not once.
- One character that the font does not have stops an iPhone for up to 0.1 s, in the middle of the game. Draw symbols as shapes.
- On iPhones and iPads the fingers are numbered from a random start each time the browser is opened, and in half of the cases the numbers are negative. A stick that asks `id < 0` or `id >= 0` is then dead until the browser is closed. No computer shows this; the scripts here do.
- Safari compiles GPU programs one after the other unless you ask for all at once: 14 s against 2.6 s on the first visit. The second visit is cached and hides it.
- A phone can take the graphics card away while the player is in another app. If nobody listens for it, the picture stands still for ever, without an error; and Safari's engine calls it `destroyed`, the very word that many examples filter out. In a power-saving mode it draws only 30 frames a second: a game that lowers its resolution when it is slow must notice that this does not help, and put it back.
- Firefox stops for up to half a second when large text with a blurred glow changes its size.
- After an upload the new page can be there up to two minutes before its files. And whoever has the old page open loses the levels they have not visited yet, unless the old files stay.
- A page file over 2 MB gets no preview picture on X.
- The button that was clicked keeps the keyboard focus. If the menu is hidden with `opacity` or moved out of sight, the next Space or Enter presses "Start" again in the middle of the game. `display: none` or `visibility: hidden` prevents it.
- Opened with a double click (`file://`), a page can load neither ES modules nor files with `fetch`. If it has to open like that, bundle everything into plain scripts.
- Phone speakers play almost nothing below 280 Hz: a kill that was among the loudest sounds of a game came 139th of 222.
- Sound generators hide frogs, cats and voices in noise. Let a classifier listen to every take.
- A spoken number is heard at its stressed syllable. Start it early, or the countdown "is slow".

## The gate

Replace `$S` with this skill's `scripts` folder. `dist` is the folder that gets published; tests, tools and `node_modules` live beside it, never inside. The scripts need two small openings in the game, `globalThis.__did?.push('jump')` next to each effect and `if (globalThis.__test) __test.finish = ...`. They do nothing for real visitors and may stay.

```bash
node $S/clumsy.mjs test/adapter.mjs                      # dead ends. Write the adapter once: examples/bug-under-the-bed.mjs shows one
node $S/clumsy.mjs test/adapter.mjs --balance            # too easy, unfair, or won by somebody who only holds one button?
node $S/controls.mjs dist test/controls.json --setup "startLevel(1)"     # every control on the help page, keyboard and gamepad
node $S/controls.mjs dist test/controls.json --screen phone     # touch, thumb drags, a second finger; covered and too small buttons
node $S/stranger.mjs dist test/stranger.json             # sound on the first visit, held buttons at the end, three games in a row
node $S/shots.mjs dist test/shots.json out/shots         # every moment on four screens; what is cut off, too small or overlapping
node $S/loudness.mjs dist test/sounds.json               # is the order of loudness what you meant, also on a phone speaker?
node $S/film.mjs dist out/run.mp4 --setup "startLevel(1); autopilot(true)" --sec 20
node $S/look.mjs out/run.mp4                             # then open the sheets it makes, and look
node $S/pace.mjs dist --setup "startLevel(1)"            # stutter, against an empty page
node $S/preflight.mjs dist --url https://...             # keys, personal data, share picture, missing files
```

And by hand, because no script knows what you meant:

- [ ] Zero dead ends with the clumsy player on every level and difficulty, started one section *before* the place you repaired.
- [ ] Hold right, hold left, attack without pause, do nothing: from every checkpoint, 20 seconds each.
- [ ] Every kind of text, sound and loop appeared at least once in a run. "The auto-player won" does not tell you that the screen was readable.
- [ ] The pictures in full size, above all the busiest and the brightest moment: can you find the hero, the bullets, the goal?
- [ ] Somebody who does not know the game (a fresh helper will do) says what they see in three stills.

→ [testing.md](references/testing.md) for the reasons, the numbers and what each check is blind to.

## Checking a game that already exists

1. **Under about 1,000 ordinary lines (50 KB), read everything. Above that, let the game tell you where to read**: get it running without a screen, send the clumsy player through every level, press every promised control, and read the code around each place that stops. In 14,000 lines our dead ends were invisible to the one who had written them.
2. Do not trust the tests that come with it. Look at *how* they play: usually perfectly, without sound, without a screen, always from the start. Then play it as a stranger: first visit, on a phone-sized screen, with a gamepad.
3. Write the help page down as `controls.json` and press everything. Write an adapter for the clumsy player; if the rules cannot run without a page, run them in the page.
4. Go through the fourteen rules with the code open: for each one, find the line that keeps it or breaks it. Many of them never show up in a test that plays well.
5. Prove each fault before you repair it (a seed, a film, a failing check), and prove afterwards that the old version still fails the same check (put the two test openings into a copy of it). Otherwise you have repaired something else.
6. Repair what is broken, leave the design alone, and mention in one line each what you would change but did not.
7. A key that was in the page is burnt: tell the user to revoke it, not only that you removed it.

## When the user reports something

Give them a way out first ("menu, Continue"), then repair. Treat questions as bug reports, believe the detail that sounds irrelevant, and do not explain a stuck player away as "only the bot". One report usually stands for a family: repair the rule, not the case. Repair at once what is broken; if the answer would be a change of the design, propose it and wait for their yes.

## What is in here

| read this | when |
|---|---|
| [design.md](references/design.md) | choosing the idea, levels, bosses, story, fear, computer opponents; what belongs into the first version |
| [feel.md](references/feel.md) | movement, hits, camera, warnings, aim help, difficulty: numbers for four kinds of games |
| [looks.md](references/looks.md) | models by code, light, colour, animation, versions for phones, text on the screen |
| [sound.md](references/sound.md) | effects, music and voices without ears; loudness table; timing |
| [assets-and-keys.md](references/assets-and-keys.md) | services, prices, how to ask for a key, how to keep it safe, what works without one, licences |
| [testing.md](references/testing.md) | before the first hand-over, and whenever somebody is stuck |
| [browser-and-devices.md](references/browser-and-devices.md) | gamepad, touch, sound unlocking, Safari, Firefox, speed, loading |
| [release.md](references/release.md) | before anything goes online, share pictures, two-step upload |
| [working-together.md](references/working-together.md) | how to ask and report; how to split the work between helpers |

| script | does |
|---|---|
| `clumsy.mjs` | plays hundreds of rounds badly, without a screen, and prints where they get stuck; with `--balance`, how often a good, an average, a slow and a lazy player win |
| `controls.mjs` | presses every promised key, pad button, stick and touch button, with one finger and with two, and waits for the effect |
| `stranger.mjs` | first visit, first sound, a button still held when the game ends, a second and third game |
| `shots.mjs` | pictures of every moment on desktop, phone, upright and small screens; finds what is cut off, too small or overlapping |
| `film.mjs`, `look.mjs` | film a page frame by frame; contact sheets with jumps, freezes and flashes marked |
| `loudness.mjs` | how loud each sound really is in the page, and what is left of it on a phone speaker |
| `pace.mjs` | frame times on the real page |
| `preflight.mjs` | checks a finished build before it is published |
| `two_step_deploy.mjs` | uploads without a moment in which visitors get half a game |
| `keys.mjs` | which services are available, and the text to ask for the missing ones |
| `sound.mjs`, `image.mjs` | sound effects, music, voices, pictures, textures; with prices before and checks after |

Every script except `keys.mjs` prints its full usage when it is started without arguments. Those that open a browser keep it away from the user's mouse pointer and gamepad; if you write your own, use `scripts/lib/page.mjs`.
