// Plays every Geography game to the end, at phone and desktop sizes (developer tool, not
// part of the app). For each game it answers by clicking a choice, tapping a country on the
// globe, or giving up on typing questions, then checks: no JavaScript errors, no sideways
// scrolling, the globe is showing in the game, and the results screen is reached.
//
// Run:  python3 -m http.server 8765 &   then   node tools/play-geography.cjs
// Screenshots of each game (mid-game) go to /tmp/play-geography/.

const { chromium } = require("playwright");
const fs = require("fs");

const URL = process.env.GLOBE_URL || "http://localhost:8765/";
const SHOTS = "/tmp/play-geography";
const GAMES = [
  { name: "Capitals", setup: "#globe-capitals", start: "#capitals-start", results: "globe-capitals-results" },
  { name: "Borders: odd one out", setup: "#globe-borders", options: { "#borders-game": "odd" }, start: "#borders-start", results: "globe-borders-results" },
  { name: "Borders: yes or no", setup: "#globe-borders", options: { "#borders-game": "yesno" }, start: "#borders-start", results: "globe-borders-results" },
  { name: "Borders: name the neighbours", setup: "#globe-borders", options: { "#borders-game": "map" }, start: "#borders-start", results: "globe-neighbours-results", ownMap: true }, // its own SVG map, not the globe
  { name: "Map click", setup: "#globe-map", options: { "#mapclick-mode": "quick" }, start: "#mapclick-start", results: "globe-map-results" },
  { name: "Cities: city → country", setup: "#globe-cities", options: { "#cities-game": "country", "#cities-run": "quick" }, start: "#cities-start", results: "globe-cities-results" },
  { name: "Cities: find the city", setup: "#globe-cities", options: { "#cities-game": "map", "#cities-run": "quick" }, start: "#cities-start", results: "globe-cities-results" },
  { name: "Cities: country's cities", setup: "#globe-cities", options: { "#cities-game": "name", "#cities-run": "quick" }, start: "#cities-start", results: "globe-cities-results" },
  { name: "Daily Challenge", setup: "#globe", start: "#daily-start", results: "globe-daily-results" },
  { name: "Map click (flat map)", setup: "#globe-map", options: { "#mapclick-mode": "quick" }, start: "#mapclick-start", results: "globe-map-results", flat: true }
];

// Clicks the first visible, enabled element matching the selector. Returns true if it did.
async function clickVisible(page, selector) {
  return page.evaluate(function (selector) {
    const element = Array.from(document.querySelectorAll(selector)).find(function (e) {
      return e.offsetParent !== null && !e.disabled && !e.closest("[hidden]");
    });
    if (!element) return false;
    element.click();
    return true;
  }, selector);
}

// Taps a spot on the visible globe that has a country under it (or anywhere on the map).
async function tapGlobe(page) {
  const spot = await page.evaluate(function () {
    const canvas = document.getElementById("globe-canvas");
    if (!canvas || canvas.offsetParent === null) return null;
    const r = canvas.getBoundingClientRect();
    for (let i = 0; i < 200; i++) {
      const x = r.left + r.width * (0.2 + 0.6 * Math.random()), y = r.top + r.height * (0.2 + 0.6 * Math.random());
      if (codeAtScreen(x, y)) return { x: x, y: y };
    }
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (!spot) return false;
  await page.mouse.click(spot.x, spot.y);
  return true;
}

async function play(browser, device, game) {
  const context = await browser.newContext(Object.assign({ serviceWorkers: "block" }, device.options));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", function (e) { errors.push(e.message); });
  page.on("console", function (m) { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto(URL + game.setup);
  await page.waitForTimeout(1500);
  if (game.flat) await page.evaluate(function () { progress.settings.flatGlobe = true; saveProgress(); });
  for (const select in game.options || {}) await page.selectOption(select, game.options[select]);
  await page.click(game.start);
  await page.waitForTimeout(900);
  if (game.flat) await page.evaluate(function () { setGlobeMode("flat"); });
  let steps = 0, globeSeen = false, overflow = false, shot = false;
  while (steps < 120) {
    steps++;
    const hash = await page.evaluate(function () { return location.hash.slice(1); });
    if (hash === game.results) break;
    const state = await page.evaluate(function () {
      const stage = document.getElementById("globe-stage");
      const visible = stage && stage.offsetParent !== null && stage.getBoundingClientRect().height > 100;
      return { globe: visible, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    globeSeen = globeSeen || state.globe;
    overflow = overflow || state.overflow;
    if (!shot && steps === 3) { await page.screenshot({ path: SHOTS + "/" + device.name + "-" + game.name.replace(/[^a-z]+/gi, "-") + ".png" }); shot = true; }
    // Answer: a choice button, a Yes/No button, "Give up", or a tap on the globe; then Next.
    if (await clickVisible(page, ".next-btn")) { await page.waitForTimeout(250); continue; }
    if (await clickVisible(page, ".choices .choice, .choices button")) { await page.waitForTimeout(300); continue; }
    if (await clickVisible(page, "#neighbours-giveup, #map-giveup")) { await page.waitForTimeout(300); continue; }
    if (await tapGlobe(page)) { await page.waitForTimeout(1300); continue; }
    await page.waitForTimeout(300);
  }
  const reached = (await page.evaluate(function () { return location.hash.slice(1); })) === game.results;
  const mode = await page.evaluate(function () { return globeMode; });
  await context.close();
  return { device: device.name, game: game.name, reached: reached, steps: steps, globeSeen: globeSeen, overflow: overflow, mode: mode, errors: errors };
}

(async function () {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const devices = [
    { name: "phone", options: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: "desktop", options: { viewport: { width: 1280, height: 800 } } }
  ];
  let problems = 0;
  for (const device of devices) {
    for (const game of GAMES) {
      const r = await play(browser, device, game);
      const ok = r.reached && (r.globeSeen || game.ownMap) && !r.overflow && r.errors.length === 0;
      if (!ok) problems++;
      console.log((ok ? "✓ " : "✗ ") + r.device.padEnd(8) + r.game.padEnd(30) + " results:" + (r.reached ? "yes" : "NO") +
        " globe:" + (game.ownMap ? "own map" : r.globeSeen ? "yes" : "NO") + " overflow:" + (r.overflow ? "YES" : "no") + " map:" + r.mode +
        " steps:" + r.steps + (r.errors.length ? " errors: " + r.errors.slice(0, 2).join(" | ") : ""));
    }
  }
  await browser.close();
  console.log(problems ? problems + " problem(s)" : "All games played to the end with no problems.");
})();
