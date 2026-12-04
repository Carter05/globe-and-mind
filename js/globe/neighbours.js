// ===== Globe > Borders > Name the neighbours =====
// A map shows a country clearly and its neighbours blurred out.
// Type each neighbour's name: when you get one, it comes into focus with its name.
// Started from the Borders screen (its Start button).

const NEIGHBOURS_ROUNDS = 5;

let neighboursRounds = [];   // the countries in this game
let neighboursIndex = 0;     // which round we're on (0 = the first)
let neighboursFound = [];    // codes of neighbours found in this round
let neighboursView = null;   // the map area for this round (see map.js)
let neighboursScore = 0;     // neighbours found in the whole game
let neighboursTotal = 0;     // neighbours there were to find in the whole game
let neighboursMissed = [];   // what you missed, shown at the end
let neighboursMissedCodes = []; // the missed neighbours, lit up on the globe at the end
let neighboursOver = false;  // true once this round has ended

// Other names people often type, written the way normaliseName() makes them.
const COUNTRY_ALIASES = {
  usa: "USA", us: "USA", america: "USA", unitedstatesofamerica: "USA",
  uk: "GBR", britain: "GBR", greatbritain: "GBR",
  czechrepublic: "CZE", turkey: "TUR",
  drc: "COD", democraticrepublicofthecongo: "COD", congokinshasa: "COD",
  congobrazzaville: "COG", cotedivoire: "CIV", swaziland: "SWZ",
  burma: "MMR", easttimor: "TLS", macedonia: "MKD", vatican: "VAT", holysee: "VAT"
};

function startNeighbours() {
  const region = document.getElementById("borders-region").value;
  const pool = geoPool(region).filter(function (country) {
    return bordersOf(country).length >= 1 && MAP_SHAPES[country.code];
  });
  neighboursRounds = shuffle(pool).slice(0, NEIGHBOURS_ROUNDS);
  neighboursIndex = 0;
  neighboursScore = 0;
  neighboursTotal = 0;
  neighboursMissed = [];
  neighboursMissedCodes = [];
  // Suggestions while typing, except on Hard (where they'd be a hint).
  document.getElementById("neighbours-answer").setAttribute("list", geoSettings().hints > 0 ? "country-names" : "");

  location.hash = "globe-neighbours-play";
  showScreen();
  startRound("neighbours-hud");
  showNeighboursRound();
}

function showNeighboursRound() {
  const country = neighboursRounds[neighboursIndex];
  neighboursFound = [];

  const count = bordersOf(country).length;
  document.getElementById("neighbours-prompt").textContent = count === 1
    ? "Name the country that borders " + country.name
    : "Name the " + count + " countries that border " + country.name;

  drawNeighboursMap(country);

  document.getElementById("neighbours-found").innerHTML = "";
  document.getElementById("neighbours-feedback").innerHTML = "";
  document.getElementById("neighbours-answer").disabled = false;
  document.getElementById("neighbours-add").disabled = false;
  document.getElementById("neighbours-giveup").hidden = false;
  document.getElementById("neighbours-next").hidden = true;
  neighboursOver = false;
  updateNeighboursStatus();
  // More neighbours = more time: the difficulty's time, plus half of it per neighbour.
  const time = geoSettings().timer ? Math.round(geoSettings().timer * (1 + count / 2)) : 0;
  startQuestion({
    timer: time,
    onTimeout: function () { say("⏱ Time's up!", "wrong"); finishNeighboursRound(); },
    hints: geoSettings().hints,
    onHint: neighbourHint
  });
}

// Hint: the first letter of a neighbour you haven't found yet.
function neighbourHint() {
  const left = bordersOf(neighboursRounds[neighboursIndex]).filter(function (code) {
    return !neighboursFound.includes(code);
  });
  if (left.length === 0) return false;
  const name = countryByCode(pick(left)).name;
  say("💡 One of them starts with “" + name.charAt(0) + "”.", "");
  return true;
}

// Draws: other countries plainly, the neighbours blurred, then the country on top.
function drawNeighboursMap(country) {
  const svg = document.getElementById("neighbours-map");
  const view = viewAround(country.code);
  neighboursView = view;
  startMap(svg, view);

  // The blur effect. Its size is in map units, so it's set from the view's height.
  const defs = svgElement("defs", {});
  const filter = svgElement("filter", { id: "neighbour-blur", x: "-20%", y: "-20%", width: "140%", height: "140%" });
  filter.appendChild(svgElement("feGaussianBlur", { stdDeviation: (view.maxLat - view.minLat) / 120 }));
  defs.appendChild(filter);
  svg.appendChild(defs);

  Object.keys(MAP_SHAPES).forEach(function (code) {
    if (code !== country.code && !bordersOf(country).includes(code)) {
      drawCountry(svg, code, view, "land");
    }
  });

  bordersOf(country).forEach(function (code) {
    const path = drawCountry(svg, code, view, "neighbour");
    if (path) path.setAttribute("filter", "url(#neighbour-blur)");
    // Tiny countries (like Monaco) also get a dot, so you can see where they are.
    if (MAP_SHAPES[code] && isTiny(code, view)) {
      const spot = centrePoint(code, view);
      if (spot) {
        svg.appendChild(svgElement("circle", {
          cx: spot.x, cy: spot.y, r: (view.maxLat - view.minLat) / 40,
          class: "shape neighbour", "data-code": code,
          "vector-effect": "non-scaling-stroke", filter: "url(#neighbour-blur)"
        }));
      }
    }
  });

  drawCountry(svg, country.code, view, "target");
}

// Shows a neighbour clearly ("found" or "missed") and writes its name on the map.
function revealNeighbour(code, state) {
  const svg = document.getElementById("neighbours-map");
  svg.querySelectorAll('[data-code="' + code + '"]').forEach(function (shape) {
    shape.removeAttribute("filter");
    shape.classList.add(state);
  });
  const spot = centrePoint(code, neighboursView);
  if (spot) {
    // Smaller labels when there are lots of neighbours, so they overlap less.
    const crowded = bordersOf(neighboursRounds[neighboursIndex]).length > 6;
    const size = (neighboursView.maxLat - neighboursView.minLat) / (crowded ? 30 : 18);
    const label = svgElement("text", {
      x: spot.x, y: spot.y, class: "map-label",
      "font-size": size, "stroke-width": size / 5, "text-anchor": "middle"
    });
    label.textContent = countryByCode(code).name;
    svg.appendChild(label); // added last, so it's drawn on top of everything
  }
}

function guessNeighbour(event) {
  event.preventDefault(); // stop the form from reloading the page
  const input = document.getElementById("neighbours-answer");
  const text = input.value;
  input.value = "";
  input.focus(); // keep the keyboard open for the next name
  if (text.trim() === "") return;

  const country = neighboursRounds[neighboursIndex];
  const guess = findCountryByName(text);

  if (!guess) {
    say("I don't know that country. Try picking from the suggestions.", "wrong");
  } else if (neighboursFound.includes(guess.code)) {
    say("You already found " + guess.name + ".", "");
  } else if (bordersOf(country).includes(guess.code)) {
    neighboursFound.push(guess.code);
    scoreAnswer(true, true); // points and combo; the clock keeps running
    revealNeighbour(guess.code, "found");
    addFoundName(guess.name);
    say("✓ " + guess.name + "!", "right");
    updateNeighboursStatus();
    if (neighboursFound.length === bordersOf(country).length) finishNeighboursRound();
  } else {
    say("✗ " + guess.name + " doesn't border " + country.name + ".", "wrong");
    scoreAnswer(false, true); // ends the combo, but the clock keeps running
  }
}

function finishNeighboursRound() {
  if (neighboursOver) return;
  neighboursOver = true;
  stopQuestion();
  const country = neighboursRounds[neighboursIndex];
  const missed = bordersOf(country).filter(function (code) {
    return !neighboursFound.includes(code);
  });
  missed.forEach(function (code) { revealNeighbour(code, "missed"); });

  recordAnswer("country", country.code, missed.length === 0); // right = found them all
  neighboursScore += neighboursFound.length;
  neighboursTotal += bordersOf(country).length;

  if (missed.length === 0) {
    say("✓ You found them all!", "right");
  } else {
    const names = missed.map(function (code) { return countryByCode(code).name; }).join(", ");
    say("You missed: " + names + ".", "wrong");
    neighboursMissed.push(country.name + ": " + names);
    neighboursMissedCodes = neighboursMissedCodes.concat(missed);
    feelCombo = 0;
    updateHud();
  }

  document.getElementById("neighbours-answer").disabled = true;
  document.getElementById("neighbours-add").disabled = true;
  document.getElementById("neighbours-giveup").hidden = true;
  const next = document.getElementById("neighbours-next");
  next.textContent = neighboursIndex === neighboursRounds.length - 1 ? "See results" : "Next country →";
  next.hidden = false;
  next.focus({ preventScroll: true });
}

function nextNeighbours() {
  neighboursIndex = neighboursIndex + 1;
  if (neighboursIndex === neighboursRounds.length) {
    finishNeighbours();
  } else {
    showNeighboursRound();
  }
}

function finishNeighbours() {
  finishRoundFeel();
  document.getElementById("neighbours-summary").textContent =
    neighboursScore + " / " + neighboursTotal + " neighbours found · " + roundSummaryText();
  const region = document.getElementById("borders-region").value;
  showNewBest("neighbours-summary", recordBest("neighbours:" + region,
    "Borders · Name the neighbours · " + regionLabel(region), neighboursScore, neighboursTotal, undefined, feelPoints));
  const review = document.getElementById("neighbours-review");
  review.innerHTML = neighboursMissed.length === 0 ? "<p>You found every one. Brilliant!</p>" : "<h2>You missed</h2>";
  neighboursMissed.forEach(function (line) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = line;
    review.appendChild(item);
  });
  location.hash = "globe-neighbours-results";
  showScreen();
  showMissedOnGlobe("neighbours-results-globe", neighboursMissedCodes);
}

// ----- Small helpers -----

// "  São Tomé " → "saotome": lower case, no accents, no spaces or punctuation.
// "&" counts as "and", so "Bosnia & Herzegovina" works too.
function normaliseName(text) {
  return text.replace(/&/g, "and").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
}

// Finds a country from what the player typed, or returns undefined.
function findCountryByName(text) {
  const typed = normaliseName(text);
  const match = allPlaces().find(function (country) {
    return normaliseName(country.name) === typed;
  });
  return match || countryByCode(COUNTRY_ALIASES[typed]);
}

function say(message, kind) {
  const feedback = document.getElementById("neighbours-feedback");
  feedback.className = "feedback " + kind;
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = message;
}

function addFoundName(name) {
  const chip = document.createElement("li");
  chip.textContent = name;
  document.getElementById("neighbours-found").appendChild(chip);
}

function updateNeighboursStatus() {
  const country = neighboursRounds[neighboursIndex];
  document.getElementById("neighbours-status").textContent =
    "Country " + (neighboursIndex + 1) + " of " + neighboursRounds.length +
    " · Found " + neighboursFound.length + " of " + bordersOf(country).length;
}

// ----- Set up -----

// Fill the typing suggestions with every country name.
COUNTRIES.forEach(function (country) {
  const option = document.createElement("option");
  option.value = country.name;
  document.getElementById("country-names").appendChild(option);
});

document.getElementById("neighbours-form").addEventListener("submit", guessNeighbour);
document.getElementById("neighbours-giveup").addEventListener("click", finishNeighboursRound);
document.getElementById("neighbours-next").addEventListener("click", nextNeighbours);
document.getElementById("neighbours-again").addEventListener("click", startNeighbours);
document.getElementById("borders-start").addEventListener("click", startNeighbours);

// Opened (or refreshed) in the middle of a game? Go back to the Borders screen.
if (location.hash === "#globe-neighbours-play" || location.hash === "#globe-neighbours-results") {
  location.hash = "globe-borders";
}
