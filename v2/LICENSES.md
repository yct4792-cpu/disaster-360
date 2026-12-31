# Asset and licence manifest

Reviewed 2026-12-31. Everything the V2 app ships is listed here.

| Asset | Where | Origin | Licence | Notes |
|---|---|---|---|---|
| App code (`src/`, built `assets/*.js`, `*.css`) | `v2/src` | Written for this project with Claude; parts of `src/sim/` are copied from version 1 of this repository | The repository has no LICENSE file, so no licence is granted to others | Choose a licence, or keep all rights, before selling or sharing the source |
| three.js 0.169.0 (bundled) | `assets/c-stage3d-*.js` and scene chunks | https://github.com/mrdoob/three.js | MIT, © 2010–2024 three.js authors | The copyright and permission notice must travel with the app; full text in `THIRD_PARTY_NOTICES.txt` |
| Earth texture | `assets/earth.jpg` | Carried over from version 1, taken from the `three-globe` package's example imagery (NASA-derived) | `three-globe` is MIT; NASA imagery is generally free to use with credit | **Confirm the exact source image and credit line before a commercial release** |
| 3D models, terrain, water, clouds, particles, textures | generated at run time | This app's own code | Same as app code | No downloaded models or texture packs |
| Card pictures | `assets/thumbs/*.webp` | Rendered from this app's own scenes by `tools/thumbs.mjs` | Same as app code | |
| Icons | `icons/*.png` | Copied from version 1 of this repository (made for that version) | Same as app code | |
| UI line icons | `src/app/core.js` | Drawn for this app | Same as app code | |
| Sounds | `src/sim/sound.js` | Synthesised in the browser | Same as app code | No audio files |
| Fonts | none shipped | The device's own system fonts | — | |

Build and test tools (not shipped to users): esbuild (MIT), playwright-core (Apache-2.0), @sparticuz/chromium (MIT).

Historical figures are facts cited with their publisher and link (see `REFERENCES.md`); no text, photo or map from those pages is copied into the app.

No advertising, analytics, accounts, tracking or payment code is included.
