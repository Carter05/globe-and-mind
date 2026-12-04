// ===== Times tables & division (#mind-basics) =====
// Drills (times tables), multiplication and division strategies (each with Learn and
// Practise), and "Which strategy fits?": a problem appears, you pick the fastest
// strategy, then solve it (run by quiz.js in mode "fit").

// Strategies that also work for a problem made by another one. "Which strategy fits?"
// never offers the other one as a wrong choice, so there's only one right answer.
const FIT_CLASHES = [
  ["Double and halve", "Multiply by 5"],
  ["Double and halve", "Multiply by 15"],
  ["Double and halve", "Doubling (×2, ×4, ×8)"],
  ["Split and multiply", "Round and fix"],
  ["Split and multiply", "Multiply by 11"],
  ["Split and multiply", "Multiply by 12"],
  ["Split and multiply", "Multiply by 15"],
  ["Split and multiply", "Multiply by 9"],
  ["Split and multiply", "Doubling (×2, ×4, ×8)"],
  ["Round and fix", "Multiply by 9"],
  ["Multiply by 12", "Doubling (×2, ×4, ×8)"],
  ["Chunking", "Estimate first"],
  ["Chunking", "Times tables backwards"],
  ["Estimate first", "Times tables backwards"],
  ["Halving (÷2, ÷4, ÷8)", "Times tables backwards"],
  ["Halving (÷2, ÷4, ÷8)", "Chunking"],
  ["Divide by 5", "Times tables backwards"],
  ["Divide by 5", "Chunking"],
  ["Divide by 25", "Chunking"]
];

// The strategies "Which strategy fits?" asks about (yes/no divisibility isn't one to "solve").
function fitPool() {
  return basicsStrategies().filter(function (trick) { return trick.name !== "Divisibility rules"; })
    .map(function (trick) { return trick.name; });
}

// Do these two strategies both fit the same kind of problem?
function strategiesClash(a, b) {
  return FIT_CLASHES.some(function (pair) {
    return (pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a);
  });
}

// One row: name, a small worked example, and buttons.
function strategyRow(trick, buttons) {
  const row = document.createElement("div");
  row.className = "strategy-row";
  row.innerHTML = '<div class="strategy-text"><strong></strong><small></small></div><div class="strategy-buttons"></div>';
  row.querySelector("strong").textContent = trick.name;
  katex.render(trick.example, row.querySelector("small"), { throwOnError: false });
  buttons.forEach(function (button) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "pill";
    element.textContent = button[0];
    element.addEventListener("click", button[1]);
    row.querySelector(".strategy-buttons").appendChild(element);
  });
  return row;
}

function buildBasics() {
  tricksInGroup("Times tables").forEach(function (trick) {
    document.getElementById("basics-drills").appendChild(strategyRow(trick, [
      ["Practise", function () { startPracticeWith(trick.name); }],
      ["Timed", function () { startTimedWith(trick.name); }]
    ]));
  });
  basicsStrategies().forEach(function (trick) {
    const where = trick.group === "Dividing" ? "basics-divide" : "basics-multiply";
    document.getElementById(where).appendChild(strategyRow(trick, [
      ["Learn", function () { openLesson(trick.name, "#mind-basics"); }],
      ["Practise", function () { startPracticeWith(trick.name); }]
    ]));
  });
}

// Starts a Timed test with one trick, as if it was picked in the Timed test menu.
function startTimedWith(name) {
  document.getElementById("timed-trick").value = name;
  updateMixPanelVisibility();
  startQuiz("timed");
}

buildBasics();
document.getElementById("fit-start").addEventListener("click", function () { startQuiz("fit"); });
