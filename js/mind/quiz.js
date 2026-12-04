// ===== Practice and Timed test =====
// Both modes share one question screen (#mind-quiz):
//   "practice" – shows the worked answer after every question, and goes on for ever
//   "timed"    – TEST_LENGTH questions against a stopwatch, results at the end
// The maths difficulty (js/difficulty.js) decides:
//   hint  – Easy: the trick's method is shown with every question
//           Medium: shown after your first wrong try, and you get one more go
//           Hard: never
//   timer – seconds per question (0 = none)
//   spotTheTrick – Hard + "All tricks, mixed up": first pick which trick fits
// Points, combo and the per-question timer come from js/gamefeel.js.

const TEST_LENGTH = 10;     // number of questions in a timed test
const SPOT_BONUS = 50;      // extra points for spotting the right trick (Hard, mixed)
const TIMED_PAUSE_MS = 700; // timed test: how long ✓ / ✗ shows before the next question
const SWAP_MS = 160;        // the old question fades out this fast before the new one slides in

let mode = "practice";    // "practice" or "timed"
let chosenTrick = "mixed"; // "mixed", or one trick's name
let question = null;       // the current question (see questions.js)
let score = 0;             // answers right so far
let asked = 0;             // answers given so far
let mistakes = [];         // timed test: wrong answers, shown at the end
let startTime = 0;         // when the timed test began (in milliseconds)
let timer = null;          // the stopwatch that updates the screen every second
let triesLeft = 1;         // Medium gives one more try after a wrong answer
let questionOver = false;  // true once the current question has been answered
let autoNextTimer = null;  // waits, then brings the next question (see scheduleNext)

// Adds every trick to both dropdowns (they already contain "Mixed").
function fillTrickMenus() {
  document.querySelectorAll(".trick-select").forEach(function (select) {
    TRICKS.forEach(function (trick) {
      const option = document.createElement("option");
      option.value = trick.name;
      option.textContent = trick.name;
      select.appendChild(option);
    });
  });
}

function startQuiz(newMode) {
  mode = newMode;
  chosenTrick = document.getElementById(mode + "-trick").value;
  score = 0;
  asked = 0;
  mistakes = [];

  document.getElementById("quiz-title").textContent = trickLabel(chosenTrick);
  document.getElementById("quiz-back").href = "#mind-" + mode;
  document.getElementById("quiz-back").textContent = mode === "timed" ? "← Timed test" : "← Practice";
  document.getElementById("quiz-howto").textContent = mode === "timed"
    ? TEST_LENGTH + " questions against the clock."
    : "Answer, then see how the trick works it out.";
  clearFeedback();

  location.hash = "mind-quiz";
  showScreen(); // show it straight away, so the answer box can be focused

  clearInterval(timer);
  startTime = Date.now();
  if (mode === "timed") {
    timer = setInterval(updateStatus, 1000); // tick the stopwatch every second
  }
  startRound("quiz-hud");
  newQuestion();
}

// "mixed" → "All tricks, mixed up"; a trick's name stays as it is.
function trickLabel(name) {
  return name === "mixed" ? "All tricks, mixed up" : name;
}

// Mixed: pick a random trick each time. Otherwise: use the chosen trick.
function makeQuestion() {
  let name = chosenTrick;
  if (name === "mixed") {
    name = pick(Object.keys(QUESTION_MAKERS));
  }
  const made = QUESTION_MAKERS[name]();
  made.trick = name; // remember which trick, for saving progress
  return made;
}

function newQuestion() {
  clearTimeout(autoNextTimer);
  question = makeQuestion();
  questionOver = false;
  triesLeft = mathSettings().hint === "afterWrong" ? 1 : 0;
  drawMaths(question.question, document.getElementById("quiz-question"));
  const card = document.getElementById("quiz-card");
  card.classList.remove("is-right", "is-wrong", "q-out", "q-in");
  void card.offsetWidth; // restart the slide-in animation
  card.classList.add("q-in");

  const input = document.getElementById("quiz-answer");
  input.value = "";
  input.inputMode = question.kind === "decimal" ? "decimal" : "numeric";
  input.placeholder = question.kind === "decimal" ? "3 decimal places" : "Your answer";

  setAnswerLocked(false);
  const next = document.getElementById("quiz-next");
  next.hidden = true;
  next.classList.remove("counting");
  clearFeedback();
  // Easy: the trick's method is always shown. Medium/Hard: hidden for now.
  if (mathSettings().hint === "always") showTrickHint();
  else document.getElementById("quiz-hint").hidden = true;

  // Hard + mixed: first spot the trick; the answer box appears afterwards.
  const spotting = mathSettings().spotTheTrick && chosenTrick === "mixed";
  if (spotting) showSpotTheTrick();
  else showAnswerArea();

  updateStatus();
  startQuestion({
    timer: mathSettings().timer,
    onTimeout: function () { finishQuestion(false, null, true); }
  });
}

// Yes/No questions get two buttons; all others get the answer box.
function showAnswerArea() {
  document.getElementById("quiz-spot").hidden = true;
  const isYesNo = question.kind === "yesno";
  document.getElementById("quiz-form").hidden = isYesNo;
  document.getElementById("quiz-yesno").hidden = !isYesNo;
  if (!isYesNo) document.getElementById("quiz-answer").focus(); // opens the number keypad on phones
}

// "Which trick fits?" with the real trick and 3 others.
function showSpotTheTrick() {
  document.getElementById("quiz-form").hidden = true;
  document.getElementById("quiz-yesno").hidden = true;
  document.getElementById("quiz-spot").hidden = false;
  const others = shuffle(Object.keys(QUESTION_MAKERS).filter(function (name) { return name !== question.trick; })).slice(0, 3);
  const box = document.getElementById("quiz-spot-choices");
  box.innerHTML = "";
  shuffle([question.trick].concat(others)).forEach(function (name) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = name;
    button.addEventListener("click", function () { spotTrick(name, button); });
    box.appendChild(button);
  });
}

function spotTrick(name, clicked) {
  const right = name === question.trick;
  document.querySelectorAll("#quiz-spot-choices .choice").forEach(function (button) { button.disabled = true; });
  clicked.classList.add(right ? "is-right" : "is-wrong");
  const feedback = document.getElementById("quiz-feedback");
  feedback.className = "feedback quiz-feedback " + (right ? "right" : "wrong");
  feedback.innerHTML = "<p></p>";
  feedback.querySelector("p").textContent = right
    ? "✓ Yes, it's " + question.trick + "! +" + SPOT_BONUS + " points. Now answer it."
    : "✗ It's " + question.trick + ". Now answer it.";
  if (right) {
    feelPoints = feelPoints + SPOT_BONUS;
    updateHud();
    floatText("+" + SPOT_BONUS);
    playSound("right");
  } else {
    playSound("wrong");
  }
  setTimeout(showAnswerArea, 600);
}

// The trick's method (from tricks.js), with its maths typeset by KaTeX.
function showTrickHint() {
  const trick = TRICKS.find(function (t) { return t.name === question.trick; });
  const hint = document.getElementById("quiz-hint");
  hint.innerHTML = "<strong>💡 " + trick.name + ":</strong> " + trick.how;
  renderMathInElement(hint, { delimiters: [{ left: "\\(", right: "\\)", display: false }] });
  hint.hidden = false;
}

function isCorrect(text) {
  if (question.kind === "yesno") return text === question.answer;
  const guess = Number(text);
  if (question.kind === "decimal") return Math.abs(guess - question.answer) < 0.001;
  return guess === question.answer;
}

function submitAnswer(text) {
  if (questionOver) return;
  text = text.replace(/[,\s]/g, ""); // allow "1,192" or "1 192"
  if (text === "") return;           // ignore empty answers

  const right = isCorrect(text);
  // Medium: a wrong first try shows the hint, and you get one more go.
  if (!right && triesLeft > 0 && question.kind !== "yesno") {
    triesLeft = triesLeft - 1;
    showTrickHint();
    const feedback = document.getElementById("quiz-feedback");
    feedback.className = "feedback quiz-feedback wrong";
    feedback.innerHTML = "<p>✗ Not yet. Read the hint below and try once more.</p>";
    document.getElementById("quiz-answer").value = "";
    document.getElementById("quiz-answer").focus();
    playSound("wrong");
    return;
  }
  finishQuestion(right, text, false);
}

// The question is over: right, wrong, or time ran out.
function finishQuestion(right, given, timedOut) {
  if (questionOver) return;
  questionOver = true;
  recordAnswer("trick", question.trick, right);
  scoreAnswer(right);
  asked = asked + 1;
  if (right) {
    score = score + 1;
  } else {
    mistakes.push({ question: question, given: given, timedOut: timedOut });
  }

  setAnswerLocked(true);
  document.getElementById("quiz-card").classList.add(right ? "is-right" : "is-wrong");
  updateStatus();
  if (mode === "practice") {
    showWorkedAnswer(right, timedOut);
    const next = document.getElementById("quiz-next");
    next.hidden = false;
    next.focus({ preventScroll: true });
    // Comes by itself after the pause chosen in Settings; twice as long after a
    // mistake, so there's time to read the worked steps. 0 = wait for Next.
    const pause = progress.settings.autoNextMs;
    if (pause) scheduleNext(right ? pause : pause * 2);
  } else {
    // Timed: a quick ✓ or ✗, then straight on.
    const feedback = document.getElementById("quiz-feedback");
    feedback.className = "feedback quiz-feedback " + (right ? "right" : "wrong");
    feedback.innerHTML = `<p>${right ? "✓ Right" : timedOut ? "⏱ Time's up" : "✗ Wrong"}</p>`;
    autoNextTimer = setTimeout(goToNext, TIMED_PAUSE_MS);
  }
}

// Practice: the Next button shows a bar that runs down, then the next question comes.
function scheduleNext(ms) {
  const next = document.getElementById("quiz-next");
  next.style.setProperty("--wait", ms + "ms");
  next.classList.remove("counting");
  void next.offsetWidth; // restart the bar
  next.classList.add("counting");
  autoNextTimer = setTimeout(goToNext, ms);
}

// The old question fades out, then the next one slides in (or the results appear).
function goToNext() {
  clearTimeout(autoNextTimer);
  if (location.hash !== "#mind-quiz" || !questionOver) return; // left the quiz, or already moved on
  if (mode === "timed" && asked >= TEST_LENGTH) {
    finishTest();
    return;
  }
  document.getElementById("quiz-card").classList.add("q-out");
  questionOver = false; // stops a double tap from skipping two questions
  setTimeout(newQuestion, SWAP_MS);
}

// Empties the feedback area (it keeps its height, so nothing below jumps up and down).
function clearFeedback() {
  const feedback = document.getElementById("quiz-feedback");
  feedback.className = "feedback quiz-feedback";
  feedback.innerHTML = "";
}

// Practice: say right/wrong, then show the trick's worked steps in KaTeX.
function showWorkedAnswer(right, timedOut) {
  const feedback = document.getElementById("quiz-feedback");
  feedback.className = "feedback quiz-feedback " + (right ? "right" : "wrong");
  feedback.innerHTML =
    `<p>${right ? "✓ Correct!" : timedOut ? "⏱ Time's up. Here's how it works:" : "✗ Not quite. Here's how it works:"}</p>` +
    `<div class="feedback-maths"></div>`;
  drawMaths(question.solution, feedback.querySelector(".feedback-maths"));
}

function finishTest() {
  clearInterval(timer);
  finishRoundFeel();
  const seconds = Math.round((Date.now() - startTime) / 1000);
  document.getElementById("results-title").textContent = trickLabel(chosenTrick);
  showStats([
    [score + " / " + TEST_LENGTH, "right"],
    [formatTime(seconds), "time"],
    [feelPoints.toLocaleString("en"), "points"]
  ]);
  const label = "Timed test · " + trickLabel(chosenTrick);
  document.getElementById("results-best").hidden =
    !recordBest("timed:" + chosenTrick, label, score, TEST_LENGTH, seconds, feelPoints);

  // List each mistake: what you wrote (or that time ran out), then the worked answer.
  const review = document.getElementById("results-review");
  review.innerHTML = mistakes.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>Your mistakes</h2>";
  mistakes.forEach(function (mistake) {
    const item = document.createElement("div");
    item.className = "review-item";
    item.innerHTML = `<p class="you-wrote"></p><div class="review-maths"></div>`;
    if (mistake.timedOut) item.querySelector(".you-wrote").textContent = "⏱ Time ran out";
    else drawMaths(youWroteTex(mistake.given), item.querySelector(".you-wrote"));
    drawMaths(mistake.question.solution, item.querySelector(".review-maths"));
    review.appendChild(item);
  });

  location.hash = "mind-results";
}

// Results: a row of big numbers with a word under each, e.g. "8 / 10" over "right".
function showStats(stats) {
  const row = document.getElementById("results-stats");
  row.innerHTML = "";
  stats.forEach(function (stat) {
    const tile = document.createElement("div");
    tile.className = "stat";
    tile.innerHTML = "<strong></strong><span></span>";
    tile.querySelector("strong").textContent = stat[0];
    tile.querySelector("span").textContent = stat[1];
    row.appendChild(tile);
  });
}

// Practice: "3 / 5 right". Timed: "4 / 10 · 0:23".
function updateStatus() {
  const status = document.getElementById("quiz-status");
  if (mode === "practice") {
    status.textContent = asked === 0 ? "" : score + " / " + asked + " right";
    return;
  }
  if (location.hash !== "#mind-quiz") {
    clearInterval(timer); // the player left the test, so stop the stopwatch
    return;
  }
  const seconds = Math.floor((Date.now() - startTime) / 1000);
  status.textContent = Math.min(asked + 1, TEST_LENGTH) + " / " + TEST_LENGTH + " · " + formatTime(seconds);
}

// "You wrote: 1192" as TeX, so the player's answer is typeset like the rest of the maths.
// Only digits, a decimal point and a minus sign go into the TeX; words (yes/no) go in \text{}.
function youWroteTex(given) {
  const answer = /^-?[0-9.]+$/.test(given) ? given : "\\text{" + given.replace(/[^a-z]/gi, "") + "}";
  return "\\text{You wrote: }" + answer;
}

// 83 seconds → "1:23"
function formatTime(seconds) {
  const s = seconds % 60;
  return Math.floor(seconds / 60) + ":" + (s < 10 ? "0" : "") + s;
}

// Turns the answer box and buttons on or off.
function setAnswerLocked(locked) {
  document.querySelectorAll("#quiz-form input, #quiz-form button, #quiz-yesno button")
    .forEach(function (element) {
      element.disabled = locked;
    });
}

// Draws TeX as big, centred maths using KaTeX.
function drawMaths(tex, element) {
  katex.render(tex, element, { displayMode: true, throwOnError: false });
}

// ----- Connect the buttons -----
fillTrickMenus();
document.getElementById("practice-start").addEventListener("click", function () { startQuiz("practice"); });
document.getElementById("timed-start").addEventListener("click", function () { startQuiz("timed"); });
document.getElementById("results-again").addEventListener("click", function () { startQuiz("timed"); });
document.getElementById("quiz-next").addEventListener("click", goToNext);
document.getElementById("quiz-form").addEventListener("submit", function (event) {
  event.preventDefault(); // stop the form from reloading the page
  submitAnswer(document.getElementById("quiz-answer").value);
});
// When the keyboard opens for the answer box, keep the question in view.
document.getElementById("quiz-answer").addEventListener("focus", function () {
  setTimeout(function () {
    document.getElementById("quiz-question").scrollIntoView({ block: "center", behavior: "smooth" });
  }, 300); // wait for the keyboard to finish opening
});
document.querySelectorAll("#quiz-yesno button").forEach(function (button) {
  button.addEventListener("click", function () { submitAnswer(button.dataset.answer); });
});

// If the page is opened (or refreshed) in the middle of a quiz, there's no quiz
// running any more, so go back to the Mind menu.
if (location.hash === "#mind-quiz" || location.hash === "#mind-results") {
  location.hash = "mind";
}
