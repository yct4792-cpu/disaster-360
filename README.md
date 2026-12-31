# 天灾 360 · Disaster 360

A 3D encyclopedia of 22 natural disasters (Chinese, English or both), phone first, installable.
Each one has a simulation you can steer: strength, camera, sometimes a cut-away or a second view.

**The current app is in `v2/`** (see `v2/STATUS.md`). The main address redirects there.
`v1/` is a backup copy of the first version; the branch `v1-backup` holds the repository as it was before the switch.

- GitHub Pages serves branch `main`, folder `/`. Open the address in Chrome, refresh once, then choose Install app.
- The root `index.html` only redirects to `v2/`, and the root `sw.js` moves phones that installed the first version over.
- `data/content.js`: all text, events (with coordinates), scales, safety advice and quiz.
- `src/sim/`: the 3D engine (`stage.js`, `fx.js`, `props.js`, `scenery.js`) and the scenes (`geo.js`, `water.js`,
  `wind.js`, `heat.js`, `space.js`). `src/app.js` is the pages, `src/popup.js` the in-app links and photos.

## Change something in the first version
The folders and steps below belong to version 1. For the current app use the commands in `v2/STATUS.md`.
1. `npm i three@0.169.0 esbuild@0.24.0` somewhere and set `NODE_MODULES` to that `node_modules`.
2. `python3 -I tools/build.py` rebuilds `dist/` and `app/` (needs Pillow); then copy `app/*` to `v1/` (not the root, which now redirects).
3. After changing a scene, add `--thumbs` to re-render the pictures (needs playwright and Chromium:
   set `CHROMIUM` and, if needed, `CHROMIUM_ARGS`).

## Sources
- Deadliest-disaster figures: Wikipedia "List of natural disasters by death toll" (read 29 Dec 2026).
- 2025–26 events: Wikipedia (Cyclone Senyar, 2026 Nepal floods) and news (Business Standard, India-West).
- Scales: National Weather Service (EF), Wikipedia (Saffir–Simpson).
- Everything else (explanations, safety advice, other figures, event coordinates) was written from general knowledge.
- three.js (MIT). Globe picture: NASA-derived imagery from the three-globe package (MIT). Wikipedia text and
  photos load live (CC BY-SA / Commons licences).

## Not checked
The scenes are hand-built illustrations, not physics simulations, and were not compared with real footage.
Text was not fact-checked line by line. Wikipedia, photo, map and YouTube pop-ups could not be tested where this
was built (videos were not watched). Screen-tested only in a headless browser, not on a real phone.
