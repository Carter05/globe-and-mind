// ===== The Learning path (#mind-learn) and the lesson page (#mind-lesson) =====
// The path shows the 6 units from tricks.js (MATH_UNITS), each with a progress bar and its
// tricks in order (Easy → Medium → Hard). Every trick shows its difficulty and its status
// at the chosen difficulty: New (never tried), Learning, or Mastered (3 right in a row).
// "Continue" (here and on the Mind menu) always goes to the best next thing (nextStep).
// Tapping a trick opens its lesson. Easy tricks: how it works and a worked example.
// Medium and Hard tricks get the full lesson from js/mind/lessons.js.

let lessonTrick = null;              // the trick whose lesson is open
let lessonBackTo = "#mind-learn";    // where the lesson's "← Back" goes

const STATUS_WORDS = { new: "New", learning: "◐ Learning", mastered: "✓ Mastered" };
const LEVEL_WORDS = { easy: "Easy", medium: "Medium", hard: "Hard" };
const PATH_RETURN = ["#mind-learn", "← Learning path"]; // "← Back" for quizzes started from the path

// ----- What to do next -----
// 1. A trick you're slipping on (you'd got it right before, but missed it last time): practise it.
// 2. Otherwise the first trick on the path that isn't mastered: its lesson if it's new,
//    practice if you've started it.
// 3. Then the Mixed mastery activities.
// 4. Everything mastered: review the trick you practised longest ago.
function nextStep() {
  const order = pathOrder();
  const slipping = order.find(function (name) {
    const record = itemRecord("trick", name);
    return record && record.right > 0 && record.wrong > 0 && record.inRow === 0;
  });
  if (slipping) return { name: slipping, action: "practice", why: "Review: you missed it last time" };

  const next = order.find(function (name) { return itemState("trick", name) !== "mastered"; });
  if (next && itemState("trick", next) === "new") return { name: next, action: "lesson", why: "New trick" };
  if (next) return { name: next, action: "practice", why: "Get " + MASTERED_IN_A_ROW + " right in a row to master it" };

  const activity = MATH_UNITS[MATH_UNITS.length - 1].activities.find(function (item) {
    return itemState("trick", item.id) !== "mastered";
  });
  if (activity) return { name: activity.id, action: activity.mode, why: "Mixed mastery" };

  const oldest = order.slice().sort(function (a, b) {
    return (itemRecord("trick", a).last || "") < (itemRecord("trick", b).last || "") ? -1 : 1;
  })[0];
  return { name: oldest, action: "practice", why: "Review: keep it sharp" };
}

function runStep(step) {
  if (step.action === "lesson") openLesson(step.name, "#mind-learn");
  else if (step.action === "practice") startPracticeWith(step.name, PATH_RETURN);
  else startQuiz("fit", step.action); // "fit" or "spot" (Mixed mastery)
}

// Fills every Continue button (Learning path and Mind menu) with the next step.
function drawContinueButtons() {
  const step = nextStep();
  document.querySelectorAll(".continue-btn").forEach(function (button) {
    button.querySelector("strong").textContent = "Continue: " + step.name;
    button.querySelector("small").textContent = step.why;
  });
}

// ----- The path -----
function buildPath() {
  const path = document.getElementById("math-path");
  path.innerHTML = "";
  const upNext = nextStep().name;
  MATH_UNITS.forEach(function (unit, index) {
    const section = document.createElement("section");
    section.className = "unit";
    section.innerHTML = '<h2></h2><p class="howto"></p>' +
      '<div class="unit-progress"><div class="unit-bar"><span class="unit-mastered"></span><span class="unit-learning"></span></div><small></small></div>';
    section.querySelector("h2").textContent = (index + 1) + ". " + unit.title;
    section.querySelector(".howto").textContent = unit.blurb;

    // Each row: a trick (opens its lesson) or a Mixed mastery activity (starts it).
    const rows = unit.tricks.length
      ? tricksInUnit(unit).map(function (trick) {
          return { id: trick.name, level: trick.level, example: trick.example, go: function () { openLesson(trick.name, "#mind-learn"); } };
        })
      : unit.activities.map(function (activity) {
          return { id: activity.id, say: activity.say, go: function () { startQuiz("fit", activity.mode); } };
        });
    const counts = { new: 0, learning: 0, mastered: 0 };
    rows.forEach(function (item) {
      const status = itemState("trick", item.id);
      counts[status] = counts[status] + 1;
      section.appendChild(pathRow(item, status, item.id === upNext));
    });

    // Progress bar: mastered in green, learning in yellow, with the counts in words too.
    const total = rows.length;
    section.querySelector(".unit-mastered").style.width = (100 * counts.mastered / total) + "%";
    section.querySelector(".unit-learning").style.width = (100 * counts.learning / total) + "%";
    section.querySelector(".unit-progress small").textContent =
      counts.mastered + " of " + total + " mastered" + (counts.learning ? " · " + counts.learning + " learning" : "");
    path.appendChild(section);
  });
}

// One row of the path: name, difficulty, status, and a small example.
function pathRow(item, status, isNext) {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "option mind lesson-link" + (isNext ? " is-next" : "");
  row.innerHTML = '<span class="lesson-link-top"><strong></strong><span class="path-badges"></span></span><small></small>';
  row.querySelector("strong").textContent = item.id;
  const badges = row.querySelector(".path-badges");
  if (item.level) {
    const level = document.createElement("span");
    level.className = "badge level-" + item.level;
    level.textContent = LEVEL_WORDS[item.level] + (item.level !== "easy" && !isUnlocked(item.id) ? " · 🔒" : "");
    badges.appendChild(level);
  }
  const state = document.createElement("span");
  state.className = "badge status-" + status;
  state.textContent = isNext ? "Up next" : STATUS_WORDS[status];
  if (isNext) state.className = "badge status-next";
  badges.appendChild(state);
  if (item.example) katex.render(item.example, row.querySelector("small"), { throwOnError: false });
  else row.querySelector("small").textContent = item.say;
  row.addEventListener("click", item.go);
  return row;
}

// ----- One lesson -----

// Opens a trick's lesson. backTo: where "← Back" goes (the Learning path or the Timed test).
function openLesson(name, backTo) {
  lessonTrick = TRICKS.find(function (trick) { return trick.name === name; });
  lessonBackTo = backTo || "#mind-learn";
  drawLesson();
  location.hash = "mind-lesson";
}

function drawLesson() {
  const back = document.getElementById("lesson-back");
  back.href = lessonBackTo;
  back.textContent = { "#mind-timed": "← Timed test" }[lessonBackTo] || "← Learning path";
  const unit = unitOf(lessonTrick.name);
  document.getElementById("lesson-group").textContent = "Unit " + (MATH_UNITS.indexOf(unit) + 1) + " · " + unit.title;
  document.getElementById("lesson-title").textContent = lessonTrick.name;
  document.getElementById("lesson-timed").hidden = !isUnlocked(lessonTrick.name);

  const body = document.getElementById("lesson-body");
  if (LESSONS[lessonTrick.name]) {
    drawFullLesson(lessonTrick, body);
    return;
  }
  body.innerHTML = '<p class="lesson-badges"><span class="badge level-easy">Easy</span></p><p class="lesson-how"></p><div class="lesson-example"></div>';
  renderSay(body.querySelector(".lesson-how"), lessonTrick.how);
  drawMaths(lessonTrick.example, body.querySelector(".lesson-example"));
}

// Starts Practice with one trick, as if it was picked in the Practice screen's menu.
// returnTo: where "← Back" goes ([href, text]); leave it out for the lesson.
function startPracticeWith(name, returnTo) {
  document.getElementById("practice-trick").value = name;
  updateMixPanelVisibility();
  quizReturnTo = returnTo || ["#mind-lesson", "← Lesson"];
  startQuiz("practice");
}

// Starts a Timed test with one trick, as if it was picked in the Timed test menu.
function startTimedWith(name, returnTo) {
  document.getElementById("timed-trick").value = name;
  updateMixPanelVisibility();
  quizReturnTo = returnTo || ["#mind-lesson", "← Lesson"];
  startQuiz("timed");
}

document.getElementById("lesson-practise").addEventListener("click", function () {
  startPracticeWith(lessonTrick.name);
});
document.getElementById("lesson-timed").addEventListener("click", function () {
  startTimedWith(lessonTrick.name);
});
document.querySelectorAll(".continue-btn").forEach(function (button) {
  button.addEventListener("click", function () { runStep(nextStep()); });
});

// Statuses change after every answer, so redraw the path (and Continue) each time it's shown.
window.addEventListener("hashchange", function () {
  if (location.hash === "#mind-learn") buildPath();
  if (location.hash === "#mind-learn" || location.hash === "#mind") drawContinueButtons();
  if (location.hash === "#mind-lesson" && lessonTrick) drawLesson();
});
// The difficulty picker on the path changes what "mastered" means: redraw.
document.querySelector("#mind-learn .difficulty-picker").addEventListener("click", function () {
  setTimeout(function () { buildPath(); drawContinueButtons(); }, 0);
});
buildPath();
drawContinueButtons();
// Opened (or refreshed) with no lesson chosen: go to the path.
if (location.hash === "#mind-lesson") location.hash = "mind-learn";
