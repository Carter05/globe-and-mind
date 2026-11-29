// ===== Globe > Map click =====
// "Tap Peru": find each country on the world map (the map itself is in worldmap.js).
// Two modes:
//   "quick" – 10 random countries
//   "learn" – every country in the region once, in random order, with a progress bar
// Right answer → green, and the next country comes up on its own.
// Wrong answer → your pick turns red, the right one green (the map glides to it), then "Next".
// Tapping the sea doesn't count as a guess. At the end you can retry the ones you missed.

const MAPCLICK_ROUNDS = 10;
const MAPCLICK_PAUSE = 900; // milliseconds to enjoy a right answer before moving on

let mapclickRounds = [];      // the countries to find, in order
let mapclickIndex = 0;        // which round we're on (0 = the first)
let mapclickScore = 0;
let mapclickMissed = [];      // countries answered wrongly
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
  newMapQuestion("Score " + mapclickScore + " of " + mapclickIndex, "Tap " + country.name);
  hideLabelFor(country.code); // Easy writes names on the globe, but not this one!
  hideFactCard("map-factcard");
  startQuestion({
    timer: geoSettings().timer,
    onTimeout: function () { revealMapClickAnswer(null, true); },
    hints: geoSettings().hints,
    onHint: mapClickHint
  });
  if (mapclickShowBar) {
    setMapProgress(mapclickIndex, mapclickRounds.length);
  } else {
    document.getElementById("map-status").textContent =
      "Country " + (mapclickIndex + 1) + " of " + mapclickRounds.length + " · Score " + mapclickScore;
  }
}

// Called by worldmap.js with the code of the tapped country, or null for the sea.
function handleMapTap(code) {
  if (mapclickAnswered) return; // already answered: wait for the next country
  const country = mapclickRounds[mapclickIndex];

  if (code === null) {
    sayOnMap("That's the sea. Tap a country.", "");
    return;
  }

  mapclickAnswered = true;
  recordAnswer("country", country.code, code === country.code);
  scoreAnswer(code === country.code);
  if (code === country.code) {
    mapclickScore = mapclickScore + 1;
    markCountry(code, "is-right");
    sayOnMap("✓ Yes, that's " + country.name + "!", "right");
    if (showFactCard("map-factcard", country)) {
      showMapNext(mapclickIndex === mapclickRounds.length - 1 ? "Results →" : "Next →"); // time to read the card
    } else {
      setTimeout(nextMapClick, MAPCLICK_PAUSE); // no card: keep the game flowing
    }
    return;
  }

  revealMapClickAnswer(code, false);
}

// Wrong tap (code) or time up: show what was tapped, and where the right country is.
function revealMapClickAnswer(code, timedOut) {
  const country = mapclickRounds[mapclickIndex];
  if (timedOut) {
    if (mapclickAnswered) return;
    mapclickAnswered = true;
    recordAnswer("country", country.code, false);
    scoreAnswer(false);
  }
  mapclickMissed.push(country);
  const tapped = code && countryByCode(code);
  if (code) markCountry(code, "is-wrong");
  if (tapped) labelCountry(code, tapped.name);
  markCountry(country.code, "is-right");
  labelCountry(country.code, country.name);
  showCountry(country.code); // fly to it if it's off screen or too small
  shakeGlobe();
  sayOnMap(timedOut ? "⏱ Time's up! " + country.name + " is in green."
    : tapped ? "✗ That's " + tapped.name + ". " + country.name + " is in green."
    : "✗ That isn't in the game. " + country.name + " is in green.", "wrong");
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
  document.getElementById("mapclick-summary").textContent =
    mapclickScore + " / " + mapclickRounds.length + " right · " + roundSummaryText();
  showNewBest("mapclick-summary", recordBest("mapclick-" + mode + ":" + region,
    "Map click · " + (mode === "learn" ? "Learn a region" : "Quick game") + " · " + regionLabel(region),
    mapclickScore, mapclickRounds.length, undefined, feelPoints));

  const review = document.getElementById("mapclick-review");
  review.innerHTML = mapclickMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To practise</h2>";
  mapclickMissed.forEach(function (country) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = country.name;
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
