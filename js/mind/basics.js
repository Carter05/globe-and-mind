// ===== Mixed mastery: "Which strategy fits?" and "Name the trick" =====
// The last unit of the Learning path. A problem appears, you pick the trick (or the
// fastest strategy), then solve it. quiz.js runs both in mode "fit"; this file decides
// which tricks can be offered together.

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
  ["Divide by 25", "Chunking"],
  // Pairs outside "Which strategy fits?" that also make look-alike questions ("Name the trick")
  ["Square a number ending in 5", "Square near 50"],   // 45² is both
  ["Difference of squares", "Near 100"],
  ["Difference of squares", "Split and multiply"],
  ["Near 100", "Split and multiply"],
  ["Near 100", "Round and fix"],
  ["Multiply by 25", "Double and halve"],
  ["Multiply by 25", "Split and multiply"]
];

// The strategies "Which strategy fits?" asks about (yes/no divisibility isn't one to "solve").
function fitPool() {
  return basicsStrategies().filter(function (trick) { return trick.name !== "Divisibility rules"; })
    .map(function (trick) { return trick.name; });
}

// Units 1–3 of the Learning path: times tables, multiplying and dividing.
function isTimesOrDivide(name) {
  return [0, 1, 2].some(function (index) { return MATH_UNITS[index].tricks.includes(name); });
}

// Do these two strategies both fit the same kind of problem? A times-table drill question
// (e.g. 34 × 7) can be solved by any multiplying or dividing strategy, so drills clash with all of those.
function strategiesClash(a, b) {
  const isDrill = function (name) { return Boolean(trickByName(name) && trickByName(name).drill); };
  if ((isDrill(a) || isDrill(b)) && isTimesOrDivide(a) && isTimesOrDivide(b)) return true;
  return FIT_CLASHES.some(function (pair) {
    return (pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a);
  });
}

