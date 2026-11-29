// ===== Globe > Daily Challenge =====
// 10 mixed geography questions, the SAME for everyone each day.
// How: the questions are made with a "seeded" random number generator. Start it from
// the same number (the seed, made from today's date) and it always gives the same
// sequence of "random" numbers, so every device builds the same 10 questions.
// It always plays at Medium (no names on the globe, no hints, the Medium timer),
// whatever difficulty you've picked, so it's fair for everyone.

const DAILY_LEVEL = "medium";
const DAILY_PLAN = ["capital", "capital", "capital", "locate", "locate", "locate", "city", "city", "border", "odd"];

let dailyQuestions = [];
let dailyIndex = 0;
let dailyScore = 0;
let dailyMissedCodes = []; // countries from wrong answers, lit up on the globe at the end
let dailyMissedLines = []; // what to remember, listed at the end
let dailyAnswered = false;
let dailyDay = "";

// ----- Seeded random numbers -----

// Turns text (the date) into a number (the seed). Same text → same number.
function dailySeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

// A small, well-known seeded generator ("mulberry32"): gives numbers from 0 to 1.
function seededRandom(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ----- Making today's questions -----

function makeDailyQuestions(day) {
  const normalRandom = randomSource;
  randomSource = seededRandom(dailySeed("globe-and-mind:" + day));
  try {
    const countries = geoPool("all", DAILY_LEVEL).filter(function (c) { return globeShapes[c.code]; });
    const used = []; // don't ask about the same country twice in one day
    const fresh = function (list) {
      const left = list.filter(function (c) { return !used.includes(c.code); });
      const chosen = pick(left);
      used.push(chosen.code);
      return chosen;
    };
    return shuffle(DAILY_PLAN).map(function (type) {
      if (type === "capital") {
        const country = fresh(countries);
        const others = shuffle(countries.filter(function (c) { return c.region === country.region && c.code !== country.code; })).slice(0, 3);
        return { type: type, country: country, prompt: "What is the capital of " + country.name + "?",
          choices: shuffle([country].concat(others)).map(function (c) { return { label: c.capital, right: c === country }; }),
          lesson: "The capital of " + country.name + " is " + country.capital + "." };
      }
      if (type === "locate") {
        const country = fresh(countries);
        return { type: type, country: country, prompt: "Tap " + country.name + " on the globe",
          lesson: country.name + " is lit up in green." };
      }
      if (type === "city") {
        const cities = CITIES.filter(function (c) { return c.pop >= 1000000 && !used.includes(c.country); });
        const city = pick(cities);
        used.push(city.country);
        const country = countryByCode(city.country);
        return { type: type, country: country, city: city, prompt: "Which country is " + city.name + " in?",
          choices: countryChoicesFor(city).map(function (c) { return { label: c.name, right: c.code === city.country }; }),
          lesson: city.name + " is in " + country.name + "." };
      }
      // Border questions use countries' own borders (the same at every difficulty).
      const withBorders = countries.filter(function (c) { return c.borders.length >= (type === "odd" ? 3 : 1); });
      const country = fresh(withBorders);
      const nonNeighbour = function () {
        let options = [];
        country.borders.forEach(function (code) {
          countryByCode(code).borders.forEach(function (code2) {
            if (code2 !== country.code && !country.borders.includes(code2) && !options.includes(code2)) options.push(code2);
          });
        });
        if (options.length === 0) {
          options = countries.filter(function (c) { return c.region === country.region && c.code !== country.code && !country.borders.includes(c.code); })
            .map(function (c) { return c.code; });
        }
        return countryByCode(pick(options.sort()));
      };
      if (type === "border") {
        const yes = randomInt(0, 1) === 1;
        const other = yes ? countryByCode(pick(country.borders)) : nonNeighbour();
        return { type: type, country: country, other: other,
          prompt: "Do " + country.name + " and " + other.name + " share a border?",
          choices: [{ label: "Yes", right: yes }, { label: "No", right: !yes }],
          lesson: country.name + " and " + other.name + (yes ? " share a border." : " don't share a border.") };
      }
      const odd = nonNeighbour();
      const neighbours = shuffle(country.borders).slice(0, 3).map(countryByCode);
      return { type: "odd", country: country, prompt: "Which of these does NOT border " + country.name + "?",
        choices: shuffle(neighbours.map(function (n) { return { label: n.name, right: false }; })
          .concat([{ label: odd.name, right: true }])),
        lesson: odd.name + " doesn't border " + country.name + "." };
    });
  } finally {
    randomSource = normalRandom; // back to normal random numbers for everything else
  }
}

// ----- Playing -----

function startDaily() {
  dailyDay = today();
  dailyQuestions = makeDailyQuestions(dailyDay);
  dailyIndex = 0;
  dailyScore = 0;
  dailyMissedCodes = [];
  dailyMissedLines = [];
  location.hash = "globe-daily-play";
  showScreen();
  startRound("daily-hud");
  showDailyQuestion();
}

function showDailyQuestion() {
  const question = dailyQuestions[dailyIndex];
  dailyAnswered = false;
  document.getElementById("daily-status").textContent = "Question " + (dailyIndex + 1) + " of " + dailyQuestions.length;
  document.getElementById("daily-prompt").textContent = question.prompt;
  document.getElementById("daily-feedback").innerHTML = "";
  document.getElementById("daily-next").hidden = true;

  // The globe: big and tappable for "tap it" questions, a panel otherwise.
  const slot = document.getElementById("daily-globe-slot");
  slot.classList.toggle("tall", question.type === "locate");
  placeGlobe("daily-globe-slot");
  clearWorldMarks();
  worldOnTap = question.type === "locate" ? dailyTap : null;
  if (question.type === "locate") {
    jumpToRegion("all");
  } else if (question.type === "city") {
    jumpToRegion("all"); // showing the city's country would give the answer away
  } else {
    markCountry(question.country.code, "is-focus");
    if (question.other) markCountry(question.other.code, "is-other");
    glideToCountry(question.country.code);
  }

  const box = document.getElementById("daily-choices");
  box.innerHTML = "";
  (question.choices || []).forEach(function (choice) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = choice.label;
    button.addEventListener("click", function () { answerDaily(choice.right, button); });
    box.appendChild(button);
  });

  startQuestion({ timer: DIFFICULTY.geo[DAILY_LEVEL].timer, onTimeout: function () { answerDaily(false, null, true); } });
}

function dailyTap(code) {
  if (dailyAnswered) return;
  if (code === null) {
    document.getElementById("daily-feedback").innerHTML = "<p>That's the sea. Tap a country.</p>";
    return;
  }
  const question = dailyQuestions[dailyIndex];
  if (code !== question.country.code) {
    markCountry(code, "is-wrong");
    if (countryByCode(code)) labelCountry(code, countryByCode(code).name);
  }
  answerDaily(code === question.country.code, null);
}

function answerDaily(right, clicked, timedOut) {
  if (dailyAnswered) return;
  dailyAnswered = true;
  const question = dailyQuestions[dailyIndex];
  if (question.city) recordAnswer("city", question.city.id, right, DAILY_LEVEL);
  else recordAnswer("country", question.country.code, right, DAILY_LEVEL);
  scoreAnswer(right);
  if (right) {
    dailyScore = dailyScore + 1;
  } else {
    dailyMissedCodes.push(question.country.code);
    dailyMissedLines.push(question.lesson);
  }

  document.querySelectorAll("#daily-choices .choice").forEach(function (button, i) {
    button.disabled = true;
    if (question.choices[i].right) button.classList.add("is-right");
  });
  if (clicked && !right) clicked.classList.add("is-wrong");

  // Show the answer on the globe.
  markCountry(question.country.code, right ? "is-right" : "is-focus");
  if (question.city) {
    addPin(question.city.lon, question.city.lat, right ? "is-right" : "is-wrong");
    labelAt(question.city.lon, question.city.lat, question.city.name);
    glideToCountry(question.country.code);
  } else if (question.type === "locate") {
    markCountry(question.country.code, "is-right");
    labelCountry(question.country.code, question.country.name);
    showCountry(question.country.code);
  }
  if (!right) shakeGlobe();

  const feedback = document.getElementById("daily-feedback");
  feedback.className = "feedback " + (right ? "right" : "wrong");
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = (right ? "✓ Correct! " : timedOut ? "⏱ Time's up! " : "✗ ") + question.lesson;

  const next = document.getElementById("daily-next");
  next.textContent = dailyIndex === dailyQuestions.length - 1 ? "See results" : "Next question →";
  next.hidden = false;
  next.focus({ preventScroll: true });
}

function nextDaily() {
  dailyIndex = dailyIndex + 1;
  if (dailyIndex === dailyQuestions.length) finishDaily();
  else showDailyQuestion();
}

function finishDaily() {
  finishRoundFeel();
  worldOnTap = null;
  // Save today's best and the best ever (by score, then by points).
  const result = { score: dailyScore, points: feelPoints, day: dailyDay };
  const better = function (a, b) { return !b || a.score > b.score || (a.score === b.score && a.points > b.points); };
  const newToday = better(result, progress.daily[dailyDay]);
  if (newToday) progress.daily[dailyDay] = result;
  if (better(result, progress.daily.best)) progress.daily.best = result;
  saveProgress();

  document.getElementById("daily-summary").textContent =
    dailyScore + " / " + dailyQuestions.length + " right · " + roundSummaryText() + (newToday && dailyScore > 0 ? " · 🏆 Today's best!" : "");
  const best = progress.daily.best;
  document.getElementById("daily-best").textContent = "Best ever: " + best.score + " / 10 · " +
    best.points.toLocaleString("en") + " pts (" + best.day + "). New questions tomorrow!";

  const review = document.getElementById("daily-review");
  review.innerHTML = dailyMissedLines.length === 0 ? "<p>A perfect day. Brilliant!</p>" : "<h2>To remember</h2>";
  dailyMissedLines.forEach(function (line) {
    const item = document.createElement("p");
    item.className = "review-item";
    item.textContent = line;
    review.appendChild(item);
  });
  location.hash = "globe-daily-results";
  showScreen();
  showMissedOnGlobe("daily-results-globe", dailyMissedCodes);
}

// The Daily Challenge card on the Globe menu says whether you've played today.
function updateDailyCard() {
  const todays = progress.daily[today()];
  document.getElementById("daily-card-status").textContent = todays
    ? "Today's best: " + todays.score + " / 10 · " + todays.points.toLocaleString("en") + " pts. Play again?"
    : "10 mixed questions, the same for everyone today";
}

// ----- Connect the buttons -----
document.getElementById("daily-start").addEventListener("click", startDaily);
document.getElementById("daily-again").addEventListener("click", startDaily);
document.getElementById("daily-next").addEventListener("click", nextDaily);
window.addEventListener("hashchange", function () { if (location.hash === "#globe") updateDailyCard(); });
updateDailyCard();

// Opened (or refreshed) in the middle of a challenge? Go back to the Globe menu.
if (location.hash === "#globe-daily-play" || location.hash === "#globe-daily-results") {
  location.hash = "globe";
}
