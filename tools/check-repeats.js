// Checks that maths questions don't repeat: node tools/check-repeats.js [questions per trick]
//
// For every trick at Easy, Medium and Hard it asks 1,000 questions in a row through
// freshQuestion (js/mind/fresh.js), the way the app does, and counts:
//   pool     – how many different (non-boring) questions the trick can make (from 20,000 tries)
//   repeats  – questions that were already asked in the 200 before (should be 0, unless
//              the pool is smaller than that: then a question only comes back after
//              all the others, and "gap" shows how many questions came in between)
//   same     – the same main number twice in a row (should be 0)
//   boring   – × 1, × 10, numbers ending in 0, repeated digits (should be 0)
//   spread   – the main number's range cut into 5 equal slices: the share of questions in
//              each. 20% each is perfectly even; "ok" means no slice under 10% or over 35%.
//              A few tricks are uneven ON PURPOSE (see SHAPED): for those, the check is that
//              avoiding repeats doesn't bend the trick's own spread (each slice within 8 points).
// It prints a table, and exits with an error code if something is wrong.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const perTrick = Number(process.argv[2]) || 1000;

const sandbox = { console: console, Math: Math, Number: Number, String: String, Set: Set, Array: Array };
vm.createContext(sandbox);
vm.runInContext(`
  let level = "medium";
  function getDifficulty() { return level; }
  let randomSource = Math.random;
  function randomInt(min, max) { return Math.floor(randomSource() * (max - min + 1)) + min; }
  function pick(list) { return list[randomInt(0, list.length - 1)]; }
  const progress = { items: {}, recentQuestions: [] };
  function saveProgress() {}
`, sandbox);
["js/difficulty.js", "js/mind/tricks.js", "js/mind/questions.js", "js/mind/fresh.js"].forEach(function (file) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox, { filename: file });
});
const run = function (code) { return vm.runInContext(code, sandbox); };

// Tricks whose main numbers are uneven by design, and why.
const SHAPED = {
  "Percent swap": "the number depends on which easy percentage is picked",
  "Rule of 72": "the rates are the numbers that divide 72 (2, 3, 4, 6, 8, 9, 12, 18, 24, 36)",
  "Double and halve": "the first number is a multiple of 2, 4 or 8 to suit its partner",
  "Square near 50": "the numbers sit on both sides of 50, with a gap in the middle on Hard",
  "Round and fix": "the numbers sit just below round hundreds or thousands",
  "Near 100": "88, 90 and 99 are left out as boring",
  "Fraction to decimal": "the bottom numbers are 7 to 16, the top ones smaller"
};

const names = run("pathOrder()");
let problems = 0;
const pad = function (text, width) { text = String(text); return text + " ".repeat(Math.max(0, width - text.length)); };
console.log(pad("Trick", 30) + pad("Level", 8) + pad("pool", 7) + pad("repeats", 9) + pad("gap", 6) + pad("same", 6) + pad("boring", 8) + "spread (5 slices, %)");

names.forEach(function (name) {
  ["easy", "medium", "hard"].forEach(function (level) {
    run('level = "' + level + '"; progress.recentQuestions = []; freshAskedThisSession = new Set(); freshLastMain = null;');
    const N = JSON.stringify(name);
    // The pool: every different question the maker can make, and the range of main numbers.
    const raw = run("(function () { const seen = new Set(); let low = Infinity, high = -Infinity;" +
      " for (let i = 0; i < 20000; i++) { const q = QUESTION_MAKERS[" + N + "](); if (!isBoring(q, " + N + ")) seen.add(q.question);" +
      " const m = mainNumber(q); low = Math.min(low, m); high = Math.max(high, m); }" +
      " return [seen.size, low, high]; })()");
    const pool = raw[0], low = raw[1], high = raw[2];
    const sliceOf = function (main) { return high === low ? 0 : Math.min(4, Math.floor(5 * (main - low) / (high - low + 1e-9))); };
    // The trick's own spread (non-boring questions straight from the maker), for SHAPED tricks.
    const own = run("(function () { const out = []; for (let i = 0; i < 20000; i++) { const q = QUESTION_MAKERS[" + N + "]();" +
      " if (!isBoring(q, " + N + ")) out.push(mainNumber(q)); } return out; })()");
    const ownSlices = [0, 0, 0, 0, 0];
    own.forEach(function (main) { ownSlices[sliceOf(main)]++; });
    const ownShares = ownSlices.map(function (count) { return Math.round(100 * count / own.length); });
    // 1,000 questions in a row, the way the app asks them.
    const asked = run("(function () { const out = []; for (let i = 0; i < " + perTrick + "; i++) {" +
      " const q = freshQuestion(" + N + "); out.push([q.question, mainNumber(q), isBoring(q, " + N + ")]); } return out; })()");

    let repeats = 0, same = 0, boring = 0, gap = Infinity;
    const lastSeen = {};
    const slices = [0, 0, 0, 0, 0];
    asked.forEach(function (item, i) {
      if (lastSeen[item[0]] !== undefined) {
        const between = i - lastSeen[item[0]];
        gap = Math.min(gap, between);
        if (between <= 200) repeats++;
      }
      lastSeen[item[0]] = i;
      if (i > 0 && item[1] === asked[i - 1][1]) same++;
      if (item[2]) boring++;
      slices[sliceOf(item[1])]++;
    });
    const shares = slices.map(function (count) { return Math.round(100 * count / asked.length); });
    // Spread only means something with plenty of different main numbers.
    const distinctMains = new Set(asked.map(function (item) { return item[1]; })).size;
    const spreadOk = distinctMains < 10 || (SHAPED[name]
      ? shares.every(function (share, i) { return Math.abs(share - ownShares[i]) <= 8; })
      : shares.every(function (share) { return share >= 10 && share <= 35; }));
    // Repeats inside 200 are only allowed when there aren't enough different questions.
    const repeatsOk = repeats === 0 || pool <= 220;
    const ok = repeatsOk && same === 0 && boring === 0 && spreadOk;
    if (!ok) problems++;
    console.log(pad(name, 30) + pad(level, 8) + pad(pool, 7) + pad(repeats, 9) + pad(gap === Infinity ? "–" : gap, 6) +
      pad(same, 6) + pad(boring, 8) + (distinctMains < 10 ? "(only " + distinctMains + " main numbers)" : shares.join(" / ") +
      (SHAPED[name] ? "  (by design; the trick's own: " + ownShares.join(" / ") + ")" : "")) + (ok ? "" : "   ✗"));
  });
});
console.log("\nUneven by design:");
Object.keys(SHAPED).forEach(function (name) { console.log("  " + name + ": " + SHAPED[name]); });
console.log(problems ? "\n" + problems + " problem(s) found." : "\nNo repeats, near-repeats or boring questions, and the numbers are spread out.");
process.exit(problems ? 1 : 0);
