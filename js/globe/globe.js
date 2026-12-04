// ===== The globe: a 3D Earth you can spin, drag and zoom (or a flat map) =====
// The 3D Earth is drawn with WebGL on the graphics chip (js/globe/earth.js). On top of it
// sits a see-through <canvas> for pins, labels, dots and lines, positioned with d3-geo's
// "orthographic" projection (the same maths as the 3D ball). The "Flat" button swaps in a
// Mercator flat map drawn on that canvas with d3. No WebGL? The flat map is used instead.
//   drag = spin (or pan) · pinch / mouse wheel / + − = zoom · region buttons = fly there
// Countries light up under the mouse. Tiny countries get a dot that's easy to tap.
//
// ONE globe is shared by every Geography game: placeGlobe(slot) moves it into the
// current screen. Games talk to it with the same functions the old flat map had:
//   markCountry, labelCountry, labelAt, addPin, addLine, clearWorldMarks,
//   glideToCountry, glideToPlaces, glideToRegion, jumpToRegion, showCountry…

const TAP_DISTANCE = 8;   // a finger that moves less than this many pixels is a tap, not a drag
const DOT_SIZE = 4.5;     // tiny countries' dots, in screen pixels
const DOT_TAP_SIZE = 18;  // their tap area, in screen pixels
const PIN_SIZE = 6;       // city pins, in screen pixels
const MAX_ZOOM = 40;
// Lines every 10° of latitude and longitude (made once; none if the globe library is missing).
const GRATICULE = typeof d3 !== "undefined" ? d3.geoGraticule10() : null;

// The areas the region buttons fly to, as longitude/latitude boxes.
const REGION_BOXES = {
  all:      { minLon: -170, maxLon: 190, minLat: -56, maxLat: 78 },
  Africa:   { minLon: -20,  maxLon: 55,  minLat: -36, maxLat: 38 },
  Americas: { minLon: -170, maxLon: -30, minLat: -56, maxLat: 72 },
  Asia:     { minLon: 25,   maxLon: 150, minLat: -11, maxLat: 56 },
  Europe:   { minLon: -25,  maxLon: 45,  minLat: 34,  maxLat: 71 },
  Oceania:  { minLon: 110,  maxLon: 190, minLat: -48, maxLat: 10 }
};

let globeMode = "globe";   // "globe", "flat", or "basic" (the safety net: see useBasicMap)
let globeView = { lon: 15, lat: 25, zoom: 1 };   // centre of the view and zoom (1 = whole Earth)
let globeCanvas = null;
let globeContext = null;
let globeSize = { width: 300, height: 300, ratio: 1 };
let globeShapes = {};       // code → { full, coarse, centre, width } (made once, see prepareGlobeShapes)
let globeCodes = [];        // every code with a shape (no Antarctica)
let globeMarks = {};        // code → "is-right" | "is-wrong" | "is-focus" | "is-other"
let globeGlowUntil = 0;     // time when the glow on right answers fades out
let globeGlowCode = null;   // the country glowing (the newest right answer)
let globeBorderStrength = 1; // 1 = normal borders, 0.5 = faint, 0 = none (set by setGlobeBorderStrength)
let globePins = [];         // { lon, lat, kind }
let globeLines = [];        // { from, to }
let globeLabels = [];       // { lon, lat, text }
let globeCircles = [];      // { lon, lat, radius } in degrees: dashed hint circles
let globeHover = null;      // code under the mouse
let globeHiddenLabel = null; // Easy shows names on the globe, but never the one you're looking for
let globeMoving = false;    // true while dragging or flying (we draw a lighter map then)
let globeAnimation = null;  // the fly-to or spin in progress
let globePointers = {};     // fingers (or the mouse) pressing on the globe right now
let globeGesture = null;    // { startX, startY, moved, lastTime, speedLon, speedLat }
let globeColours = {};      // read from the CSS colour tokens
let globeNeedsDraw = false;
let globeIdleTimer = null;
let globeZoomTarget = null; // where a mouse-wheel zoom is gliding to
let globeZoomFrame = null;
let worldOnTap = null;      // the game sets this: worldOnTap(code, place) is called on a tap

// ----- Getting the shapes ready (once) -----

// MAP_SHAPES holds flat rings: [lon, lat, lon, lat…]. d3 wants GeoJSON, with each hole
// inside the polygon around it, and every outline going the right way round: on a
// sphere, an outline drawn backwards means "the whole world EXCEPT this", which would
// paint the entire globe.
function prepareGlobeShapes() {
  Object.keys(MAP_SHAPES).forEach(function (code) {
    if (code === "ATA") return; // no Antarctica
    const rings = MAP_SHAPES[code].map(toPointList).filter(function (ring) { return ring.length >= 4; });
    const outlines = [];
    const holes = [];
    rings.forEach(function (ring) {
      // A normal outline covers less than half the sphere (2π); more means it's "inside out".
      if (d3.geoArea({ type: "Polygon", coordinates: [ring] }) <= 2 * Math.PI) outlines.push([ring]);
      else holes.push(ring);
    });
    holes.forEach(function (hole) {
      const owner = outlines.find(function (polygon) {
        return d3.geoContains({ type: "Polygon", coordinates: [polygon[0]] }, hole[0]);
      });
      if (owner) owner.push(hole);
      else outlines.push([hole.slice().reverse()]); // a backwards outline: turn it round
    });
    if (outlines.length === 0) return;
    const box = mainLandBox(code);
    globeShapes[code] = {
      // Three levels of detail: "coarse" for the whole Earth while moving, "medium" for
      // most views, "full" only when zoomed in close (see pickDetail).
      full: lighterShape(code, outlines, 0),
      medium: lighterShape(code, outlines, 0.2),
      coarse: lighterShape(code, outlines, 0.7),
      // For skipping countries that are off screen: a middle point and how far
      // (in radians) the country reaches from it.
      cullCentre: d3.geoCentroid({ type: "MultiPolygon", coordinates: outlines }),
      reach: 0,
      centre: [(box.minLon + box.maxLon) / 2, (box.minLat + box.maxLat) / 2],
      width: Math.max(box.maxLon - box.minLon, box.maxLat - box.minLat), // in degrees
      allBox: boxAround(MAP_SHAPES[code]) // around every piece (islands too), for the flat map
    };
    const shape = globeShapes[code];
    if (isNaN(shape.cullCentre[0])) shape.cullCentre = [(box.minLon + box.maxLon) / 2, (box.minLat + box.maxLat) / 2];
    shape.coarse.geometry.coordinates.concat(shape.medium.geometry.coordinates).forEach(function (polygon) {
      polygon[0].forEach(function (point) {
        shape.reach = Math.max(shape.reach, d3.geoDistance(shape.cullCentre, point));
      });
    });
    shape.reach = Math.max(shape.reach, d3.geoDistance(shape.cullCentre, shape.centre)) + 0.02;
    globeCodes.push(code);
  });
}

// How far from the middle of the view (in radians) the screen reaches.
function visibleReach() {
  const scale = baseScale() * globeView.zoom;
  const halfDiagonal = Math.hypot(globeSize.width, globeSize.height) / 2;
  if (globeMode === "globe") return halfDiagonal >= scale ? Math.PI / 2 : Math.asin(halfDiagonal / scale);
  // Flat map: latitudes stretch away from the equator, so allow plenty of room.
  return Math.min(Math.PI, (halfDiagonal / scale) * 1.6 / Math.max(Math.cos(globeView.lat * Math.PI / 180), 0.3));
}

// Could any part of this country be on screen right now?
function mightBeOnScreen(code, reach) {
  const shape = globeShapes[code];
  return d3.geoDistance([globeView.lon, globeView.lat], shape.cullCentre) < reach + shape.reach;
}

// The longitude/latitude box around a country's rings ([lon, lat, lon, lat…] lists).
function boxAround(rings) {
  const box = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity };
  rings.forEach(function (ring) {
    for (let i = 0; i < ring.length; i += 2) {
      box.minLon = Math.min(box.minLon, ring[i]); box.maxLon = Math.max(box.maxLon, ring[i]);
      box.minLat = Math.min(box.minLat, ring[i + 1]); box.maxLat = Math.max(box.maxLat, ring[i + 1]);
    }
  });
  return box;
}

// On the flat map: the countries whose box overlaps what's on screen right now.
function flatCountriesOnScreen() {
  const projection = makeProjection();
  const maxLat = projection.invert([0, 0])[1];
  const minLat = projection.invert([0, globeSize.height])[1];
  const halfLon = globeSize.width / 2 / (baseScale() * globeView.zoom) * 180 / Math.PI;
  return globeCodes.filter(function (code) {
    const box = globeShapes[code].allBox;
    if (box.maxLat < minLat || box.minLat > maxLat) return false;
    if (halfLon >= 180) return true;
    // How far (in longitude) the box's middle is from the view's middle, going the short way round.
    const apart = ((((box.minLon + box.maxLon) / 2 - globeView.lon) % 360) + 540) % 360 - 180;
    return Math.abs(apart) <= halfLon + (box.maxLon - box.minLon) / 2;
  });
}

// [lon, lat, lon, lat…] → [[lon, lat], [lon, lat]…], closed (last point = first point).
function toPointList(flat) {
  const points = [];
  for (let i = 0; i < flat.length; i += 2) points.push([flat[i], flat[i + 1]]);
  if (points.length && (points[0][0] !== points[points.length - 1][0] || points[0][1] !== points[points.length - 1][1])) {
    points.push(points[0]);
  }
  return points;
}

// A copy of a country's outlines with fewer points: each kept point is at least
// "step" degrees from the one before. (step 0 = keep every point.)
// The lighter copies also leave out islands smaller than a few steps across
// (but always keep the country's biggest piece).
function lighterShape(code, outlines, step) {
  let keep = outlines;
  if (step) {
    const sizes = outlines.map(function (polygon) { return ringExtent(polygon[0]); });
    const biggest = Math.max.apply(null, sizes);
    keep = outlines.filter(function (polygon, i) { return sizes[i] === biggest || sizes[i] >= step * 3; });
  }
  const coordinates = keep.map(function (polygon) {
    return polygon.map(function (ring) { return step ? simplifyRing(ring, step) : ring; });
  });
  return { type: "Feature", id: code, geometry: { type: "MultiPolygon", coordinates: coordinates } };
}

// How wide or tall a ring is, in degrees (whichever is bigger).
function ringExtent(ring) {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  ring.forEach(function (point) {
    minLon = Math.min(minLon, point[0]); maxLon = Math.max(maxLon, point[0]);
    minLat = Math.min(minLat, point[1]); maxLat = Math.max(maxLat, point[1]);
  });
  return Math.max(maxLon - minLon, maxLat - minLat);
}

function simplifyRing(ring, step) {
  const kept = [ring[0]];
  for (let i = 1; i < ring.length - 1; i++) {
    const last = kept[kept.length - 1];
    if (Math.abs(ring[i][0] - last[0]) + Math.abs(ring[i][1] - last[1]) > step) kept.push(ring[i]);
  }
  kept.push(ring[ring.length - 1]);
  return kept.length >= 4 ? kept : ring;
}

// How much detail to draw: less when the Earth is small on screen or moving.
function pickDetail() {
  const zoom = globeView.zoom;
  if (globeMoving) return zoom < 2.5 ? "coarse" : zoom < 10 ? "medium" : "full";
  return zoom < 4 ? "medium" : "full";
}

// ----- Setting up the canvas -----

function setUpGlobe() {
  globeCanvas = document.getElementById("globe-canvas");
  globeContext = globeCanvas.getContext("2d");
  try {
    if (typeof d3 === "undefined") throw new Error("the globe library didn't load");
    prepareGlobeShapes();
    // The 3D Earth needs WebGL. Without it, show the flat map (and hide the Globe button).
    if (!setUpEarth(document.getElementById("globe-stage"), globeCanvas)) {
      console.warn("Globe & Mind: no WebGL on this device, so the flat map is shown.");
      globeMode = "flat";
      document.getElementById("globe-mode").hidden = true;
      finishLoading();
    } else if (progress.settings.flatGlobe) {
      // Last time the 3D globe was too slow on this device, so start on the flat map
      // (the 🌐 Globe button can still switch back).
      globeMode = "flat";
      showEarth(false);
      document.getElementById("globe-mode").textContent = "🌐 Globe";
      finishLoading();
    }
    prepareFillsWhenIdle();
  } catch (error) {
    useBasicMap(error.message);
  }
  readGlobeColours();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    readGlobeColours();
    syncEarthHighlights();
    requestGlobeDraw();
  });
  window.addEventListener("resize", resizeGlobe);
  globeCanvas.addEventListener("pointerdown", onGlobePointerDown);
  globeCanvas.addEventListener("pointermove", onGlobePointerMove);
  globeCanvas.addEventListener("pointerup", onGlobePointerUp);
  globeCanvas.addEventListener("pointercancel", function (event) { delete globePointers[event.pointerId]; endMoving(); });
  globeCanvas.addEventListener("pointerleave", function () { if (globeHover) setHover(null); });
  globeCanvas.addEventListener("wheel", onGlobeWheel, { passive: false });
  document.getElementById("zoom-in").addEventListener("click", function () { flyTo({ lon: globeView.lon, lat: globeView.lat, zoom: globeView.zoom * 2 }, 450); });
  document.getElementById("zoom-out").addEventListener("click", function () { flyTo({ lon: globeView.lon, lat: globeView.lat, zoom: globeView.zoom / 2 }, 450); });
  document.getElementById("globe-mode").addEventListener("click", function () {
    setGlobeMode(globeMode === "globe" ? "flat" : "globe");
    if (globeMode === "globe" && progress.settings.flatGlobe) {
      progress.settings.flatGlobe = false; // you chose the globe again: try 3D next time too
      saveProgress();
    }
  });
  document.querySelectorAll(".map-regions button").forEach(function (button) {
    button.addEventListener("click", function () {
      glideToRegion(button.dataset.region);
      rememberRegion(button.dataset.region); // so the next game can start here
    });
  });
}

// Moves the globe (canvas, zoom and Globe/Flat buttons) into a screen's slot.
function placeGlobe(slotId) {
  const slot = document.getElementById(slotId);
  const stage = document.getElementById("globe-stage");
  if (stage.parentElement !== slot) slot.appendChild(stage);
  resizeGlobe();
}

// Matches the canvases to their box on screen: sharp on high-resolution screens, but
// capped (1.5× on phones and tablets, 2× on computers) so phones aren't asked to draw
// millions of extra pixels, which would make them hot and slow.
function resizeGlobe() {
  if (!globeCanvas) return;
  const rect = globeCanvas.getBoundingClientRect();
  if (rect.width === 0) return;
  const cap = (matchMedia("(pointer: coarse)").matches ? 1.5 : 2) - globeQualityDrop;
  const ratio = Math.max(1, Math.min(window.devicePixelRatio || 1, cap));
  globeSize = { width: rect.width, height: rect.height, ratio: ratio };
  globeCanvas.width = Math.round(rect.width * ratio);
  globeCanvas.height = Math.round(rect.height * ratio);
  resizeEarth(rect.width, rect.height, ratio);
  drawGlobe();
}

function readGlobeColours() {
  const css = getComputedStyle(document.documentElement);
  ["--map-sea", "--map-sea-2", "--map-land", "--map-border", "--map-target", "--map-found",
   "--right", "--wrong", "--learning", "--gold", "--text", "--surface", "--flat-sea"].forEach(function (name) {
    globeColours[name] = css.getPropertyValue(name).trim();
  });
  setEarthColours(globeColours["--map-land"], globeColours["--map-sea"]);
}

function setGlobeMode(mode) {
  if (globeMode === "basic") return; // the safety-net map stays flat
  if (mode === "globe" && !earth) return; // no WebGL: the flat map stays
  globeMode = mode;
  showEarth(mode === "globe");
  if (mode === "flat") finishLoading(); // no need to wait for the 3D Earth
  document.getElementById("globe-mode").textContent = mode === "globe" ? "🗺 Flat map" : "🌐 Globe";
  document.getElementById("globe-mode").setAttribute("aria-pressed", mode === "flat");
  globeView.zoom = Math.max(globeView.zoom, minZoom());
  drawGlobe();
}

// ----- The projection: turning longitude/latitude into screen positions -----

function minZoom() {
  return globeMode === "globe" ? 0.8 : 1;
}

function baseScale() {
  if (globeMode === "globe") return Math.min(globeSize.width, globeSize.height) / 2 * 0.92;
  return globeSize.width / (2 * Math.PI); // the flat map's 360° just fits the width at zoom 1
}

function makeProjection(view) {
  view = view || globeView;
  if (globeMode === "basic") return basicProjection(view);
  const scale = baseScale() * view.zoom;
  const middle = [globeSize.width / 2, globeSize.height / 2];
  if (globeMode === "globe") {
    return d3.geoOrthographic().rotate([-view.lon, -view.lat]).scale(scale).translate(middle).clipAngle(90).precision(0);
  }
  return d3.geoMercator().rotate([-view.lon, 0]).center([0, view.lat]).scale(scale).translate(middle).precision(0);
}

// Is a place on the side of the globe facing us?
function isFacingUs(lonLat) {
  return globeMode !== "globe" || d3.geoDistance(lonLat, [globeView.lon, globeView.lat]) < Math.PI / 2 - 0.02;
}

// Which longitude/latitude is under a point on the screen (or null: off the globe)?
function screenToPlace(screenX, screenY) {
  const rect = globeCanvas.getBoundingClientRect();
  const point = makeProjection().invert([screenX - rect.left, screenY - rect.top]);
  if (!point || isNaN(point[0]) || !isFacingUs(point)) return null;
  return { lon: point[0], lat: point[1] };
}

// ----- Drawing -----

// Ask for a redraw on the next screen refresh (many requests in one frame = one draw).
function requestGlobeDraw() {
  if (globeNeedsDraw) return;
  globeNeedsDraw = true;
  requestAnimationFrame(function () {
    globeNeedsDraw = false;
    drawGlobe();
  });
}

// Draws the globe (or flat map). If drawing fails on this device for any reason, switch
// to the basic flat map instead of showing a broken or empty picture.
function drawGlobe() {
  if (!globeContext || globeSize.width === 0) return;
  if (globeMode !== "basic") {
    try {
      if (globeMode === "globe" && earth) drawEarthFrame();
      else drawRealGlobe();
      return;
    } catch (error) {
      useBasicMap(error.message);
    }
  }
  drawBasicMap();
}

function drawRealGlobe() {
  const ctx = globeContext;
  const c = globeColours;
  const projection = makeProjection();
  const path = d3.geoPath(projection, ctx);
  const scale = baseScale() * globeView.zoom;
  // Lighter outlines (fewer points) when moving or zoomed out keep it smooth on phones.
  const detail = pickDetail();
  // The flat map shows the same satellite photo as the 3D Earth, once the photo has loaded
  // and its ready-made flat picture is finished (until then: the plain colours).
  const photo = globeMode === "flat" && earthPhoto() && flatPictureReady(earthPhoto()) ? earthPhoto() : null;

  ctx.setTransform(globeSize.ratio, 0, 0, globeSize.ratio, 0, 0);
  ctx.clearRect(0, 0, globeSize.width, globeSize.height);

  // 1. The sea (and a soft golden glow around the globe, like an atmosphere)
  if (globeMode === "globe") {
    const [cx, cy] = projection.translate();
    const glow = ctx.createRadialGradient(cx, cy, scale * 0.95, cx, cy, scale * 1.12);
    glow.addColorStop(0, "rgba(216, 178, 90, 0.28)");
    glow.addColorStop(1, "rgba(216, 178, 90, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, globeSize.width, globeSize.height);
    const sea = ctx.createRadialGradient(cx - scale * 0.35, cy - scale * 0.4, scale * 0.1, cx, cy, scale);
    sea.addColorStop(0, c["--map-sea"]);
    sea.addColorStop(1, c["--map-sea-2"]);
    ctx.beginPath();
    path({ type: "Sphere" });
    ctx.fillStyle = sea;
    ctx.fill();
  } else {
    ctx.fillStyle = c["--map-sea"];
    ctx.fillRect(0, 0, globeSize.width, globeSize.height);
    if (photo) drawFlatPicture(scale);
  }

  // 2. Faint lines of latitude and longitude (skipped while moving, to save time)
  if (!globeMoving && !photo) {
    ctx.beginPath();
    path(GRATICULE);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3. All plain land in one go (fast), then borders. Countries round the back of the
  // globe or off the edge of the screen are skipped, which saves a lot of work.
  // With the ready-made photo picture, the borders are already in it: sharp outlines are
  // only drawn when the map is still and zoomed in (then few countries are on screen).
  const sharpBorders = !photo || (!globeMoving && globeView.zoom >= 3);
  const reach = visibleReach();
  const onScreen = !sharpBorders ? [] : globeMode === "flat" ? flatCountriesOnScreen()
    : globeCodes.filter(function (code) { return mightBeOnScreen(code, reach); });
  ctx.beginPath();
  onScreen.forEach(function (code) {
    if (!globeMarks[code] && code !== globeHover) path(globeShapes[code][detail]);
  });
  if (!photo) {                      // (with the photo, the land is already there)
    ctx.fillStyle = c["--map-land"];
    ctx.fill("evenodd");
  }
  // Borders are hard to see mid-spin when zoomed out, so skip them then (they come back
  // as soon as the globe stops).
  if (sharpBorders && !(globeMoving && globeView.zoom < 2.5) && globeBorderStrength > 0) {
    ctx.strokeStyle = photo ? "rgba(255, 255, 255, 0.45)" : c["--map-border"];
    ctx.lineWidth = photo ? 0.7 : 0.6;
    ctx.globalAlpha = globeBorderStrength;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 4. Countries the game has coloured, and the one under the mouse
  const glowing = performance.now() < globeGlowUntil;
  Object.keys(globeMarks).forEach(function (code) {
    if (!globeShapes[code]) return;
    ctx.beginPath();
    path(globeShapes[code][detail]);
    ctx.fillStyle = markColour(globeMarks[code]);
    // See-through over the photo, like on the 3D Earth; the right answer pulses gently.
    ctx.globalAlpha = photo ? 0.62 : 1;
    if (code === globeGlowCode && globeMarks[code] === "is-right" && glowing) ctx.globalAlpha = 0.7 + 0.3 * Math.sin(performance.now() / 120);
    ctx.fill("evenodd");
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });
  if (globeHover && !globeMarks[globeHover] && globeShapes[globeHover]) {
    ctx.beginPath();
    path(globeShapes[globeHover][detail]);
    ctx.fillStyle = c["--gold"];
    ctx.globalAlpha = photo ? 0.4 : 0.75;
    ctx.fill("evenodd");
    ctx.globalAlpha = 1;
    ctx.strokeStyle = c["--gold"];
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawGlobeOverlay(projection, scale);

  // 7. A thin golden rim around the globe
  if (globeMode === "globe") {
    ctx.beginPath();
    path({ type: "Sphere" });
    ctx.strokeStyle = "rgba(216, 178, 90, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Keep drawing while the right answer glows
  if (glowing) requestGlobeDraw();
}

// One frame of the 3D Earth: the graphics chip draws the ball (countries, colours,
// borders), then the see-through canvas on top gets the dots, pins, lines and labels.
function drawEarthFrame() {
  watchFrameSpeed(performance.now());
  const scale = baseScale() * globeView.zoom;
  const glowing = performance.now() < globeGlowUntil;
  const pulse = glowing ? 0.5 + 0.5 * Math.sin(performance.now() / 120) : 0;
  renderEarth(globeView, globeSize.width, globeSize.height, scale, pulse);
  globeContext.setTransform(globeSize.ratio, 0, 0, globeSize.ratio, 0, 0);
  globeContext.clearRect(0, 0, globeSize.width, globeSize.height);
  drawGlobeOverlay(makeProjection(), scale);
  if (glowing || earthIsFading()) requestGlobeDraw(); // keep going while something animates
  if (!glowing && globeGlowing) { globeGlowing = false; syncEarthHighlights(); } // the glow just ended
}

// Dots for tiny countries, dashed circles and lines, pins and labels (a handful of items,
// so redrawing them every frame is cheap).
function drawGlobeOverlay(projection, scale) {
  const ctx = globeContext;
  const c = globeColours;
  const path = d3.geoPath(projection, ctx);
  // 5. Dots for tiny countries, so they can be seen and tapped (not on the decorative
  // home globe). On the globe they fade out as they turn towards the edge, instead of
  // popping in and out right at the rim.
  if (!onHomeScreen()) tinyCodes().forEach(function (code) {
    const shape = globeShapes[code];
    if (!isFacingUs(shape.centre)) return;
    const fromMiddle = globeMode === "globe" ? d3.geoDistance(shape.centre, [globeView.lon, globeView.lat]) : 0;
    ctx.globalAlpha = Math.min(1, (Math.PI / 2 - fromMiddle) / 0.25);
    const [x, y] = projection(shape.centre);
    ctx.beginPath();
    ctx.arc(x, y, DOT_SIZE, 0, 2 * Math.PI);
    ctx.fillStyle = globeMarks[code] ? markColour(globeMarks[code]) : code === globeHover ? c["--gold"] : c["--map-land"];
    ctx.fill();
    ctx.strokeStyle = c["--gold"];
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // 6. Lines (great-circle arcs on the globe), pins and labels
  globeCircles.forEach(function (circle) {
    ctx.beginPath();
    path(d3.geoCircle().center([circle.lon, circle.lat]).radius(circle.radius)());
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = c["--gold"];
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
  });
  globeLines.forEach(function (line) {
    ctx.beginPath();
    path({ type: "LineString", coordinates: [[line.from.lon, line.from.lat], [line.to.lon, line.to.lat]] });
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  });
  globePins.forEach(function (pin) {
    if (!isFacingUs([pin.lon, pin.lat])) return;
    const [x, y] = projection([pin.lon, pin.lat]);
    ctx.beginPath();
    ctx.arc(x, y, PIN_SIZE, 0, 2 * Math.PI);
    ctx.fillStyle = markColour(pin.kind);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  drawGlobeLabels(projection, scale);
}

// ----- Automatic quality, like in games -----
// While the globe moves, we time the frames. If too many are slow (under ~45 per second),
// draw fewer pixels: the sharpness cap drops by 0.5 (2× → 1.5× → 1×). It never goes back
// up during a visit, so the globe doesn't keep switching.
let globeQualityDrop = 0;
let globeFrameWatch = { last: 0, frames: 0, slow: 0, verySlow: 0 };
function watchFrameSpeed(now) {
  const gap = now - globeFrameWatch.last;
  globeFrameWatch.last = now;
  // Only judge frames drawn while the globe is moving (dragging, flying, zooming), however
  // slow they are: a slow device must not escape just because its frames are far apart.
  if (!globeMoving || gap > 1000) return;
  globeFrameWatch.frames++;
  if (gap > 22) globeFrameWatch.slow++;      // under ~45 frames a second
  if (gap > 40) globeFrameWatch.verySlow++;  // under 25 frames a second
  if (globeFrameWatch.frames < 30) return;
  // Every 30 frames: judge, then start counting again.
  const tooSlow = globeFrameWatch.slow > 10;
  const unplayable = globeFrameWatch.verySlow > 15;
  globeFrameWatch.frames = globeFrameWatch.slow = globeFrameWatch.verySlow = 0;
  if (!tooSlow) return;
  if (globeSize.ratio > 1) {
    globeQualityDrop += 0.5;            // step 1 and 2: fewer pixels
    setTimeout(resizeGlobe, 0);         // resize after this frame, not in the middle of it
  } else if (earthDropSmoothing()) {
    setTimeout(resizeGlobe, 0);         // step 3: no edge smoothing (weak graphics chips)
  } else if (unplayable) {
    // Step 4: even at the lowest quality, most frames are slower than 25 a second. This
    // device can't run the 3D globe well, so use the flat map (and remember that).
    useFlatMapInstead("the 3D globe is too slow on this device", true);
  }
}

// Switches to the flat map without any error on screen (only a note for developers in the
// browser console). remember = also start on the flat map next time (for a device that's
// simply too slow; not for a one-off hiccup of the graphics chip).
function useFlatMapInstead(reason, remember) {
  if (globeMode !== "globe") return;
  console.warn("Globe & Mind: " + reason + ", so the flat map is shown instead.");
  setGlobeMode("flat");
  if (remember) {
    progress.settings.flatGlobe = true;
    saveProgress();
  }
}

// Tells the 3D Earth which countries to colour (game marks, the one under the mouse, and
// the right answer that's glowing). Called whenever any of those change.
let globeGlowing = false;
function syncEarthHighlights() {
  if (!earth) return;
  const colours = {};
  let glowingCode = null;
  Object.keys(globeMarks).forEach(function (code) {
    colours[code] = markColour(globeMarks[code]);
    if (code === globeGlowCode && globeMarks[code] === "is-right" && performance.now() < globeGlowUntil) glowingCode = code;
  });
  globeGlowing = !!glowingCode;
  setEarthHighlights(colours, globeHover, globeColours["--gold"], glowingCode);
}

// The country under the mouse changed: light it up (instant: one colour entry changes).
function setHover(code) {
  globeHover = code;
  syncEarthHighlights();
  requestGlobeDraw();
}

// ----- The flat map's ready-made picture -----
// A flat (Mercator) map only ever slides and scales as you pan and zoom. So the satellite
// photo and all the borders are drawn ONCE into a hidden picture, and every frame just copies
// that picture into place: a few quick image copies instead of hundreds of outlines.
const FLAT_MAX_LAT = 85;     // Mercator stretches to infinity at the poles, so stop here
let flatPicture = null;      // the finished picture: { canvas, pixelsPerRadian, top }
let flatPictureWork = null;  // the picture being made, a piece at a time

// Mercator's stretched latitude (in radians) for a latitude in degrees.
function flatMercatorY(lat) {
  return Math.log(Math.tan(Math.PI / 4 + Math.max(-FLAT_MAX_LAT, Math.min(FLAT_MAX_LAT, lat)) * Math.PI / 360));
}

// Is the picture ready? If not, start making it (only when the flat map is actually used,
// so people who never use it don't pay for it).
function flatPictureReady(photo) {
  if (flatPicture) return true;
  if (!flatPictureWork) startFlatPicture(photo);
  return false;
}

// Makes the picture in small pieces while the device has nothing else to do, so it never
// freezes the screen: photo strips 10° of latitude at a time, then borders 20 countries at a time.
function startFlatPicture(photo) {
  const width = isSmallScreen() ? 2048 : 3072;
  // Two see-through layers of the same size: the photo, and the borders on their own (so a
  // game can make the borders faint or hide them: see setGlobeBorderStrength).
  const picture = { canvas: document.createElement("canvas"), borders: document.createElement("canvas"),
                    pixelsPerRadian: width / (2 * Math.PI), top: flatMercatorY(FLAT_MAX_LAT) };
  picture.canvas.width = picture.borders.width = width;
  picture.canvas.height = picture.borders.height = Math.round(2 * picture.top * picture.pixelsPerRadian);
  const ctx = picture.canvas.getContext("2d");
  const borderCtx = picture.borders.getContext("2d");
  const toX = function (lon) { return (lon + 180) / 360 * width; };
  const toY = function (lat) { return (picture.top - flatMercatorY(lat)) * picture.pixelsPerRadian; };
  const pixelDegrees = 360 / width; // border points closer than this would land on the same pixel
  const pieces = [];
  // The photo, as thin horizontal strips: Mercator only stretches the world up and down.
  for (let band = FLAT_MAX_LAT; band > -FLAT_MAX_LAT; band -= 10) {
    pieces.push(function () {
      for (let lat = band; lat > Math.max(band - 10, -FLAT_MAX_LAT); lat -= 1) {
        ctx.drawImage(photo, 0, (90 - lat) / 180 * photo.height, photo.width, 1 / 180 * photo.height,
          0, toY(lat), width, toY(lat - 1) - toY(lat) + 0.6); // +0.6: overlap a hair so no seams show
      }
    });
  }
  // Every country's outline (rings that cross the 180° line are drawn shifted left too).
  const codes = Object.keys(MAP_SHAPES);
  for (let i = 0; i < codes.length; i += 20) {
    const group = codes.slice(i, i + 20);
    pieces.push(function () {
      borderCtx.beginPath();
      group.forEach(function (code) {
        MAP_SHAPES[code].forEach(function (ring) {
          let crosses = false;
          for (let k = 0; k < ring.length; k += 2) if (ring[k] > 180) { crosses = true; break; }
          (crosses ? [0, -width] : [0]).forEach(function (shift) {
            let lastLon = null, lastLat = null;
            for (let k = 0; k < ring.length; k += 2) {
              const lon = ring[k], lat = ring[k + 1];
              if (lastLon !== null && k < ring.length - 2 && Math.abs(lon - lastLon) + Math.abs(lat - lastLat) < pixelDegrees) continue;
              if (lastLon === null) borderCtx.moveTo(toX(lon) + shift, toY(lat)); else borderCtx.lineTo(toX(lon) + shift, toY(lat));
              lastLon = lon; lastLat = lat;
            }
            borderCtx.closePath();
          });
        });
      });
      borderCtx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      borderCtx.lineWidth = width / 3072;
      borderCtx.stroke();
    });
  }
  flatPictureWork = pieces;
  const later = window.requestIdleCallback
    ? function (work) { requestIdleCallback(work, { timeout: 150 }); }
    : function (work) { setTimeout(function () { work({ timeRemaining: function () { return 8; } }); }, 30); };
  const work = function (deadline) {
    do { pieces.shift()(); } while (pieces.length && deadline.timeRemaining() > 4); // at least one piece each time
    if (pieces.length) return later(work);
    flatPicture = picture;   // finished: show it
    flatPictureWork = null;
    requestGlobeDraw();
  };
  later(work);
}

// Copies the ready-made picture into place for the current view (scale = pixels per radian).
function drawFlatPicture(scale) {
  const picture = flatPicture;
  const size = scale / picture.pixelsPerRadian;                 // screen pixels per picture pixel
  const worldWidth = picture.canvas.width * size;
  const x = globeSize.width / 2 - (globeView.lon + 180) / 360 * worldWidth;
  const y = globeSize.height / 2 - (picture.top - flatMercatorY(globeView.lat)) * scale;
  for (let copy = -1; copy <= 1; copy++) {                      // the world repeats sideways
    const left = x + copy * worldWidth;
    if (left > globeSize.width || left + worldWidth < 0) continue;
    globeContext.drawImage(picture.canvas, left, y, worldWidth, picture.canvas.height * size);
    if (globeBorderStrength > 0) {
      globeContext.globalAlpha = globeBorderStrength;
      globeContext.drawImage(picture.borders, left, y, worldWidth, picture.canvas.height * size);
      globeContext.globalAlpha = 1;
    }
  }
}

function markColour(kind) {
  const c = globeColours;
  return { "is-right": c["--right"], "is-wrong": c["--wrong"], "is-close": c["--learning"],
           "is-focus": c["--map-found"], "is-other": c["--map-target"], "is-missed": c["--wrong"] }[kind] || c["--gold"];
}

// Tiny countries (narrower than 1.5°) that are too small on screen right now to tap easily.
function tinyCodes() {
  const pixelsPerDegree = baseScale() * globeView.zoom * Math.PI / 180;
  return globeCodes.filter(function (code) {
    const width = globeShapes[code].width;
    return width < 1.5 && width * pixelsPerDegree < 18;
  });
}

// Game labels, plus (on Easy) the names of big countries, skipping any that would overlap.
function drawGlobeLabels(projection, scale) {
  const ctx = globeContext;
  const taken = [];
  const items = globeLabels.slice();
  // (The Daily Challenge is the same for everyone, so it never shows names.)
  // No automatic names in the Daily Challenge, Borders or Name them all (they would give the answer away).
  if (geoSettings().labels && !globeMoving && !location.hash.startsWith("#globe-daily") &&
      !location.hash.startsWith("#globe-borders") && !location.hash.startsWith("#globe-names") && !onHomeScreen()) {
    const pixelsPerDegree = scale * Math.PI / 180;
    geoPool("all").forEach(function (country) {
      const shape = globeShapes[country.code];
      if (!shape || country.code === globeHiddenLabel || globeMarks[country.code]) return;
      if (shape.width * pixelsPerDegree < 38) return; // too small to fit a name
      items.push({ lon: shape.centre[0], lat: shape.centre[1], text: country.name, quiet: true });
    });
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  items.forEach(function (item) {
    if (!isFacingUs([item.lon, item.lat])) return;
    const [x, y0] = projection([item.lon, item.lat]);
    const y = item.quiet ? y0 : y0 - 14; // game labels sit just above their place
    ctx.font = (item.quiet ? "500 11px " : "700 13px ") + "Inter, system-ui, sans-serif";
    const width = ctx.measureText(item.text).width;
    const box = { left: x - width / 2 - 6, right: x + width / 2 + 6, top: y - 10, bottom: y + 10 };
    if (item.quiet && taken.some(function (t) { return box.left < t.right && box.right > t.left && box.top < t.bottom && box.bottom > t.top; })) return;
    // Automatic names that would be cut off at the edge of the picture are skipped.
    if (item.quiet && (box.left < 0 || box.top < 0 || box.right > globeSize.width || box.bottom > globeSize.height)) return;
    taken.push(box);
    // Each name sits on a small soft "pill" in the background colour, so it's crisp on
    // land or sea, in light or dark theme.
    ctx.globalAlpha = item.quiet ? 0.72 : 0.92;
    ctx.fillStyle = globeColours["--surface"];
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(box.left, box.top + 1, box.right - box.left, box.bottom - box.top - 2, 8);
    else ctx.rect(box.left, box.top + 1, box.right - box.left, box.bottom - box.top - 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = globeColours["--text"];
    ctx.fillText(item.text, x, y);
  });
}

// ----- Finding what's under a finger or the mouse -----

// What's under a tap: a tiny country's dot (if you tapped right on it), otherwise the
// country you tapped inside, otherwise a nearby dot (taps on the sea near a tiny island).
function codeAtScreen(screenX, screenY) {
  const rect = globeCanvas.getBoundingClientRect();
  const x = screenX - rect.left;
  const y = screenY - rect.top;
  const projection = makeProjection();
  let nearestDot = null;
  let nearestDistance = Infinity;
  tinyCodes().forEach(function (code) {
    const centre = globeShapes[code].centre;
    if (!isFacingUs(centre)) return;
    const [dx, dy] = projection(centre);
    const distance = Math.hypot(dx - x, dy - y);
    if (distance < nearestDistance) { nearestDot = code; nearestDistance = distance; }
  });
  if (nearestDistance <= DOT_SIZE + 6) return nearestDot;   // right on the dot
  const place = screenToPlace(screenX, screenY);
  if (place && globeMode === "basic") {
    const insideBasic = globeCodes.find(function (code) { return pointInCountry(place.lon, place.lat, code); });
    if (insideBasic) return insideBasic;
  } else if (place && earth) {
    // The ID map answers instantly when the place is well inside one country (or out at sea).
    // Near a border or coast its pixels are too coarse, so check the exact outlines of just
    // the few countries nearby.
    const near = earthCountriesNear(place.lon, place.lat);
    const inside = near.length === 1 ? near[0] : near.find(function (code) {
      return code && globeShapes[code] && d3.geoContains(globeShapes[code].full, [place.lon, place.lat]);
    });
    if (inside && globeShapes[inside]) return inside;         // inside a country
  } else if (place) {
    const point = [place.lon, place.lat];
    const inside = globeCodes.find(function (code) {
      return mightBeOnScreen(code, visibleReach()) && d3.geoContains(globeShapes[code].full, point);
    });
    if (inside) return inside;                                // inside a country
  }
  return nearestDistance <= DOT_TAP_SIZE ? nearestDot : null; // near a tiny island, or the sea
}

// ----- Touch and mouse -----

function onGlobePointerDown(event) {
  cancelAnimationFrame(globeAnimation); // touching the globe stops any flight or spin
  stopZoomGlide();
  globeCanvas.setPointerCapture(event.pointerId);
  globeCanvas.classList.add("dragging");
  globePointers[event.pointerId] = { x: event.clientX, y: event.clientY };
  if (Object.keys(globePointers).length === 1) {
    globeGesture = { startX: event.clientX, startY: event.clientY, moved: false, lastTime: performance.now(), speedLon: 0, speedLat: 0 };
  } else {
    globeGesture.moved = true; // a second finger means pinch, never a tap
  }
}

function onGlobePointerMove(event) {
  if (!globePointers[event.pointerId]) {
    // Just the mouse moving over the globe: light up the country under it.
    if (event.pointerType === "mouse") {
      const code = codeAtScreen(event.clientX, event.clientY);
      if (code !== globeHover) setHover(code);
    }
    return;
  }
  const ids = Object.keys(globePointers);
  const before = ids.map(function (id) { return globePointers[id]; });
  globePointers[event.pointerId] = { x: event.clientX, y: event.clientY };
  const after = ids.map(function (id) { return globePointers[id]; });

  if (Math.hypot(event.clientX - globeGesture.startX, event.clientY - globeGesture.startY) > TAP_DISTANCE) {
    globeGesture.moved = true;
  }
  if (!globeGesture.moved) return;
  globeMoving = true;
  if (ids.length === 1) {
    dragBy(after[0].x - before[0].x, after[0].y - before[0].y);
  } else {
    const middleBefore = midpoint(before[0], before[1]);
    const middleAfter = midpoint(after[0], after[1]);
    dragBy(middleAfter.x - middleBefore.x, middleAfter.y - middleBefore.y);
    zoomBy(distance(after[0], after[1]) / distance(before[0], before[1]));
  }
  requestGlobeDraw();
}

function onGlobePointerUp(event) {
  const wasTap = globeGesture && !globeGesture.moved && Object.keys(globePointers).length === 1;
  delete globePointers[event.pointerId];
  globeCanvas.classList.remove("dragging");
  if (wasTap && worldOnTap) {
    worldOnTap(codeAtScreen(event.clientX, event.clientY), screenToPlace(event.clientX, event.clientY));
  }
  if (Object.keys(globePointers).length === 0) {
    // Let the globe keep spinning a little after a flick, then slow to a stop.
    const recent = globeGesture && performance.now() - globeGesture.lastTime < 80;
    if (globeGesture && globeGesture.moved && recent && Math.hypot(globeGesture.speedLon, globeGesture.speedLat) > 0.05) {
      spinOn(globeGesture.speedLon, globeGesture.speedLat);
    } else {
      endMoving();
    }
  }
}

// Mouse wheel / trackpad: glide smoothly towards the new zoom instead of jumping.
function onGlobeWheel(event) {
  event.preventDefault(); // zoom the globe, don't scroll the page
  cancelAnimationFrame(globeAnimation);
  globeMoving = true;
  const from = globeZoomTarget || globeView.zoom;
  globeZoomTarget = Math.max(minZoom(), Math.min(MAX_ZOOM, from * Math.exp(-event.deltaY * 0.0015)));
  if (!globeZoomFrame) {
    let last = performance.now();
    const step = function (now) {
      // Close 1 − e^(−time/90 ms) of the remaining gap each frame: smooth at any frame rate.
      globeView.zoom += (globeZoomTarget - globeView.zoom) * (1 - Math.exp(-(now - last) / 90));
      last = now;
      drawGlobe();
      if (Math.abs(globeZoomTarget - globeView.zoom) > globeView.zoom * 0.002) {
        globeZoomFrame = requestAnimationFrame(step);
      } else {
        globeView.zoom = globeZoomTarget;
        stopZoomGlide();
        endMoving();
      }
    };
    globeZoomFrame = requestAnimationFrame(step);
  }
}

function stopZoomGlide() {
  cancelAnimationFrame(globeZoomFrame);
  globeZoomFrame = null;
  globeZoomTarget = null;
}

// Moves the view by a finger movement of (dx, dy) pixels.
function dragBy(dx, dy) {
  const degreesPerPixel = 180 / Math.PI / (baseScale() * globeView.zoom);
  const now = performance.now();
  const lonChange = -dx * degreesPerPixel;
  let latChange;
  if (globeMode === "globe") {
    latChange = dy * degreesPerPixel;
  } else {
    // On Mercator, latitudes are stretched: undo the stretch for a natural pan.
    latChange = dy * degreesPerPixel * Math.cos(globeView.lat * Math.PI / 180);
  }
  globeView.lon = globeView.lon + lonChange;
  globeView.lat = Math.max(-80, Math.min(80, globeView.lat + latChange));
  // Remember the speed, for spinning on after a flick. Averaging with the speed so far
  // smooths out uneven finger movements, so the glide afterwards doesn't jerk.
  const elapsed = Math.max(now - globeGesture.lastTime, 1);
  globeGesture.speedLon = 0.5 * globeGesture.speedLon + 0.5 * lonChange / elapsed;
  globeGesture.speedLat = 0.5 * globeGesture.speedLat + 0.5 * latChange / elapsed;
  globeGesture.lastTime = now;
}

function zoomBy(factor) {
  globeView.zoom = Math.max(minZoom(), Math.min(MAX_ZOOM, globeView.zoom * factor));
}

// Keeps spinning after a flick, slowing down smoothly.
function spinOn(speedLon, speedLat) {
  let last = performance.now();
  function step(now) {
    const elapsed = now - last;
    last = now;
    globeView.lon += speedLon * elapsed;
    globeView.lat = Math.max(-80, Math.min(80, globeView.lat + speedLat * elapsed));
    // Friction: lose a little speed every frame (the same per second at any frame rate).
    speedLon *= Math.pow(0.955, elapsed / 16);
    speedLat *= Math.pow(0.955, elapsed / 16);
    drawGlobe();
    if (Math.hypot(speedLon, speedLat) > 0.002) globeAnimation = requestAnimationFrame(step);
    else endMoving();
  }
  globeAnimation = requestAnimationFrame(step);
}

// When movement stops, draw once more with full detail.
function endMoving() {
  globeMoving = false;
  requestGlobeDraw();
  resumeHomeSpinSoon();
}

function endMovingSoon() {
  clearTimeout(globeIdleTimer);
  globeIdleTimer = setTimeout(endMoving, 150);
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// ----- Flying around -----

// Flies smoothly to a view { lon, lat, zoom }. Long flights zoom out a little in the
// middle, like a plane climbing, which makes it easier to follow where you're going.
function flyTo(target, milliseconds) {
  cancelAnimationFrame(globeAnimation);
  stopZoomGlide();
  const start = { lon: globeView.lon, lat: globeView.lat, zoom: globeView.zoom };
  const end = { lon: target.lon, lat: target.lat, zoom: Math.max(minZoom(), Math.min(MAX_ZOOM, target.zoom)) };
  const basic = globeMode === "basic";
  // The basic flat map just slides in a straight line; the globe follows the curve of the Earth.
  const between = basic
    ? function (t) { return [start.lon + (end.lon - start.lon) * t, start.lat + (end.lat - start.lat) * t]; }
    : d3.geoInterpolate([start.lon, start.lat], [end.lon, end.lat]);
  const distanceTravelled = basic
    ? Math.hypot(end.lon - start.lon, end.lat - start.lat) * Math.PI / 180
    : d3.geoDistance([start.lon, start.lat], [end.lon, end.lat]); // in radians
  const climb = Math.min(0.45, distanceTravelled / 3);
  const duration = milliseconds || 700 + 500 * Math.min(distanceTravelled, 1.5);
  const startTime = performance.now();
  globeMoving = true;
  function step(now) {
    const t = Math.min((now - startTime) / duration, 1);
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // slow, fast, slow
    const point = between(ease);
    globeView.lon = point[0];
    globeView.lat = Math.max(-80, Math.min(80, point[1]));
    globeView.zoom = start.zoom * Math.pow(end.zoom / start.zoom, ease) * (1 - climb * Math.sin(Math.PI * ease));
    globeView.zoom = Math.max(minZoom(), globeView.zoom);
    drawGlobe();
    if (t < 1) globeAnimation = requestAnimationFrame(step);
    else endMoving();
  }
  globeAnimation = requestAnimationFrame(step);
}

// The view that fits a longitude/latitude box (with a little room around it).
function viewForBox(box) {
  if (globeMode === "basic") return basicViewForBox(box);
  const centre = d3.geoCentroid({ type: "MultiPoint", coordinates: [
    [box.minLon, box.minLat], [box.maxLon, box.minLat], [box.minLon, box.maxLat], [box.maxLon, box.maxLat]
  ] });
  const lon = (box.minLon + box.maxLon) / 2;
  const lat = Math.max(-75, Math.min(75, isNaN(centre[1]) ? (box.minLat + box.maxLat) / 2 : (box.minLat + box.maxLat) / 2));
  const outline = { type: "MultiPoint", coordinates: [] };
  for (let i = 0; i <= 8; i++) {
    const lonStep = box.minLon + (box.maxLon - box.minLon) * i / 8;
    const latStep = box.minLat + (box.maxLat - box.minLat) * i / 8;
    outline.coordinates.push([lonStep, box.minLat], [lonStep, box.maxLat], [box.minLon, latStep], [box.maxLon, latStep]);
  }
  const bounds = d3.geoPath(makeProjection({ lon: lon, lat: lat, zoom: 1 })).bounds(outline);
  const width = Math.max(bounds[1][0] - bounds[0][0], 1);
  const height = Math.max(bounds[1][1] - bounds[0][1], 1);
  const zoom = Math.min(globeSize.width / width, globeSize.height / height) * 0.86;
  return { lon: lon, lat: lat, zoom: Math.max(minZoom(), Math.min(MAX_ZOOM, zoom)) };
}

function glideToRegion(region) {
  flyTo(viewForBox(REGION_BOXES[region]));
}

// Jumps straight to a region (no flight), e.g. when a game starts.
function jumpToRegion(region) {
  cancelAnimationFrame(globeAnimation);
  if (region === "all" && globeMode === "globe") {
    globeView = { lon: globeView.lon, lat: 20, zoom: 0.95 };
  } else {
    globeView = viewForBox(REGION_BOXES[region]);
  }
  endMoving();
}

// Where a game should start looking. A region game starts on its region. A whole-world
// game on a flat map on a tall phone screen starts on the last region you used, or Africa.
function startingRegion(region) {
  if (region !== "all") return region;
  if (globeMode === "flat" && globeSize.height > globeSize.width) return progress.lastRegion || "Africa";
  return "all";
}

// Flies to a whole country, filling most of the view.
function glideToCountry(code) {
  if (!globeShapes[code]) return;
  const box = mainLandBox(code);
  const pad = Math.max(box.maxLon - box.minLon, box.maxLat - box.minLat) * 0.35 + 1;
  flyTo(viewForBox({ minLon: box.minLon - pad, maxLon: box.maxLon + pad, minLat: box.minLat - pad, maxLat: box.maxLat + pad }));
}

// Flies so all the places are on screen, with some room around them.
function glideToPlaces(places) {
  const box = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity };
  places.forEach(function (place) {
    box.minLon = Math.min(box.minLon, place.lon);
    box.maxLon = Math.max(box.maxLon, place.lon);
    box.minLat = Math.min(box.minLat, place.lat);
    box.maxLat = Math.max(box.maxLat, place.lat);
  });
  const pad = Math.max(box.maxLon - box.minLon, box.maxLat - box.minLat) * 0.4 + 3;
  flyTo(viewForBox({ minLon: box.minLon - pad, maxLon: box.maxLon + pad, minLat: box.minLat - pad, maxLat: box.maxLat + pad }));
}

// Is the middle of a country on the screen (and not round the back of the globe)?
function countryOnScreen(code) {
  const shape = globeShapes[code];
  if (!shape) return false;
  const [x, y] = makeProjection()(shape.centre) || [-1, -1];
  return isFacingUs(shape.centre) && x > 20 && y > 20 && x < globeSize.width - 20 && y < globeSize.height - 20;
}

// If a country is off screen or round the back, fly to its whole region (not right up close:
// used when many countries are being filled in, so you keep seeing the bigger picture).
function showRegionOf(code, region) {
  if (globeShapes[code] && !countryOnScreen(code)) glideToRegion(region);
}

// If a country is off screen, round the back, or too small to see, fly to it
// (with some of its surroundings). Otherwise leave the view where it is.
function showCountry(code) {
  const shape = globeShapes[code];
  if (!shape) return;
  const bigEnough = shape.width * baseScale() * globeView.zoom * Math.PI / 180 >= 10;
  if (countryOnScreen(code) && bigEnough) return;
  const box = mainLandBox(code);
  const pad = Math.max(box.maxLon - box.minLon, box.maxLat - box.minLat) * 1.5 + 8;
  flyTo(viewForBox({ minLon: box.minLon - pad, maxLon: box.maxLon + pad, minLat: box.minLat - pad, maxLat: box.maxLat + pad }));
}

// ----- Colouring, labels, pins and lines (used by the games) -----

// kind: "is-right" (glows), "is-wrong", "is-focus" (the country being asked about), "is-other"
function markCountry(code, kind) {
  globeMarks[code] = kind;
  if (kind === "is-right") {
    globeGlowUntil = performance.now() + 1400;
    globeGlowCode = code; // only the newest right answer glows
  }
  syncEarthHighlights();
  requestGlobeDraw();
}

function labelCountry(code, text) {
  if (!globeShapes[code]) return;
  labelAt(globeShapes[code].centre[0], globeShapes[code].centre[1], text);
}

function labelAt(lon, lat, text) {
  globeLabels.push({ lon: lon, lat: lat, text: text });
  requestGlobeDraw();
}

// Removes the game's names from the globe (colours, pins and lines stay).
function clearGlobeLabels() {
  globeLabels = [];
  requestGlobeDraw();
}

// How strong country borders are drawn: 1 = normal, 0.5 = faint, 0 = none (only the
// coloured countries keep their outline). Games that change it set it back to 1 when done.
function setGlobeBorderStrength(strength) {
  globeBorderStrength = strength;
  setEarthBorderStrength(strength);
  requestGlobeDraw();
}

// A pin at a place. kind: "is-right", "is-close" or "is-wrong".
function addPin(lon, lat, kind) {
  globePins.push({ lon: lon, lat: lat, kind: kind });
  requestGlobeDraw();
}

// A dashed line (a great-circle arc on the globe) between two places.
function addLine(from, to) {
  globeLines.push({ from: from, to: to });
  requestGlobeDraw();
}

// A dashed gold circle (used for hints): radius in degrees.
function addCircle(lon, lat, radius) {
  globeCircles.push({ lon: lon, lat: lat, radius: radius });
  requestGlobeDraw();
}

// The longitude/latitude box around every place in a subregion (like "Western Asia").
function subregionBox(subregion) {
  const box = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity };
  allPlaces().forEach(function (place) {
    if (place.subregion !== subregion || !globeShapes[place.code]) return;
    const b = mainLandBox(place.code);
    box.minLon = Math.min(box.minLon, b.minLon);
    box.maxLon = Math.max(box.maxLon, b.maxLon);
    box.minLat = Math.min(box.minLat, b.minLat);
    box.maxLat = Math.max(box.maxLat, b.maxLat);
  });
  return box;
}

// On Easy, names are shown on the globe, but never the one being asked about.
function hideLabelFor(code) {
  globeHiddenLabel = code;
}

// Removes all colours, labels, pins and lines, ready for the next question.
function clearWorldMarks() {
  globeMarks = {};
  globePins = [];
  globeLines = [];
  globeLabels = [];
  globeCircles = [];
  globeHiddenLabel = null;
  syncEarthHighlights();
  requestGlobeDraw();
}

// A short shake of the globe when an answer is wrong.
function shakeGlobe() {
  const stage = document.getElementById("globe-stage");
  stage.classList.remove("shake");
  void stage.offsetWidth; // restart the animation
  stage.classList.add("shake");
}

// ===== The safety net: a basic flat map that needs no globe library =====
// If the 3D globe can't start or draw on a device (the globe library didn't load, or the
// browser can't handle it), the app switches to this simple flat map. Every game keeps
// working: taps, pins, labels, dragging and zooming. Nothing shows an error; we only
// leave a note for developers in the browser console.

function useBasicMap(reason) {
  if (globeMode === "basic") return;
  console.warn("Globe & Mind: the 3D globe couldn't start (" + reason + "), so a flat map is shown instead.");
  globeMode = "basic";
  showEarth(false);
  finishLoading();
  globeView.zoom = Math.max(globeView.zoom, 1);
  // The basic map only needs each country's middle and size (no globe library needed).
  globeCodes = [];
  Object.keys(MAP_SHAPES).forEach(function (code) {
    if (code === "ATA") return;
    const box = mainLandBox(code);
    globeShapes[code] = {
      centre: [(box.minLon + box.maxLon) / 2, (box.minLat + box.maxLat) / 2],
      width: Math.max(box.maxLon - box.minLon, box.maxLat - box.minLat)
    };
    globeCodes.push(code);
  });
  const modeButton = document.getElementById("globe-mode");
  if (modeButton) modeButton.hidden = true;
}

// Mercator's stretched latitude, in radians (the same flat map style as "Flat map").
function basicStretch(lat) {
  const limited = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
  return Math.log(Math.tan(Math.PI / 4 + limited / 2));
}

// A stand-in for d3's projection: turns [lon, lat] into [x, y] on screen, and back (invert).
function basicProjection(view) {
  const scale = baseScale() * view.zoom; // pixels per radian
  const middleX = globeSize.width / 2;
  const middleY = globeSize.height / 2;
  const project = function (point) {
    const lon = point[0] + 360 * Math.round((view.lon - point[0]) / 360); // the copy nearest the view
    return [middleX + (lon - view.lon) * Math.PI / 180 * scale,
            middleY - (basicStretch(point[1]) - basicStretch(view.lat)) * scale];
  };
  project.invert = function (xy) {
    const lon = view.lon + (xy[0] - middleX) / scale * 180 / Math.PI;
    const stretched = basicStretch(view.lat) - (xy[1] - middleY) / scale;
    return [lon, (2 * Math.atan(Math.exp(stretched)) - Math.PI / 2) * 180 / Math.PI];
  };
  project.translate = function () { return [middleX, middleY]; };
  return project;
}

function basicViewForBox(box) {
  const lat = Math.max(-75, Math.min(75, (box.minLat + box.maxLat) / 2));
  const width = (box.maxLon - box.minLon) * Math.PI / 180 * baseScale();
  const height = Math.abs(basicStretch(box.maxLat) - basicStretch(box.minLat)) * baseScale();
  const zoom = Math.min(globeSize.width / Math.max(width, 1), globeSize.height / Math.max(height, 1)) * 0.86;
  return { lon: (box.minLon + box.maxLon) / 2, lat: lat, zoom: Math.max(1, Math.min(MAX_ZOOM, zoom)) };
}

// Is a longitude/latitude inside a country? (Counts ring crossings; holes work too.)
function pointInCountry(lon, lat, code) {
  let inside = false;
  MAP_SHAPES[code].forEach(function (ring) {
    [lon, lon + 360, lon - 360].forEach(function (testLon) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const xi = ring[i], yi = ring[i + 1], xj = ring[j], yj = ring[j + 1];
        if ((yi > lat) !== (yj > lat) && testLon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
      }
    });
  });
  return inside;
}

function drawBasicMap() {
  const ctx = globeContext;
  const c = globeColours;
  const projection = basicProjection(globeView);
  ctx.setTransform(globeSize.ratio, 0, 0, globeSize.ratio, 0, 0);
  ctx.fillStyle = c["--map-sea"];
  ctx.fillRect(0, 0, globeSize.width, globeSize.height);

  // Each country, coloured by what the game has marked it as.
  const drawCountryShape = function (code, fill) {
    ctx.beginPath();
    MAP_SHAPES[code].forEach(function (ring) {
      for (let i = 0; i < ring.length; i += 2) {
        // Keep a whole ring on the same copy of the world, so it doesn't stretch across.
        const [x, y] = projection([ring[i] + 360 * Math.round((ring[0] - ring[i]) / 360), ring[i + 1]]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    });
    ctx.fillStyle = fill;
    ctx.fill("evenodd");
    ctx.strokeStyle = c["--map-border"];
    ctx.lineWidth = 0.6;
    ctx.globalAlpha = globeBorderStrength;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  globeCodes.forEach(function (code) {
    const fill = globeMarks[code] ? markColour(globeMarks[code]) : code === globeHover ? c["--gold"] : c["--map-land"];
    drawCountryShape(code, fill);
  });

  tinyCodes().forEach(function (code) {
    const [x, y] = projection(globeShapes[code].centre);
    ctx.beginPath();
    ctx.arc(x, y, DOT_SIZE, 0, 2 * Math.PI);
    ctx.fillStyle = globeMarks[code] ? markColour(globeMarks[code]) : c["--map-land"];
    ctx.fill();
    ctx.strokeStyle = c["--gold"];
    ctx.stroke();
  });
  const scale = baseScale() * globeView.zoom;
  globeCircles.forEach(function (circle) {
    const [x, y] = projection([circle.lon, circle.lat]);
    ctx.beginPath();
    ctx.arc(x, y, circle.radius * Math.PI / 180 * scale, 0, 2 * Math.PI);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = c["--gold"];
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
  });
  globeLines.forEach(function (line) {
    const [x1, y1] = projection([line.from.lon, line.from.lat]);
    const [x2, y2] = projection([line.to.lon, line.to.lat]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  });
  globePins.forEach(function (pin) {
    const [x, y] = projection([pin.lon, pin.lat]);
    ctx.beginPath();
    ctx.arc(x, y, PIN_SIZE, 0, 2 * Math.PI);
    ctx.fillStyle = markColour(pin.kind);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  drawGlobeLabels(projection, scale);
}

// ===== The map screen, shared by Map click and Cities =====
// A game calls openMapScreen() to set it up, then the small helpers below.

let mapNextHandler = null;   // what the Next button does (set by the game)
let mapGiveUpHandler = null; // what "Give up" does (set by the game)
let mapFormHandler = null;   // what typing a name and pressing Add does (set by the game)

// options: { back, howto, onTap, onNext, onGiveUp, onAnswer }
// Parts of the screen a game doesn't use (typing box, Give up, progress bar) stay hidden.
function openMapScreen(options) {
  document.getElementById("map-back").href = options.back;
  document.getElementById("map-howto").textContent = options.howto;
  mapNextHandler = options.onNext;
  mapGiveUpHandler = options.onGiveUp || null;
  mapFormHandler = options.onAnswer || null;
  document.getElementById("map-form").hidden = !options.onAnswer;
  document.getElementById("map-progress").hidden = true;

  location.hash = "globe-map-play";
  showScreen();
  placeGlobe("map-globe-slot");
  worldOnTap = options.onTap;
}

// Resets the screen for a new question.
function newMapQuestion(status, prompt) {
  clearWorldMarks();
  document.getElementById("map-status").textContent = status;
  document.getElementById("map-prompt").textContent = prompt;
  document.getElementById("map-feedback").innerHTML = "";
  document.getElementById("map-chips").innerHTML = "";
  document.getElementById("map-next").hidden = true;
  document.getElementById("map-giveup").hidden = !mapGiveUpHandler;
  document.getElementById("map-answer").disabled = false;
  document.getElementById("map-add").disabled = false;
}

// Shows "12 / 46" and fills the bar that far.
function setMapProgress(done, total) {
  document.getElementById("map-progress").hidden = false;
  document.getElementById("map-progress-fill").style.width = (100 * done / total) + "%";
  document.getElementById("map-progress-text").textContent = done + " / " + total;
}

// A message above the map. kind: "right", "wrong", "close" or "" (neutral).
function sayOnMap(message, kind) {
  const feedback = document.getElementById("map-feedback");
  feedback.className = "feedback " + kind;
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = message;
}

function showMapNext(text) {
  const next = document.getElementById("map-next");
  next.textContent = text;
  next.hidden = false;
  next.focus({ preventScroll: true }); // so Enter/Space work straight away, without scrolling the page
  document.getElementById("map-giveup").hidden = true;
  document.getElementById("map-answer").disabled = true;
  document.getElementById("map-add").disabled = true;
}

function addMapChip(text, kind) {
  const chip = document.createElement("li");
  chip.textContent = text;
  if (kind) chip.className = kind;
  document.getElementById("map-chips").appendChild(chip);
}

document.getElementById("map-next").addEventListener("click", function () {
  if (mapNextHandler) mapNextHandler();
});
document.getElementById("map-giveup").addEventListener("click", function () {
  if (mapGiveUpHandler) mapGiveUpHandler();
});
document.getElementById("map-form").addEventListener("submit", function (event) {
  event.preventDefault(); // stop the form from reloading the page
  const input = document.getElementById("map-answer");
  const text = input.value;
  input.value = "";
  input.focus(); // keep the keyboard open for the next name
  if (text.trim() !== "" && mapFormHandler) mapFormHandler(text);
});

// ===== The home screen: the Earth turning slowly by itself =====
// Spins while you're on the home screen (unless switched off in Settings, or the device
// asks for less motion). Touching it stops the spin; it starts again a few seconds after.

const HOME_SPIN_SPEED = 0.004;  // degrees per millisecond (about 4° a second)
let homeSpinTimer = null;

function onHomeScreen() {
  return (location.hash.slice(1) || "home") === "home";
}

function homeSpinWanted() {
  return onHomeScreen() && progress.settings.homeSpin !== false &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Called when the screen changes: on Home, show a clean Earth; elsewhere, stop spinning.
function updateHomeGlobe() {
  clearTimeout(homeSpinTimer);
  if (!onHomeScreen()) return;
  cancelAnimationFrame(globeAnimation);
  worldOnTap = null;              // tapping the home globe doesn't answer anything
  clearWorldMarks();
  placeGlobe("home-globe-slot");
  globeView = { lon: globeView.lon, lat: 18, zoom: 0.95 };
  requestGlobeDraw();
  if (homeSpinWanted()) startHomeSpin();
}

function startHomeSpin() {
  let last = performance.now();
  function step(now) {
    if (!homeSpinWanted()) return;
    globeView.lon += HOME_SPIN_SPEED * Math.min(now - last, 50); // (a long pause = a small step, not a jump)
    last = now;
    drawGlobe();
    globeAnimation = requestAnimationFrame(step);
  }
  cancelAnimationFrame(globeAnimation);
  globeAnimation = requestAnimationFrame(step);
}

// After you let go of the home globe, start spinning again 3 seconds later.
function resumeHomeSpinSoon() {
  clearTimeout(homeSpinTimer);
  if (!homeSpinWanted()) return;
  homeSpinTimer = setTimeout(function () {
    if (homeSpinWanted() && Object.keys(globePointers).length === 0) startHomeSpin();
  }, 3000);
}

setUpGlobe();
window.addEventListener("hashchange", updateHomeGlobe);
updateHomeGlobe();
