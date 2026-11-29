// ===== Globe > Capitals =====
// 10 rounds of "What is the capital of ...?" with 4 answer buttons.
// The 3 wrong answers come from the same region, so you can't guess by continent.

const CAPITALS_ROUNDS = 10;

let capitalsRounds = []; // the countries asked in this game, in order
let capitalsIndex = 0;   // which round we're on (0 = the first)
let capitalsScore = 0;
let capitalsMissed = []; // countries answered wrongly, shown at the end

function startCapitals() {
  const region = document.getElementById("capitals-region").value;
  capitalsRounds = shuffle(geoPool(region)).slice(0, CAPITALS_ROUNDS); // 10 different countries
  capitalsIndex = 0;
  capitalsScore = 0;
  capitalsMissed = [];

  location.hash = "globe-capitals-play";
  showScreen();
  showCapitalsRound();
}

function showCapitalsRound() {
  const country = capitalsRounds[capitalsIndex];

  document.getElementById("capitals-status").textContent =
    "Question " + (capitalsIndex + 1) + " of " + capitalsRounds.length + " · Score " + capitalsScore;
  document.getElementById("capitals-prompt").textContent =
    "What is the capital of " + country.name + "?";

  // 3 other countries from the same region, plus the right one, in random order.
  // Wrong answers come from the places in play at this difficulty; if there aren't
  // enough nearby (e.g. Oceania on Easy), any place in the same region will do.
  let nearby = geoPool(country.region).filter(function (other) { return other.code !== country.code; });
  if (nearby.length < 3) {
    nearby = allPlaces().filter(function (other) { return other.region === country.region && other.code !== country.code; });
  }
  const others = shuffle(nearby).slice(0, 3);
  const choices = shuffle([country].concat(others));

  // The globe flies to the country while you choose.
  placeGlobe("capitals-globe-slot");
  clearWorldMarks();
  markCountry(country.code, "is-focus");
  glideToCountry(country.code);

  const box = document.getElementById("capitals-choices");
  box.innerHTML = "";
  choices.forEach(function (choice) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = choice.capital;
    button.dataset.code = choice.code; // remember which country this capital belongs to
    button.addEventListener("click", function () {
      checkCapital(button);
    });
    box.appendChild(button);
  });

  document.getElementById("capitals-feedback").innerHTML = "";
  document.getElementById("capitals-next").hidden = true;
}

function checkCapital(clicked) {
  const country = capitalsRounds[capitalsIndex];
  const right = clicked.dataset.code === country.code;
  recordAnswer("country", country.code, right);
  if (right) {
    capitalsScore = capitalsScore + 1;
  } else {
    capitalsMissed.push(country);
  }

  // Lock the buttons, colour the right answer green and a wrong pick red.
  document.querySelectorAll("#capitals-choices .choice").forEach(function (button) {
    button.disabled = true;
    if (button.dataset.code === country.code) button.classList.add("is-right");
  });
  if (!right) clicked.classList.add("is-wrong");
  if (right) markCountry(country.code, "is-right"); // a golden glow
  else shakeGlobe();

  const feedback = document.getElementById("capitals-feedback");
  feedback.className = "feedback " + (right ? "right" : "wrong");
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = right
    ? "✓ Correct!"
    : "✗ The capital of " + country.name + " is " + country.capital + ".";
  if (country.note) {
    const note = document.createElement("small");
    note.textContent = country.note;
    feedback.appendChild(note);
  }

  const next = document.getElementById("capitals-next");
  next.textContent = capitalsIndex === capitalsRounds.length - 1 ? "See results" : "Next country →";
  next.hidden = false;
  next.focus();
}

function nextCapital() {
  capitalsIndex = capitalsIndex + 1;
  if (capitalsIndex === capitalsRounds.length) {
    finishCapitals();
  } else {
    showCapitalsRound();
  }
}

function finishCapitals() {
  document.getElementById("capitals-summary").textContent =
    capitalsScore + " / " + capitalsRounds.length + " right";
  const region = document.getElementById("capitals-region").value;
  showNewBest("capitals-summary", recordBest("capitals:" + region, "Capitals · " + regionLabel(region),
    capitalsScore, capitalsRounds.length));

  const review = document.getElementById("capitals-review");
  review.innerHTML = capitalsMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To remember</h2>";
  capitalsMissed.forEach(function (country) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = country.name + " → " + country.capital;
    review.appendChild(item);
  });

  location.hash = "globe-capitals-results";
}

// ----- Connect the buttons -----
document.getElementById("capitals-start").addEventListener("click", startCapitals);
document.getElementById("capitals-again").addEventListener("click", startCapitals);
document.getElementById("capitals-next").addEventListener("click", nextCapital);

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-capitals-play" || location.hash === "#globe-capitals-results") {
  location.hash = "globe-capitals";
}
