// Globe performance test (developer tool, not part of the app).
// Opens a Map click game and records frames per second while spinning, flicking, zooming,
// hovering and flying between regions, at phone and desktop sizes, at normal speed and
// with the CPU slowed down 4x (like a cheaper phone).
//
// Run:  python3 -m http.server 8765 &   then   node tools/perf-globe.cjs [label]
//       (GLOBE_FORCE_3D=1 node tools/perf-globe.cjs label: never switch to the flat map)
// Needs Playwright (pre-installed in the cloud sessions; otherwise: npm i -D playwright).
// Results are printed as a table and saved to tools/perf-results-<label>.json.

const { chromium } = require("playwright");
const fs = require("fs");

const URL = process.env.GLOBE_URL || "http://localhost:8765/";
const LABEL = process.argv[2] || "run";
const DEVICES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
};

// Code that runs inside the page: counts frames and times the globe's work.
const PROBE = `
  window.__perf = { frames: [], draws: [], hovers: [], longTasks: 0, recording: false };
  (function loop(t) {
    if (window.__perf.recording) window.__perf.frames.push(t);
    requestAnimationFrame(loop);
  })(performance.now());
  try {
    new PerformanceObserver(function (list) { window.__perf.longTasks += list.getEntries().length; })
      .observe({ entryTypes: ["longtask"] });
  } catch (e) {}
  // Time the globe's drawing (old canvas, flat map or 3D Earth) and hover checks, if those functions exist.
  ["drawRealGlobe", "drawBasicMap", "drawEarthFrame"].forEach(function (name) {
    if (typeof window[name] !== "function") return;
    const original = window[name];
    window[name] = function () {
      const start = performance.now();
      const result = original.apply(this, arguments);
      if (window.__perf.recording) window.__perf.draws.push(performance.now() - start);
      return result;
    };
  });
  if (typeof window.codeAtScreen === "function") {
    const original = window.codeAtScreen;
    window.codeAtScreen = function () {
      const start = performance.now();
      const result = original.apply(this, arguments);
      if (window.__perf.recording) window.__perf.hovers.push(performance.now() - start);
      return result;
    };
  }
`;

function stats(values) {
  if (!values.length) return null;
  const sorted = values.slice().sort(function (a, b) { return a - b; });
  const avg = values.reduce(function (a, b) { return a + b; }, 0) / values.length;
  return { avg: avg, p95: sorted[Math.floor(sorted.length * 0.95)], max: sorted[sorted.length - 1], count: values.length };
}

async function record(page, action) {
  await page.evaluate(function () { const p = window.__perf; p.frames = []; p.draws = []; p.hovers = []; p.longTasks = 0; p.recording = true; });
  await action();
  const p = await page.evaluate(function () { window.__perf.recording = false; return window.__perf; });
  const gaps = [];
  for (let i = 1; i < p.frames.length; i++) gaps.push(p.frames[i] - p.frames[i - 1]);
  const seconds = (p.frames[p.frames.length - 1] - p.frames[0]) / 1000;
  const gapStats = stats(gaps) || { avg: 0, p95: 0, max: 0 };
  return {
    fps: Math.round((p.frames.length - 1) / seconds),
    worstFrameMs: Math.round(gapStats.max),
    p95FrameMs: Math.round(gapStats.p95),
    stutters: gaps.filter(function (g) { return g > 33; }).length,   // frames slower than 30 fps
    longTasks: p.longTasks,
    drawMs: stats(p.draws),
    hoverMs: stats(p.hovers)
  };
}

async function run(deviceName, slowdown) {
  const browser = await chromium.launch();
  const context = await browser.newContext(Object.assign({ serviceWorkers: "block" }, DEVICES[deviceName]));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", function (e) { errors.push(e.message); });
  await page.goto(URL + "#globe-map");
  await page.waitForTimeout(1500);
  await page.click("#mapclick-start");
  await page.waitForTimeout(1500);
  await page.evaluate(PROBE);
  // GLOBE_FORCE_3D=1: measure the 3D Earth itself, even if the app would switch to the flat map.
  if (process.env.GLOBE_FORCE_3D) await page.evaluate(function () { if (typeof useFlatMapInstead === "function") window.useFlatMapInstead = function () {}; });
  if (slowdown > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
  }
  const box = await page.locator("#globe-canvas, #globe-stage canvas").first().boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2, r = Math.min(box.width, box.height) * 0.3;

  async function drag(dx, dy, steps, release) {
    await page.mouse.move(cx - dx / 2, cy - dy / 2);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(cx - dx / 2 + dx * i / steps, cy - dy / 2 + dy * i / steps);
      await page.waitForTimeout(16);
    }
    if (release) await page.mouse.up();
  }

  const results = {};
  results.spin = await record(page, async function () {
    for (let k = 0; k < 4; k++) { await drag(r * 1.6 * (k % 2 ? -1 : 1), r * 0.3, 30, false); await page.mouse.up(); await page.waitForTimeout(50); }
  });
  await page.waitForTimeout(600);
  results.flick = await record(page, async function () {
    await drag(r * 1.5, 0, 6, true);
    await page.waitForTimeout(2200);
  });
  await page.waitForTimeout(400);
  results.zoom = await record(page, async function () {
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(25); }
    for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 60); await page.waitForTimeout(25); }
    await page.waitForTimeout(300);
  });
  if (deviceName === "desktop") {
    results.hover = await record(page, async function () {
      for (let i = 0; i <= 120; i++) {
        const a = i / 120 * Math.PI * 4;
        await page.mouse.move(cx + Math.cos(a) * r * (i / 120), cy + Math.sin(a) * r * (i / 120));
        await page.waitForTimeout(16);
      }
    });
  }
  results.fly = await record(page, async function () {
    for (const region of ["Europe", "Oceania", "Americas", "Africa"]) {
      const button = page.locator('.map-regions button[data-region="' + region + '"]').first();
      if (await button.count()) await button.click({ force: true });
      await page.waitForTimeout(1600);
    }
  });
  const mode = await page.evaluate(function () { return typeof globeMode === "undefined" ? "?" : globeMode; });
  await browser.close();
  return { device: deviceName, slowdown: slowdown, results: results, errors: errors, endedOn: mode };
}

(async function () {
  const all = [];
  for (const device of ["desktop", "phone"]) {
    for (const slowdown of [1, 4]) all.push(await run(device, slowdown));
  }
  console.log("\nGlobe performance (" + LABEL + "): fps / worst frame ms / stutters (>33 ms) / avg draw ms / avg hover ms");
  all.forEach(function (r) {
    Object.keys(r.results).forEach(function (scenario) {
      const s = r.results[scenario];
      console.log([
        (r.device + " " + (r.slowdown > 1 ? "4x slow" : "normal")).padEnd(16), scenario.padEnd(6),
        String(s.fps).padStart(4) + " fps", String(s.worstFrameMs).padStart(5) + " ms worst",
        String(s.stutters).padStart(4) + " stutters",
        s.drawMs ? ("draw " + s.drawMs.avg.toFixed(1) + " ms (p95 " + s.drawMs.p95.toFixed(1) + ")") : "",
        s.hoverMs ? ("hover " + s.hoverMs.avg.toFixed(1) + " ms (max " + s.hoverMs.max.toFixed(1) + ")") : ""
      ].join("  "));
    });
    if (r.errors.length) console.log("  page errors:", r.errors.slice(0, 3));
    if (r.endedOn && r.endedOn !== "globe") console.log("  (switched itself to the " + r.endedOn + " map during this run: too slow for 3D)");
  });
  fs.writeFileSync(__dirname + "/perf-results-" + LABEL + ".json", JSON.stringify(all, null, 2));
})();
