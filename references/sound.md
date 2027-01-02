# Sound for somebody who cannot hear it

You cannot listen, so you will be tempted to believe that a file with the right name is the right sound. Everything here replaces an ear with a measurement or with a second opinion. Tell the user openly that nobody has listened; they will take over exactly that check.

1. [Order of work](#1-order-of-work)
2. [Asking a generator for effects](#2-asking-a-generator-for-effects)
3. [Checking without ears](#3-checking-without-ears)
4. [Levels](#4-levels)
5. [Timing](#5-timing)
6. [Music](#6-music)
7. [Voices](#7-voices)
8. [In the browser](#8-in-the-browser)

## 1. Order of work

Start the sound early; it depends on nothing and waits for nobody. List every event of the game first, with the feeling it should give, then the loops and ambiences. Generate all raw takes in one burst while the user is there to unlock keys and approve the cost; cutting, levelling and choosing are free and can follow.

```bash
node scripts/sound.mjs sfx jobs.json raw --dry      # price first
node scripts/sound.mjs sfx jobs.json raw --limit 3000
node scripts/sound.mjs polish raw assets/sfx
node scripts/sound.mjs measure assets/sfx
```

## 2. Asking a generator for effects

- **Name a real source, the surface, the distance and the room**, like a file name in a sound library: "freight train crossing a rail bridge, wheels over joints", "large bathtub draining", "one footstep with steel crampons on hard lake ice, close, dry, no music, no voices". The first two worked at once. "Ancient bronze machine", "monstrous, terrifying, huge" gave a shapeless hum. The generator knows recordings, not your story.
- Add weight afterwards by lowering the pitch, but not by more than about four semitones for metal: beyond that it turns into an animal.
- Three or four takes each; expect to use a quarter. Heavy filtering ruins good takes: trim, level, leave it.
- Anything wet needs a recording; bubbles made of sine waves always sound like a cartoon. Keep synthetic tones 20 dB below the recording, or the result sounds like a toy.
- Several variants of everything that repeats, with 2 to 7 % random pitch. Repeats at even intervals become a machine: glass breaking every 0.235 s became a train.
- A sound that the game plays at every bounce must contain one hit, not four.

## 3. Checking without ears

1. **Numbers** (`sound.mjs measure`): silence before the hit (ours start within 10 ms), peaks, loudness against the others, share below 60 Hz, silent files, loops with a silent tail.
2. **Uninvited guests.** Text-to-sound hides living things in noise. In 1,200 takes a classifier found frogs, birds, a purring cat, a dog and something like a crying baby, and in one music draft a person spoke at second 22; in another project a cat sat in a ricochet. Run every raw take through a sound classifier (YAMNet is small, free and runs offline) or ask a listening model yes or no for "human voice" and "animal".
3. **Blind guessing.** Give the file to a model that can listen, do not say what it is, and ask "what has just happened in the game?", first openly, then with six possible answers. A countdown sound was taken for a menu click: too cute.
4. **Do not let it rank small differences.** Asked for the best of three takes with the order changed, a model agreed with itself in 34 % of cases; chance is 33 %. Match the loudness first, ask in both orders, slip in the same file twice, and believe only what survives. Whole songs and voices compared in pairs gave stable answers.
5. **In the running game**: play a level and write down the highest volume each loop ever had. Zero means it was never connected. Write down every sound call of a bot run, render that log offline, and measure the mix instead of single files.

## 4. Levels

Loudest tenth of a second of each effect (music, loops and ambience: average), in LUFS, from a shooter that worked:

| level | what |
|---|---|
| -7 | the biggest explosion, a kill |
| -9 | explosions, heavy weapons, a point scored |
| -11 | announcer, normal shots, match signals |
| -13 to -14 | small shots, hits, being hurt |
| -15 to -16 | music, pick-ups, jump, landing |
| -17 | hit tick, menu |
| -19 to -26 | footsteps, loops, ambience |

- `node scripts/loudness.mjs dist sounds.json` measures every sound in the running page, computed ones too, and says which ones are out of order.
- **Phone speakers play almost nothing below 280 Hz.** The same script cuts everything below that and sorts again: is the order still the order of importance? In one game the kill sound fell from among the loudest to 139th of 222. Give every heavy sound a body between 200 and 2,000 Hz; put a heavy hit's bass above 45 Hz, or laptops lose it too.
- A tick that must stand out in gunfire gets *lower*, not brighter, because the gunfire fills the high range.
- **A scare is loud because everything else gets quiet**: the hit at -3 dBFS at most, everything else down by 8 dB for 0.45 s. Give scares their own slider and warn before the first start about sudden sounds and flashes.
- Speech lowers music and room by about 5 dB (down in 0.1 s, up in 0.75 s).
- Everything that can repeat gets a minimum gap and a limit of voices (gun: 45 ms, 6 voices).
- Keep the version the player praised as the reference and compare every loudness with it before you deliver. Hits had become 3 dB quieter over an evening and nobody had noticed.

## 5. Timing

- **A word is heard at its stressed syllable, not at its beginning.** "The countdown is slow", because each number started when the digit appeared, and waited in the announcer's queue on top. Find the moment when a third of the clip's energy has passed, and start the clip that much earlier. Numbers never queue; a late number is dropped. Above 70 ms between digit and beat it is wrong; 30 ms is fine.
- News may queue (two or three at most, nothing older than 3 s); a climax may not: a higher multi-kill word replaces the lower one, on the screen and in the voice.
- Let the announcer speak 0.35 s after the blast, or the limiter swallows the word.
- Slow motion slows the sound as well, but not the blow that starts it; otherwise that one loses its force.
- For sounds with a build-up, write down when the blow comes inside the file and let the picture follow it.

## 6. Music

- One song per level and per boss. Borrowed tracks are noticed ("no wonder the music seemed to repeat"); if you borrow for a test version, say so in the first line of the hand-over.
- **Give the model a sketch.** Compute the theme in code, with the right key, tempo and loop length, attach it and ask for a new recording in the same timing. Without a sketch it chooses the sections itself. The sound of the sketch decides the result: a realistic guide comes back as a band, a plastic one as plastic. (With the one model we used, that held for guitar, bass and drums; brass, strings and organ still sounded like a cheap synthesiser.)
- For a loop: "even level from beginning to end, no build, no fade-out, no ending". Choose the loop points after compression, in the decoded file, on a beat; store lead-in and tail around them.
- **Write the join.** The player heard it at once in two drafts of ours ("the end does not lead into the beginning"), and several rounds with a listening model had not. The last section needs a bridge into the first, and so does the introduction; at least one voice plays across every join. And never let the music stop completely to make room for something that may not be there: seven seconds of it were simply silent.
- Let the user hear drafts early, as the game plays them: once round, over the join, forty seconds on, with the sounds of the place. Not cut off at the end of the file.
- **Layers for tension**: four tracks of the same length, started together, faded in one after the other as danger rises, within 0.15 s, and out again over about 10 s. Measure all four at full level at once before you tune anything.
- A scene that follows the player needs music in pieces that follow too; with one fixed track fast players miss the peak and slow ones hear it too early.
- Imitating an old style: when four generated songs did not sound like an arcade, looking at the spectrogram of the original and writing a small synthesiser did (a listening model gave it 7 of 10, the original 8).
- **Set the stop time before you start choosing.** Recording takes minutes, "a little better" takes the rest of the day.

## 7. Voices

1. Audition short samples per role and let a cheap listening model compare them in pairs.
2. Two to five takes per line: another seed, a looser setting, then rewritten acting notes.
3. Check by program that the text sent to the voice is word for word the subtitle.
4. Transcribe every take with a speech model that does not know the text. A word can come out as a rude one, and whoever knows the text will not hear it.
5. Add radio, broken speaker, distance. **Transcribe the finished file again**; the clearest dry take is not always the clearest one afterwards.
6. Reject silent starts over 60 ms and silent ends over 0.25 s; mark down pauses over 1.6 s.

## 8. In the browser

- One compressor at the very end; two in a row delay everything by 13 ms and the gun feels sticky. The node also adds gain of its own; measure and take it back.
- Muffling and echo belong either in the file or in the engine, never in both: underwater sounds were filtered twice and disappeared.
- Reject non-finite numbers in the sound layer; panner and gain throw on NaN.
- Skip `play()` while the page is hidden, or everything goes off at once on return.
- `decodeAudioData` empties the buffer you give it; copy it first.
- `outputLatency` belongs into every synchronisation.
- Render the same scene in an `OfflineAudioContext` in each engine and compare level and onset. Low-pass and high-pass filters have their Q in dB.
