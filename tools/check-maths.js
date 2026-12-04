// Checks every maths question maker: node tools/check-maths.js [how many per trick and level]
//
// For every trick, at Easy, Medium and Hard, it makes 200 random questions (or the number
// you give) and checks:
//   1. the answer, worked out again here straight from the question text (not from the trick)
//   2. every step of the worked solution: all the parts joined by "=" must be equal,
//      doubling/halving chains must really double/halve, and "a | b | c" layouts must add up
//   3. the solution ends with the answer
//   4. KaTeX can draw the question and the solution without errors
// It prints a line per trick and exits with an error code if anything is wrong.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const perTrick = Number(process.argv[2]) || 200;
const katex = require(path.join(root, "vendor/katex/katex.min.js"));

// Load the app's own files into a sandbox, with tiny stand-ins for the browser bits.
const sandbox = { console: console, Math: Math, Number: Number, String: String };
vm.createContext(sandbox);
vm.runInContext(`
  let level = "medium";
  function getDifficulty() { return level; }
  let randomSource = Math.random;
  function randomInt(min, max) { return Math.floor(randomSource() * (max - min + 1)) + min; }
  function pick(list) { return list[randomInt(0, list.length - 1)]; }
  const progress = { unlockedChecked: true, unlocked: {}, items: {} };
  function saveProgress() {}
`, sandbox);
["js/difficulty.js", "js/mind/tricks.js", "js/mind/questions.js", "js/mind/lessons.js"].forEach(function (file) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox, { filename: file });
});
const run = function (code) { return vm.runInContext(code, sandbox); };

// "12 \times 4" → 48. Returns null when the TeX isn't plain arithmetic.
function evaluate(tex) {
  let text = tex
    .replace(/\\dfrac\{([^{}]+)\}\{([^{}]+)\}/g, "(($1)/($2))")
    .replace(/\\times/g, "*").replace(/\\div/g, "/")
    .replace(/\{\+\}/g, "+")
    .replace(/\^\{?2\}?/g, "**2")
    .replace(/\\[,;! ]/g, "").replace(/\\quad/g, "")
    .replace(/\s+/g, "");
  if (!/^[0-9+\-*/().]+$/.test(text) || !/[0-9]/.test(text)) return null;
  try {
    const value = Function('"use strict"; return (' + text + ");")();
    return typeof value === "number" && isFinite(value) ? value : null;
  } catch (error) {
    return null;
  }
}

const close = function (a, b) { return Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)); };

// The answer worked out straight from the question text.
function answerFromQuestion(q) {
  const t = q.question.replace(/ = \{\?\}$/, "");
  let m;
  if ((m = t.match(/^\\text\{Is \}(\d+)\\text\{ divisible by \}(\d+)/))) return Number(m[1]) % Number(m[2]) === 0 ? "yes" : "no";
  if ((m = t.match(/Doubling time at \}(\d+)\\%/))) return 72 / Number(m[1]);
  if ((m = t.match(/Doubles in \}(\d+)\\text\{ years/))) return 72 / Number(m[1]);
  if ((m = t.match(/^(\d+)\\%\\text\{ of \}(\d+)$/))) return Number(m[1]) * Number(m[2]) / 100;
  if ((m = t.match(/^\\dfrac\{(\d+)\}\{(\d+)\}$/))) return Number(m[1]) / Number(m[2]);
  return evaluate(t);
}

// Checks one statement like "a = b = c" (all parts that are plain arithmetic must be equal).
function checkEquals(statement, problems) {
  const parts = statement.split("=").map(function (part) { return part.trim(); }).filter(Boolean);
  const values = parts.map(evaluate).filter(function (value) { return value !== null; });
  for (let i = 1; i < values.length; i++) {
    if (!close(values[i], values[0])) problems.push("not equal: " + statement);
  }
}

// "7 \,\vert\, 15 \,\vert\, 17 \,\vert\, 9" → 7000 + 1500 + 170 + 9 (each part one place, carrying).
// Near 100 uses two places for the right-hand part: "93 | 12" → 9312.
function barValue(tex, trick) {
  const parts = tex.split(/\\vert|\|/).map(function (part) { return evaluate(part); });
  if (parts.some(function (value) { return value === null; })) return null;
  if (trick === "Near 100") return parts[0] * 100 + parts[1];
  return parts.reduce(function (total, value) { return total * 10 + value; }, 0);
}

function checkSolution(q, problems) {
  // The solution must end with the answer.
  const sol = q.solution;
  if (q.kind === "yesno") {
    if (!sol.endsWith("\\text{" + q.answer + "}")) problems.push("solution doesn't end with " + q.answer);
  } else if (q.kind === "decimal" && /\\ldots$/.test(sol)) {
    const shown = Number(sol.match(/([0-9.]+)\\ldots$/)[1]);
    if (Math.abs(shown - q.answer) > 1e-6) problems.push("decimal shown wrong: " + sol);
  } else {
    const end = sol.match(/(-?[0-9.]+)(\\text\{ years\}|\\%)?$/);
    if (!end || !close(Number(end[1]), q.answer)) problems.push("solution doesn't end with the answer " + q.answer + ": " + sol);
  }
  // Every step. Split into statements at ⇒, ";" and ":" (a label like "35^2:" isn't a sum).
  checkSteps(sol, q.trick, problems);
}

// Checks every step in a piece of worked TeX (a solution, or a lesson example step).
function checkSteps(sol, trick, problems) {
  const q = { trick: trick };
  // "16\%\text{ of }50" means 16 × 50 ÷ 100.
  const steps = sol.replace(/(\d+)\\%\\text\{ of \}(\d+)/g, "($1*$2/100)");
  steps.split(/\\Rightarrow|;|:\\ |\\approx|\\text\{check \}/).forEach(function (statement) {
    if (!statement.trim()) return;
    // Words (\text{...}) end a step, e.g. "1+1+2 = 4, not a multiple of 3". With an arrow
    // ("… \text{(carry the 1s)} → 8679") the words are simply left out.
    if (!/\\rightarrow/.test(statement) && /\\text\{/.test(statement)) {
      statement.split(/\\text\{[^}]*\}/).forEach(function (piece) { checkEquals(piece, problems); });
      return;
    }
    statement = statement.replace(/\\text\{[^}]*\}/g, "").trim();
    // Chains: "37 → 74 → 148" must double (or halve) each time; otherwise both sides are equal.
    const links = statement.split(/\\rightarrow/);
    if (links.length > 1) {
      const values = links.map(function (link) { return evaluate(link.trim().replace(/=.*$/, "")); });
      const isChain = values.every(function (value) { return value !== null; });
      if (isChain && /Doubling|Halving/.test(q.trick)) {
        for (let i = 1; i < values.length; i++) {
          const want = /Doubling/.test(q.trick) ? values[i - 1] * 2 : values[i - 1] / 2;
          if (!close(values[i], want)) problems.push("chain step wrong: " + statement);
        }
        return;
      }
      const left = links[0].split("=").pop();
      const leftValue = /\\vert/.test(left) ? barValue(left, q.trick) : evaluate(left);
      const rightValue = evaluate(links[links.length - 1]);
      if (leftValue !== null && rightValue !== null && !close(leftValue, rightValue)) problems.push("→ step wrong: " + statement);
      links.forEach(function (link) { checkEquals(link, problems); });
      return;
    }
    // "a | b | c" layouts (Multiply by 11, Near 100): each must equal the next part.
    if (/\\vert/.test(statement)) {
      const parts = statement.split("=").map(function (part) {
        return /\\vert/.test(part) ? barValue(part, q.trick) : evaluate(part);
      }).filter(function (value) { return value !== null; });
      for (let i = 1; i < parts.length; i++) if (!close(parts[i], parts[0])) problems.push("| layout wrong: " + statement);
      return;
    }
    checkEquals(statement, problems);
  });
}

let failures = 0;
const names = run("TRICKS.map(function (t) { return t.name; })");
names.forEach(function (name) {
  if (!run("typeof QUESTION_MAKERS[" + JSON.stringify(name) + "]") === "function") {
    console.log("✗ " + name + ": no question maker");
    failures++;
    return;
  }
  const problems = [];
  ["easy", "medium", "hard"].forEach(function (level) {
    run('level = "' + level + '"');
    for (let i = 0; i < perTrick; i++) {
      const q = run("(function () { const q = QUESTION_MAKERS[" + JSON.stringify(name) + "](); q.trick = " + JSON.stringify(name) + "; return q; })()");
      const before = problems.length;
      const expected = answerFromQuestion(q);
      if (expected === null) problems.push("can't read the question: " + q.question);
      else if (q.kind === "yesno" ? expected !== q.answer : !close(expected, q.answer)) problems.push("wrong answer " + q.answer + " (should be " + expected + "): " + q.question);
      if (q.kind === "number" && !Number.isInteger(q.answer)) problems.push("not a whole number: " + q.answer);
      checkSolution(q, problems);
      [q.question, q.solution].forEach(function (tex) {
        try { katex.renderToString(tex, { displayMode: true, throwOnError: true }); }
        catch (error) { problems.push("KaTeX can't draw: " + tex); }
      });
      if (problems.length > before) problems[problems.length - 1] = "[" + level + "] " + problems[problems.length - 1];
    }
  });
  if (problems.length) {
    failures++;
    console.log("✗ " + name + ": " + problems.length + " problems, e.g.\n    " + Array.from(new Set(problems)).slice(0, 4).join("\n    "));
  } else {
    console.log("✓ " + name + ": " + perTrick * 3 + " questions OK");
  }
});
// Lessons: every worked example step must add up, every area grid cell must be
// row × column, and all their maths must draw. (Common mistakes are wrong on purpose: skipped.)
const lessons = run("LESSONS");
Object.keys(lessons).forEach(function (name) {
  const problems = [];
  const lesson = lessons[name];
  if (!names.includes(name)) problems.push("no trick with this name");
  if (lesson.examples.length !== 3) problems.push("needs 3 examples");
  const draw = function (tex) {
    try { katex.renderToString(tex, { displayMode: true, throwOnError: true }); }
    catch (error) { problems.push("KaTeX can't draw: " + tex); }
  };
  lesson.examples.forEach(function (example) {
    draw(example.q);
    example.steps.forEach(function (step) { draw(step.tex); checkSteps(step.tex, name, problems); });
  });
  lesson.why.visual.forEach(function (visual) {
    if (visual.tex) { draw(visual.tex); checkSteps(visual.tex, name, problems); }
    if (visual.area) {
      visual.area.rows.forEach(function (row, r) {
        visual.area.cols.forEach(function (col, c) {
          const want = Number(row) * Number(col);
          const cell = Number(visual.area.cells[r][c]);
          if (isFinite(want) && cell !== want) problems.push("area cell " + cell + " should be " + row + " × " + col + " = " + want);
          draw(visual.area.cells[r][c]);
        });
      });
    }
    if (visual.bar && visual.caption) draw(visual.caption);
  });
  lesson.mistakes.forEach(function (mistake) { draw(mistake.tex); });
  if (problems.length) {
    failures++;
    console.log("✗ Lesson " + name + ":\n    " + problems.slice(0, 4).join("\n    "));
  } else {
    console.log("✓ Lesson " + name + ": examples and pictures OK");
  }
});

// Every trick's lesson example and method must draw too.
run("TRICKS").forEach(function (trick) {
  try { katex.renderToString(trick.example, { throwOnError: true }); }
  catch (error) { failures++; console.log("✗ " + trick.name + ": example doesn't draw"); }
});
console.log(failures ? "\n" + failures + " problem(s) found." : "\nAll maths checks passed.");
process.exit(failures ? 1 : 0);
