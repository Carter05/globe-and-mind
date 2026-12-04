// ===== Globe > Map click =====
// "Tap Peru": find each country on the world map (the map itself is in worldmap.js).
// Two modes:
//   "quick" – 10 random countries
//   "learn" – every country in the region once, in random order, with a progress bar
// Every tap scores 0–100 by distance (settings in MAP_SCORE, js/difficulty.js):
//   inside the country = 100; otherwise round(100 × e^(−km ÷ 2000)), where km is the
//   distance over the Earth's curve to the NEAREST point of the country's border.
// Right answer → green, and the next country comes up on its own.
// Wrong answer → a line from your tap to the country, the score, km and a label, then "Next".
// At the end: total out of 100 × countries, the average, and "Retry missed".

const MAPCLICK_ROUNDS = 10;
const MAPCLICK_PAUSE = 900; // milliseconds to enjoy a right answer before moving on

let mapclickRounds = [];      // the countries to find, in order
let mapclickIndex = 0;        // which round we're on (0 = the first)
let mapclickScore = 0;        // total points (each tap 0–100)
let mapclickMissed = [];      // countries answered wrongly
let mapclickTapPoints = {};   // points for each missed country, e.g. { BGR: 6 }
let mapclickAnswered = false; // true once this round's guess is made
let mapclickShowBar = false;  // show the progress bar (learn mode and retries)

// Start from the setup screen's choices.
function startMapClick() {
  const mode = document.getElementById("mapclick-mode").value;
  const region = document.getElementById("mapclick-region").value;
  const pool = shuffle(geoPool(region).filter(function (country) {
    return MAP_SHAPES[country.code]; // every country except Tuvalu has a shape
  }));
  playMapClick(mode === "learn" ? pool : pool.slice(0, MAPCLICK_ROUNDS), mode === "learn");
  jumpToRegion(startingRegion(region));
}

// "Retry missed": play just the countries you got wrong, in a new random order.
function retryMapClick() {
  playMapClick(shuffle(mapclickMissed), true);
}

function playMapClick(countries, showBar) {
  mapclickRounds = countries;
  mapclickIndex = 0;
  mapclickScore = 0;
  mapclickMissed = [];
  mapclickTapPoints = {};
  mapclickShowBar = showBar;
  openMapScreen({
    back: "#globe-map",
    howto: "Tap the country. Drag to move, pinch or scroll to zoom.",
    onTap: handleMapTap,
    onNext: nextMapClick
  });
  startRound("map-hud");
  showMapClickRound();
}

function showMapClickRound() {
  const country = mapclickRounds[mapclickIndex];
  mapclickAnswered = false;
  newMapQuestion("Score " + mapclickScore + " of " + mapclickIndex * 100, "Tap " + country.name);
  hideLabelFor(country.code); // Easy writes names on the globe, but not this one!
  hideFactCard("map-factcard");
  startQuestion({
    timer: geoSettings().timer,
    onTimeout: revealMapClickAnswer,
    hints: geoSettings().hints,
    onHint: mapClickHint
  });
  if (mapclickShowBar) {
    setMapProgress(mapclickIndex, mapclickRounds.length);
  } else {
    document.getElementById("map-status").textContent =
      "Country " + (mapclickIndex + 1) + " of " + mapclickRounds.length + " · Score " + mapclickScore + " / " + mapclickIndex * 100;
  }
}

// ----- Scoring a tap by distance -----

// How far (km) a place is from the nearest point of a country's border. The border is a
// list of corner points; long straight edges get extra points every half degree (~50 km),
// so the nearest point is never far off. Returns { km, point } (point = that nearest spot).
function distanceToCountry(place, code) {
  let best = { km: Infinity, point: null };
  MAP_SHAPES[code].forEach(function (ring) {
    for (let i = 0; i + 3 < ring.length; i += 2) {
      const lon1 = ring[i], lat1 = ring[i + 1], lon2 = ring[i + 2], lat2 = ring[i + 3];
      const steps = Math.max(1, Math.ceil(Math.hypot(lon2 - lon1, lat2 - lat1) / 0.5));
      for (let step = 0; step < steps; step++) {
        const spot = { lon: lon1 + (lon2 - lon1) * step / steps, lat: lat1 + (lat2 - lat1) * step / steps };
        const km = distanceKm(place, spot);
        if (km < best.km) best = { km: km, point: spot };
      }
    }
  });
  return best;
}

// 0 km → 100 points, 2000 km → 37, and so on (see MAP_SCORE).
function scoreForDistance(km) {
  return Math.round(100 * Math.exp(-km / MAP_SCORE.scaleKm));
}

// A quick word for how good a tap was.
function tapLabel(km, tappedCode, country) {
  if (km === 0) return "Perfect!";
  if (km < MAP_SCORE.veryCloseKm) return "Very close";
  const tapped = tappedCode && countryByCode(tappedCode);
  if (tapped ? tapped.region === country.region : km < MAP_SCORE.regionKm) return "Same region";
  return "Far off";
}

// Called by globe.js with the tapped country's code (or null for the sea) and the tapped place.
function handleMapTap(code, place) {
  if (mapclickAnswered) return; // already answered: wait for the next country
  if (!code && !place) return;  // tapped off the edge of the globe
  const country = mapclickRounds[mapclickIndex];
  mapclickAnswered = true;
  const right = code === country.code;
  recordAnswer("country", country.code, right);
  scoreAnswer(right);

  if (right) {
    mapclickScore = mapclickScore + 100;
    markCountry(code, "is-right");
    sayOnMap("✓ Perfect! That's " + country.name + ". 100 / 100", "right");
    if (showFactCard("map-factcard", country)) {
      showMapNext(mapclickIndex === mapclickRounds.length - 1 ? "Results →" : "Next →"); // time to read the card
    } else {
      setTimeout(nextMapClick, MAPCLICK_PAUSE); // no card: keep the game flowing
    }
    return;
  }

  // Missed: measure from the tap (or a tiny island's dot) to the nearest point of the country.
  const from = place || { lon: globeShapes[code].centre[0], lat: globeShapes[code].centre[1] };
  const nearest = distanceToCountry(from, country.code);
  const points = scoreForDistance(nearest.km);
  const label = tapLabel(nearest.km, code, country);
  mapclickScore = mapclickScore + points;
  mapclickMissed.push(country);
  mapclickTapPoints[country.code] = points;

  addLine(from, nearest.point);
  addPin(from.lon, from.lat, label === "Very close" ? "is-close" : "is-wrong");
  const tapped = code && countryByCode(code);
  if (code) markCountry(code, "is-wrong");
  if (tapped) labelCountry(code, tapped.name);
  markCountry(country.code, "is-right");
  labelCountry(country.code, country.name);
  glideToPlaces([from, nearest.point]);
  if (label === "Far off") shakeGlobe();
  // e.g. "✗ Far off · 3,789 km · 15 / 100 (that's Chile)". The green label names the right one.
  sayOnMap((label === "Very close" ? "≈ " : "✗ ") + label + " · " + formatKm(nearest.km) + " · " + points + " / 100" +
    (tapped ? " (that's " + tapped.name + ")" : ""), label === "Very close" ? "close" : "wrong");
  showFactCard("map-factcard", country);
  showMapNext(mapclickIndex === mapclickRounds.length - 1 ? "Results →" : "Next →");
}

// Time's up: 0 points, and show where the country is.
function revealMapClickAnswer() {
  if (mapclickAnswered) return;
  mapclickAnswered = true;
  const country = mapclickRounds[mapclickIndex];
  recordAnswer("country", country.code, false);
  scoreAnswer(false);
  mapclickMissed.push(country);
  markCountry(country.code, "is-right");
  labelCountry(country.code, country.name);
  showCountry(country.code); // fly to it if it's off screen or too small
  shakeGlobe();
  sayOnMap("⏱ Time's up! 0 / 100. " + country.name + " is in green.", "wrong");
  showFactCard("map-factcard", country);
  showMapNext(mapclickIndex === mapclickRounds.length - 1 ? "Results →" : "Next →");
}

// Hints: 1) which part of the world it's in (and fly there), 2) a circle around it.
function mapClickHint(number) {
  const country = mapclickRounds[mapclickIndex];
  if (number === 1) {
    sayOnMap("💡 It's in " + country.subregion + ".", "");
    flyTo(viewForBox(subregionBox(country.subregion)));
    return true;
  }
  // The circle isn't centred exactly on the country, so you still have to look.
  const shape = globeShapes[country.code];
  const radius = Math.max(shape.width * 1.2, 4);
  addCircle(shape.centre[0] + (Math.random() - 0.5) * radius * 0.6, shape.centre[1] + (Math.random() - 0.5) * radius * 0.6, radius);
  sayOnMap("💡 It's inside the gold circle.", "");
  return false;
}

function nextMapClick() {
  // The player may have left the game while we were pausing; if so, stop.
  if (location.hash !== "#globe-map-play" || mapNextHandler !== nextMapClick) return;
  mapclickIndex = mapclickIndex + 1;
  if (mapclickIndex === mapclickRounds.length) {
    finishMapClick();
  } else {
    showMapClickRound();
  }
}

function finishMapClick() {
  finishRoundFeel();
  const mode = document.getElementById("mapclick-mode").value;
  const region = document.getElementById("mapclick-region").value;
  const most = mapclickRounds.length * 100;
  const average = Math.round(mapclickScore / mapclickRounds.length);
  document.getElementById("mapclick-summary").textContent =
    mapclickScore.toLocaleString("en") + " / " + most.toLocaleString("en");
  document.getElementById("mapclick-detail").textContent = "Average " + average + " / 100 per country · " +
    (mapclickRounds.length - mapclickMissed.length) + " of " + mapclickRounds.length + " found exactly · " + roundSummaryText();
  // A new key ("mapscore"): older bests were "right out of 10", which can't be compared.
  showNewBest("mapclick-summary", recordBest("mapscore-" + mode + ":" + region,
    "Map click · " + (mode === "learn" ? "Learn a region" : "Quick game") + " · " + regionLabel(region),
    mapclickScore, most, undefined, feelPoints));

  const review = document.getElementById("mapclick-review");
  review.innerHTML = mapclickMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To practise</h2>";
  mapclickMissed.forEach(function (country) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = country.name + " · " + (mapclickTapPoints[country.code] || 0) + " / 100";
    review.appendChild(item);
  });
  document.getElementById("mapclick-retry").hidden = mapclickMissed.length === 0;
  location.hash = "globe-map-results";
  showScreen();
  showMissedOnGlobe("mapclick-results-globe", mapclickMissed.map(function (c) { return c.code; }));
}

// ----- Connect the buttons -----
document.getElementById("mapclick-start").addEventListener("click", startMapClick);
document.getElementById("mapclick-again").addEventListener("click", startMapClick);
document.getElementById("mapclick-retry").addEventListener("click", retryMapClick);

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-map-play" || location.hash === "#globe-map-results") {
  location.hash = "globe";
}
