// ===== Practice and Timed test =====
// Both modes share one question screen (#mind-quiz):
//   "practice" – shows the worked answer after every question, and goes on for ever
//   "timed"    – TEST_LENGTH questions against a stopwatch, results at the end
//   "fit"      – "Which strategy fits?" (Times tables & division): like practice, but you first
//                pick the fastest strategy for each problem (js/mind/basics.js)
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

let mode = "practice";    // "practice", "timed" or "fit"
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
let typed = "";            // the answer typed so far on the number pad
const MAX_TYPED = 12;      // longest answer you can type

// Adds every trick to both drop-downs, under a heading per group (they already
// contain "All tricks, mixed up" and "Custom mix").
function fillTrickMenus() {
  document.querySelectorAll(".trick-select").forEach(function (select) {
    TRICK_GROUPS.forEach(function (group) {
      const heading = document.createElement("optgroup");
      heading.label = group;
      tricksInGroup(group).forEach(function (trick) {
        const option = document.createElement("option");
        option.value = trick.name;
        option.textContent = trick.name;
        heading.appendChild(option);
      });
      select.appendChild(heading);
    });
  });
}

function startQuiz(newMode) {
  mode = newMode;
  chosenTrick = mode === "fit" ? "fit" : document.getElementById(mode + "-trick").value;
  score = 0;
  asked = 0;
  mistakes = [];

  document.getElementById("quiz-title").textContent = trickLabel(chosenTrick);
  const back = { practice: ["#mind-practice", "← Practice"], timed: ["#mind-timed", "← Timed test"],
                 fit: ["#mind-basics", "← Times tables & division"] }[mode];
  document.getElementById("quiz-back").href = back[0];
  document.getElementById("quiz-back").textContent = back[1];
  document.getElementById("quiz-spot-label").textContent = mode === "fit" ? "Which strategy is fastest?" : "Which trick fits?";
  // One short line. On phones the title is hidden, so this line also names the trick.
  document.getElementById("quiz-howto").innerHTML = '<span class="howto-trick"></span>' + (mode === "timed"
    ? TEST_LENGTH + " questions against the clock."
    : "Tap the answer, then Enter.");
  document.querySelector("#quiz-howto .howto-trick").textContent = trickLabel(chosenTrick) + " · ";
  if (mode === "fit") document.querySelector("#quiz-howto").lastChild.textContent = "Pick the strategy, then solve.";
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

// "mixed" → "All tricks, mixed up"; "custom" → the preset's name or "Custom mix".
function trickLabel(name) {
  if (name === "mixed") return "All tricks, mixed up";
  if (name === "custom") return matchingPreset() || "Custom mix";
  if (name === "fit") return "Which strategy fits?";
  return name;
}

// Is a random trick picked for each question? (All tricks, or a Custom mix.)
function isMixed() {
  return chosenTrick === "mixed" || chosenTrick === "custom" || chosenTrick === "fit";
}

// The tricks a mixed quiz picks from.
function mixPool() {
  if (chosenTrick === "custom") return customMix();
  if (chosenTrick === "fit") return fitPool();
  return TRICKS.map(function (trick) { return trick.name; });
}

// Mixed: pick a random trick each time. Otherwise: use the chosen trick.
function makeQuestion() {
  let name = chosenTrick;
  if (isMixed()) {
    name = pick(mixPool());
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

  setTyped("");
  // The decimal point key is only offered when the answer is a decimal.
  document.querySelector('#quiz-pad [data-key="."]').disabled = question.kind !== "decimal";

  setAnswerLocked(false);
  document.getElementById("quiz-form").classList.remove("is-right", "is-wrong", "shake");
  const next = document.getElementById("quiz-next");
  next.hidden = true;
  next.classList.remove("counting");
  clearFeedback();
  // Easy: the trick's method is always shown. Medium/Hard: hidden for now.
  if (mathSettings().hint === "always") showTrickHint();
  else hideTrickHint();

  // Hard + mixed: first spot the trick; the answer box appears afterwards.
  const spotting = chosenTrick === "fit" || (mathSettings().spotTheTrick && isMixed() && mixPool().length > 1);
  if (spotting) showSpotTheTrick();
  else showAnswerArea();

  updateStatus();
  startQuestion({
    timer: mathSettings().timer,
    onTimeout: function () { finishQuestion(false, null, true); }
  });
}

// Yes/No questions get two buttons; all others get the answer box and number pad.
function showAnswerArea() {
  document.getElementById("quiz-spot").hidden = true;
  const isYesNo = question.kind === "yesno";
  document.getElementById("quiz-form").hidden = isYesNo;
  document.getElementById("quiz-pad").hidden = isYesNo;
  document.getElementById("quiz-yesno").hidden = !isYesNo;
}

// ----- The number pad -----
// Shows what you've typed, or a grey reminder when nothing is typed yet.
function setTyped(text, placeholder) {
  typed = text;
  document.getElementById("quiz-mark").textContent = "";
  const shown = document.getElementById("quiz-answer");
  shown.textContent = typed || placeholder || (question && question.kind === "decimal" ? "3 decimal places" : "Your answer");
  shown.classList.toggle("placeholder", typed === "");
}

// One key: a digit, "-", ".", "Backspace" or "Enter". Used by the pad and the keyboard.
function pressKey(key) {
  if (questionOver || document.getElementById("quiz-pad").hidden) return;
  if (key === "Enter") {
    submitAnswer(typed);
  } else if (key === "Backspace") {
    setTyped(typed.slice(0, -1));
  } else if (key === "-") {
    setTyped(typed.startsWith("-") ? typed.slice(1) : "-" + typed); // minus switches the sign
  } else if (key === ".") {
    if (question.kind === "decimal" && !typed.includes(".")) setTyped((typed === "" || typed === "-" ? typed + "0" : typed) + ".");
  } else if (/^[0-9]$/.test(key) && typed.replace("-", "").length < MAX_TYPED) {
    setTyped(typed + key);
  }
}

// A quick "pressed" flash on a pad key (also when the computer keyboard is used).
function flashKey(key) {
  const button = document.querySelector('#quiz-pad [data-key="' + key + '"]');
  if (!button) return;
  button.classList.remove("pressed");
  void button.offsetWidth; // restart the animation
  button.classList.add("pressed");
}

// "Which trick fits?" with the real trick and 3 others.
function showSpotTheTrick() {
  document.getElementById("quiz-form").hidden = true;
  document.getElementById("quiz-pad").hidden = true;
  document.getElementById("quiz-yesno").hidden = true;
  document.getElementById("quiz-spot").hidden = false;
  // Wrong choices come from your mix when it has enough tricks, otherwise from all of them.
  const from = mixPool().length >= 4 ? mixPool() : Object.keys(QUESTION_MAKERS);
  const others = shuffle(from.filter(function (name) {
    return name !== question.trick && !strategiesClash(name, question.trick);
  })).slice(0, 3);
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

// The hint, in two parts: one worked example inside the question card (short, always in
// view), and the trick's full method (from tricks.js) further down. Maths typeset by KaTeX.
function showTrickHint() {
  const trick = TRICKS.find(function (t) { return t.name === question.trick; });
  const example = document.getElementById("quiz-example");
  example.innerHTML = '<span class="card-example-label">💡 Like this:</span> <span class="card-example-maths"></span>';
  katex.render(trick.example, example.querySelector(".card-example-maths"), { throwOnError: false });
  example.hidden = false;
  const hint = document.getElementById("quiz-hint");
  hint.innerHTML = "<strong>💡 " + trick.name + ":</strong> " + trick.how;
  renderMathInElement(hint, { delimiters: [{ left: "\\(", right: "\\)", display: false }] });
  hint.hidden = false;
}

function hideTrickHint() {
  document.getElementById("quiz-example").hidden = true;
  document.getElementById("quiz-hint").hidden = true;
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
  if (text === "" || text === "-" || text === "-0.") { // nothing typed yet: just wiggle the box
    shakeAnswer();
    return;
  }

  const right = isCorrect(text);
  // Medium: a wrong first try shows the hint, and you get one more go.
  if (!right && triesLeft > 0 && question.kind !== "yesno") {
    triesLeft = triesLeft - 1;
    showTrickHint();
    const feedback = document.getElementById("quiz-feedback");
    feedback.className = "feedback quiz-feedback wrong";
    feedback.innerHTML = "";
    setTyped("", "✗ Not yet: try again");
    shakeAnswer();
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
  document.getElementById("quiz-form").classList.add(right ? "is-right" : "is-wrong");
  // ✓ / ✗ right next to your answer, so it's seen even on a small phone.
  document.getElementById("quiz-mark").textContent = right ? "✓ " : timedOut ? "⏱ " : "✗ ";
  if (timedOut) setTypedKeepMark("Time's up");
  updateStatus();
  if (mode !== "timed") {
    // The pad isn't needed now: the worked steps and Next take its place, right under your answer.
    document.getElementById("quiz-pad").hidden = true;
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
  if (mode !== "timed") {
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

// Turns the number pad and Yes/No buttons on or off (the "." key stays off for whole numbers).
function setAnswerLocked(locked) {
  document.querySelectorAll("#quiz-pad button, #quiz-yesno button").forEach(function (button) {
    button.disabled = locked || (button.dataset.key === "." && question.kind !== "decimal");
  });
}

// Shows a word in the answer box without clearing the ✓ / ✗ mark.
function setTypedKeepMark(text) {
  const shown = document.getElementById("quiz-answer");
  if (typed === "") shown.textContent = text;
}

function shakeAnswer() {
  const box = document.getElementById("quiz-form");
  box.classList.remove("shake");
  void box.offsetWidth;
  box.classList.add("shake");
}

// Draws TeX as big, centred maths using KaTeX, then shrinks it if it's too wide to fit.
function drawMaths(tex, element) {
  katex.render(tex, element, { displayMode: true, throwOnError: false });
  fitMaths(element);
  // The maths fonts may still be loading the first time: measure again once they're ready.
  if (document.fonts) document.fonts.ready.then(function () { fitMaths(element); });
}

// Makes long maths smaller (down to half size) until it fits the width of its box.
function fitMaths(element) {
  const box = element.querySelector(".katex-display"); // scrolls sideways when the maths is too wide
  if (!box) return;
  box.style.fontSize = "";
  for (let size = 100; size > 50 && box.scrollWidth > box.clientWidth + 1; size = size - 6) {
    box.style.fontSize = (size - 6) + "%";
  }
}

// ----- Connect the buttons -----
fillTrickMenus();
updateMixPanelVisibility();
document.getElementById("practice-start").addEventListener("click", function () { startQuiz("practice"); });
document.getElementById("timed-start").addEventListener("click", function () { startQuiz("timed"); });
document.getElementById("results-again").addEventListener("click", function () { startQuiz("timed"); });
document.getElementById("quiz-next").addEventListener("click", goToNext);
// Number pad taps.
document.querySelectorAll("#quiz-pad button").forEach(function (button) {
  button.addEventListener("click", function () {
    if (progress.settings.padSound) playSound("tap", true);
    pressKey(button.dataset.key);
  });
});
// Computer keyboard: type digits straight in (no need to click a box first); Enter checks.
// "Captured" first, so these keys don't also trigger the 1–4 / Enter shortcuts in app.js.
document.addEventListener("keydown", function (event) {
  if (location.hash !== "#mind-quiz" || event.ctrlKey || event.metaKey || event.altKey) return;
  if (questionOver || document.getElementById("quiz-pad").hidden) return; // Enter/Space then mean "Next"
  let key = event.key === "," ? "." : event.key;
  if (key === "Delete") key = "Backspace";
  if (!/^([0-9]|-|\.|Backspace|Enter)$/.test(key)) return;
  event.preventDefault();
  flashKey(key);
  pressKey(key);
}, true);
document.querySelectorAll("#quiz-yesno button").forEach(function (button) {
  button.addEventListener("click", function () { submitAnswer(button.dataset.answer); });
});

// If the page is opened (or refreshed) in the middle of a quiz, there's no quiz
// running any more, so go back to the Mind menu.
if (location.hash === "#mind-quiz" || location.hash === "#mind-results") {
  location.hash = "mind";
}
