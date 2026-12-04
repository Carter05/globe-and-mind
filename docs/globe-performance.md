# Globe performance notes

Test tool: `node tools/perf-globe.cjs <label>` (serve the folder on port 8765 first). It spins, flicks,
zooms, hovers and flies the globe in a Map click game at phone (390×844) and desktop (1440×900) sizes,
at normal speed and with the CPU slowed 4× (a cheaper phone). Raw numbers: `tools/perf-results-<label>.json`.

## Before (canvas + d3-geo, commit a378a6f)

| Scenario | Desktop | Desktop 4× slow | Phone | Phone 4× slow |
|---|---|---|---|---|
| Spin | 58 fps | 25 fps | 57 fps | 26 fps |
| Flick | 54 | 44 | 57 | 41 |
| Zoom | 59 | 23 | 59 | 24 |
| Hover | 53 | 28 | – | – |
| Fly to region | 57 | 23 | 57 | 21 |
| Worst freeze | 67 ms | 400 ms | 83 ms | 600 ms |

## Why it stutters (measured)

1. **Every frame re-projects every country on the CPU.** A still whole-Earth view draws ~29,000 outline
   points through d3 (projection + clipping) each frame: **25 ms per frame** (budget 16.7 ms); ~100 ms at 4× slowdown.
   Moving uses a coarse copy (11,000 points, 7.7 ms), so the slowest moments are when movement *ends*.
2. **Detail switching**: coarse while moving, medium/full when still, borders hidden while spinning →
   a full-detail redraw (and a visible "pop") at the end of every drag, flick and pause between wheel steps.
3. **Hover**: each mouse move runs `codeAtScreen` (point-in-polygon on full-detail shapes, ~7 ms); each change
   of hovered country triggers a full still redraw (25 ms) → ~32 ms per hover change.
4. Not causes: React (the app has none), textures (none), screen resolution (already capped at 1.75×).

Conclusion: the 2D-canvas design is CPU-bound by nature; the fix is WebGL (shapes uploaded to the GPU once,
only the camera moves each frame).

## After (WebGL Earth, flat-map fallback; commit after "Globe finish")

Important: this test machine has **no graphics chip**. Chrome fakes WebGL on the processor ("SwiftShader"),
so 3D frame rates here are far lower than on any real phone or computer, where the graphics chip does that work.
Two runs: as a user on this machine gets it (the app switches itself to the flat map when 3D is too slow),
and with 3D forced on. "Our work per frame" = time spent in the app's own code each frame (the part a phone's
main processor does).

| Scenario | Before | After, as users get it here* | After, 3D forced (software GPU) |
|---|---|---|---|
| Phone spin | 57 fps | 55 fps | 57 fps |
| Phone flick / zoom / fly | 57 / 59 / 57 | 60 / 60 / 60 | 52 / 24 / 43 |
| Phone 4× slow spin | 26 fps | 45 fps | 46 fps |
| Phone 4× slow flick / zoom / fly | 41 / 24 / 21 | 60 / 60 / 59 | 41 / 17 / 36 |
| Desktop flick / zoom / hover / fly | 54 / 59 / 53 / 57 | 60 / 60 / 60 / 60 | 54 / 14 / 48 / 22 |
| Desktop 4× slow flick / hover / fly | 44 / 28 / 23 | 51 / 59 / 57 | 48 / 41 / 19 |
| Worst freeze, phone 4× slow | 600 ms | 183 ms (once, at the switch) | 133 ms |

*after the automatic switch to the flat map (the spin rows include the moment of switching).

Our work per frame (the CPU part): phone **8–12 ms → 0.3–1 ms**; phone 4× slow **31–56 ms → 2–3 ms**;
hover check **7 ms → 0.1–0.4 ms**. Flat map frame: **10–18 ms → 0.1–0.5 ms** (ready-made picture).
Real-device frame rates must be confirmed on a phone (see the checklist in the hand-over).
