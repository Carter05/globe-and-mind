// ===== Globe > Map click =====
// "Tap Peru": find each country on the world map (see worldmap.js for the map itself).
// Right answer → it flashes green and the next country comes up on its own.
// Wrong answer → your pick turns red, the right one green (the map glides to it), then "Next".
// Tapping the sea doesn't count as a guess.

const MAPCLICK_ROUNDS = 10;
const MAPCLICK_PAUSE = 900; // milliseconds to enjoy a right answer before moving on

let mapclickRounds = [];     // the countries to find, in order
let mapclickIndex = 0;       // which round we're on (0 = the first)
let mapclickScore = 0;
let mapclickMissed = [];     // names of countries answered wrongly
let mapclickAnswered = false; // true once this round's guess is made

function startMapClick() {
  const region = document.getElementById("mapclick-region").value;
  const pool = countriesInRegion(region).filter(function (country) {
    return MAP_SHAPES[country.code]; // every country except Tuvalu has a shape
  });
  mapclickRounds = shuffle(pool).slice(0, MAPCLICK_ROUNDS);
  mapclickIndex = 0;
  mapclickScore = 0;
  mapclickMissed = [];

  location.hash = "globe-map-play";
  showScreen();         // the map has to be on screen before it can be sized
  drawWorldMap();       // only draws the first time
  worldOnTap = handleMapTap;
  jumpToRegion(region); // start looking at the chosen region
  showMapClickRound();
}

function showMapClickRound() {
  const country = mapclickRounds[mapclickIndex];
  mapclickAnswered = false;
  clearWorldMarks();
  document.getElementById("mapclick-status").textContent =
    "Country " + (mapclickIndex + 1) + " of " + mapclickRounds.length + " · Score " + mapclickScore;
  document.getElementById("mapclick-prompt").textContent = "Tap " + country.name;
  document.getElementById("mapclick-feedback").innerHTML = "";
  document.getElementById("mapclick-next").hidden = true;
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
  mapclickMissed.push(country.name);
  const tapped = countryByCode(code);
  markCountry(code, "is-wrong");
  if (tapped) labelCountry(code, tapped.name);
  markCountry(country.code, "is-right");
  labelCountry(country.code, country.name);
  showCountry(country.code); // glide to it if it's off screen or too small
  sayOnMap(tapped
    ? "✗ That's " + tapped.name + ". " + country.name + " is in green."
    : "✗ That isn't one of the 194 countries. " + country.name + " is in green.", "wrong");

  const next = document.getElementById("mapclick-next");
  next.textContent = mapclickIndex === mapclickRounds.length - 1 ? "Results →" : "Next →";
  next.hidden = false;
}

function nextMapClick() {
  // The player may have left the game while we were pausing; if so, stop.
  if (location.hash !== "#globe-map-play") return;
  mapclickIndex = mapclickIndex + 1;
  if (mapclickIndex === mapclickRounds.length) {
    finishMapClick();
  } else {
    showMapClickRound();
  }
}

function finishMapClick() {
  document.getElementById("mapclick-summary").textContent =
    mapclickScore + " / " + mapclickRounds.length + " right";
  const region = document.getElementById("mapclick-region").value;
  showNewBest("mapclick-summary", recordBest("mapclick:" + region, "Map click · " + regionLabel(region),
    mapclickScore, mapclickRounds.length));
  const review = document.getElementById("mapclick-review");
  review.innerHTML = mapclickMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To practise</h2>";
  mapclickMissed.forEach(function (name) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = name;
    review.appendChild(item);
  });
  location.hash = "globe-map-results";
}

function sayOnMap(message, kind) {
  const feedback = document.getElementById("mapclick-feedback");
  feedback.className = "feedback " + kind;
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = message;
}

// ----- Connect the buttons -----
document.getElementById("mapclick-start").addEventListener("click", startMapClick);
document.getElementById("mapclick-again").addEventListener("click", startMapClick);
document.getElementById("mapclick-next").addEventListener("click", nextMapClick);

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-map-play" || location.hash === "#globe-map-results") {
  location.hash = "globe-map";
}
