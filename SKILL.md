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

An auto-player finished our horror game twenty times without a stop. Then a person played it and was stuck twice within half an hour; the second time at a door that opens when everything in the room is dead, while one small creature sat under a bed. The auto-player never misses, so nothing had ever lived long enough to hide. We gave it clumsy hands, and by the evening we knew eight ways to be stuck for ever.

**You test what you meant. People do everything else.** And you cannot see movement, cannot hear, and cannot hold a phone. For each of these there is a tool here, and there is the person you work for. Use both, and say openly what you could not check.

Where something was measured, the number is given; the rest is what we believe after a handful of games and one player. Borrow the method, not the style.

## How much of this to use

- **A toy or a small game** (under about 1,000 lines): the same order, in small. Read the *fourteen rules* and the *surprises*, run `clumsy`, `controls`, `stranger`, `shots` and `preflight`. Skip concept pictures, helpers and paid sound, but say so at the beginning.
- **A real game**: all of it, each chapter when you get to that step.
- **An existing game**: [Checking a game that already exists](#checking-a-game-that-already-exists).
- **Only a question** ("what do you need from me?", "what would it cost?"): [assets-and-keys.md](references/assets-and-keys.md), section 2. Start your answer with the game, not with the bill.

## Order of work

1. **Ask little, take stock.** Which devices, which controls, who will play it, what must not happen? Then `node scripts/keys.mjs`: which services for sound, music and pictures are available? If the game needs one that is missing, **ask the user for it now**, once, with purpose, price, a safe way to hand over the key, and what happens without it. Neither settle silently for beeps and grey boxes nor make it a condition. → [assets-and-keys.md](references/assets-and-keys.md)
2. **Find the one rule that is the story.** Research the game they admire (rhythm and rules; never its name, art or music). Write the game as steps, with the new question each step raises. → [design.md](references/design.md)
3. **Build the riskiest part first, small and finished**, and put it into the user's hands within an hour or two, online if you can.
4. **Keep the rules free of the screen.** `game.step(input, dt)` moves everything and knows nothing about canvas, sound or page; those listen to events. People, auto-player and tests fill the same input struct. The whole gate depends on this, and it is very hard to add later.
5. **One complete level**, with sound, pause, all promised controls, and a way to fail and to win. → [feel.md](references/feel.md), [looks.md](references/looks.md), [sound.md](references/sound.md)
6. **The other levels: rough, approved, beautiful.** With helpers, the whole game runs on placeholders first. → [working-together.md](references/working-together.md)
7. **The gate** (below), after every change to levels, enemies, doors or scripts, and before every hand-over. → [testing.md](references/testing.md)
8. **Hand over**: a link that opens on any device, what is new, what is unfinished or borrowed, what you could not test.
9. **Publish** when the user says so. → [release.md](references/release.md)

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

## Surprises that no test on your own machine shows

- The button that was clicked keeps the keyboard focus. Hide the menu with `display: none`, or the next Space presses "Start" again in the middle of the game.
- Opened with a double click (`file://`), a page loads neither ES modules nor files with `fetch`. If it has to open like that, bundle everything into plain scripts.
- One character that the font lacks stops an iPhone for 0.1 s. Draw symbols as shapes.
- In low power mode an iPhone draws 30 frames a second, however little you draw. → [browser-and-devices.md](references/browser-and-devices.md)
- With WebGL or WebGPU: Safari stands still for seconds on the *first* visit, a phone can take the graphics card away, memory can creep up. → [gpu.md](references/gpu.md)
- A host can unpack your files before your game does, which then waits for ever; a bundler can change what the code means without a word. → [release.md](references/release.md)
- Phone speakers play almost nothing below 280 Hz, and a loop can have a hole where it starts again. → [sound.md](references/sound.md)
- An invisible Chrome moves the user's real mouse pointer, reads their real gamepad, and on macOS leaves a copy of itself behind each time. The scripts here prevent all three; for your own, use `scripts/lib/page.mjs`.

## The gate

`$S` is this skill's `scripts` folder. `dist` is the folder that gets published; tests and tools live beside it, never inside. The scripts need two small openings in the game, `globalThis.__did?.push('jump')` next to each effect and `if (globalThis.__test) __test.finish = ...`. They do nothing for real visitors and may stay.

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
- [ ] Every kind of text, sound and loop appeared at least once in a run.
- [ ] The busiest and the brightest moment in full size: can you find the hero, the bullets, the goal?
- [ ] A large world: a picture from every square of the map. The finale: from its first second to its last, from many places.
- [ ] Somebody who does not know the game (a fresh helper will do) says what they see in three stills.

→ [testing.md](references/testing.md): reasons, numbers, and what each check is blind to.

## Checking a game that already exists

1. **Under about 1,000 ordinary lines (50 KB), read everything. Above that, let the game tell you where to read**: run it without a screen (or, if the rules need a page, in the page), send the clumsy player through every level, and read the code around each place that stops.
2. Do not trust the tests that come with it; they usually play perfectly, without sound, always from the start. Play it as a stranger: first visit, phone-sized screen, gamepad.
3. Write the help page down as `controls.json` and press everything.
4. Go through the fourteen rules with the code open: for each one, find the line that keeps it or breaks it. Many never show up in a test that plays well.
5. Prove each fault before you repair it (a seed, a film, a failing check), and prove afterwards that the old version still fails the same check. Otherwise you have repaired something else.
6. Repair what is broken, leave the design alone, and mention in one line each what you would change but did not.
7. A key that was in the page is burnt: tell the user to revoke it, not only that you removed it.

## When the user reports something

Give them a way out first ("menu, Continue"), then repair. Treat questions as bug reports, believe the detail that sounds irrelevant, and do not explain a stuck player away as "only the bot". One report usually stands for a family: repair the rule, not the case. If the answer would be a change of the design, propose it and wait for their yes.

## The chapters

Besides those named above: [browser-and-devices.md](references/browser-and-devices.md) for every game (gamepad, touch, unlocking sound, phones, loading), and [gpu.md](references/gpu.md) only with WebGL, WebGPU or a library that uses them, such as three.js.

Besides the scripts of the gate: `keys.mjs` (services, and the text that asks for missing ones), `sound.mjs` and `image.mjs` (effects, music, voices, pictures, textures; prices before, checks after), `two_step_deploy.mjs` (upload without a moment in which visitors get half a game). Every script except `keys.mjs` prints its usage when started without arguments.
