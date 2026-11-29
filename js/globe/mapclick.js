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
  showMapClickRound();
}

function showMapClickRound() {
  const country = mapclickRounds[mapclickIndex];
  mapclickAnswered = false;
  newMapQuestion("Score " + mapclickScore + " of " + mapclickIndex, "Tap " + country.name);
  hideLabelFor(country.code); // Easy writes names on the globe, but not this one!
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
  if (code === country.code) {
    mapclickScore = mapclickScore + 1;
    markCountry(code, "is-right");
    sayOnMap("✓ Yes, that's " + country.name + "!", "right");
    setTimeout(nextMapClick, MAPCLICK_PAUSE); // keep the game flowing
    return;
  }

  // Wrong: show what was tapped, and where the right country is.
  mapclickMissed.push(country);
  const tapped = countryByCode(code);
  markCountry(code, "is-wrong");
  if (tapped) labelCountry(code, tapped.name);
  markCountry(country.code, "is-right");
  labelCountry(country.code, country.name);
  showCountry(country.code); // glide to it if it's off screen or too small
  sayOnMap(tapped
    ? "✗ That's " + tapped.name + ". " + country.name + " is in green."
    : "✗ That isn't one of the 194 countries. " + country.name + " is in green.", "wrong");
  showMapNext(mapclickIndex === mapclickRounds.length - 1 ? "Results →" : "Next →");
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
  const mode = document.getElementById("mapclick-mode").value;
  const region = document.getElementById("mapclick-region").value;
  document.getElementById("mapclick-summary").textContent =
    mapclickScore + " / " + mapclickRounds.length + " right";
  showNewBest("mapclick-summary", recordBest("mapclick-" + mode + ":" + region,
    "Map click · " + (mode === "learn" ? "Learn a region" : "Quick game") + " · " + regionLabel(region),
    mapclickScore, mapclickRounds.length));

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
}

// ----- Connect the buttons -----
document.getElementById("mapclick-start").addEventListener("click", startMapClick);
document.getElementById("mapclick-again").addEventListener("click", startMapClick);
document.getElementById("mapclick-retry").addEventListener("click", retryMapClick);

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-map-play" || location.hash === "#globe-map-results") {
  location.hash = "globe";
}
