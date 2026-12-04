// ===== The "Learn" screen and the lesson page =====
// Learn lists every trick under its group (from tricks.js). Tapping one opens its lesson
// (#mind-lesson): how it works and a worked example, then "Practise this trick".

let lessonTrick = null; // the trick whose lesson is open

function buildTrickList() {
  const list = document.getElementById("trick-list");
  TRICK_GROUPS.forEach(function (group) {
    const heading = document.createElement("h2");
    heading.textContent = group;
    list.appendChild(heading);
    tricksInGroup(group).forEach(function (trick) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "option mind lesson-link";
      row.innerHTML = "<strong></strong><small></small>";
      row.querySelector("strong").textContent = trick.name;
      katex.render(trick.example, row.querySelector("small"), { throwOnError: false });
      row.addEventListener("click", function () { openLesson(trick.name, "#mind-learn"); });
      list.appendChild(row);
    });
  });
}

// Opens a trick's lesson. backTo: where "← Back" goes (Learn, or Times tables & division).
function openLesson(name, backTo) {
  lessonTrick = TRICKS.find(function (trick) { return trick.name === name; });
  const back = document.getElementById("lesson-back");
  back.href = backTo || "#mind-learn";
  back.textContent = backTo === "#mind-basics" ? "← Times tables & division" : "← Learn";
  document.getElementById("lesson-group").textContent = lessonTrick.group;
  document.getElementById("lesson-title").textContent = lessonTrick.name;

  const body = document.getElementById("lesson-body");
  body.innerHTML = '<p class="lesson-how"></p><div class="lesson-example"></div>';
  body.querySelector(".lesson-how").innerHTML = lessonTrick.how;
  renderMathInElement(body.querySelector(".lesson-how"), { delimiters: [{ left: "\\(", right: "\\)", display: false }] });
  drawMaths(lessonTrick.example, body.querySelector(".lesson-example"));
  location.hash = "mind-lesson";
}

// Starts Practice with one trick, as if it was picked in the Practice screen's menu.
function startPracticeWith(name) {
  document.getElementById("practice-trick").value = name;
  updateMixPanelVisibility();
  startQuiz("practice");
}

buildTrickList();
document.getElementById("lesson-practise").addEventListener("click", function () {
  startPracticeWith(lessonTrick.name);
});
// Opened (or refreshed) with no lesson chosen: go to the list.
if (location.hash === "#mind-lesson") location.hash = "mind-learn";
