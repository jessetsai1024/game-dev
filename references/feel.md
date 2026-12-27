# Feel: numbers to start from

Words like "snappy" have no unit. Frames, body heights and screen widths do. This page has the numbers four games shipped with, so that you start near something that works instead of at zero.

**How far to trust them.** One player judged all four games. The hit recipe of the side-scroller was called first-rate after two hours; the movement was part of the same page. Neither was changed again. The helicopter game was "very satisfying", the arena shooter "made my jaw drop", in both cases as a whole. The heavy horror hero got "controls still need polish": take those numbers for a slow hero, not as a goal. Nobody ever tested which single ingredient matters how much.

1. [Measure the game you admire](#1-measure-the-game-you-admire)
2. [React now, animate later](#2-react-now-animate-later)
3. [The hit](#3-the-hit)
4. [Movement](#4-movement)
5. [Camera](#5-camera)
6. [Warnings](#6-warnings)
7. [Slow motion, shake, rumble](#7-slow-motion-shake-rumble)
8. [Help for the hands](#8-help-for-the-hands)
9. [Difficulty](#9-difficulty)

## 1. Measure the game you admire

Take a 60 fps recording and count frames, before you write any constant. For run, jump, attack, recovery, kill feedback, enemy bullets: how many frames, how many body heights, which part of the screen width? Then decide *on purpose* where to differ. Two examples:

- A side-scroller from 1986: the hero crosses the screen in 2.8 s, jumps 1.7 body heights in 46 to 48 frames, the weapon is out for 14 frames (8 out, 6 back) and returns early on contact, a kill plays 52 frames of feedback, one enemy every 1 to 2 s.
- A vertical shooter from 1987: scrolling one screen height takes 11 s, own bullets cross it in 0.67 s, enemy bullets in 1.4 to 1.5 s, a bomb needs 0.5 s to burst and covers 70 % of the width.

The first constants derived from this were right almost at once. Borrow rhythms and rules this way. Do not borrow names, art, music or level layouts.

## 2. React now, animate later

- Position and hit test follow the input in the same frame. Only the body catches up, with a critically damped spring per pose: 60 rad/s for winding up a throw, 52 for the throw, 38 landing, 26 in the air, 20 running, 15 idle; head and hands 15 to 25 % slower.
- No animation has to finish before the next input counts. The weapon leaves the hand 33 ms after the press.
- Buffer jump and attack (0.12 s) and allow a jump just after the edge (0.08 to 0.10 s).
- When the state changes, throw buffered and held keys away: the press that started the leap also let go of the hook, and the direction key held during a pull-up walked the hero off the ledge again.

## 3. The hit

Ten cheap things in one frame. This is the recipe that was called first-rate:

```js
// on a kill, all in the frame in which the weapon touches
stop = .062;                                   // seconds of hit-stop
camera.kick(.40);                              // random shake, about 4 px at 1080p
camera.push(cutDirX * .075, .02);              // metres along the cut, about 11 px, fades with e^(-13t)
rumble(110, .95, .70);                         // ms, strong motor, weak motor; phone vibration at most 40 ms
music.duck(.55);                               // -4.3 dB and a 6 kHz low-pass, back within 0.55 s
play('cut'); play('burst', { gain: .9 });      // two layers with 3 or 4 variants, never the same twice in a row
flash({ size: 1.5, life: .15 }); flash({ size: .8, life: .09 }); light({ fade: .34 });
sparks(90, HOT); sparks(26, COLD); smoke(9);
splitModelAlong(cutPlane); shards(14);         // the enemy really falls apart where it was hit
// while stop > 0, every clock has its own speed:
actors.step(dt * .03); levelScript.step(dt * .30); camera.step(dt);
```

- **Freeze the actors, not the camera.** Everything standing still looks like a dropped frame (our belief).
- Keep the directed push larger than the random shake. Direction tells the hand what it did.
- Scale the stop with the importance:

| event | stop (s) | shake | push (m) | rumble (ms) |
|---|---|---|---|---|
| throwing, jumping | none | 0.05 to 0.10 | 0.02 | 28 to 30 |
| **kill** | **0.062** | **0.40** | **0.075** | **110** |
| blow blocked by a hard enemy | 0.045 | 0.30 | 0.05 | 90 |
| two weapons collide | 0.10 | 0.72 | 0.05 | 170 |
| player hurt | 0.10 | 0.75 | 0.10 | 260 |
| giant slams the ground | 0.15, later 0.07 | 1.1 | 0.12 | 420 |
| last blow on a boss | 0.12 to 0.16 | 1.0 to 1.2 | 0.06 | 420 to 900 |

  Shake: kicks add up to at most 1.2 and fade with `e^(-7t)`; offset = kick² x 0.16 m on two sine waves of 10.5 and 13 Hz (one metre was 146 px). Push fades with `e^(-13t)`.
- **Hits need good neighbours.** The kill is 8 to 11 dB above everything else; small debris is thinned out, or 200 clicks cover the blow. See [sound.md](sound.md).
- **Closeness should pay.** A weapon that turns back on contact strikes 6 times a second at arm's length and 3.5 times on a miss, without a rule anybody has to read. In the vertical shooter a kill pays x5 up close, and small enemies hold their fire there; the reward without the ceasefire would only punish the brave.
- In a crowd, the big effects belong to the player's own kills only.
- Check: film one kill, step through it. Without a screen: one kill gives exactly one stop, one cut sound, one push. (They vanished once, silently: the event list was cleared after it had been filled.)

## 4. Movement

| | side-scroller | arena shooter, first person | heavy horror hero, third person | craft seen from above |
|---|---|---|---|---|
| hero | 1.78 m | 2.25 to 2.7 m | 1.72 m | 15 m, 12 % of the screen height |
| top speed | 5.6 m/s = 3.1 body heights/s, a screen width in 2.35 s | 9.3 to 11 m/s | walk 2.15, run 4.35, aiming 1.3 m/s | 0.77 screen heights/s, slow key half of it |
| to full speed | 0.08 s | 0.11 s | under 0.1 s walking, 0.17 s running | time constant 0.067 s |
| to a stop | 0.09 s | | | |
| in the air | 40 m/s², reversal in 0.28 s | 30 m/s² | 6 m/s² | |
| jump | 2.65 m (1.5 body heights), 0.68 s; tapped 1.03 m, 0.38 s | 1.97 m, 0.75 s; one of six characters can jump again in the air | none | |
| gravity | 43 m/s² rising, 56 falling, x 0.72 at the top | 28 m/s² | 9.8 m/s² | |
| late jump / buffer | 0.08 / 0.12 s | 0.10 / 0.13 s | | |
| dodge | | x 1.62 for 0.30 s, again after 0.85 s | | |

- Releasing jump early multiplies the rising speed by 0.42 once: that is the whole trick behind short and long jumps.
- Holes were 3 m wide where 3.8 m were possible. Hit boxes favour the player: enemies are bigger for the weapon than they look, the player is smaller than they look (a 15 m helicopter had a hit radius of 1.15 m).
- Swings and pulls succeed by construction: compute the speed from a fixed swing width, not from the entry speed. 1,600 ways to enter, no fall.
- Real physics often looks wrong. On a moon with its true gravity, the last falling pieces were still in plain view when the scene ended, and hanging lamps seemed to stand still. Choose a gravity per kind of thing, and keep the hero's at something that is fun.
- Slide-along-the-wall code: a slope that is hit twice in one step is not a corner. Push off by 0.0001 m/s and treat two planes as a corner only if their normals differ; otherwise the speed drops to zero on random frames of every slope, and people say "it catches".

## 5. Camera

| | side-scroller | third person, over the shoulder | first person |
|---|---|---|---|
| view | 7.4 m high, about 4 hero heights | 0.52 m right, 1.60 m up, 2.35 m back; aiming 1.18 m back | eye height, weapon through its own 54° lens |
| angle, vertical | 33°, long lens, 12.4 m away | 58°, aiming 42°, running 65° | 82° on a wide screen |
| looks ahead | 1.35 m plus 0.16 s of speed, follows in 0.38 s | see below | |
| follows | sideways 14/s; upwards 5/s, and only about half of a jump | between poses 9/s, height 12/s | slopes directly, stairs smoothed at 12/s |

- **Camera height decides the picture.** Put your screenshot next to the concept picture: ours was 30 cm too high and looked down instead of slightly up. A few numbers changed more than an evening of details.
- **Third person snaps at doorways** when it reacts only after it is blocked: 7 to 23 jumps of about 2 m per chapter, visible only on film. Measure the free distance in five sideways lanes, now, in 0.16 s and in 0.34 s along the hero's path; slide to the lane with the most room at 7/s; close in at 16 m/s at most, open again at 4/s.
- Between 0.3 and 2.2 m above the floor nothing should stick out more than 12 cm from a wall, or it pulls the camera in.
- When the player dies, the camera ends level and looks at whoever did it.
- A menu camera and every cut-scene path must be stepped through the collision world; four of five of ours went through a wall.

## 6. Warnings

A fair attack is announced by a change of **outline**, a light and a sound, and it stops aiming before it lands.

| attack | warning (s) |
|---|---|
| small enemy leaps (fast hero) | 0.42 to 0.85 |
| charging enemy | 0.62 to 0.85 |
| duel with an equal | 0.30 to 0.52, then open for 0.34 to 0.55 |
| circle that fills up, drawn at the height where the player moves | 1.0 to 1.7 |
| locked laser | 1.05, stops following 0.40 before |
| 3 m boss against a slow hero | 0.7 to 1.35 |
| 20 m boss against a slow hero | 2.4 to 3.0, stops following 0.9 to 1.3 before |

- The slower the hero, the longer the warning.
- Areas are drawn as a shape that fills up; it hurts exactly when it is full, and slightly less far than it is drawn (0.84 to 0.90 of the radius, plus half the player's own hit radius).
- Test the outline: fill the normal and the warning pose black, at game size, from the game camera, and lay them on top of each other. Wings folded back disappeared behind the round body, because the game camera looks from the side; folded back *and up* they could be seen.
- All attackers write `{ x, z, radius, secondsLeft }` into one shared list. A bot that sees *only that list* must get through every boss on the hardest setting. If it cannot, a warning is too short or keeps aiming too long.
- At most one, two or three enemies (by difficulty) attack at the same time, the others circle.
- A hazard that repeats every 3 s feels like rhythm, every 4.4 s like waiting.
- A chaser that must stay close but fair: its speed is the hero's, minus 0.35 m/s, plus a third of the distance beyond 6 m.

## 7. Slow motion, shake, rumble

- Close kill 0.35x for 0.07 s; bomb 0.28x for 0.42 s; own death 0.22x for 0.7 s; end of a boss 0.22 to 0.30x for 1.0 to 1.2 s. In the shooter: kill 0.16x for 0.13 s, headshot 0.24 s, three in a row 0.10x for 0.34 s. It sets in at once and leaves over about 0.3 s.
- **Aiming keeps running in real time**, or the crosshair sticks in the best moment.
- Shake with sums of sine waves, not random jumps. Let the gun jump a lot and the camera little (2.3° and 0.5° for one unit of recoil).
- Anything that surrounds the camera must get small and calm. A black hole turned the screen white and black eight times in 0.6 s; more than three flashes a second can trigger seizures.

## 8. Help for the hands

- **Auto-jump and auto-crouch that only edit the buttons**, never the rules. Without it, a test player who only holds "right" and attacks finished 0 of 24 runs, with it 24 of 24. It was meant for phones, and the player asked for it on the desktop too: "it is quite a thrill to run".

```js
// between input and game step; dir = direction held, heldFor = seconds it has been held
if (hero.ground && dir && !now.jump && (gap(dir * .42) || gap(dir * .74))) {        // no floor 0.42 or 0.74 m ahead
  if (heldFor < .15 || !canLand(dir)) return { ...now, x: 0 };                      // stop at the edge, turning still works
  hero.vx = dir * RUN; holdJump = .36; return { ...now, x: dir, jump: true };       // full speed, full jump
}
```

- **Aim help** in the shooter, from the edge of the enemy's body: mouse 4.9°, pad 9.7°, touch 17°. On a target the look slows to about half (pad, touch). A shot that is already on target is left alone, so that headshots stay the player's own. In the side-scroller, aim help changes only the vertical angle, never the side the player chose.
- **On touch**, measure a flick from where the thumb rests now, not from where it first touched: `low += (y - low) * (1 - exp(-dt / (y > low ? .03 : .13)))`, jump when `low - y > 10 px` (13 on tablets). Every flick gives the full jump, and the running direction stays for up to 0.74 s after the thumb has left the glass. This turned "a bit awkward" into "perfect" without a visible change.
- More on pads and thumbs in [browser-and-devices.md](browser-and-devices.md).

## 9. Difficulty

- Scale all enemy timing with one number (0.80, 1, 1.18), so that waiting, aiming and attacking stay in proportion. In the horror game: damage 0.4 / 1 / 1.6, enemy speed 0.82 / 1 / 1.16, attackers at once 1 / 2 / 3, aim help 1.7 / 1 / 0.7.
- A difficulty that rises steadily hits its ceiling half-way. Let it level off: `1.9 * (1 - e^(-t / 420 s))`, minus 0.18 per death.
- **Tune with bots of known clumsiness**, never with a perfect one and never by feel alone. In each frame, with probability c, the bot goes blank for 10 to 32 frames; 0.02 is an ordinary player, 0.03 a first-timer (our reading, not proven; use it to compare versions). For a shooter: aim error and reaction of 0.20 rad / 1.1 s, 0.085 / 0.45 and 0.028 / 0.22. Wanted: the clumsy one wins the first levels, the expert sometimes loses the last.
- `clumsy.mjs` says nothing about difficulty. It reported all fine for a game that nobody could lose; a separate first-timer bot (late, inaccurate, slow to notice) showed it. `clumsy.mjs --balance` plays with such hands, and with somebody who does nothing or only holds one button; that one must never win.
- Bots find the boss that stands out. They do not tell you whether the game is hard or fun.
