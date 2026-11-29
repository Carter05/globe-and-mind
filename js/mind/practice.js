// ===== The "Practice" screens =====
// Screen 1 (#mind-practice):    pick a trick
// Screen 2 (#mind-practice-go): answer questions for that trick

let currentTrick = null;    // the trick being practised
let currentQuestion = null; // { tex, answer } from questions.js
let score = 0;              // how many answered correctly
let asked = 0;              // how many answered in total

// Builds one button per trick. Tricks without a question maker are greyed out.
function buildPracticeMenu() {
  const list = document.getElementById("practice-list");

  TRICKS.forEach(function (trick, index) {
    const ready = QUESTION_MAKERS[trick.name] !== undefined;
    const button = document.createElement("button");
    button.className = "option mind";
    button.disabled = !ready;
    button.innerHTML =
      `<strong>${index + 1}. ${trick.name}</strong>` +
      `<small>${ready ? "Tap to start" : "Coming soon"}</small>`;
    button.addEventListener("click", function () {
      startPractice(trick);
    });
    list.appendChild(button);
  });
}

function startPractice(trick) {
  currentTrick = trick;
  score = 0;
  asked = 0;
  document.getElementById("practice-title").textContent = trick.name;
  updateScore();
  location.hash = "mind-practice-go";
  showScreen(); // show it straight away, so the answer box can be focused
  newQuestion();
}

function newQuestion() {
  currentQuestion = QUESTION_MAKERS[currentTrick.name]();

  katex.render(currentQuestion.tex + " = {?}", document.getElementById("practice-question"), {
    displayMode: true,
    throwOnError: false
  });

  // Reset the answer area for the new question.
  const input = document.getElementById("practice-answer");
  input.value = "";
  input.disabled = false;
  document.getElementById("practice-check").disabled = false;
  document.getElementById("practice-feedback").innerHTML = "";
  document.getElementById("practice-next").hidden = true;
  input.focus(); // opens the number keypad on phones
}

function checkAnswer(event) {
  event.preventDefault(); // stop the form from reloading the page

  const input = document.getElementById("practice-answer");
  const text = input.value.trim();
  if (text === "") return; // ignore empty answers

  const isRight = Number(text) === currentQuestion.answer;
  asked = asked + 1;
  if (isRight) score = score + 1;
  updateScore();

  // Show whether it was right, plus the full worked equation in KaTeX.
  const feedback = document.getElementById("practice-feedback");
  feedback.className = "feedback " + (isRight ? "right" : "wrong");
  feedback.innerHTML =
    `<p>${isRight ? "✓ Correct!" : "Not quite. The answer is:"}</p>` +
    `<div class="feedback-maths"></div>`;
  katex.render(currentQuestion.tex + " = " + currentQuestion.answer,
    feedback.querySelector(".feedback-maths"), { displayMode: true });

  // Lock the answer and offer the next question.
  input.disabled = true;
  document.getElementById("practice-check").disabled = true;
  const next = document.getElementById("practice-next");
  next.hidden = false;
  next.focus();
}

function updateScore() {
  document.getElementById("practice-score").textContent = score + " / " + asked;
}

buildPracticeMenu();
document.getElementById("practice-form").addEventListener("submit", checkAnswer);
document.getElementById("practice-next").addEventListener("click", newQuestion);

// If the page is opened (or refreshed) on the question screen with no trick chosen,
// go back to the trick menu.
if (location.hash === "#mind-practice-go" && currentTrick === null) {
  location.hash = "mind-practice";
}
