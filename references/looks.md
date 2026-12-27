# Looks: models, light and movement, made and checked by somebody who sees only stills

1. [Which tools](#1-which-tools)
2. [Agree on the picture first](#2-agree-on-the-picture-first)
3. [Compare, do not admire](#3-compare-do-not-admire)
4. [Models made by code](#4-models-made-by-code)
5. [Versions for distance and phones](#5-versions-for-distance-and-phones)
6. [Colour and light](#6-colour-and-light)
7. [Movement](#7-movement)
8. [Smoke, cloth, debris, glass](#8-smoke-cloth-debris-glass)
9. [Text and interface](#9-text-and-interface)
10. [Budgets](#10-budgets)

## 1. Which tools

Nothing in this skill depends on an engine. For most games take what is well known: three.js or Babylon.js for 3D, Phaser, PixiJS or a plain canvas for 2D. The four games behind this page were written on WebGPU without an engine, with all models computed by code. That gave speed and full control, and it cost many of the lessons in [browser-and-devices.md](browser-and-devices.md). Choose it only if the user wants a picture that a library cannot give, and look up which browsers support it today.

Models can also come from CC0 collections, from a generator, or from Blender by script. Whatever you use: one style, one scale, one light direction, and look at every one of them inside the game before you build on it.

## 2. Agree on the picture first

8 to 12 concept pictures (places, enemies, hero) before the first model; see [assets-and-keys.md](assets-and-keys.md). Then write the look down in half a page: palette with the meaning of each colour, where the light comes from, how much is dark, which materials, what never appears. That half page is what every helper gets.

For things that really exist, look at photographs and at how they work before you model. A bee made from memory walked wrong and hung its legs wrong; the player saw it at first glance. The second one was built next to a real photo, angles measured from it.

## 3. Compare, do not admire

- **Put your picture next to the concept picture, same angle, and fix only the biggest difference.** Then compare again. Order: camera height, placement, light and dark, and only then detail. An evening of looking at our own screenshots had found nothing; one look side by side found the camera 30 cm too high.
- **Look at the hero first**, enlarged, in every screenshot. A scarf stood straight up in pictures that we had taken and checked ourselves: we had been looking at the water we had just built, not at the hero.
- Full size, one at a time. In a contact sheet everything looks good.
- Ask the same questions every time: What casts this shadow? What holds this up? What is in front of what? What should have disappeared by now? A red warning stayed on the screen for a whole boss fight in many screenshots, because people look for what should be there, not for what should be gone.
- **Ask "what is this?", not "is this good?"**, and ask somebody who does not know. A climbing robot was read as a crawling person, a segmented neck as an elephant's trunk. Two round lamps with something above them are always a face.
- Fill the model black at game size. Only the outline and two or three areas of colour survive at that distance.
- When one thing on screen is odd, switch effects off one at a time (glow, depth of field, fog, motion blur) and photograph the same frame.
- Take each picture after half a second of running. Everything that is averaged over time (fog, soft shadows, anti-aliasing) looks wrong in the first frames.
- Keep the version the user approved and compare every delivery with it. After one night of small edits a crane was missing from the title picture, and every hit was 3 dB quieter.

## 4. Models made by code

- **Two ways to build, each for its own kind.** Distance functions turned into a mesh for everything round or fused: bevels, cut-outs, dark crevices and edge wear come out by themselves. Hand-placed faces for decks, plates, railings, antennas, leaves: a uniform grid spends tens of thousands of triangles on one flat deck and crumbles thin parts.
- **Thickness in pixels.** Work out how wide one pixel is at game distance and stay above two. Cables of 3 cm flickered into dots, 5 cm was fine. Far silhouettes need 25 cm at 100 m, 50 cm at 250 m.
- **Wear and shading stored on vertices**: a plate with four corners is "all edge" and turns rust-brown all over; whole machines looked camouflaged. Add an inner ring of vertices close to the edge.
- A corner buried in another stone is completely dark and darkens its whole triangle. When a shading ray starts inside something, move the point out by a few centimetres.
- **Check for parts turned inside out**: signed volume of each closed piece; negative means it will be invisible. Window frames were missing from the first version on, and for a dish that had vanished we first blamed the tool that thins out models.
- What is seen and what is solid come from the same description, or from two that a script compares: random floor points (95 % within a few centimetres), run to both ends of every level, jump off every ledge and count the frames in which the camera is inside something. Loose decoration only where nobody can touch it.
- A cache for baked models must hash everything that goes in, imported constants and long helper functions too. Otherwise the old model keeps coming back, and somebody reworks a part for a whole round without any effect.
- Tables that files refer to by number (materials, sounds) only grow at the end. A helper once inserted five materials in the middle, and windows in other people's finished levels changed colour. Better: store names.

## 5. Versions for distance and phones

- Build the coarse version with the same code: fewer sides, small parts left out, thin parts thicker, *the random numbers in the same order*, or every leaf changes its place at the switch. Automatic simplification ruins thin and layered things; letters, lamps and stripes stay out of it.
- Recompute wear and shading for each version.
- Photograph each version at the distance where it is really used, next to the finer one, and everything once with the phone's settings at the phone's size.
- Phones get files without the finest version: 27 to 13 MB, 95 to 40 MB.

## 6. Colour and light

- **A strong red light turns pink when you make it brighter**, orange turns beige: film-like tone curves pull bright colours towards white. Take the colour you want to see, run it backwards through the curve, then go a little lower. For deep red, lower the intensity and make the surroundings darker. It happened five times, on five models.
- **Friend and foe need two whole-body colours**, not glowing details. Details vanish at fighting distance and glow washes out to white. Tint the lit result as well, not only the paint. Then photograph both sides at three distances in the brightest and the foggiest level and let somebody who does not know count the enemies.
- Bullets, hero and pickups must stay visible on the *brightest* ground. An orange helicopter over lava was almost invisible, and we had looked at it for hours. Dark rims must follow the brightness of the ground, not of the sun.
- Shadows: fit the shadow map to what the camera sees, not to a fixed distance around the hero; with a low sun, long shadows were cut off in a straight line, which we had taken for beautiful light. Paint everything outside the shadow map red once.
- A dark game still needs the hero readable: a weak cold light from the side of the camera, and brighter or foggy space behind the outline.
- Smoke is not lit by lamps unless you do it; in a bright corridor it comes out black.
- The main light of a scene is the brightness of the screen. It may dim once and come back slowly, it must not flicker.
- When a level hands its light data back, bind an even, dim replacement. The alternative was a black picture after a change of level; try the levels in every order, not only 1 to 5.

## 7. Movement

- First the path of the body, then the feet: decide where a foot stands and keep it there in world space. A planted foot moves 0 cm.
- **When the floor can move, everything that assumed a still floor breaks**: on a rising lift the hero took nine tiny steps a second, and debris stayed hanging in the air. Where a level lay six metres lower, a scarf stood upright, because its ground was fixed at height 0. One floor function for all systems, and each frame first ask how far the floor itself has moved.
- Blend from the pose that is on the screen now, over a time that depends on the distance. Moves are cut off half-way all the time in a game and never in your films; test every move interrupted by every other.
- The moment of contact of each hit stands in one table that the rules and the animation both read.
- Hero, then weapon, then trails, then camera, in this order every frame.
- A spinning thing with n equal teeth seems to stand still or turn backwards near `2 * pi * 60 / n` radians per second.

## 8. Smoke, cloth, debris, glass

- Give every simulated thing one number that means "broken" (longest cloth segment divided by its rest length, distance between foot and floor, any NaN) and track the maximum while a bot gets itself hit on purpose.
- Things that rest must wake up when their floor moves. Keep at most about 90 loose pieces, gone after 9 to 16 seconds.
- A light that is created anew each frame with a life of a few hundredths of a second goes out on a slow machine. Permanent lights belong in a list.
- Flat glass drawn with random holes looks beautiful in stills and turns to noise when the camera moves. Flesh, ice and jelly hide it.
- Soft skin between two rigid parts hangs on exactly these two. With a third, a broken-off arm drags a sheet across the screen.

## 9. Text and interface

- Show every message at once in a test, on the smallest phone, in the brightest level. Each kind of text gets its own height; the hint hides while a notice is up.
- Put something behind text that lies on a changing picture: a soft shadow along the letters, not a grey cloud.
- Messages are hidden by a running number, not by comparing their style.
- The marker for the goal never fades in the middle of the screen; whoever follows it always has it there.
- Interface states and menu buttons must not share class names. The word FIGHT at the start of a match once became a golden banner almost half the screen high.
- Fonts: cut them down to the characters the game uses, ship them, and use no character they do not have.
- Large glowing text is drawn into a picture before it is animated.

## 10. Budgets

What shipped. On the development machine (Apple M4) it ran at or near 60 frames a second. On real phones only two of the four games were measured, and the rows for hero, boss and piece of level come from one that was not:

| | triangles, finest | file |
|---|---|---|
| hero | 60,000 | 1 MB |
| ordinary enemy | 25,000, up to 60,000 | 0.5 MB |
| boss | 70,000 | 1.2 MB |
| weapon in the player's hands | 15,000 to 30,000 | |
| arena or piece of level | 240,000 to 700,000; phone 70,000 | 2.5 to 5 MB |

Real lights 24 (phone 6 to 12), shadow map 2048 to 4096 (phone 1024 to 2048). Files are limited by vertices, not triangles: a vertex is about 7 bytes after packing, a triangle under 2. Pipes with six sides are *bigger* than pipes with seven, because neighbouring faces can no longer share a vertex.
