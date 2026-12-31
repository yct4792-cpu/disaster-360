# Disaster 360 V2 | Claude Duet implementation brief

Work on disaster-v2-studio only. This is an implementation task. Execute, test, fix, and commit working increments. Never edit V1 files, change Pages, merge, publish, or force-push. Read current repository instructions and inspect the file tree first. Baseline index.html Git blob b825893307e618e5ae0b2cfd9cdb271a6fae9d72. Compare with main before and after. If baseline changed reconcile findings first. Place all additions including source, tests, assets and static entry under v2/. Serve from /disaster-360/v2/ with relative URLs. A branch does not create a live Pages URL.

## Evidence and acceptance tests

- Live desktop Chrome with WebGL unavailable. Open #/d/tsunami, choose 28 m, then seabed cross-section. The unchanged coastal poster and zero progress accompany three copies of the unavailable message in the accessibility tree. In the inspected bundle xu inserts a fallback every time Ny fails, returns before setup, and tp latches failure. Fix at the shared stage boundary. Keep one replaceable render layer, one status region and controls outside it. Use one state object for ID, view, level, time, speed, pause and language. Handle initial failures, build exceptions and context loss, offer retry, cancel stale loads and preserve lesson state. Use real SVG/Canvas diagrams with distinct views and phase scrubbing on every device. Hide unsupported camera controls. Repeat 20 changes, assert one diagram, at most one alert, visible change and no uncaught errors. Test hero and detail separately.
- In combined language mode the lesson body has translations while simulation and lesson controls remain Chinese. Translate all visible choices, explanations, labels, accessible names and error states. Preserve the current view when switching. Use stacked bilingual text where needed. No clipped controls.
- The root worker uses ignoreSearch and deletes other disaster-360-* caches. Use d360v2: keys, separate manifest id/start_url/scope, hashed assets and a worker limited to ./v2/ relative to project root. Test previously installed V1 first visit and offline reload. Do not unregister or modify the existing worker. Show offline availability per lesson. Keep map and articles usable without third-party embeds.
- Keep the existing 22 IDs and routes. Find editable sources first. If only the minified distribution exists extract structured data using an AST and allowlisted literal values. Never eval an entire HTML bundle. Keep third-party notices. Create readable modules and a repeatable build. No iframe wrapper, screenshot-only scenes or empty cards.

## First playable mission | Why did the school flood?

Open directly on a fictional Penang-inspired coastal town after afternoon rain, with tiled roofs, five-foot ways, monsoon drains, river mouth, school steps, mangroves, hillside and distant ferry. Mark it illustrative, never an evacuation map. Start with a 4-second skippable camera move from roof height to a rain gauge. Ask the learner to predict which of three streets floods first. Let them tap each street, change one variable, run 60 simulated minutes, rewind to first overflow, inspect a drain cutaway and compare two synchronized runs. Close with a question about why the result changed. Let them retry from the same seed.

Use a small terrain grid, rainfall input in mm/h, infiltration limited by available water, bounded drainage and downhill transfers limited by each cell's volume. Double buffer transfers. Record rainfall, infiltration, drainage, boundary losses and storage in m³. Unit test water balance, nonnegative depths, dry start and fixed-seed replay. Separate decorative rain from model time. Show a depth gauge and hydrograph with a linked time cursor. Use synthetic values and disclose omitted processes. Never claim local flood forecasting. Compare green space vs paving and clear vs obstructed drainage, holding all other variables fixed.

## Art and interaction

Build true orbitable geometry, terrain-following roads, recessed drains and interiors visible in section. Use physically based materials, baked occlusion, restrained directional shadows, wetness masks, depth-coloured water, curb-level reflections, spray only at overflow, instanced vegetation and atmospheric depth. Keep a consistent metre scale. Use low-cost approximations on phones. Replace emoji navigation with a coherent SVG icon family plus text. Use deep ocean blue, warm daylight, readable ivory panels and amber for selected measurements. Keep the scene dominant. Use a collapsible bottom sheet and fixed Explore, Atlas, Lab, History, Safety tabs. Preserve back navigation and scroll. Support tap targets at least 44 CSS px, touch orbit, pinch, keyboard, reset, optional guided camera and a quiet reduced-motion mode. No flashing lightning or camera shake by default. Use one renderer, release unused resources, pause when hidden, lazy-load each scene, adapt resolution before sacrificing labels. Target 30 fps on a mid-range phone and 60 on desktop. Report measured values and device details only.

Next give tsunami, earthquake, volcano and tropical cyclone individual flagship scenes. For tsunami show offshore displacement, wave train, shoaling and flooding in linked side and aerial views. Distinguish wave height, run-up and inland extent. Avoid a mandatory curling wave or compulsory sea retreat. For earthquake compare the same source under two sites and separate magnitude from local intensity. For volcano compare ash plume, lava and pyroclastic density current with separate geometry and timescales. For cyclone link eye, eyewall, rainfall, wind and coastal surge. Apply the visual system to remaining lessons, each with a distinct mechanism, measurable observation and synchronized diagram. Provide a 15-second portrait replay of actual gameplay with captions and no automatic posting.

## Coverage and editorial plan

Prioritize four additions. Urban flash flooding (rain vs drainage), transboundary haze (wind and smoke transport), rip currents (trace floating markers from above), and earthquake liquefaction (compare saturated loose sediment with firmer ground). Then add downbursts vs tornadoes, waterspouts, glacial lake outburst floods, volcanic lahars, coastal erosion, land subsidence vs sinkholes, rockfalls and marine heatwaves. Treat subtypes as linked lessons and avoid inflated counts. Move locusts to biological hazards. Separate cold waves from blizzards. Link related events in a cause-and-effect graph. Include a Malaysia lens and a global atlas with an accessible list, time filter and source-linked pins.

For each entry deliver age 6–8 and 9–12 explanations, optional advanced notes, definition, mechanism, annotated section, scale with units, distribution, observed example, uncertainty, misconception, preparedness, experiment, glossary, related topics and three questions with explanatory feedback. Preserve Chinese, English and dual display. Save mastery locally and support export, import and reset with confirmation. Keep safety and sources freely available. Include printable bilingual teacher sheets and answer keys. No ads, accounts, external tracking or payment implementation.

Audit all 90 source rows. Assign eventId and parentEventId, date, coordinate meaning, geographic scope, hazard links, measured quantity, units, confirmed vs missing vs estimated, as-of date, publisher, direct URL, review date and verification status. Avoid adding Penang casualties to an Indian Ocean total. Reconcile European heatwave 2026 Chinese and English ranges. Quarantine unsupported figures including recent Nepal and Venezuela claims until checked. A Wikipedia search term is a discovery aid. Require direct authoritative evidence for safety and statistics. Separate verified history from hypothetical scenarios. Use country-specific guidance and flag unresolved translations for human review. Never invent sources. Use original or commercially licensed assets with creator, URL, license, modifications and attribution in a manifest. Check redistribution rights before shipping.

Starting points
- https://www.undrr.org/understanding-disaster-risk/terminology/hips
- https://www.met.gov.my/en/ramalan/ribut-petir/
- https://publicinfobanjir.water.gov.my/
- https://www.tsunami.gov/php/tsunami_science.php
- https://earthquake.usgs.gov/
- https://volcanoes.usgs.gov/
- https://www.nadma.gov.my/
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

## Baseline inventory

ID | 中文 | English | Event rows
---|---|---|---:
earthquake | 地震 | Earthquake | 9
volcano | 火山喷发 | Volcanic eruption | 7
landslide | 山崩 · 泥石流 | Landslide & mudflow | 5
avalanche | 雪崩 | Avalanche | 4
sinkhole | 地陷（天坑） | Sinkhole | 3
tsunami | 海啸 | Tsunami | 6
flood | 洪水 | Flood | 6
surge | 风暴潮 | Storm surge | 3
limnic | 湖泊喷发 | Limnic eruption | 2
tornado | 龙卷风 | Tornado | 4
cyclone | 台风 · 飓风 | Tropical cyclone | 6
thunder | 雷暴 · 闪电 | Thunder & lightning | 2
hail | 冰雹 | Hailstorm | 3
blizzard | 暴风雪 · 寒潮 | Blizzard & cold wave | 4
icestorm | 冻雨（冰暴） | Ice storm | 2
sandstorm | 沙尘暴 | Sandstorm | 3
wildfire | 山火 · 森林大火 | Wildfire | 6
drought | 干旱 | Drought | 3
heatwave | 热浪 | Heatwave | 4
locust | 蝗灾 | Locust swarm | 2
asteroid | 小行星撞击 | Asteroid impact | 3
solar | 太阳风暴 | Solar storm | 3

## Release evidence

First commit a working flood mission and shared fallback with tests. Then migrate remaining lessons in tested groups, continue through the expansion list and editorial audit. Keep v2/STATUS.md accurate if interrupted. Run browser tests across every lesson, level, view, quiz and language. Include 360×800, 390×844, tablet, landscape and desktop. Test WebGL enabled and disabled, context loss, keyboard focus, reduced motion, offline, storage failure, deep links, map-to-history navigation and repeated scene changes. Check real iOS Safari if available and distinguish emulation. Supply screenshots of actual running scenes, comparison to V1, measured loading and memory behaviour, test commands, results, missing evidence and commit IDs. Require zero unexpected errors and no unexplained blank views. Verify git diff against main includes only this brief and v2/. Do not report untested features as passed.