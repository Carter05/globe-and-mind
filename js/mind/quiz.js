// ===== Practice and Timed test =====
// Both modes share one question screen (#mind-quiz):
//   "practice" – shows the worked answer after every question, and goes on for ever
//   "timed"    – TEST_LENGTH questions against a stopwatch, results at the end

const TEST_LENGTH = 10; // number of questions in a timed test

let mode = "practice";    // "practice" or "timed"
let chosenTrick = "mixed"; // "mixed", or one trick's name
let question = null;       // the current question (see questions.js)
let score = 0;             // answers right so far
let asked = 0;             // answers given so far
let mistakes = [];         // timed test: wrong answers, shown at the end
let startTime = 0;         // when the timed test began (in milliseconds)
let timer = null;          // the stopwatch that updates the screen every second

// Adds every trick to both dropdowns (they already contain "Mixed").
function fillTrickMenus() {
  document.querySelectorAll(".trick-select").forEach(function (select) {
    TRICKS.forEach(function (trick, index) {
      const option = document.createElement("option");
      option.value = trick.name;
      option.textContent = (index + 1) + ". " + trick.name;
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

  const label = chosenTrick === "mixed" ? "Mixed" : chosenTrick;
  document.getElementById("quiz-title").textContent =
    (mode === "timed" ? "Timed test: " : "Practice: ") + label;
  document.getElementById("quiz-back").href = "#mind-" + mode;
  document.getElementById("quiz-howto").textContent = mode === "timed"
    ? "Answer " + TEST_LENGTH + " questions as fast as you can. Mistakes are shown at the end."
    : "Type your answer. After each one you'll see how the trick works it out.";
  document.getElementById("quiz-feedback").innerHTML = "";

  location.hash = "mind-quiz";
  showScreen(); // show it straight away, so the answer box can be focused

  clearInterval(timer);
  startTime = Date.now();
  if (mode === "timed") {
    timer = setInterval(updateStatus, 1000); // tick the stopwatch every second
  }
  newQuestion();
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
  question = makeQuestion();
  drawMaths(question.question, document.getElementById("quiz-question"));

  // Yes/No questions get two buttons; all others get the answer box.
  const isYesNo = question.kind === "yesno";
  document.getElementById("quiz-form").hidden = isYesNo;
  document.getElementById("quiz-yesno").hidden = !isYesNo;

  const input = document.getElementById("quiz-answer");
  input.value = "";
  input.inputMode = question.kind === "decimal" ? "decimal" : "numeric";
  input.placeholder = question.kind === "decimal" ? "3 decimal places" : "Your answer";

  setAnswerLocked(false);
  document.getElementById("quiz-next").hidden = true;
  if (mode === "practice") {
    document.getElementById("quiz-feedback").innerHTML = "";
  }
  updateStatus();
  if (!isYesNo) input.focus(); // opens the number keypad on phones
}

function isCorrect(text) {
  if (question.kind === "yesno") return text === question.answer;
  const guess = Number(text);
  if (question.kind === "decimal") return Math.abs(guess - question.answer) < 0.001;
  return guess === question.answer;
}

function submitAnswer(text) {
  text = text.replace(/[,\s]/g, ""); // allow "1,192" or "1 192"
  if (text === "") return;           // ignore empty answers

  const right = isCorrect(text);
  recordAnswer("trick", question.trick, right);
  asked = asked + 1;
  if (right) {
    score = score + 1;
  } else {
    mistakes.push({ question: question, given: text });
  }

  if (mode === "practice") {
    showWorkedAnswer(right);
    setAnswerLocked(true);
    updateStatus();
    const next = document.getElementById("quiz-next");
    next.hidden = false;
    next.focus();
  } else {
    // Timed: just a quick ✓ or ✗, then straight on.
    const feedback = document.getElementById("quiz-feedback");
    feedback.className = "feedback " + (right ? "right" : "wrong");
    feedback.innerHTML = `<p>${right ? "✓ Right" : "✗ Wrong"}</p>`;
    if (asked === TEST_LENGTH) {
      finishTest();
    } else {
      newQuestion();
    }
  }
}

// Practice: say right/wrong, then show the trick's worked steps in KaTeX.
function showWorkedAnswer(right) {
  const feedback = document.getElementById("quiz-feedback");
  feedback.className = "feedback " + (right ? "right" : "wrong");
  feedback.innerHTML =
    `<p>${right ? "✓ Correct!" : "✗ Not quite. Here's how it works:"}</p>` +
    `<div class="feedback-maths"></div>`;
  drawMaths(question.solution, feedback.querySelector(".feedback-maths"));
}

function finishTest() {
  clearInterval(timer);
  const seconds = Math.round((Date.now() - startTime) / 1000);
  document.getElementById("results-summary").textContent =
    score + " / " + TEST_LENGTH + " right in " + formatTime(seconds);
  const label = "Timed test · " + (chosenTrick === "mixed" ? "Mixed" : chosenTrick);
  showNewBest("results-summary", recordBest("timed:" + chosenTrick, label, score, TEST_LENGTH, seconds));

  // List each mistake: what you wrote, then the worked answer.
  const review = document.getElementById("results-review");
  review.innerHTML = mistakes.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>Your mistakes</h2>";
  mistakes.forEach(function (mistake) {
    const item = document.createElement("div");
    item.className = "review-item";
    item.innerHTML = `<p class="you-wrote"></p><div class="review-maths"></div>`;
    drawMaths(youWroteTex(mistake.given), item.querySelector(".you-wrote"));
    drawMaths(mistake.question.solution, item.querySelector(".review-maths"));
    review.appendChild(item);
  });

  location.hash = "mind-results";
}

// Practice: "Score: 3 / 5". Timed: "Question 4 of 10 · 0:23".
function updateStatus() {
  const status = document.getElementById("quiz-status");
  if (mode === "practice") {
    status.textContent = "Score: " + score + " / " + asked;
    return;
  }
  if (location.hash !== "#mind-quiz") {
    clearInterval(timer); // the player left the test, so stop the stopwatch
    return;
  }
  const seconds = Math.floor((Date.now() - startTime) / 1000);
  status.textContent = "Question " + (asked + 1) + " of " + TEST_LENGTH + " · " + formatTime(seconds);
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
document.getElementById("quiz-next").addEventListener("click", newQuestion);
document.getElementById("quiz-form").addEventListener("submit", function (event) {
  event.preventDefault(); // stop the form from reloading the page
  submitAnswer(document.getElementById("quiz-answer").value);
});
document.querySelectorAll("#quiz-yesno button").forEach(function (button) {
  button.addEventListener("click", function () { submitAnswer(button.dataset.answer); });
});

// If the page is opened (or refreshed) in the middle of a quiz, there's no quiz
// running any more, so go back to the Mind menu.
if (location.hash === "#mind-quiz" || location.hash === "#mind-results") {
  location.hash = "mind";
}
