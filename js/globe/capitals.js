// ===== Globe > Capitals =====
// 10 rounds of "What is the capital of ...?". The globe flies to the country.
// Answer by choosing from 4 (wrong answers from the same region) or by typing,
// depending on the difficulty (js/difficulty.js). Hints, timer and points come
// from js/gamefeel.js.

const CAPITALS_ROUNDS = 10;

let capitalsRounds = [];   // the countries asked in this game, in order
let capitalsIndex = 0;     // which round we're on (0 = the first)
let capitalsScore = 0;
let capitalsMissed = [];   // countries answered wrongly, shown at the end
let capitalsTyping = false; // typing the answer instead of choosing
let capitalsAnswered = false;

function startCapitals() {
  const region = document.getElementById("capitals-region").value;
  capitalsRounds = shuffle(geoPool(region)).slice(0, CAPITALS_ROUNDS); // 10 different places
  capitalsIndex = 0;
  capitalsScore = 0;
  capitalsMissed = [];
  capitalsTyping = answerMode("capitals-answerby") === "typing";
  document.getElementById("capitals-choices").hidden = capitalsTyping;
  document.getElementById("capitals-form").hidden = !capitalsTyping;
  // Typing suggestions on Medium only (on Hard, suggestions would be a hint).
  document.getElementById("capitals-answer").setAttribute("list", geoSettings().hints > 0 ? "capital-names" : "");

  location.hash = "globe-capitals-play";
  showScreen();
  startRound("capitals-hud");
  showCapitalsRound();
}

function showCapitalsRound() {
  const country = capitalsRounds[capitalsIndex];
  capitalsAnswered = false;

  document.getElementById("capitals-status").textContent =
    "Question " + (capitalsIndex + 1) + " of " + capitalsRounds.length + " · Score " + capitalsScore;
  document.getElementById("capitals-prompt").textContent =
    "What is the capital of " + country.name + "?";

  // The globe flies to the country while you answer.
  placeGlobe("capitals-globe-slot");
  clearWorldMarks();
  markCountry(country.code, "is-focus");
  glideToCountry(country.code);

  const box = document.getElementById("capitals-choices");
  box.innerHTML = "";
  if (!capitalsTyping) {
    capitalChoicesFor(country).forEach(function (choice) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice";
      button.textContent = choice.capital;
      button.dataset.code = choice.code; // remember which country this capital belongs to
      button.addEventListener("click", function () {
        answerCapital(button.dataset.code === country.code, button);
      });
      box.appendChild(button);
    });
  } else {
    const input = document.getElementById("capitals-answer");
    input.value = "";
    input.disabled = false;
    input.focus();
  }

  document.getElementById("capitals-feedback").innerHTML = "";
  hideFactCard("capitals-factcard");
  document.getElementById("capitals-next").hidden = true;
  startQuestion({
    timer: geoSettings().timer,
    onTimeout: function () { answerCapital(false, null, true); },
    hints: geoSettings().hints,
    onHint: capitalHint
  });
}

// The right capital plus 3 wrong ones from the same region, in random order.
function capitalChoicesFor(country) {
  // Wrong answers come from the places in play at this difficulty; if there aren't
  // enough nearby (e.g. Oceania on Easy), any place in the same region will do.
  let nearby = geoPool(country.region).filter(function (other) { return other.code !== country.code; });
  if (nearby.length < 3) {
    nearby = allPlaces().filter(function (other) { return other.region === country.region && other.code !== country.code; });
  }
  return shuffle([country].concat(shuffle(nearby).slice(0, 3)));
}

// Hints. Choosing: 1) take away 2 wrong answers, 2) the first letter.
// Typing: 1) the first letter, 2) the first three letters and the length.
function capitalHint(number) {
  const capital = capitalsRounds[capitalsIndex].capital;
  if (!capitalsTyping && number === 1) {
    const wrong = Array.from(document.querySelectorAll("#capitals-choices .choice")).filter(function (button) {
      return button.dataset.code !== capitalsRounds[capitalsIndex].code;
    });
    shuffle(wrong).slice(0, 2).forEach(function (button) { button.classList.add("removed"); button.disabled = true; });
    return true;
  }
  const letterHint = !capitalsTyping || number === 1;
  showHintText("capitals-feedback", letterHint
    ? "💡 It starts with “" + capital.charAt(0) + "”."
    : "💡 It starts with “" + capital.slice(0, 3) + "…” and has " + capital.replace(/[^\p{L}]/gu, "").length + " letters.");
  return capitalsTyping ? number < 2 : false; // no more hints after the last one
}

// right: was the answer right? clicked: the button tapped (choosing), timedOut: time ran out.
function answerCapital(right, clicked, timedOut) {
  if (capitalsAnswered) return;
  capitalsAnswered = true;
  const country = capitalsRounds[capitalsIndex];
  recordAnswer("country", country.code, right);
  scoreAnswer(right);
  if (right) capitalsScore = capitalsScore + 1;
  else capitalsMissed.push(country);

  // Lock the answers, colour the right one green and a wrong pick red.
  document.querySelectorAll("#capitals-choices .choice").forEach(function (button) {
    button.disabled = true;
    if (button.dataset.code === country.code) button.classList.add("is-right");
  });
  if (clicked && !right) clicked.classList.add("is-wrong");
  document.getElementById("capitals-answer").disabled = true;
  if (right) markCountry(country.code, "is-right"); // a golden glow
  else shakeGlobe();

  const feedback = document.getElementById("capitals-feedback");
  feedback.className = "feedback " + (right ? "right" : "wrong");
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = right
    ? "✓ Correct! The capital of " + country.name + " is " + country.capital + "."
    : (timedOut ? "⏱ Time's up! " : "✗ ") + "The capital of " + country.name + " is " + country.capital + ".";
  if (country.note) {
    const note = document.createElement("small");
    note.textContent = country.note;
    feedback.appendChild(note);
  }
  showFactCard("capitals-factcard", country); // facts about the country, right or wrong

  const next = document.getElementById("capitals-next");
  next.textContent = capitalsIndex === capitalsRounds.length - 1 ? "See results" : "Next country →";
  next.hidden = false;
  next.focus({ preventScroll: true });
}

// Typing: check the typed capital (capitals, accents and spaces don't matter).
function checkTypedCapital(event) {
  event.preventDefault(); // stop the form from reloading the page
  const typed = document.getElementById("capitals-answer").value;
  if (typed.trim() === "" || capitalsAnswered) return;
  const country = capitalsRounds[capitalsIndex];
  // Other spellings from the city data count too (e.g. "Kyiv" or "Kiev").
  const capitalCity = CITIES.find(function (city) { return city.country === country.code && city.capital && sameName(city.name, country.capital); });
  const names = [country.capital].concat(capitalCity && capitalCity.alt ? capitalCity.alt : []);
  const right = names.some(function (name) { return sameName(name, typed); });
  if (!right) document.getElementById("capitals-answer").classList.add("shake");
  setTimeout(function () { document.getElementById("capitals-answer").classList.remove("shake"); }, 450);
  answerCapital(right, null);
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
  finishRoundFeel();
  document.getElementById("capitals-summary").textContent =
    capitalsScore + " / " + capitalsRounds.length + " right · " + roundSummaryText();
  const region = document.getElementById("capitals-region").value;
  showNewBest("capitals-summary", recordBest("capitals:" + region, "Capitals · " + regionLabel(region),
    capitalsScore, capitalsRounds.length, undefined, feelPoints));

  const review = document.getElementById("capitals-review");
  review.innerHTML = capitalsMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To remember</h2>";
  capitalsMissed.forEach(function (country) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = country.name + " → " + country.capital;
    review.appendChild(item);
  });

  location.hash = "globe-capitals-results";
  showScreen();
  showMissedOnGlobe("capitals-results-globe", capitalsMissed.map(function (c) { return c.code; }));
}

// A hint shown under the question.
function showHintText(feedbackId, text) {
  const feedback = document.getElementById(feedbackId);
  feedback.className = "feedback";
  feedback.innerHTML = '<p class="hint-text"></p>';
  feedback.querySelector("p").textContent = text;
}

// ----- Connect the buttons -----
document.getElementById("capitals-start").addEventListener("click", startCapitals);
document.getElementById("capitals-again").addEventListener("click", startCapitals);
document.getElementById("capitals-next").addEventListener("click", nextCapital);
document.getElementById("capitals-form").addEventListener("submit", checkTypedCapital);

// Typing suggestions: every capital (each name once).
allPlaces().map(function (country) { return country.capital; })
  .filter(function (name, i, names) { return names.indexOf(name) === i; })
  .sort()
  .forEach(function (name) {
    const option = document.createElement("option");
    option.value = name;
    document.getElementById("capital-names").appendChild(option);
  });

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-capitals-play" || location.hash === "#globe-capitals-results") {
  location.hash = "globe-capitals";
}
