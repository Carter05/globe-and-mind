// ===== Globe > Borders =====
// Three game types, picked from the "Game" dropdown:
//   "odd"   – Odd one out: which of these 4 countries does NOT border the country?
//   "yesno" – Yes or no: do these two countries share a border?
//   "map"   – Name the neighbours: handled by js/globe/neighbours.js
// Odd one out and Yes or no are 10 rounds of tap-the-answer, like Capitals.

const BORDERS_ROUNDS = 10;

let bordersRounds = []; // the questions for this game
let bordersIndex = 0;   // which round we're on (0 = the first)
let bordersScore = 0;
let bordersMissed = []; // what to remember from wrong answers, shown at the end
let bordersMissedCodes = []; // the countries asked about in wrong answers (shown on the globe)
let bordersAnswered = false;

function startBorders() {
  const game = document.getElementById("borders-game").value;
  if (game === "map") {
    startNeighbours(); // the map game lives in neighbours.js
    return;
  }

  // Odd one out needs at least 3 neighbours to show; Yes or no needs at least 1.
  const needed = game === "odd" ? 3 : 1;
  const pool = geoPool(document.getElementById("borders-region").value)
    .filter(function (country) { return bordersOf(country).length >= needed; });

  bordersRounds = shuffle(pool).slice(0, BORDERS_ROUNDS).map(function (country) {
    return game === "odd" ? makeOddOneOut(country) : makeYesNo(country);
  });
  bordersIndex = 0;
  bordersScore = 0;
  bordersMissed = [];
  bordersMissedCodes = [];

  document.getElementById("borders-howto").textContent = game === "odd"
    ? "Pick the country that does NOT share a border."
    : "Answer Yes if the two countries share a land border.";
  location.hash = "globe-borders-play";
  showScreen();
  startRound("borders-hud");
  showBordersRound();
}

// ----- Question makers -----
// Each returns { prompt, choices: [{ label, right }], lesson }.
// "lesson" is the sentence to remember, shown after answering.

// "Which of these does NOT border Germany?" – 3 real neighbours + 1 that isn't.
function makeOddOneOut(country) {
  const neighbours = shuffle(bordersOf(country)).slice(0, 3).map(countryByCode);
  const odd = trickyNonNeighbour(country);
  const choices = neighbours.map(function (n) { return { label: n.name, right: false }; });
  choices.push({ label: odd.name, right: true });
  return {
    prompt: "Which of these does NOT border " + country.name + "?",
    choices: shuffle(choices),
    lesson: odd.name + " doesn't border " + country.name + ".",
    country: country
  };
}

// "Do Spain and Portugal share a border?" – the answer is Yes half the time.
function makeYesNo(country) {
  const yes = Math.random() < 0.5;
  const other = yes ? countryByCode(pick(bordersOf(country))) : trickyNonNeighbour(country);
  return {
    prompt: "Do " + country.name + " and " + other.name + " share a border?",
    choices: [{ label: "Yes", right: yes }, { label: "No", right: !yes }],
    lesson: country.name + " and " + other.name + (yes ? " share a border." : " don't share a border."),
    country: country,
    other: other
  };
}

// A country that does NOT border this one, but is close by, so the question is tricky.
// First choice: a neighbour's neighbour (e.g. Italy for Germany). Otherwise: same region.
function trickyNonNeighbour(country) {
  const isOption = function (code) {
    return code !== country.code && !bordersOf(country).includes(code);
  };
  let options = [];
  bordersOf(country).forEach(function (code) {
    bordersOf(countryByCode(code)).forEach(function (code2) {
      if (isOption(code2) && !options.includes(code2)) options.push(code2);
    });
  });
  if (options.length === 0) {
    options = geoPool("all").filter(function (c) {
      return c.region === country.region && isOption(c.code);
    }).map(function (c) { return c.code; });
  }
  return countryByCode(pick(options));
}

// ----- Playing a round -----

function showBordersRound() {
  const round = bordersRounds[bordersIndex];
  document.getElementById("borders-status").textContent =
    "Question " + (bordersIndex + 1) + " of " + bordersRounds.length + " · Score " + bordersScore;
  document.getElementById("borders-prompt").textContent = round.prompt;

  // The globe shows the country (and, for Yes or no, the other one too).
  placeGlobe("borders-globe-slot");
  clearWorldMarks();
  markCountry(round.country.code, "is-focus");
  if (round.other) {
    markCountry(round.other.code, "is-other");
    const a = globeShapes[round.country.code], b = globeShapes[round.other.code];
    if (a && b) glideToPlaces([{ lon: a.centre[0], lat: a.centre[1] }, { lon: b.centre[0], lat: b.centre[1] }]);
    else glideToCountry(round.country.code);
  } else {
    glideToCountry(round.country.code);
  }

  const box = document.getElementById("borders-choices");
  box.innerHTML = "";
  round.choices.forEach(function (choice) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = choice.label;
    button.addEventListener("click", function () {
      checkBorders(button, choice, round);
    });
    box.appendChild(button);
  });

  document.getElementById("borders-feedback").innerHTML = "";
  document.getElementById("borders-next").hidden = true;
  bordersAnswered = false;
  // Hints only for Odd one out (taking away one real neighbour); Yes or no is already 50/50.
  startQuestion({
    timer: geoSettings().timer,
    onTimeout: function () { checkBorders(null, { right: false }, round, true); },
    hints: round.other ? 0 : geoSettings().hints,
    onHint: function () {
      const buttons = Array.from(document.querySelectorAll("#borders-choices .choice"));
      const wrong = buttons.filter(function (button, i) { return !round.choices[i].right; });
      shuffle(wrong)[0].classList.add("removed");
      return false; // only one hint here
    }
  });
}

// clicked: the button tapped (null if time ran out)
function checkBorders(clicked, choice, round, timedOut) {
  if (bordersAnswered) return;
  bordersAnswered = true;
  recordAnswer("country", round.country.code, choice.right);
  scoreAnswer(choice.right);
  if (choice.right) {
    bordersScore = bordersScore + 1;
  } else {
    bordersMissed.push(round.lesson);
    bordersMissedCodes.push(round.country.code);
  }

  // Lock the buttons, colour the right answer green and a wrong pick red.
  const buttons = document.querySelectorAll("#borders-choices .choice");
  buttons.forEach(function (button, i) {
    button.disabled = true;
    if (round.choices[i].right) button.classList.add("is-right");
  });
  if (!choice.right && clicked) clicked.classList.add("is-wrong");
  // Light up all the real neighbours on the globe, so you can see them.
  bordersOf(round.country).forEach(function (code) { markCountry(code, "is-other"); });
  if (choice.right) markCountry(round.country.code, "is-right");
  else shakeGlobe();
  // Now that you've answered, show the names on the globe.
  const namedCodes = [round.country.code].concat(bordersOf(round.country));
  if (round.other && namedCodes.indexOf(round.other.code) < 0) namedCodes.push(round.other.code);
  namedCodes.forEach(function (code) { labelCountry(code, countryByCode(code).name); });

  // Say right/wrong, then list all the real neighbours, which is useful to learn.
  const neighbourNames = bordersOf(round.country).map(function (code) { return countryByCode(code).name; });
  const feedback = document.getElementById("borders-feedback");
  feedback.className = "feedback " + (choice.right ? "right" : "wrong");
  feedback.innerHTML = "<p></p><small></small>";
  feedback.querySelector("p").textContent = (choice.right ? "✓ Correct! " : timedOut ? "⏱ Time's up! " : "✗ ") + round.lesson;
  feedback.querySelector("small").textContent =
    round.country.name + "'s neighbours: " + neighbourNames.join(", ") + ".";

  const next = document.getElementById("borders-next");
  next.textContent = bordersIndex === bordersRounds.length - 1 ? "See results" : "Next question →";
  next.hidden = false;
  next.focus({ preventScroll: true });
}

function nextBorders() {
  bordersIndex = bordersIndex + 1;
  if (bordersIndex === bordersRounds.length) {
    finishBorders();
  } else {
    showBordersRound();
  }
}

function finishBorders() {
  finishRoundFeel();
  document.getElementById("borders-summary").textContent =
    bordersScore + " / " + bordersRounds.length + " right · " + roundSummaryText();
  const game = document.getElementById("borders-game").value;
  const region = document.getElementById("borders-region").value;
  const gameName = game === "odd" ? "Odd one out" : "Yes or no";
  showNewBest("borders-summary", recordBest("borders-" + game + ":" + region,
    "Borders · " + gameName + " · " + regionLabel(region), bordersScore, bordersRounds.length, undefined, feelPoints));
  const review = document.getElementById("borders-review");
  review.innerHTML = bordersMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To remember</h2>";
  bordersMissed.forEach(function (lesson) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = lesson;
    review.appendChild(item);
  });
  location.hash = "globe-borders-results";
  showScreen();
  showMissedOnGlobe("borders-results-globe", bordersMissedCodes);
}

// Hard is "typing only", so the two multiple-choice Borders games are switched off there.
function updateBordersGames() {
  const hard = geoSettings().answerBy === "typing";
  const select = document.getElementById("borders-game");
  ["odd", "yesno"].forEach(function (value) {
    select.querySelector('option[value="' + value + '"]').disabled = hard;
  });
  if (hard) select.value = "map";
  document.getElementById("borders-hard-note").hidden = !hard;
}
updateBordersGames();
document.addEventListener("difficultychange", updateBordersGames);

// ----- Connect the buttons -----
document.getElementById("borders-start").addEventListener("click", startBorders);
document.getElementById("borders-again").addEventListener("click", startBorders);
document.getElementById("borders-next").addEventListener("click", nextBorders);

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-borders-play" || location.hash === "#globe-borders-results") {
  location.hash = "globe-borders";
}
