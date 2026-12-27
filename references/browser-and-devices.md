# Browsers and devices: what you cannot see on your own machine

Ask on the first day which devices, browsers and gamepad the user plays with, and build for those first. Some of this went wrong on a real device while all tests on the desktop were green; the rest was measured in several browser engines on one computer, or found by critics.

1. [The loop and time](#1-the-loop-and-time)
2. [Unlocking sound](#2-unlocking-sound)
3. [Gamepads](#3-gamepads)
4. [Touch](#4-touch)
5. [Mouse and keyboard](#5-mouse-and-keyboard)
6. [Safari and iPhone](#6-safari-and-iphone)
7. [Firefox and its relatives](#7-firefox-and-its-relatives)
8. [Graphics cost](#8-graphics-cost)
9. [Loading](#9-loading)
10. [Testing devices you do not own](#10-testing-devices-you-do-not-own)

## 1. The loop and time

- **Ask for the next frame first, then do the work inside try/catch.** With the request on the last line, one exception anywhere (here: a sound panned to NaN) freezes the game for ever. Give queued events their own try. If about a second of frames in a row fails, save the section, reload and resume at the last save point, at most three times in two minutes; use the same way back when the graphics device is lost.
- **Clamp the step at both ends**: `Math.max(0.001, Math.min(0.1, dt || 0))`. The first timestamp can be earlier than the `performance.now()` you took after loading, and a negative step ends in NaN.
- **Smooth the step.** The time given to `requestAnimationFrame` wanders by 1 to 2 ms, enough to make a steady movement tremble. Take the median of the last 15 gaps and pay the difference back at up to 2 % per frame; pass real hitches on (over 1.7 times the median).
- **Move everything, then place the camera.** The other way round the camera is one frame late and the hero shivers on a page where nothing else moves.
- Nothing may advance "per drawn frame", or it runs at double speed on a 120 Hz screen.
- New things need a valid position before anything can touch them. Every `<` and `>` comparison with `undefined` is false, so "skip if out of range" lets them through: a laser hit an enemy that had been created in the same frame and had no position yet.

## 2. Unlocking sound

Browsers stay silent until the visitor has done something. Three traps:

1. The first tap usually also starts the game, so **the title music is never heard on the first visit**. Open on a still picture with "click to enter" while loading. The first input unlocks sound and shows the title; the second one starts. Ignore input for 0.4 s in between.
2. **Gamepads.** Sticks never count, and a trigger counts in Chrome only above 0.9, on a focused page, while the first frame of a real pull reads 0.04 to 0.45. Call `resume()` on every frame in which any button is held, not once. If the context is still not running a second later, show "tap or press a key for sound" and let that tap do nothing else.
3. **Your test harness hides it.** Automation flags such as `--autoplay-policy=no-user-gesture-required`, and `page.evaluate` in some setups, count as a user. Test with the default rule and with each device as the very first input.

On iPhones the mute switch silences web audio: say so on the first page. Never let the story wait for an `ended` event.

## 3. Gamepads

- **Read the pad once per frame in one place**, whatever state the game is in, and let the state decide what counts. Ours was read inside the function that turns the view, so Pause was dead while the player was dead, watching or on autopilot.
- **Assume auto-fire and held buttons.** Only Start starts and restarts. Where a menu has to accept the fire button, ask for a short silence first (0.16 s in menus, 0.4 s on results). End-screen buttons stay dead for 0.8 s. Skipping a scene takes two presses.
- Values that worked: dead zone 0.13 to 0.22, rescaled; outer edge 0.96; look curve power 1.7; trigger threshold 0.35 to 0.4.
- Move the menu focus by the gap between *edges*, not by the distance between centres; with centres, a long label in a left-aligned list is skipped. A settings page works best as one column. Walk every page from the top: each item must get the focus once.
- Prompts show the buttons of the device used last.
- Firefox on macOS does not see some pads at all: one line that points to another browser is enough. Unknown pads have an empty `mapping`; offer "press the button for fire" and remember it.

## 4. Touch

- **`click` never comes for a second finger.** While the left thumb runs, Pause and every other button did nothing. Use `pointerdown` for buttons during play.
- **The number of a finger can be negative.** In Safari's engine, which nearly every browser on an iPhone or iPad uses, `pointerId` and `touch.identifier` start at a random 32-bit number each time the app is opened ([source](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/WKTouchEventsGestureRecognizer.mm), look for `arc4random`), and the page reads half of them as negative. Two of our games used `-1` for "no finger" and asked `id < 0`. After about every second start of the browser the left stick was dead while the right thumb worked, and neither a reload nor lifting both hands helped, only closing the browser. Chrome on a computer always begins with small positive numbers, so 115 green touch tests had seen nothing. Use `null` for "no finger" and compare with `===`. The scripts of this skill press with negative numbers.
- **Let a drag that starts on a button also turn the view**; buttons cover up to 40 % of the area where the right thumb moves.
- **Look for invisible blockers.** Walk a grid with `document.elementFromPoint` and list everything that is neither the game nor a button. Overlays get `pointer-events: none`, their buttons switch it on. A finger that was still down when the screen changed also presses whatever appears under it, because the browser sends the click to the element under the finger *when it is lifted*: count a press only if it went down and up on that screen and moved less than 14 px.
- **Thumbs are not mice.** They move in arcs, overshoot, come back and rest. "Jumping is awkward" was not the layout: the second flick in a row needed a centimetre of travel, and lifting the thumb stopped the hero in mid-air. Write a fake thumb that does all of this; three flicks must give three jumps.
- Numbers that worked on phones (6 CSS px is about 1 mm): stick appears under the thumb in the left 42 % of the width, radius 54 px, full speed at 0.72 of it, base follows the thumb; main button 78 to 84 px, others at least 44; flick up to jump in a shooter: 26 px, faster than 300 px/s, within 320 ms (a platformer needs much less, see [feel.md](feel.md), section 8); tap to jump: under 220 ms and 8 px; swipe to look: 0.5 degrees per px.
- In a game where the finger moves the craft directly: craft moves 1.35 times the finger's travel, never to the finger itself; when it hits a wall, throw the leftover travel away; when the finger lifts, slow time down so that the player can rest.
- **Help the thumbs.** A shooter on touch fires by itself when the crosshair is on an enemy (start within 4 degrees after 0.1 s, stop beyond 9). A platformer offers automatic jumping and crouching. The player asked for both; for the shooter after a quarter of an hour with thumbs, although they had chosen the opposite on paper. Ship a default, let them correct it.
- **Cap the horizontal view on wide phones**: vertical angle `min(setting, 2 * atan(1.3 / aspect))`. With a desktop angle an enemy 20 m away was 22 px tall. Compute that number for your usual fighting distance.
- Phones also dim after 30 seconds without a touch (request a wake lock), open a magnifier on a double tap (prevent the default of `touchstart` on buttons too), get opened upright (explain, or play upright), and hide things behind the address bar (`94vh` does; use the container's height). Smallest text 11 px. One phone reported a page of only 320 x 492.
- For every action and every input, name the place where the player is told about it. "How do I jump on the phone?" came although there was a jump button.

## 5. Mouse and keyboard

- Ask for the pointer lock in the first line of the click handler; after loading the click is over and the request is refused. After Esc, Chrome refuses for more than a second: try again every 0.6 s, then fall back to a free mouse.
- A lost lock means pause, unless the game let go itself.
- Use `unadjustedMovement` with a fallback; 0.12 degrees per count felt normal.
- Use `event.code`, not `event.key`. Release everything on `blur`.
- For a craft seen from above we replaced dragging by flying to the pointer, after the player had found the mouse hard.

## 6. Safari and iPhone

- **Compile all GPU programs at once** (`createRenderPipelineAsync`, `createComputePipelineAsync`). One after the other, the first visit took 14 s, together 2.6. A second visit is cached and hides the problem.
- **A character that the font does not have costs 0.1 s**, because Safari searches every system font. One "▮" in the power bar stopped the game at each pickup. Draw symbols as boxes or SVG.
- **Very large functions can fall out of the optimiser** after ten seconds or so: the script time per frame rose from 3 to 14 ms. Split hot code into small functions that only touch typed arrays.
- MP3 decoding adds a little silence at the start and a different amount per engine; keep loops safe by recording 0.15 s or more of the same material before and after the loop region.
- Safari does not play a video from a host that ignores range requests. Load the file yourself and use a blob address.
- **The graphics card can go away**, on phones after some time in another app. WebGL sends `webglcontextlost`, WebGPU resolves `device.lost`. If nobody listens, the picture stands still for ever and there is no error to be seen. Save, say what happened, reload, and let "Continue" pick up from the save. **Do not filter out the reason `destroyed`.** Many examples do, to ignore a device they have closed themselves; but Safari's engine reports exactly that word when its graphics process is gone (measured on a Mac in the engine that Safari itself uses, not on a phone), so the filter makes you deaf just there. Three of our own pieces had it. If the page is hidden at that moment, wait until it is visible before you reload: a phone may refuse the graphics card to a page in the background. After the reload the browser may still be restarting its graphics process, and `requestAdapter()` gives `null` for a moment: ask again every half second for some seconds before you give up. (On a busy computer this happened to us in about one of five tries, and the game told the player that the browser was too old.) Reload at most twice in two minutes, then stop and explain.
  - To try it in Chrome: the DevTools command `Browser.crashGpuProcess`. In Playwright's WebKit: kill the process whose path ends in `com.apple.WebKit.GPU.xpc` inside Playwright's own folder. On a Mac, a small Swift program with a `WKWebView` runs the engine of the installed Safari, and its `_gpuProcessIdentifier` says which process is yours, so you never hit the player's browser. In Firefox: the child process `GPU Helper` of the instance that you started. `loseContext()` and `device.destroy()` only test your handler, not whether the browser calls it.
  - Try it, do not read the code and believe it: in one of our games the handler was written, and nobody had connected it. Then try the two normal goodbyes as well, a reload by the player, and leaving the page and coming back with the back button. Neither may be taken for a lost card.
- **In low power mode an iPhone draws 30 frames a second**, however little you draw. A game that lowers its resolution whenever frames are slow goes down to the bottom, gains nothing, and stays blurred. So when frames are slow, go down to the smallest size for one second and look: faster means that the size matters, and you can search for the right one; not faster means that this is the speed of the screen, so go back to full size. One step at a time does not work, because at 60 Hz there are only 16.7, 33 and 50 ms, and one step often changes nothing. Do not decide by the graphics time (`timestamp-query`): a graphics chip slows itself down to save energy, so the same picture takes 8 ms on one day and 16 on another, always just in time; and Safari's engine on a Mac reported 2 to 8 ms for frames that took 27 to 60. And let the picture recover by time, or a single hitch leaves it blurred for the rest of the game. We tried such a rule against eighteen pretend devices; the first version, which looked right, failed five of them. The second passed them all and still never drew smaller in Safari, because it believed the graphics time.
- **Frames can be punctual while the finished pictures queue up**, so that everything answers late. Measure how long it takes from `queue.submit()` until `queue.onSubmittedWorkDone()`; above 50 ms, or three frames, draw smaller, and jump to the size you need at once. In steps of 12 % it takes ten seconds, because every step waits for the queue. The same overloaded scene in Safari's engine: 16 frames a second and 0.24 s behind the finger when the graphics time was believed, 60 and 0.02 s with this measurement.
- Memory: decoded pictures and sound count, not file sizes. Eight explosion sheets, 4.9 MB together, were 64 MB each when decoded. A stereo track of 100 s is about 40 MB; keep two. A phone does not complain, it reloads the page.

## 7. Firefox and its relatives

- **Large text with a blurred glow that also changes size stops it for up to half a second.** Draw the text once into a canvas and animate that.
- Its `DynamicsCompressor` works far below the threshold on bright sounds. Listen to the numbers in every engine, or bring your own limiter.
- Loops in shaders are checked on every round: writing small noise loops out took a pass from 26 to 18 ms. (Large nested loops with fixed counts are the opposite problem, and Safari's: the compiler unrolls them, and one noise shader took ten seconds to compile. Read their counts from a buffer.)
- A shader can pass every validator (naga, the one Firefox uses, included) and still be refused on macOS when it is translated for the graphics card. Ours had a module-level constant of a struct type: the picture froze while the game went on behind it, so every bot was green. Open every changed level in the browser the user plays in, before every upload.
- Its headless mode has no WebGPU.

## 8. Graphics cost

- Find out what costs time by leaving out one painter at a time, not by thinking. Few large things: the shader. Many small things: fewer triangles in the distance.
- **Triangles about one pixel wide make 4x MSAA very expensive** (each pixel shaded 5 to 6 times). One sample and smoothing in the last pass was three to four times faster at the same size. We spent the gain on 40 % more pixels, and it still flickered less.
- One shader with a switch over twenty looks pays for all of them. Compile one pipeline per group of looks: open sea 9.9 to 5.2 ms.
- WGSL: no `fwidth`, `dpdx` or `textureSample` inside a `switch`, no `smoothstep` with reversed edges. Let the build refuse them; the alternative is a black screen on somebody else's machine.
- **A picture quality that adapts itself**: shrink only after about a second of slow frames (median of 24), never grow during a fight, take it back if it did not help, do not judge the first busy seconds, count dropped frames as well as the median, and change the storage key when the rule changes, or the bad saved value stays. Test the rule as a pure function against fake machines: fast, 120 Hz, 30 Hz power saving, one slow boss, hopeless.
- What shipped: 1.5 to 4.6 million pixels on a desktop, 0.7 to 0.8 million on a phone (scaled up), device pixel ratio at most 2; 11 to 19 MB before a phone can start playing. 60 frames a second on a real phone was measured for two of the four games.
- Hand the previous level back: destroy its textures, rewind shared buffers. In one game graphics memory reached 671 MB on a tour through the levels and kept growing; after the repair it stayed at 154 MB.
- **Hitches live at scene changes**: programs compiled at first use, a sky painted in one go, terrain computed in one frame. Prepare the next scene in slices during the calm one, and draw one tiny copy of everything during the title. On the developer's machine these steps took 40 ms and looked harmless; on the phone 1.9 s.

## 9. Loading

- Show a still picture of the title within half a second, taken with the real title camera, and swap it for the live one when that is ready.
- Load in the order in which things are needed: let a bot play the game and note when each model first appears. One title needed 0.5 of 8.7 MB, and the first level lasted long enough for the rest.
- Try again: four attempts, waiting 0.7, 1.8 and 4 s, with `cache: 'reload'` from the second. If the hero or a piece of the level is missing after that, do not start; say so in one sentence.
- **The button that was clicked keeps the keyboard focus.** Hide the menu with `opacity: 0` or push it off the screen, and the next Space or Enter presses "Start" again while the game is running; we tried all four ways of hiding, and only `display: none` and `visibility: hidden` are safe. Or call `blur()`.
- With a double click (`file://`) neither ES modules nor `fetch` work. If the user wants to open the folder like that, bundle everything into plain scripts and put data into them.
- Every fallback is silent for players and **loud for you**: in development, print each missing name once. A substitute that looks good hides a missing file for hours; five looping sounds were never heard because their names were missing in one list.
- Hosts compress by content type. A `.bin` file went out uncompressed until it was labelled `application/wasm`: 6.0 to 3.4 MB. Compare the transferred size with the file size on the live site.

## 10. Testing devices you do not own

- **iPhone, roughly**: a small macOS program with a `WKWebView` in a window outside the screen runs the same engine as every iPhone browser, including WebGPU. It shows errors, compile times and slow glyphs, not speed or touch.
- **The same without writing a program, on any system**: `npm i playwright-core`, then `npx playwright-core install webkit` (about 300 MB). Its invisible WebKit (it called itself version 27.2 here) has WebGL 2 and WebGPU; two of our test games ran in it at once. Errors and layout, again not speed.
- **A real phone in the same home**: serve the folder on the computer and open the computer's address on the phone. Quick for a first look at controls, but such an address is not "secure", and the browser then hides WebGPU, audio worklets, wake lock and motion sensors. WebGL and gamepads stay. A test address with https has everything.
- **Windows and Android, roughly**: Chromium with the SwiftShader software renderer in a Linux container draws the picture (at a frame a second), and shader translators (naga, DXC) compile your shaders for the other systems. This proves that it draws, not that it is fast. Say so in the release text.
- **A real Windows computer for nothing**: for public repositories GitHub runs workflows free of charge on Windows, Linux and macOS machines that have Chrome installed. This skill tests its own tools that way (`.github/workflows/tools.yml`); the same file can open your game, press every control and send the pictures back. It proves that it runs there, not that it is fast.
- **A line of numbers on the player's own screen** (`?numbers`): frames a second, how late the picture is, its size, where the stick stands, how many fingers went down, came up and were cancelled, and the number of the last one. One photo of it ended an evening of our theories: 60 frames, 21 ms, nothing cancelled, so it was neither the speed nor a stolen touch.
- **Several fingers in a test**: with `Input.dispatchTouchEvent`, `touchEnd` lifts the fingers in its list, not the ones that are missing from it; an empty list lifts all. We had it the wrong way round and took the result for a bug in the game.
- **Speed**: only the real device. Let the test build record the longest frame, the place in the game, the last event (`mark('weapon row')`) and whether the page was visible, every few seconds and on leaving. Send no identity, tell the player what is sent before the first game, and compile it out of the release.
