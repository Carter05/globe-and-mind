# Globe & Mind

One web app with two sections:

- **Globe**: geography games
  - **Capitals**: 10 countries per game, 4 capital choices each (wrong choices from the same region); dropdown to pick a region or the whole world
  - **Borders**: one game, **Name the neighbours**, with a region dropdown (no Oceania: almost no land borders). (The old "Odd one out" and "Yes or no" games were removed, and their saved bests are deleted in `upgradeOldProgress`.)
    - 5 countries; map of X with neighbours blurred (its own SVG map in the globe's "real Earth" colours, `.nb-map` in style.css); type each name (suggestions + aliases like "USA") to reveal it; "Give up" shows the rest in red
  - **Map click**: "Tap Peru" on a world map. Modes: Quick game (10 countries) or Learn a region (every country once, progress bar "12 / 46"); results have "Retry missed"
    - The map screen `#globe-map-play` is SHARED by Map click and Cities: games call `openMapScreen({...})`, `newMapQuestion`, `sayOnMap`, `showMapNext`, `setMapProgress` (in globe.js)
    - Start view: the chosen region; for whole-world games on a tall screen, the last region button used (saved in progress) or Africa
    - THE GLOBE (js/globe/globe.js + js/globe/earth.js): a 3D Earth you can spin (with momentum), pinch/wheel-zoom (smooth glide) and fly with region buttons; "🗺 Flat map" switches to Mercator. There is ONE globe: `placeGlobe(slotId)` moves it into the current screen (map screen, or the `.globe-slot` in Capitals / City → country / Daily).
      - The ball is drawn with WebGL by three.js (vendor/three, r158 single-file build) in `earth.js`. On top sits the see-through `#globe-canvas` (d3-geo orthographic, same maths) for tiny-country dots, pins, lines, circles and labels; it also takes all taps.
      - Country ID map (`makeCountryIdMap`): a hidden flat map with every country painted in its own colour number. `earthCountryAt(lon, lat)` = what's under a finger (instant). Also gives the land/sea mask.
      - Highlights: `syncEarthHighlights()` → `setEarthHighlights` shows a ready-made filled shape + crisp outline per marked/hovered country (`countryFill`, built in idle time by `prepareFillsWhenIdle`).
      - Borders: ONE line object per detail level (`EARTH_BORDER_LEVELS`: lighter when zoomed out); land borders bright, coastlines faint (`pointsSharedByCountries`).
      - Look: NASA Blue Marble photo (images/earth: 2048 px phones, 4096 px computers; fades in when loaded), soft sunlight from the upper left (`EARTH_SUN`, never fully dark), ocean shine (water only, toned down when zoomed in), blue haze at the edge, a thin atmosphere halo (`EARTH_HALO_SIZE`), and a starry space background on `.globe-stage.space` (`makeStarfield`).
      - Layering: both canvases are positioned (`.globe-stage canvas.world-map { position: relative }`), so the Earth is under the see-through canvas. Don't remove that, or pins and names disappear.
      - Taps: `earthCountriesNear` (ID map, instant); only near a coast or border are the exact outlines of those few countries checked with d3.
      - Loading: `#globe-stage` starts as `space loading` in index.html (spinner, canvases hidden); `finishLoading()` removes it when the photo is drawn (or after 4 s, or at once on the flat map), and the canvases fade in. The empty `.home-globe` slot keeps its size and shows the spinner before the scripts run, so nothing jumps.
      - Fallbacks (never an error on screen, only a console note): no WebGL → flat map, Globe button hidden; WebGL context lost → flat map for this visit; still too slow at the lowest quality (`watchFrameSpeed` step 4) → `useFlatMapInstead(reason, true)`, remembered in `progress.settings.flatGlobe` (pressing 🌐 Globe clears it).
      - The flat map shows the same satellite photo with white borders and see-through highlights, from a ready-made picture (`startFlatPicture`, built in small idle-time pieces the first time the flat map is used; each frame `drawFlatPicture` just copies it into place). Sharp vector borders only when still and zoomed in (`flatCountriesOnScreen`). Without WebGL it keeps the plain colours.
      - Name clashes: every script shares one set of top-level names, so new functions need distinct names (e.g. `flatMercatorY` in globe.js vs `mercatorY` in map.js). Check with a quick scan before committing.
      - Tests: `node tools/perf-globe.cjs <label>` (frame rates; `GLOBE_FORCE_3D=1` to keep 3D) and `node tools/play-geography.cjs` (plays every Geography game to the end at phone and desktop sizes). Both need `python3 -m http.server 8765` running.
      - Home screen: a decorative Earth in `#home-globe-slot` turning slowly (`updateHomeGlobe`, `HOME_SPIN_SPEED`), no dots, names or buttons; Settings switch `progress.settings.homeSpin`; respects "reduce motion".
      - Speed: draws only when something changes (no constant loop); resolution capped (1.5× phones, 2× computers) and lowered automatically if frames get slow (`watchFrameSpeed`: 2× → 1.5× → 1× → no edge smoothing). Performance test: `node tools/perf-globe.cjs <label>` (see docs/globe-performance.md).
      - The flat map still draws with d3 on the canvas (three detail levels `pickDetail`, off-screen countries skipped).
    - Safety net: if the globe library (d3) is missing or drawing fails on a device, `useBasicMap()` switches to `globeMode = "basic"`: a plain flat Mercator map drawn without d3 (`basicProjection`, `drawBasicMap`, `pointInCountry`). All games keep working; only a console warning is shown. Never call `d3.` outside globe.js.
    - Taps: right on a tiny country's dot → that country; inside a country → that country; near a dot on the sea → the dot.
    - Right tap → green, next country after 0.9 s automatically. Wrong tap → red + labels, map glides to the right one, "Next" button
    - Scoring out of 100 per country (js/globe/mapclick.js, settings in `MAP_SCORE` in difficulty.js): inside the country = 100; otherwise `round(100 × e^(−km ÷ scaleKm))`, scaleKm = 2000, km = great-circle distance to the nearest point of the country's border (`distanceToCountry`). Sea taps count. Feedback: label (Perfect! / Very close / Same region / Far off) · km · score, plus a dashed line from the tap to the country. Results: total out of 100 × countries and the average; bests saved as `mapscore-…` per difficulty
    - Feedback and Next sit ABOVE the map so they're never off screen on a phone
  - **Cities** (js/globe/cities.js, data/cities.js): games "City → country" (4 choices, neighbours as wrong options), "Find the city" (tap on the map; < 100 km = 1 point, < 500 km = ½; pin, dashed line, km), "Country's cities" (type up to 5 biggest; hints: first letter, then population). Quick game or Learn a region; filters by continent and level. Levels and distances are constants at the top of cities.js (`CITY_LEVELS`, `PERFECT_KM`, `CLOSE_KM`)
    - Names shared by several countries (London, Barcelona…) show the country ("London (Canada)"); City → country never offers the other same-name country as a choice
  - **Name them all** (js/globe/namethemall.js, screens `#globe-names` and `#globe-names-play`): type as many of the 194 countries as you can from memory (whole world or one continent; timer 5 / 10 / 15 min or none). Each one found turns green on the globe with a short glow (`markCountry(code, "is-right")`; only the newest glows, `globeGlowCode`), and the globe turns to its continent only if it's out of sight (`showRegionOf`). Counter "87 / 194", a list grouped by continent, and messages for repeats, wrong continent, and unclear slips
    - Names: `namesMatch` (exact name or alias first: `COUNTRY_ALIASES` + `NAMES_ALIASES`; then spelling slips by edit distance, `NAMES_SLIPS`: 1 slip from 5 letters, 2 from 9). A slip just as close to two countries ("Austrlia": Australia or Austria?) counts for neither, so one answer never counts for two countries
    - Difficulty = borders only (`NAMES_BORDERS`, via `setGlobeBorderStrength`: Easy faint, Medium fainter, Hard none; set back to 1 when leaving). No automatic names on the globe at any level
    - Give up / time's up: missed countries turn red (`is-missed`), tap any country to see its name. Bests: `names-<region>-<minutes>` (per difficulty, like every best)
  - **Daily Challenge** (js/globe/daily.js): 10 mixed questions (4 capitals, 4 tap-on-globe, 2 city → country), the SAME for everyone each day: built with a seeded random generator (`randomSource` in app.js, seed = today's date). Always Medium, no hints, no names on the globe. Best per day and best ever saved in `progress.daily`.
  - **Fact cards** (js/globe/factcard.js): after every answer in Capitals and Map click, a card for the correct country: quick facts from data/countries.js (flag, capital, population as a 2019 estimate, area, continent, languages, currency, neighbours) plus one "Did you know?" from data/facts.js (rotates if several). Hard = one short line. Settings switch `progress.settings.factCards`. With cards on, Map click waits for Next instead of moving on.
  - `data/facts.js` is generated by `tools/make-facts.py`. Every fact has a Wikipedia source and a check word; run `python3 tools/make-facts.py --check` (needs en.wikipedia.org) before adding facts. Only add facts you're confident are true and current; leave a country out rather than guess.
- **Mind**: mental math tricks, times tables and division strategies (29 in all, see below)
  - **Learning path** (`#mind-learn`, js/mind/learn.js): the 6 units of `MATH_UNITS` (tricks.js) as sections, each with a progress bar (mastered green, learning yellow, plus the counts in words). Every trick shows its difficulty (Easy / Medium / Hard) and status at the chosen difficulty: New, ◐ Learning, ✓ Mastered (3 right in a row), or "Up next". Tapping a trick opens its lesson (Practise / Timed test buttons at the bottom). Easy tricks have a short lesson. Medium and Hard tricks have a full lesson (js/mind/lessons.js, `LESSONS`): "Why it works" picture (area grid or bar model), 3 worked examples revealed one step at a time, common mistakes, then **Guided practice** (6 questions: all steps shown → hints only → on your own) and an optional **Test yourself** (5 questions, no help, 4 right = passed). Nothing is locked: every trick is open at every difficulty, in Practice, Timed tests and mixes
  - **Continue** (on the Mind menu and the path, `nextStep()` in learn.js): 1) a trick you're slipping on (right before, missed last time) → practise it; 2) the first trick on the path that isn't mastered → its lesson if new, practice if started; 3) the Mixed mastery activities; 4) all done → review the trick practised longest ago. Quizzes started from the path go "← Back" to it (`quizReturnTo` in quiz.js)
  - **Practice**: untimed; shows the worked answer after every question, then moves on after a pause (Settings: Off / 1 s / 2 s / 4 s, `progress.settings.autoNextMs`)
  - **Timed test**: 10 questions against a stopwatch; mistakes are listed at the end
  - Practice and Timed test each have a dropdown: "All tricks, mixed up", "Custom mix: choose your tricks", (Practice only) "Review: the tricks you find hardest", or one trick
  - **Custom mix** (js/mind/mix.js): grouped checklist, Select all / Clear, named presets; saved in `progress.mix` (`last`, `presets`)
  - **Review**: mixed questions and timed tests pick tricks with `pickForReview` / `reviewWeight` (lessons.js): more often if you get them wrong, learned in the last `RECENT_DAYS`, or not practised for `REVIEW_AFTER_DAYS` (answers save `first` / `last` dates); tricks not started yet come up now and then
  - **Mixed mastery** (unit 6, js/mind/basics.js, quiz.js mode `fit`): **Which strategy fits?** (multiplication and division strategies, `chosenTrick = "fit"`) and **Name the trick** (any trick, `"spot"`): pick the trick, then solve. Picking the trick is saved as an answer for the activity (its status on the path). Tricks that would both fit one question are never offered together: pairs in `FIT_CLASHES`, and drills clash with every unit 1–3 strategy (`strategiesClash`)
  - **Number pad** (in quiz.js, `#quiz-pad`): the answer is typed on an on-screen pad (0–9, ⌫, −, ., big Enter) instead of the phone keyboard, so the question never gets pushed off screen. On a computer the keyboard works directly (digits, Backspace, Enter). Optional tap sound: Settings, `progress.settings.padSound` (off by default)

- **My progress** (`#progress`, js/myprogress.js): streak, world map coloured mastered (green) / learning (yellow) / not seen (grey) with a word legend, trick accuracy, best scores. Rebuilt each time it opens.
- **Settings** (`#settings`, js/settings.js): "Reset progress" with an on-page confirm step.

- **Difficulty** (Easy / Medium / Hard): ALL settings live in `js/difficulty.js` (`DIFFICULTY.geo`, `DIFFICULTY.math`, `FAMOUS_COUNTRIES`, `POINTS`, `MATH_RANGES`). Every setup screen has a `<div class="difficulty-picker" data-section="geo|math">` (built by app.js). The choice is remembered per section (`getDifficulty("geo")`). Answers and best scores are saved per difficulty; My progress has Easy/Medium/Hard tabs.
  - Geography pools: `geoPool(region)` (Easy = famous countries, Medium = over 1 million people, Hard = everything incl. `TERRITORIES`); neighbours via `bordersOf(country)` (territory neighbours only on Hard); cities via `citiesInFilter(region)` (minimum city size per difficulty).

- **Game feel** (js/gamefeel.js, shared): `startRound(hudId)`, `startQuestion({ timer, onTimeout, hints, onHint })`, `scoreAnswer(right, keepClock)` (points = `POINTS` in difficulty.js: 100 + speed bonus + combo), `finishRoundFeel()` (confetti), `roundSummaryText()`, `showMissedOnGlobe(slotId, codes, places)` on results screens, `playSound(name)` (WebAudio tones, OFF by default; 🔇/🔊 in the top bar).
  - Geography rules per difficulty: Easy = choosing, unlimited hints, no timer, names on the globe (never the answer: `hideLabelFor`); Medium = "Answer by" choosing or typing, 1 hint, relaxed timer; Hard = typing only, no hints or suggestions, fast timer.

## Who I am and how to work with me

- I'm a **beginner**. Explain what you're doing and why in plain English, before and after each change. Avoid jargon. If you must use a technical term, define it in one sentence.
- **Keep the code simple.** Choose readable code over clever code. Use short functions with clear names and add comments where the purpose isn't obvious. Don't add abstractions, frameworks or patterns "for later".
- Work in **small steps**. Each step should leave the app working.
- **Commit after each finished step**, with a clear message saying what changed, e.g. `Add capitals quiz with 10 questions`. Don't bundle several features into one commit.
- If a requirement is unclear, ask me instead of guessing.

## Mind: the tricks

The full trick text (name, how it works, example) lives in `js/mind/tricks.js`. That file is the **single source of truth**: change tricks there, not here. The learning path (`MATH_UNITS` at the bottom of tricks.js) sets the order; inside each unit, Easy → Medium → Hard:

1. **Foundations**: Times tables 2–12, 2-digit × 1-digit, Times tables backwards (basic division), Left-to-right adding, Divisibility rules, Times tables 13–20
2. **Multiplication strategies**: Doubling, Multiply by 5, 9, 12, 11, 15, Split and multiply (break apart), Round and fix (round and adjust), Double and halve, Multiply by 25, 2-digit × 2-digit
3. **Division strategies**: Halving, Divide by 5, Divide by 25, Chunking, Estimate first
4. **Squares and special products**: Square a number ending in 5, Square near 50, Near 100, Difference of squares
5. **Percentages and finance**: Percent swap, Rule of 72, Fraction to decimal (1/7 to 1/16)
6. **Mixed mastery**: Which strategy fits?, Name the trick

Question makers live in `js/mind/questions.js`, one per trick, linked by trick name in `QUESTION_MAKERS`. Each returns:

- `question`: TeX shown to the player
- `solution`: TeX worked answer using the trick's steps (shown after a practice question and in test results)
- `answer`: the correct answer
- `kind`: `"number"` (exact), `"decimal"` (within 0.001) or `"yesno"` (Yes/No buttons)

`drill: true` marks the times-table drills; `basics: true` marks the strategies "Which strategy fits?" asks about.

`js/mind/quiz.js` runs every mode on one shared question screen (`#mind-quiz`): `practice`, `timed`, `fit`, `guided`, `mastery`.

**No repeats** (js/mind/fresh.js): every question goes through `freshQuestion(name)`, which makes up to `FRESH_TRIES` candidates and keeps the first that isn't one of your last `HISTORY_SIZE` (200) questions (saved as `progress.recentQuestions`) or already asked this session, doesn't reuse the previous question's main number (`mainNumber`: first number; the answer for a division; the bottom of a fraction), and isn't boring (×1, ×10, ending in 0, repeated digits like 44; skipped for tricks in `BORING_IS_THE_POINT`). If none is perfect it takes the least bad (the one asked longest ago). Mixed quizzes never give the same trick 3 times in a row (`pickRotatedTrick`). Check with `node tools/check-repeats.js` (1,000 questions per trick and difficulty; results in docs/question-variety.txt). Tricks with fewer than 200 possible questions (many Easy ones) repeat only after all the others.

**Check the maths after changing any question maker or lesson:** `node tools/check-maths.js` (200 random questions per trick and difficulty; it re-works every answer and every worked step independently, and checks the lessons' examples and pictures).

Maths difficulty: number ranges per trick in `MATH_RANGES` (js/difficulty.js); question makers read them with `range(name)` / `inRange(name)`. Easy shows the trick's method as a hint with every question; Medium shows it after one wrong try and gives one more go; Hard has no hints, a fast timer, and in "All tricks, mixed up" you first pick which trick fits (+50 points).

Edge cases to handle when generating practice questions:

- **Multiply by 11:** if the two digits add up to 10 or more, carry the 1 (87 × 11 = 957). The lesson must explain this. In practice, half the questions (2 out of 4) need carrying.
- **Square a number ending in 5:** "n" means the digits before the final 5 (for 35, n = 3).
- **Near 100:** the right-hand part is always two digits (98 × 97 → 95 | 06 = 9506).
- **Square near 50:** d can be negative (47² = 22 × 100 + 9 = 2209).
- **Divisibility rules:** divisibility by 2, 3, 4, 5, 6, 9 and 10 (Easy 2/3/5/10, Medium adds 4 and 9, Hard 3/4/6/9). The answer is yes/no, so use two buttons, not a number field.
- **Rule of 72:** only use rates that divide 72 exactly (2, 3, 4, 6, 8, 9, 12, 18, 24, 36), so the answer is a whole number. Hard also asks it backwards (years → rate).
- **Fraction to decimal:** many answers repeat forever (1/7, 1/9, 1/11…). Use `inputmode="decimal"` and compare to 3 decimal places.
- Always compute the correct answer directly in JavaScript (e.g. `a * b`), never by re-running the trick. This makes sure a bug in the trick code can't produce a wrong "correct answer".

## Tech stack (keep it minimal)

- Plain **HTML, CSS and JavaScript**: no framework, no build step, no npm unless truly needed. The app should run by opening `index.html` or by serving the folder with `python3 -m http.server`.
- **KaTeX 0.16.11** for all maths rendering. A copy is stored in `vendor/katex/` (no CDN), so the app works offline. Don't edit files in `vendor/`.
- Data (countries, capitals, borders, map shapes) lives in local files under `data/`, not in remote API calls, so the app works offline and stays predictable.
- Data files are `.js` files that set a constant (e.g. `const COUNTRIES = [...]`), not `.json`, because browsers block loading `.json` when `index.html` is opened directly as a file.
- `data/countries.js` is generated by `tools/make-countries.py` from world-countries 5.1.0 (ODbL licence, keep the credit line) with populations from Natural Earth 5.1.2 admin-0 (public domain). Capital fixes and notes for countries with more than one capital live in that script. A border is only kept if both countries list each other. Fix data there and regenerate; never hand-edit the output.
- `data/map.js` is generated by `tools/make-map.py` from world-atlas 2.0.2 (Natural Earth, public domain), 50m detail level, simplified. Countries crossing the 180° line (Russia, Fiji, New Zealand, USA) are shifted so each is in one piece. Somaliland is drawn as part of Somalia, matching the UN-based country data. Other shapes that aren't game countries (Kosovo, N. Cyprus…) have keys starting with `_`. Tuvalu has no shape.
- `data/cities.js` is generated by `tools/make-cities.py` from Natural Earth 5.1.2 "Populated Places" (public domain). `pop` is the metro-area population (`pop_max`). Capital flags follow the official capital in data/countries.js (Natural Earth's own flags kept only for South Africa and Bolivia). A few local spellings are renamed to English (København → Copenhagen…) in `ENGLISH_NAMES`, keeping the local name as an alternative. Hong Kong and Macau count as China and Somaliland as Somalia (UN view, matching the country data); Taiwan, Kosovo, Palestine and territories are left out because they aren't in the 194-country list.
- Each script's top-level variables are shared across all files, so prefix them per game (`capitalsScore`, not `score`) to avoid clashes.
- Save progress in `localStorage` through `js/progress.js` only (wrapped in `try/catch`, so the app works if storage is blocked). Every game calls `recordAnswer(kind, id, right)` after each answer (kinds: `country`, `city`, `trick`) and `recordBest(key, label, score, total, seconds)` at the end. Mastered = 3 right in a row (`MASTERED_IN_A_ROW`).

## Suggested file layout

```
index.html        – home screen with links to Globe and Mind
css/style.css     – all styles, mobile-first
js/app.js         – shared helpers (navigation, random, Globe helpers, distanceKm / formatKm)
js/progress.js    – saved progress: answers, best scores, streak, last map region
js/globe/*.js     – one file per Globe game, plus map.js (shared SVG map drawing: viewAround, drawCountry…)
                    globe.js (the globe / flat map shared by all Geography games) and earth.js (the WebGL Earth)
js/mind/*.js      – tricks.js (the list), lessons.js (full lessons, review weighting), learn.js (Learning path, Continue, lessons), questions.js,
                    mix.js (Custom mix), fresh.js (no repeats), quiz.js (question screen + number pad), basics.js (Mixed mastery: which tricks can be offered together)
data/countries.js – COUNTRIES (194) and TERRITORIES (50, Hard only): code, name, capital, region, subregion, pop, area, borders, territoryBorders, note (generated, don't edit)
data/cities.js    – CITIES: 3,054 cities over 100,000 people: id, name, alt names, country, lat, lon, pop, capital (generated, don't edit)
data/map.js       – MAP_SHAPES: country outlines as [lon, lat, ...] rings, keyed by code (generated, don't edit)
tools/            – scripts that generate data files (see the top of each script), make-sw.py, check-maths.js, check-repeats.js,
                    and perf-globe.cjs (globe frame-rate test)
images/earth/     – NASA Blue Marble Earth photo in two sizes (public domain; see CREDITS.txt)
vendor/katex/     – KaTeX library (copied in, never edited)
vendor/d3/        – d3-geo + d3-array (globe maths, flat map)
vendor/three/     – three.js r158 (draws the 3D Earth with WebGL; MIT licence)
vendor/fonts/     – Playfair Display (headings) and Inter (body) font files
icons/            – app icons and splash screens (generated from icon.svg)
manifest.webmanifest, sw.js – installable app + offline (see below)
```

Navigation: every screen is a `<section class="screen" id="...">` in `index.html`. `js/app.js` shows the screen whose id matches the URL after `#` (e.g. `#mind-learn`). Unknown ids show the "Coming soon" screen.

Keep this layout unless there's a good reason to change it. If you change it, update this section.

## Maths rendering rule (important)

- **All maths must be rendered with KaTeX.** Never show a formula as plain text such as `x^2`, `23 * 11` or `sqrt(16)`. This applies to questions, answers, lesson explanations, hints and feedback.
- Use `katex.render(tex, element)` for single expressions, or the KaTeX auto-render extension with `\( ... \)` for inline and `\[ ... \]` for display maths in lesson text.
- Write TeX properly: `\times` not `*`, `\div` not `/`, `\frac{a}{b}`, `\sqrt{x}`, `x^{2}`.
- Plain numbers in UI chrome (a score like "7 / 10" or a timer) don't need KaTeX. Anything that is part of a calculation does.
- The answer input is a normal number field (`inputmode="numeric"`). Only the displayed maths uses KaTeX.

## Phone-first design

- Design for a **phone screen first** (about 375px wide), then let it grow for larger screens.
- Include `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- Make tap targets **at least 44×44px**, with enough space between buttons to avoid mis-taps.
- Use `inputmode="numeric"` on whole-number answers (or `inputmode="decimal"` when a decimal point is needed) so phones show the number keypad.
- No horizontal scrolling. Long KaTeX expressions must wrap or scale to fit.
- The map must support **tap, pinch-zoom and pan** on touch screens. Small countries must still be selectable (e.g. zoom in, or a "nearest country" fallback).
- Use readable font sizes (body at least 16px) and good colour contrast. Support dark mode via `prefers-color-scheme`.
- Don't rely on hover. It doesn't exist on phones.

## Phone and computer

- Map games use `class="screen wide"` and a grid: on phones the question sits above the map (region buttons below); at 900px+ the map is BESIDE the question. Other screens stay 640px wide; choices become a 2 × 2 grid at 700px+.
- Keyboard (js/app.js): 1–4 click the visible `.choices .choice` (or Yes/No), Space/Enter click the visible `.next-btn`. Give every Next button the `next-btn` class. Key tips use `.keys-hint` (shown only with a mouse).
- Every game screen starts with a short `.howto` line. Right/wrong always has a word or ✓/✗ as well as a colour.

## Installable app (PWA) and offline

- `manifest.webmanifest` (name, colours, icons) and `sw.js` (service worker). Each app version is saved as ONE complete set of files (downloaded with `cache: "reload"`, never from the browser's HTTP cache) and pages are only answered from that set, so versions never mix. When a new version takes over, `js/install.js` reloads the page once; installed apps also check for updates when brought back to the screen.
- **After changing ANY file, run `python3 tools/make-sw.py`** before committing. It rewrites the file list and version in sw.js; a new version makes installed copies update. Adding a new file? Check it's covered by the patterns in that script.
- Icons and iPhone splash screens come from `icons/icon.svg` via `node tools/make-icons.js`.
- `js/install.js`: registers sw.js, shows the "Install app" button when the browser offers it (not on iPhone: the #install page explains Share → Add to Home Screen). `#credits` lists data sources and licences: keep it up to date when adding data.

## Hosting

- Hosted as plain files on Vercel (no build step). `vercel.json` stops browsers caching `sw.js`, so app updates arrive promptly. Every push to GitHub's main branch redeploys automatically.

## Checking work

- Before saying a step is done, open the app and check that it works. Look at the console for errors and test at phone width (375px).
- When fixing a bug, explain in plain English what caused it.

## Status

Last updated: 4 December 2026. Everything below is built, tested at phone (375px) and computer sizes, and deployed.

- **Globe**: Capitals, Borders (Name the neighbours only: Odd one out and Yes or no were removed), Map click (Quick game / Learn a region, scored 0–100 per tap by distance), Cities (3 games), **Name them all** (type countries from memory; world or a continent; 5 / 10 / 15 min or untimed), Daily Challenge (4 capitals, 4 tap-on-globe, 2 cities), fact cards. One 3D globe with a flat-map switch and a basic-map safety net.
- **Mind**: 29 tricks and strategies on a Learning path of 6 units (Foundations → Multiplication → Division → Squares → Percentages and finance → Mixed mastery), each trick labelled Easy / Medium / Hard with its status (New / Learning / Mastered) and a progress bar per unit; Continue button; full lessons for every Medium and Hard trick with an optional "Test yourself" (nothing is locked); Practice; Timed test; Custom mix with presets; Review; mixes lean towards recent tricks plus old ones due for review; no repeated questions (last 200 saved, none twice per session, no same main number twice in a row, no boring ×1/×10 cases, never the same trick 3 times in a row); on-screen number pad.
- **Everywhere**: Easy / Medium / Hard, My progress, Settings (fact cards, auto-next pause, pad sound, reset), points and combos, installable app that works offline.
- **Checks**: `node tools/check-maths.js` passes (17,400 questions plus the lessons); `node tools/check-repeats.js` passes (results in docs/question-variety.txt); `node tools/play-geography.cjs` plays every Geography game to the end. Map scoring: inside = 100, then 95 at 100 km, 78 at 500 km, 61 at 1,000 km, 37 at 2,000 km.
- **Known limits**: some Easy tricks have fewer than 200 possible questions (e.g. Square a number ending in 5 has 8 on Easy), so they repeat once all the others have been asked; widen `MATH_RANGES` to change that.
- **Ideas not started**: none pending.
