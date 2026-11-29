// ===== The interactive world map (used by Map click) =====
// The whole world is drawn ONCE. After that we only move the SVG's "camera"
// (its viewBox), which is fast, so panning and zooming stay smooth on phones:
//   drag = move around · pinch, mouse wheel or + − = zoom · region buttons = glide there
// Tiny countries get a dot with a big invisible tap area, so they're easy to tap.

const WORLD_VIEW = { mercator: true, minLon: -180, maxLon: 190, minLat: -58, maxLat: 84 };

// The areas the region buttons glide to, as longitude/latitude boxes.
const REGION_BOXES = {
  all:      { minLon: -170, maxLon: 190, minLat: -56, maxLat: 78 },
  Africa:   { minLon: -20,  maxLon: 55,  minLat: -36, maxLat: 38 },
  Americas: { minLon: -170, maxLon: -30, minLat: -56, maxLat: 72 },
  Asia:     { minLon: 25,   maxLon: 150, minLat: -11, maxLat: 56 },
  Europe:   { minLon: -25,  maxLon: 45,  minLat: 34,  maxLat: 71 },
  Oceania:  { minLon: 110,  maxLon: 190, minLat: -48, maxLat: 10 }
};

const TAP_DISTANCE = 8;  // a finger that moves less than this many pixels is a tap, not a drag
const DOT_SIZE = 5;      // tiny countries' dots, in screen pixels
const DOT_TAP_SIZE = 16; // their invisible tap area, in screen pixels
const LABEL_SIZE = 13;   // label text size, in screen pixels
const PIN_SIZE = 6;      // city pins, in screen pixels

let worldCamera = { cx: 5, cy: -30, w: 370 }; // centre and width of what's shown, in map units
let worldDrawn = false;
let worldDots = [];         // { code, width, dot, hit } for each tiny country
let worldAnimation = null;  // the glide in progress, if any
let worldPointers = {};     // the fingers (or mouse) pressing on the map right now
let worldGesture = null;    // { startX, startY, moved } for the current touch
let worldOnTap = null;      // the game sets this: worldOnTap(code) is called on a tap

// Draws the world the first time it's needed, and connects the touch controls.
function drawWorldMap() {
  if (worldDrawn) return;
  worldDrawn = true;
  const svg = document.getElementById("world-map");

  Object.keys(MAP_SHAPES).forEach(function (code) {
    if (code !== "ATA") drawCountry(svg, code, WORLD_VIEW, "land"); // no Antarctica
  });

  // A dot for each game country that's too small to tap at world size.
  COUNTRIES.forEach(function (country) {
    const rings = MAP_SHAPES[country.code];
    if (!rings) return;
    const biggest = rings.reduce(function (a, b) { return ringArea(a) > ringArea(b) ? a : b; });
    if (ringArea(biggest) > 1.5) return; // big enough to tap without help
    const box = mainLandBox(country.code);
    const centre = projectPoint((box.minLon + box.maxLon) / 2, (box.minLat + box.maxLat) / 2, WORLD_VIEW);
    const hit = svgElement("circle", { cx: centre.x, cy: centre.y, class: "map-hit", "data-code": country.code });
    const dot = svgElement("circle", { cx: centre.x, cy: centre.y, class: "map-dot", "data-code": country.code,
                                       "vector-effect": "non-scaling-stroke" });
    svg.appendChild(dot);
    svg.appendChild(hit); // on top, so it catches the tap
    worldDots.push({ code: country.code, width: box.maxLon - box.minLon, dot: dot, hit: hit });
  });

  svg.addEventListener("pointerdown", onWorldPointerDown);
  svg.addEventListener("pointermove", onWorldPointerMove);
  svg.addEventListener("pointerup", onWorldPointerUp);
  svg.addEventListener("pointercancel", function (event) { delete worldPointers[event.pointerId]; });
  svg.addEventListener("wheel", onWorldWheel, { passive: false });
  window.addEventListener("resize", applyCamera);
}

// Moves the SVG's viewBox to match worldCamera, and resizes dots and labels so
// they stay the same size on screen however far you zoom.
function applyCamera() {
  const svg = document.getElementById("world-map");
  const rect = svg.getBoundingClientRect();
  if (rect.width === 0) return; // the map isn't on screen

  // Don't zoom out past the whole world or in past ~2 degrees, and don't drift off the edge.
  const top = projectPoint(0, WORLD_VIEW.maxLat, WORLD_VIEW).y;
  const bottom = projectPoint(0, WORLD_VIEW.minLat, WORLD_VIEW).y;
  worldCamera.w = Math.min(Math.max(worldCamera.w, 2), 380);
  worldCamera.cx = Math.min(Math.max(worldCamera.cx, WORLD_VIEW.minLon), WORLD_VIEW.maxLon);
  worldCamera.cy = Math.min(Math.max(worldCamera.cy, top), bottom);

  const height = worldCamera.w * rect.height / rect.width;
  svg.setAttribute("viewBox", [
    worldCamera.cx - worldCamera.w / 2, worldCamera.cy - height / 2, worldCamera.w, height
  ].join(" "));

  const unitsPerPixel = worldCamera.w / rect.width;
  worldDots.forEach(function (item) {
    // Once the country is big enough on screen (24px+), it doesn't need its dot.
    const needed = item.width / unitsPerPixel < 24;
    item.dot.setAttribute("r", needed ? DOT_SIZE * unitsPerPixel : 0);
    item.hit.setAttribute("r", needed ? DOT_TAP_SIZE * unitsPerPixel : 0);
  });
  svg.querySelectorAll(".map-pin").forEach(function (pin) {
    pin.setAttribute("r", PIN_SIZE * unitsPerPixel);
  });
  svg.querySelectorAll(".map-label").forEach(function (label) {
    label.setAttribute("font-size", LABEL_SIZE * unitsPerPixel);
    label.setAttribute("stroke-width", LABEL_SIZE * unitsPerPixel / 5);
  });
}

// ----- Touch and mouse -----

function onWorldPointerDown(event) {
  cancelAnimationFrame(worldAnimation); // touching the map stops any glide
  event.currentTarget.setPointerCapture(event.pointerId); // keep getting moves even off the map
  event.currentTarget.classList.add("dragging");
  worldPointers[event.pointerId] = { x: event.clientX, y: event.clientY };
  if (Object.keys(worldPointers).length === 1) {
    worldGesture = { startX: event.clientX, startY: event.clientY, moved: false };
  } else {
    worldGesture.moved = true; // a second finger means pinch, never a tap
  }
}

function onWorldPointerMove(event) {
  if (!worldPointers[event.pointerId]) return; // not pressing, just hovering
  const ids = Object.keys(worldPointers);
  const before = ids.map(function (id) { return worldPointers[id]; });
  worldPointers[event.pointerId] = { x: event.clientX, y: event.clientY };
  const after = ids.map(function (id) { return worldPointers[id]; });

  if (Math.hypot(event.clientX - worldGesture.startX, event.clientY - worldGesture.startY) > TAP_DISTANCE) {
    worldGesture.moved = true;
  }
  if (ids.length === 1) {
    panAndZoom(before[0], after[0], 1); // one finger: drag
  } else {
    // Two fingers: move with their midpoint, zoom by how much their distance changed.
    panAndZoom(midpoint(before[0], before[1]), midpoint(after[0], after[1]),
               distance(before[0], before[1]) / distance(after[0], after[1]));
  }
}

function onWorldPointerUp(event) {
  const wasTap = worldGesture && !worldGesture.moved && Object.keys(worldPointers).length === 1;
  delete worldPointers[event.pointerId];
  event.currentTarget.classList.remove("dragging");
  if (wasTap && worldOnTap) {
    // Find what's under the finger: a country shape or dot has a data-code.
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const shape = element && element.closest("[data-code]");
    worldOnTap(shape ? shape.getAttribute("data-code") : null, screenToPlace(event.clientX, event.clientY));
  }
}

function onWorldWheel(event) {
  event.preventDefault(); // zoom the map, don't scroll the page
  cancelAnimationFrame(worldAnimation);
  const point = { x: event.clientX, y: event.clientY };
  panAndZoom(point, point, Math.exp(event.deltaY * 0.0015));
}

// Which longitude/latitude is under a point on the screen?
function screenToPlace(screenX, screenY) {
  const rect = document.getElementById("world-map").getBoundingClientRect();
  const unitsPerPixel = worldCamera.w / rect.width;
  const x = worldCamera.cx + (screenX - rect.left - rect.width / 2) * unitsPerPixel;
  const y = worldCamera.cy + (screenY - rect.top - rect.height / 2) * unitsPerPixel;
  // Undo Mercator's stretch to get the latitude back (the reverse of mercatorY in map.js).
  const lat = (360 / Math.PI) * Math.atan(Math.exp(-y * Math.PI / 180)) - 90;
  return { lon: x, lat: lat };
}

// Moves the map so the spot under screen point "from" ends up under "to",
// and zooms by "scale" (bigger than 1 = zoom out).
function panAndZoom(from, to, scale) {
  const rect = document.getElementById("world-map").getBoundingClientRect();
  const before = worldCamera.w / rect.width; // map units per screen pixel
  const mapX = worldCamera.cx + (from.x - rect.left - rect.width / 2) * before;
  const mapY = worldCamera.cy + (from.y - rect.top - rect.height / 2) * before;
  worldCamera.w = Math.min(Math.max(worldCamera.w * scale, 2), 380);
  const after = worldCamera.w / rect.width;
  worldCamera.cx = mapX - (to.x - rect.left - rect.width / 2) * after;
  worldCamera.cy = mapY - (to.y - rect.top - rect.height / 2) * after;
  applyCamera();
}

// ----- Gliding -----

// The camera that fits a longitude/latitude box on screen, with a little margin.
function cameraForBox(box) {
  const rect = document.getElementById("world-map").getBoundingClientRect();
  const corner1 = projectPoint(box.minLon, box.maxLat, WORLD_VIEW);
  const corner2 = projectPoint(box.maxLon, box.minLat, WORLD_VIEW);
  const width = corner2.x - corner1.x;
  const height = corner2.y - corner1.y;
  return {
    cx: (corner1.x + corner2.x) / 2,
    cy: (corner1.y + corner2.y) / 2,
    w: Math.max(width, height * rect.width / rect.height) * 1.05
  };
}

// Glides smoothly to a camera position over about half a second.
function glideTo(target) {
  cancelAnimationFrame(worldAnimation);
  const start = { cx: worldCamera.cx, cy: worldCamera.cy, w: worldCamera.w };
  const startTime = performance.now();
  function step(now) {
    const t = Math.min((now - startTime) / 500, 1);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // slow, fast, slow
    worldCamera.cx = start.cx + (target.cx - start.cx) * ease;
    worldCamera.cy = start.cy + (target.cy - start.cy) * ease;
    // Zoom by the same percentage each frame, which looks smooth.
    worldCamera.w = start.w * Math.pow(target.w / start.w, ease);
    applyCamera();
    if (t < 1) worldAnimation = requestAnimationFrame(step);
  }
  worldAnimation = requestAnimationFrame(step);
}

function glideToRegion(region) {
  glideTo(cameraForBox(REGION_BOXES[region]));
}

// Where a game should start looking. A region game starts on its region. A whole-world
// game starts on the whole world on a wide screen, but on a tall phone screen (where the
// world looks tiny) it starts on the last region you used, or Africa, whose tall shape
// fills a tall screen.
function startingRegion(region) {
  if (region !== "all") return region;
  const rect = document.getElementById("world-map").getBoundingClientRect();
  if (rect.height > rect.width) return progress.lastRegion || "Africa";
  return "all";
}

// Jumps straight to a region (no glide), e.g. when a game starts.
function jumpToRegion(region) {
  cancelAnimationFrame(worldAnimation);
  worldCamera = cameraForBox(REGION_BOXES[region]);
  applyCamera();
}

// If a country is off screen or too small to see, glide so it's shown with some
// of its surroundings. Otherwise leave the map where it is.
function showCountry(code) {
  const box = mainLandBox(code);
  const svg = document.getElementById("world-map");
  const rect = svg.getBoundingClientRect();
  const view = svg.viewBox.baseVal;
  const corner1 = projectPoint(box.minLon, box.maxLat, WORLD_VIEW);
  const corner2 = projectPoint(box.maxLon, box.minLat, WORLD_VIEW);
  const inView = corner1.x >= view.x && corner2.x <= view.x + view.width &&
                 corner1.y >= view.y && corner2.y <= view.y + view.height;
  const bigEnough = (corner2.x - corner1.x) / (view.width / rect.width) >= 12;
  if (inView && bigEnough) return;

  const target = cameraForBox(box);
  target.w = Math.max(target.w * 4, 25); // zoom out enough to show the surroundings
  glideTo(target);
}

// ----- Colouring and labelling countries -----

function markCountry(code, className) {
  document.querySelectorAll('#world-map .shape[data-code="' + code + '"], #world-map .map-dot[data-code="' + code + '"]')
    .forEach(function (element) { element.classList.add(className); });
}

function labelCountry(code, text) {
  const box = mainLandBox(code);
  labelAt((box.minLon + box.maxLon) / 2, (box.minLat + box.maxLat) / 2, text);
}

// A pin (a dot that stays the same size on screen) at a place. kind: "is-right", "is-close" or "is-wrong".
function addPin(lon, lat, kind) {
  const spot = projectPoint(lon, lat, WORLD_VIEW);
  document.getElementById("world-map").appendChild(svgElement("circle", {
    cx: spot.x, cy: spot.y, class: "map-pin " + kind, "vector-effect": "non-scaling-stroke"
  }));
  applyCamera(); // sets the pin's size
}

// A dashed line between two places (draw it before the pins, so it goes under them).
function addLine(from, to) {
  const a = projectPoint(from.lon, from.lat, WORLD_VIEW);
  const b = projectPoint(to.lon, to.lat, WORLD_VIEW);
  document.getElementById("world-map").appendChild(svgElement("line", {
    x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "map-line", "vector-effect": "non-scaling-stroke"
  }));
}

// Glides so all the places are on screen, with some room around them.
function glideToPlaces(places) {
  const box = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity };
  places.forEach(function (place) {
    box.minLon = Math.min(box.minLon, place.lon);
    box.maxLon = Math.max(box.maxLon, place.lon);
    box.minLat = Math.min(box.minLat, place.lat);
    box.maxLat = Math.max(box.maxLat, place.lat);
  });
  const target = cameraForBox(box);
  target.w = Math.max(target.w * 1.6, 8);
  glideTo(target);
}

// Glides to a whole country, filling most of the map.
function glideToCountry(code) {
  const target = cameraForBox(mainLandBox(code));
  target.w = Math.max(target.w * 1.4, 6);
  glideTo(target);
}

// A text label just above a place.
function labelAt(lon, lat, text) {
  const svg = document.getElementById("world-map");
  const spot = projectPoint(lon, lat, WORLD_VIEW);
  // dy="-0.8em" lifts the label just above the country, so it doesn't hide it.
  const label = svgElement("text", { x: spot.x, y: spot.y, dy: "-0.8em", class: "map-label", "text-anchor": "middle" });
  label.textContent = text;
  svg.appendChild(label);
  applyCamera(); // sets the label's size
}

// Removes all colours and labels, ready for the next question.
function clearWorldMarks() {
  const svg = document.getElementById("world-map");
  svg.querySelectorAll(".is-right, .is-wrong, .is-focus").forEach(function (element) {
    element.classList.remove("is-right", "is-wrong", "is-focus");
  });
  svg.querySelectorAll(".map-label, .map-pin, .map-line").forEach(function (mark) { mark.remove(); });
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// ----- Buttons around the map -----
document.getElementById("zoom-in").addEventListener("click", function () {
  glideTo({ cx: worldCamera.cx, cy: worldCamera.cy, w: worldCamera.w / 2 });
});
document.getElementById("zoom-out").addEventListener("click", function () {
  glideTo({ cx: worldCamera.cx, cy: worldCamera.cy, w: worldCamera.w * 2 });
});
document.querySelectorAll(".map-regions button").forEach(function (button) {
  button.addEventListener("click", function () {
    glideToRegion(button.dataset.region);
    rememberRegion(button.dataset.region); // so the next game can start here
  });
});

// ===== The map screen, shared by Map click and Cities =====
// A game calls openMapScreen() to set it up, then the small helpers below.

let mapNextHandler = null;  // what the Next button does (set by the game)
let mapGiveUpHandler = null; // what "Give up" does (set by the game)
let mapFormHandler = null;  // what typing a name and pressing Add does (set by the game)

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
  showScreen();         // the map has to be on screen before it can be sized
  drawWorldMap();       // only draws the first time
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

// A message above the map. kind: "right", "wrong" or "" (neutral).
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
