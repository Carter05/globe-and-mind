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
