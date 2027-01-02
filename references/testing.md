# Testing: can a person finish this, and will it feel right?

1. [What each check sees, and what it is blind to](#1-what-each-check-sees-and-what-it-is-blind-to)
2. [Make the game testable on day one](#2-make-the-game-testable-on-day-one)
3. [Soft-locks: the clumsy player](#3-soft-locks-the-clumsy-player)
4. [Ways out: what the game does by itself](#4-ways-out-what-the-game-does-by-itself)
5. [What a bot must check besides "it finished"](#5-what-a-bot-must-check-besides-it-finished)
6. [Every promise on the help page](#6-every-promise-on-the-help-page)
7. [Things that move, and things that stand still](#7-things-that-move-and-things-that-stand-still)
8. [Smoothness](#8-smoothness)
9. [The real page, as a stranger](#9-the-real-page-as-a-stranger)
10. [Fresh eyes](#10-fresh-eyes)
11. [Your tools are wrong too](#11-your-tools-are-wrong-too)
12. [When the player reports something](#12-when-the-player-reports-something)

## 1. What each check sees, and what it is blind to

| check | finds | cannot see |
|---|---|---|
| a bot that plays well | levels that cannot be finished, crashes, difficulty that is far off | everything people do wrong |
| a bot that plays badly | soft-locks, doors that shut people out, restarts that break something | whether it is fun |
| pressing every promised control | keys that do nothing, buttons covered by something invisible | how it feels |
| a film, frame by frame | camera snaps, flicker, jumps, black smoke | beauty, sound |
| measuring frame times | stutter, slow first opening | a real phone |
| somebody who has not seen it | "what am I looking at?", bullets you cannot see | whether they would play again |
| **the person you build it for** | what all the others miss, often in the first half hour | what they do not notice or do not mention: a loop that never plays, frame times that creep up |

The last line is why you put something playable into their hands as early as you can, and why every other check exists: so that their half hour is not wasted on what a script could have found.

## 2. Make the game testable on day one

- **Rules without a screen.** `step(input, dt)` moves the whole game and knows nothing about canvas, sound or page; those only listen to events. A five-minute chapter then plays in 1 to 3 seconds, and a report from the player becomes a repair in minutes: "how many metres does this lift go down?" was reproduced 28 seconds later by fourteen simulated rides.
- **One input struct for everybody**: hands, autopilot, tests. The bot presses the same buttons as the player; it never sets positions.
- **Tests live beside the published folder, never in it.** Without a build step it is easy to upload `node_modules` and test pages along with the game.
- **Random numbers with a seed**, printed with every failure. Without it you have to find each failure twice.
- **A place to start from**: every section can be started directly, and that is also the save point. Store the section and what the player carries, never enemy positions: then an old save fits the new version.
- **Clamp the time step at both ends**: `dt = Math.max(0.001, Math.min(0.1, (now - last) / 1000 || 0))`. A negative first step once turned a position into NaN and the whole picture black. Split long steps into pieces of at most 25 ms and give one-shot inputs only to the first piece.
- **One bad frame must not end the game.** Ask for the next frame at the top of the loop, not at the bottom. Two crashes on the player's laptop were a sound panned to NaN: the exception skipped the last line of the loop, and the picture froze for ever.

## 3. Soft-locks: the clumsy player

A soft-lock is a place where the game runs on and the player can never get any further. It is the worst bug a small game can have, because the player thinks it is their fault, looks around for two minutes and leaves.

A good bot does not find them. Ours finished five chapters on three difficulties twenty times without a stop. The player got stuck twice in the first half hour: a lift that never arrived, and a door that never opened because a creature had crept under a bed. The same bot, made clumsy, stopped 16 times in its first 182 chapters, in 85 seconds.

```bash
node scripts/clumsy.mjs my-adapter.mjs              # careful bot + freezing, wandering, turning back, mashing
node scripts/clumsy.mjs my-adapter.mjs --careful    # the same without the clumsiness, for comparison
node scripts/clumsy.mjs my-adapter.mjs --seed 83 --runs 1
```

`examples/bug-under-the-bed.mjs` is a whole small game with its adapter, in under 90 lines, with that very bug in it.

- `idle()` in the adapter names *every* stick and button. What is missing there is never pressed by accident, and the bug that needs it stays hidden.
- `npm init` writes `"type": "commonjs"`, and then Node cannot import the `.js` files of a web page. Make it `"module"`.
- Let the string that tells how far the player is (`where`) contain the health of a boss, or a long fight looks like a dead end.
- Hand the script's `emit` to the game in place of sound and effects. It stops the run at the first event with a number that is not a number; in the browser that same event would have thrown and frozen the page.
- Start at the beginning of a level and play across the borders between sections. 433 runs started right at a boss found nothing; runs that started one section earlier found it within a minute. A run that starts at the save point puts everybody exactly where the designer imagined them.
- Run every level in parallel for a minute, on every difficulty, after every change to script, enemies, doors or level geometry. Hand the game over at zero.
- Read each stop before you call it a lock: a stealth section where the clumsy player is caught again and again is hard, not broken.
- When the *good* bot gets stuck, suspect the game first. Ours stood still at doors, and we first taught it to walk around them. The real cause: closed doors were counted in the navigation grid, and a restart after a death did not take back the count, so from the first restart on neither the bot nor any enemy could pass.
- Print the surroundings of a stop as text (`.` free, `#` wall, `x` blocked by a door, `@` player). It usually shows the cause at once.

## 4. Ways out: what the game does by itself

Repairing one lock after the other never ends. Give every kind of waiting its own way out.

**"Go on when all enemies are dead" is the classic.** In one afternoon we found six ways to break that sentence: an enemy was kicked off the lift and fell for ever, still alive; one stood where the navigation grid had no cell; one crept under a bed; one was shut behind the door the script had just closed; one was wedged in a railing; and one line of script had its own test for "all dead", so it missed every repair.

So exactly one function answers "is it over?", scripts never look at `alive` themselves, and behind it are several nets, each catching what the one before missed:

| after | when | the game |
|---|---|---|
| at once | below the floor of the world | counts it as dead |
| 1.6 s | it hunts but has not moved | lets it leap, or squeeze through with a smaller body |
| 4 s | nobody has seen it and it does not move | brings it out: it jumps to the nearest reachable place the player can see |
| 5 s | it has no path and is more than 4.5 m away | stops counting it |
| 10 s | everything that is left is out of sight | tells the player: something is still hiding, press the guide key |
| 30 s | nobody has seen it | counts it as fled |

- **A safety rule is new code and brings new bugs.** Our first version let a boss "flee" after 30 unseen seconds, and that chapter could never end. List the kinds that may disappear; everything else may not. Then run the whole sweep again.
- **Doors.** The player steps in, the script sees "inside", the player steps back, the door locks, and they stand outside for ever. "Inside" means 0.8 m past the frame. When the reason for locking is over, the door opens by itself from both sides.
- **The last net**: 40 seconds without getting closer to the goal, no enemy near: offer the guide. If neither the goal nor anything usable can be reached at all, open the door that is in the way.
- **A guide that always has an answer.** One key shows the way: first to a hidden enemy, else to the goal, else to the farthest point of the way that can be reached, else to the nearest thing that can be used. Test it by calling it every five seconds during a bot run and counting the empty answers.
- **Make repeated deaths quietly cheaper.** From the second death at the same save point: a little less damage, slower enemies, one more healing item; back to normal at the next one. Never announce it.
- **Never wait for a sound.** "Go on when the sentence is finished" waits for ever when the file is missing or the page is muted. Take the length from a table.

## 5. What a bot must check besides "it finished"

A build in which every text on the screen had disappeared passed all twenty runs: a new function had the same name as an old one, and the bot only asked whether the level was cleared.

- Assert what a person would see and hear: each kind of message appeared at least once, each looping sound had a volume above zero at some time, the goal was named, the result screen stayed until somebody pressed.
- Play again after the end, in the same page. The finale had changed sky, camera and fog, and the second game started inside it. Tests that always begin with a fresh game cannot find that.
- Play from the first level to the last in one go, with everything that is carried along (lives, ammunition, continues). Each level alone was fine; together, simulated players arrived at the fifth with about one life.
- Vary the frame time (120, 60, 30 frames a second, and now and then one of 50 ms).
- Die ten times in one section, then compare counters, listeners, timers and the navigation grid with a fresh start.
- Leave the sound on in at least one run, with a real audio context. Ours was switched off in tests, which is why the crash above reached the player.

## 6. Every promise on the help page

"Press Q and a light shows the way" was in the help, in the hints, on the touch button and in the gamepad map; its sound had been recorded, and 221 input tests were green, among them "Q lights up exactly this field". Nothing in the game read that field. We found out two minutes after telling the stuck player to press it.

```bash
node scripts/controls.mjs dist controls.json                    # keyboard and gamepad
node scripts/controls.mjs dist controls.json --screen phone     # touch buttons: also size, and what lies on top of them
```

Write `controls.json` from the help page, not from the code: keys, pad buttons, sticks, thumb drags, and every button that is used while another finger is down. In the game, one line next to each *effect* reports it (`globalThis.__did?.push('guide')`). The script also names the actions that have no way at all on this device: two good agents who tested our practice game listed only what was there, and it took a third look to see that a phone could neither run nor pause. And before you tell a player "press X and Y happens", look up who reads X.

## 7. Things that move, and things that stand still

```bash
node scripts/shots.mjs dist shots.json out/shots        # every moment on a desktop, a phone, an upright phone and a small one
```

It reports what is cut off, outside, too small or on top of something else. On a small phone held sideways the title of our own practice game was cut in half; nobody had looked. The pictures themselves you have to look at.


You see single pictures. Jumps, flicker and wrong smoke live between them. Nine short films found what our screenshots had not shown.

```bash
node scripts/film.mjs dist walk.mp4 --setup "startLevel(3); autopilot(true)" --sec 20
node scripts/look.mjs walk.mp4                          # overview + suspicious moments
node scripts/look.mjs walk.mp4 --from 6.1 --to 6.9      # every frame of one of them
```

**A large world: stand on every square.** Eight helpers, hundreds of random rides and the whole gate were green, and then somebody let go of the controls for seven minutes: the horse walked on the spot against a stone for minutes, the edge of the world was a flat grey wall, and a fifth of the map was grey and empty. Testers always hold a button and always start at the beautiful places. So, as soon as the rough shape of the world is there: cut the map into squares, take one picture from each (143 pictures, two minutes), lay them on one sheet and repair the largest weak part first. Then from every start: push once, let go, seven minutes, a picture every half minute. And push in one direction until the world ends.

**The best moment: from the first second to the last, from many places.** Ours had been checked many times, always from the place where it was built and at the same three moments. Thirty random places, played through on three screens without drawing anything, showed that on average the hero was out of the picture for 39 seconds, and that from one place grass had covered everything for the last 19 hours. Ask in every frame: is the hero in the picture, is the face complete, does anything pass through somebody? Take new random places each time. Run it again after every change to ground, plants, camera or speed, and compare the *whole* scene with the old version, not only the second that you repaired.

Numbers find what eyes miss even in slow motion; play a seeded run without a screen and print the worst values:

- **Camera**: position relative to the hero, change per frame, minus what turning explains. More than 35 cm in one frame is a snap. We had 7 to 23 per chapter, one at nearly every door.
- **Feet**: a planted foot moves 0 cm in the world. If it slides, people say "the walk looks odd" and cannot say why.
- **Poses**: the largest step of any bone in one frame. Also for moves that are interrupted half-way by every other move; in films each move always starts from its beginning.
- **Cloth, ropes, hair**: the longest stretch compared with its rest length, while the character is hit, teleports, and the computer stutters. The player saw a scarf shoot across the screen "sometimes"; a bot that got itself hit on purpose measured 900 times its length in the first run.

## 8. Smoothness

- Look at the worst frame and when it happened, not at the average. 596 good frames out of 600 sounds fine, unless two of the other four last 0.3 s and come in the best moment.
- `node scripts/pace.mjs dist --setup "startLevel(3)"`. Compare with the version the player called smooth, one after the other, with nothing else running. If both are slow, the computer is busy.
- Before you look for the cause by thinking: **hide parts and measure again.** Three clever guesses about a hitch were wrong; hiding the interface piece by piece found it in ten minutes (a single character that the phone's font did not have).
- Measure the *first* opening in Safari's engine, with an empty cache: forty shader programs compiled one after the other took 14 seconds, compiled together 2.6. The second opening is cached and tells you nothing.
- Run for several minutes: on iPhones a very large function can fall out of the fast path after ten seconds or so; our script time per frame rose from 3 to 14 ms.
- A game that lowers its own picture quality must also raise it again, and not in the middle of a fight, or it stutters in waves.
- The real phone is a different machine: test builds may send frame times home (no names, nothing personal, tell the player). Compile that out of the public version, do not just switch it off.

## 9. The real page, as a stranger

Use the finished build at its real address and do what a first visitor does, not what you always do: wait thirty seconds on the title; press a key, a pad button, tap next to the button; start the autopilot and then choose a level; go back to the title; play twice. That order found three bugs that playing from start to finish never met.

```bash
node scripts/stranger.mjs dist stranger.json      # first sound, held buttons and a resting finger at the end, three games in a row
```

In our own test two good agents repaired a small game, tested it with a held gamepad button, and still left two of these in: with auto-fire the result vanished at once, and a thumb resting on the glass started the next game when it was lifted.

- Do not switch off the browser's autoplay rule in your test browser. We had, so nobody noticed that the title music never played on a first visit, until the player asked why there was none.
- Assume that a button is still held when a screen appears: gamepads have auto-fire, thumbs rest on glass. A result screen that listens for "is something pressed?" is gone before anybody has read it. Count a press only after everything has been released for a moment; make one specific button mean "start".

## 10. Fresh eyes

Ask somebody (a helper agent will do) who knows nothing about the game. Give them pictures or a short film from a folder with a neutral name, no title, no hints, and one open question: "Tell me what is happening here." If they cannot tell the story back, the game is unclear, not the viewer.

- Two rounds at least, with new people each time. After the first round they know too much.
- Ask narrow questions of separate viewers: one looks only for bullets on bright ground, one reads only the text on the screen. Our own helicopter was almost invisible on lava, and the one who built it had looked at it for hours.
- What they say about *clarity* is reliable. Their scores are not: helpers gave a toy 8 out of 10 from pictures; the player tried it and found the topic a bit boring. Pictures do not show whether something is fun.

## 11. Your tools are wrong too

A tool that says "all fine" gets less suspicion than one that complains. Before you trust a new check, show it something that is broken and see whether it says so.

- An offline render was finished before the songs had loaded, so there was no music in it. A listening model said "the music is masked", and in one night the music went up by 8 dB and the hits down by 3. The player had called those hits first-rate.
- An empty search result: is there nothing, or did the command never run? Ask it for something you know is there.
- Other invisible browsers still open from the last test make every speed measurement worthless.
- Several tabs in one invisible browser stall each other, because a page that is not in front gets no frames. One visit, one browser.
- A cut-off pipe (`| head`) can kill a test tool half-way and leave its browser running.
- On macOS a Chrome that is told to quit from outside, or killed, leaves a copy of the whole browser in the temporary folder. Start it with `--disable-features=MacAppCodeSignClone`; the scripts here do.
- Test output adds up: about 60 GB of pictures, film frames and sound drafts for four games. Clear it away when a game is finished. First save what cost money and is not in the project.
- The version the player praised is the reference. Before you deliver, compare with it side by side: pictures from the same place, loudness of every sound. Slow drift is invisible if you only ever look at today.

## 12. When the player reports something

1. **Give them a way out now**, then repair: "go to the menu, Continue, it starts at the door again".
2. Believe the detail that sounds irrelevant. A game had frozen twice on their laptop. "Both times it was the laser" was right, while more than half an hour went into theories about memory and drivers. "I took both hands away and pushed with one finger only" ended a theory about a resting palm in one sentence. And ask which of your other games is fine: what it does differently is a short list of suspects.
3. **If it worked before your release, put the old version back first**; that takes two minutes. Then look for the cause, and do not take it for proven when the old version works again: the player has also reloaded, or restarted the browser. Our left stick died on the evening of a release, came back with the old version, and the mistake was as old as the game.
4. Build the case: a simulated run or a film in which you see exactly what they described. If you cannot reproduce "it sometimes looks odd", write a bot that provokes it and measures every frame.
5. After the repair, look at the old version once more and see it broken in the same way. Otherwise you have repaired something else.
6. One report usually stands for a family. "There seem to be quite a few bugs of this kind" is the moment to change the rule, not the case.
7. Tell them what was wrong in one sentence, that it is online, and how to get the new version (reload, Continue).
