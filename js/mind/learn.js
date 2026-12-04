// ===== The "Learn" screen and the lesson page =====
// Learn lists every trick under its group (from tricks.js), with its level and, for
// Medium and Hard tricks, whether it's unlocked. Tapping one opens its lesson (#mind-lesson).
// Easy tricks: how it works and a worked example. Medium and Hard tricks get the full
// lesson from js/mind/lessons.js (why, examples step by step, mistakes, guided practice,
// mastery check).

let lessonTrick = null;              // the trick whose lesson is open
let lessonBackTo = "#mind-learn";    // where the lesson's "← Back" goes

function buildTrickList() {
  const list = document.getElementById("trick-list");
  list.innerHTML = "";
  TRICK_GROUPS.forEach(function (group) {
    const heading = document.createElement("h2");
    heading.textContent = group;
    list.appendChild(heading);
    tricksInGroup(group).forEach(function (trick) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "option mind lesson-link";
      row.innerHTML = '<span class="lesson-link-top"><strong></strong><span class="badge"></span></span><small></small>';
      row.querySelector("strong").textContent = trick.name;
      const badge = row.querySelector(".badge");
      if (trick.level === "easy") {
        badge.textContent = "Easy";
      } else {
        badge.textContent = (trick.level === "hard" ? "Hard" : "Medium") + (isUnlocked(trick.name) ? " · 🔓" : " · 🔒");
      }
      katex.render(trick.example, row.querySelector("small"), { throwOnError: false });
      row.addEventListener("click", function () { openLesson(trick.name, "#mind-learn"); });
      list.appendChild(row);
    });
  });
}

// Opens a trick's lesson. backTo: where "← Back" goes (Learn, Times tables & division, Timed test).
function openLesson(name, backTo) {
  lessonTrick = TRICKS.find(function (trick) { return trick.name === name; });
  lessonBackTo = backTo || "#mind-learn";
  drawLesson();
  location.hash = "mind-lesson";
}

function drawLesson() {
  const back = document.getElementById("lesson-back");
  back.href = lessonBackTo;
  back.textContent = { "#mind-basics": "← Times tables & division", "#mind-timed": "← Timed test" }[lessonBackTo] || "← Learn";
  document.getElementById("lesson-group").textContent = lessonTrick.group;
  document.getElementById("lesson-title").textContent = lessonTrick.name;

  const body = document.getElementById("lesson-body");
  if (LESSONS[lessonTrick.name]) {
    drawFullLesson(lessonTrick, body);
    return;
  }
  body.innerHTML = '<p class="lesson-how"></p><div class="lesson-example"></div>';
  renderSay(body.querySelector(".lesson-how"), lessonTrick.how);
  drawMaths(lessonTrick.example, body.querySelector(".lesson-example"));
}

// Starts Practice with one trick, as if it was picked in the Practice screen's menu.
function startPracticeWith(name) {
  document.getElementById("practice-trick").value = name;
  updateMixPanelVisibility();
  startQuiz("practice");
}

document.getElementById("lesson-practise").addEventListener("click", function () {
  startPracticeWith(lessonTrick.name);
});
// Locks change after a mastery check, so redraw the list (and the open lesson) each time they're shown.
window.addEventListener("hashchange", function () {
  if (location.hash === "#mind-learn") buildTrickList();
  if (location.hash === "#mind-lesson" && lessonTrick) drawLesson();
});
buildTrickList();
// Opened (or refreshed) with no lesson chosen: go to the list.
if (location.hash === "#mind-lesson") location.hash = "mind-learn";
