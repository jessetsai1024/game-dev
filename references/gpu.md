# WebGL, WebGPU, and libraries that use them

Skip this chapter if the game draws on a plain 2D canvas or with HTML. What is marked *WebGPU* does not concern WebGL.

1. [The first visit](#1-the-first-visit)
2. [When the graphics card goes away](#2-when-the-graphics-card-goes-away)
3. [Picture quality](#3-picture-quality)
4. [Memory that creeps up](#4-memory-that-creeps-up)
5. [What costs time](#5-what-costs-time)
6. [Shaders that fail somewhere else](#6-shaders-that-fail-somewhere-else)

## 1. The first visit

- **Compile all GPU programs at once** (*WebGPU*, `createRenderPipelineAsync`, `createComputePipelineAsync`). One after the other, the first visit took 14 s, together 2.6. A second visit is cached and hides the problem.
- **That does not stop the page from standing still** (*WebGPU*). Safari first reads and rewrites each shader as a whole, and nothing moves while it does. If all shaders share big common files, most of that work is for functions nobody calls: remove what the entry points do not reach before you hand the text over. Ours used less than a third of it; the longest stop went from 3.3 s to 0.1 s, with the same picture.
- **In Safari the time for one shader depends almost only on how many *kinds* of texture it uses** (*WebGPU*), vertex and fragment counted separately: about 0.2 s each for a plain, an array and a 3D texture, 0.1 s for a shadow map, and 0.015 s for a shader without any. Length and number of reads hardly matter. So use one kind: a single picture can be viewed as `2d-array`, and a 3D noise can be 64 layers that you mix yourself. That took another third off the loading time.
- Chrome shows none of this, and the second visit is cached by the system. To measure a first visit again, change every shader a little (a different number in an unused constant).

## 2. When the graphics card goes away

- **The graphics card can go away**, on phones after some time in another app. WebGL sends `webglcontextlost`, WebGPU resolves `device.lost`. If nobody listens, the picture stands still for ever and there is no error to be seen. Save, say what happened, reload, and let "Continue" pick up from the save. **Do not filter out the reason `destroyed`.** Many examples do, to ignore a device they have closed themselves; but Safari's engine reports exactly that word when its graphics process is gone (measured on a Mac in the engine that Safari itself uses, not on a phone), so the filter makes you deaf just there. Three of our own pieces had it. If the page is hidden at that moment, wait until it is visible before you reload: a phone may refuse the graphics card to a page in the background. After the reload the browser may still be restarting its graphics process, and `requestAdapter()` gives `null` for a moment: ask again every half second for some seconds before you give up. (On a busy computer this happened to us in about one of five tries, and the game told the player that the browser was too old.) Reload at most twice in two minutes, then stop and explain.
  - To try it in Chrome: the DevTools command `Browser.crashGpuProcess`. In Playwright's WebKit: kill the process whose path ends in `com.apple.WebKit.GPU.xpc` inside Playwright's own folder. On a Mac, a small Swift program with a `WKWebView` runs the engine of the installed Safari, and its `_gpuProcessIdentifier` says which process is yours, so you never hit the player's browser. In Firefox: the child process `GPU Helper` of the instance that you started. `loseContext()` and `device.destroy()` only test your handler, not whether the browser calls it.
  - Try it, do not read the code and believe it: in one of our games the handler was written, and nobody had connected it. Then try the two normal goodbyes as well, a reload by the player, and leaving the page and coming back with the back button. Neither may be taken for a lost card.

## 3. Picture quality

- **A picture quality that adapts itself**: shrink only after about a second of slow frames (median of 24), never grow during a fight, take it back if it did not help, do not judge the first busy seconds, count dropped frames as well as the median, and change the storage key when the rule changes, or the bad saved value stays. Test the rule as a pure function against fake machines: fast, 120 Hz, 30 Hz power saving, one slow boss, hopeless. And read about low power mode in [browser-and-devices.md](browser-and-devices.md), section 6, first.
- **Frames can be punctual while the finished pictures queue up** (*WebGPU*), so that everything answers late. Measure how long it takes from `queue.submit()` until `queue.onSubmittedWorkDone()`; above 50 ms, or three frames, draw smaller, and jump to the size you need at once. In steps of 12 % it takes ten seconds, because every step waits for the queue. The same overloaded scene in Safari's engine: 16 frames a second and 0.24 s behind the finger when the graphics time was believed, 60 and 0.02 s with this measurement.
- **Let the player choose as well**: automatic, high, power saving. We had computed that an iPad would fall to 40 frames a second at "high"; the player rode through the whole world with it and called it very smooth. Your computer does not tell you what their device can do. If the page was closed by the system while "high" was on, start the next time with "automatic" and say so.
- Two small numbers in a corner, switched off by default, answer most questions without a tool: the size that is really drawn, and frames a second.
- What shipped: 1.5 to 4.6 million pixels on a desktop, 0.7 to 0.8 million on a phone (scaled up), device pixel ratio at most 2; 11 to 19 MB before a phone can start playing. 60 frames a second on a real phone was measured for two of the four games.

## 4. Memory that creeps up

A phone does not complain when memory runs out, it reloads the page. So play for half an hour in Safari's engine and look at the memory of *both* of its processes, page and graphics.

- Hand the previous level back: destroy its textures, rewind shared buffers. In one game graphics memory reached 671 MB on a tour through the levels and kept growing; after the repair it stayed at 154 MB.
- **Safari keeps a note on every texture view for every command encoder that used it, and never throws it away** (*WebGPU*, [WebKit 329399](https://bugs.webkit.org/show_bug.cgi?id=329399); repaired in the main line in November 2026, still there in iOS 27.2). A frame with more than forty views cost about 90 MB in half an hour, and more in the next. Use one command encoder per frame, and replace long-lived views and bind groups with fresh ones in turn, one per frame. Chrome does not show it.
- Safari also cleans up later than Chrome. 0.1 to 0.3 MB of small objects per frame became two to three hundred MB within a minute. No `new`, no spread, no `map` in what runs every frame.

## 5. What costs time

- Find out what costs time by leaving out one painter at a time, not by thinking. Few large things: the shader. Many small things: fewer triangles in the distance.
- **Triangles about one pixel wide make 4x MSAA very expensive** (each pixel shaded 5 to 6 times). One sample and smoothing in the last pass was three to four times faster at the same size. We spent the gain on 40 % more pixels, and it still flickered less.
- One shader with a switch over twenty looks pays for all of them. Compile one pipeline per group of looks: open sea 9.9 to 5.2 ms.
- **Hitches live at scene changes**: programs compiled at first use, a sky painted in one go, terrain computed in one frame. Prepare the next scene in slices during the calm one, and draw one tiny copy of everything during the title. On the developer's machine these steps took 40 ms and looked harmless; on the phone 1.9 s.
- Loops in shaders are checked on every round: writing small noise loops out took a pass from 26 to 18 ms. (Large nested loops with fixed counts are the opposite problem, and Safari's: the compiler unrolls them, and one noise shader took ten seconds to compile. Read their counts from a buffer.)

## 6. Shaders that fail somewhere else

- WGSL: no `fwidth`, `dpdx` or `textureSample` inside a `switch`, no `smoothstep` with reversed edges. Let the build refuse them; the alternative is a black screen on somebody else's machine.
- A shader can pass every validator (naga, the one Firefox uses, included) and still be refused on macOS when it is translated for the graphics card. Ours had a module-level constant of a struct type: the picture froze while the game went on behind it, so every bot was green. Open every changed level in the browser the user plays in, before every upload.
- Firefox without a window has no WebGPU.
