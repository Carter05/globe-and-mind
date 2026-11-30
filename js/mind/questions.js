// ===== Question makers for Practice and Timed test =====
// Each function makes ONE random question at the current maths difficulty and returns:
//   question – TeX shown to the player, e.g. "43 \times 11 = {?}"
//   solution – TeX shown afterwards, with the trick's steps, e.g. "27 \times 9 = 270 - 27 = 243"
//   answer   – the correct answer, worked out directly with JavaScript (e.g. n * 11)
//   kind     – how the answer is checked:
//                "number"  – a whole number, must match exactly
//                "decimal" – a decimal, must be within 0.001 (3 decimal places)
//                "yesno"   – the player taps Yes or No; answer is "yes" or "no"
//
// How big the numbers are comes from MATH_RANGES in js/difficulty.js: range("Multiply by 9")
// gives [smallest, biggest] for the current difficulty.
//
// String.raw`...` lets us write TeX like \times with one backslash, and ${...}
// still drops numbers into the text: String.raw`${n} \times 11` → "43 \times 11".
// randomInt(min, max) and pick(list) come from app.js.

// The current maths difficulty: "easy", "medium" or "hard".
function mathLevel() {
  return getDifficulty("math");
}

// [smallest, biggest] for a trick at the current difficulty (see MATH_RANGES).
function range(trickName) {
  return MATH_RANGES[trickName][mathLevel()];
}

// A random whole number inside a trick's range.
function inRange(trickName) {
  const r = range(trickName);
  return randomInt(r[0], r[1]);
}

// Builds the most common kind of question: "something = ?" with a whole-number answer.
function numberQuestion(tex, answer, solution) {
  return {
    question: tex + " = {?}",
    solution: solution,
    answer: answer,
    kind: "number"
  };
}

// Adds up all the digits of a number: digitSum(741) = 7 + 4 + 1 = 12.
function digitSum(n) {
  let sum = 0;
  String(n).split("").forEach(function (digit) {
    sum = sum + Number(digit);
  });
  return sum;
}

// 1. Multiply by 11. Two digits: add them and put the sum in the middle (carrying if 10+).
// Three digits (Hard): first digit | first+second | second+third | last digit.
function makeTimes11Question() {
  const name = "Multiply by 11";
  const carryShare = { easy: 0.25, medium: 0.5, hard: 0.5 }[mathLevel()]; // how often you need to carry
  const wantCarry = Math.random() < carryShare;
  const needsCarry = function (n) {
    const digits = String(n).split("").map(Number);
    return digits.some(function (d, i) { return i > 0 && d + digits[i - 1] >= 10; });
  };
  let n = inRange(name);
  for (let tries = 0; tries < 50 && needsCarry(n) !== wantCarry; tries++) n = inRange(name);
  // Steps: first digit | each pair of neighbouring digits added | last digit,
  // e.g. 789: 7 | 7+8 | 8+9 | 9 = 7 | 15 | 17 | 9, then carry the 1s to the left → 8679.
  const digits = String(n).split("").map(Number);
  const parts = [String(digits[0])];
  const sums = [String(digits[0])];
  for (let i = 1; i < digits.length; i++) {
    parts.push(digits[i - 1] + "{+}" + digits[i]);
    sums.push(String(digits[i - 1] + digits[i]));
  }
  parts.push(String(digits[digits.length - 1]));
  sums.push(String(digits[digits.length - 1]));
  const bar = String.raw`\,\vert\,`;
  const carried = needsCarry(n) ? String.raw`\ \text{(carry the 1s to the left)} \rightarrow ${n * 11}` : String.raw` = ${n * 11}`;
  return numberQuestion(String.raw`${n} \times 11`, n * 11,
    String.raw`${n} \times 11 = ` + parts.join(bar) + " = " + sums.join(bar) + carried);
}

// 2. Square a number ending in 5, e.g. 35²: 3 × 4 = 12, then write 25 → 1225.
function makeSquareEnding5Question() {
  const n = inRange("Square a number ending in 5"); // the digits before the 5
  const x = n * 10 + 5;
  return numberQuestion(String.raw`${x}^2`, x * x,
    String.raw`${x}^2:\ ${n} \times ${n + 1} = ${n * (n + 1)} \Rightarrow ${x * x}`);
}

// 3. Multiply by 5: halve, then × 10. Easy and Medium use even numbers; Hard allows
// odd ones, where half ends in .5.
function makeTimes5Question() {
  let n = inRange("Multiply by 5");
  if (mathLevel() !== "hard" && n % 2 === 1) n = n + 1;
  return numberQuestion(String.raw`${n} \times 5`, n * 5,
    String.raw`${n} \times 5 = ${n / 2} \times 10 = ${n * 5}`);
}

// 4. Multiply by 25: divide by 4, then × 100. Easy and Medium use multiples of 4;
// Hard uses any number, so the quarter can be a decimal (123 ÷ 4 = 30.75).
function makeTimes25Question() {
  const name = "Multiply by 25";
  const n = mathLevel() === "hard" ? inRange(name) : inRange(name) * 4;
  return numberQuestion(String.raw`${n} \times 25`, n * 25,
    String.raw`${n} \times 25 = ${n / 4} \times 100 = ${n * 25}`);
}

// 5. Multiply by 9: × 10, then take the number away.
function makeTimes9Question() {
  const n = inRange("Multiply by 9");
  return numberQuestion(String.raw`${n} \times 9`, n * 9,
    String.raw`${n} \times 9 = ${n * 10} - ${n} = ${n * 9}`);
}

// 6. Percent swap, e.g. 8% of 50 = 50% of 8 = 4.
// y is an easy percentage; x is chosen so the answer is a whole number.
function makePercentSwapQuestion() {
  const easyPercents = { easy: [10, 50], medium: [10, 20, 25, 50], hard: [4, 5, 20, 25, 50] }[mathLevel()];
  const biggestX = { easy: 96, medium: 200, hard: 400 }[mathLevel()];
  const y = pick(easyPercents);
  const step = 100 / y;
  const most = Math.max(1, Math.min(range("Percent swap")[1], Math.floor(biggestX / step)));
  let x = y;
  while (x === y) x = step * randomInt(1, most);
  const answer = (x * y) / 100;
  return numberQuestion(String.raw`${x}\%\text{ of }${y}`, answer,
    String.raw`${x}\%\text{ of }${y} = ${y}\%\text{ of }${x} = ${answer}`);
}

// 7. Difference of squares: two numbers that sit evenly around a round number m
// (a multiple of 10), d either side: (m − d)(m + d) = m² − d². E.g. 47 × 53, with m = 50, d = 3.
function makeDifferenceOfSquaresQuestion() {
  const m = 10 * (mathLevel() === "hard" ? randomInt(11, 19) : randomInt(2, 9));
  // d comes from MATH_RANGES, but stays well below m so both numbers have the same number of digits.
  const d = Math.min(inRange("Difference of squares"), Math.floor(m / 4));
  const a = m - d;
  const b = m + d;
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = (${m}-${d})(${m}+${d}) = ${m}^2 - ${d}^2 = ${m * m} - ${d * d} = ${a * b}`);
}

// 8. Near 100, e.g. 97 × 96 → 93 | 12. The right part is written as two digits; on Hard
// it can be 100 or more, and then it carries into the left part.
function makeNear100Question() {
  const a = inRange("Near 100");
  const b = inRange("Near 100");
  const left = a - (100 - b);
  const product = (100 - a) * (100 - b);
  const right = product < 100 ? String(product).padStart(2, "0") : String(product);
  const carry = product >= 100 ? String.raw` = ${left * 100} + ${product}` : "";
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b}:\ ${left} \,\vert\, ${right}${carry} = ${a * b}`);
}

// 9. Square near 50, e.g. 53² = 2800 + 9. d can be negative (47 = 50 − 3).
function makeSquareNear50Question() {
  const d = inRange("Square near 50") * (Math.random() < 0.5 ? -1 : 1);
  const n = 50 + d;
  return numberQuestion(String.raw`${n}^2`, n * n,
    String.raw`${n}^2 = ${(25 + d) * 100} + ${d * d} = ${n * n}`);
}

// 10. Round and fix, e.g. 298 × 4 = 1200 − 8.
function makeRoundAndFixQuestion() {
  const level = mathLevel();
  const rounded = level === "hard" ? 1000 * randomInt(1, 4) : 100 * (level === "easy" ? randomInt(1, 3) : randomInt(2, 9));
  const off = randomInt(1, level === "hard" ? 5 : level === "easy" ? 2 : 3);
  const n = rounded - off;
  const m = inRange("Round and fix");
  return numberQuestion(String.raw`${n} \times ${m}`, n * m,
    String.raw`${n} \times ${m} = ${rounded * m} - ${off * m} = ${n * m}`);
}

// 11. Left-to-right adding: add the biggest place values first, e.g. 476 + 358 = 700 + 120 + 14.
function makeLeftToRightQuestion() {
  const a = inRange("Left-to-right adding");
  const b = inRange("Left-to-right adding");
  const terms = [];
  for (let place = 1000; place >= 1; place = place / 10) {
    const sum = (Math.floor(a / place) % 10 + Math.floor(b / place) % 10) * place;
    if (sum > 0 || place === 1) terms.push(sum);
  }
  return numberQuestion(String.raw`${a} + ${b}`, a + b,
    String.raw`${a} + ${b} = ` + terms.join(" + ") + String.raw` = ${a + b}`);
}

// 12. Divisibility by 3. Half the numbers divide by 3, half don't.
function makeDivisibilityQuestion() {
  const wantYes = Math.random() < 0.5;
  let n = inRange("Divisibility rules");
  while ((n % 3 === 0) !== wantYes) {
    n = inRange("Divisibility rules");
  }
  const digits = String(n).split("").join("+"); // 741 → "7+4+1"
  const word = wantYes ? "yes" : "no";
  return {
    question: String.raw`\text{Is }${n}\text{ divisible by }3\text{?}`,
    solution: String.raw`${digits} = ${digitSum(n)} \Rightarrow \text{${word}}`,
    answer: word,
    kind: "yesno"
  };
}

// 13. Rule of 72. Rates always divide 72 exactly, so the answer is a whole number.
// Hard sometimes asks it backwards: "doubles in 6 years → what rate?".
function makeRuleOf72Question() {
  const r = range("Rule of 72");
  const rates = [2, 3, 4, 6, 8, 9, 12, 18, 24, 36].filter(function (rate) { return rate >= r[0] && rate <= r[1]; });
  const rate = pick(rates);
  if (mathLevel() === "hard" && Math.random() < 0.5) {
    const years = 72 / rate;
    return {
      question: String.raw`\begin{gathered}\text{Doubles in }${years}\text{ years}\\ \text{rate} \approx {?}\,\%\end{gathered}`,
      solution: String.raw`\dfrac{72}{${years}} = ${rate}\%`,
      answer: rate,
      kind: "number"
    };
  }
  return {
    question: String.raw`\begin{gathered}\text{Doubling time at }${rate}\%\\ \approx {?}\text{ years}\end{gathered}`,
    solution: String.raw`\dfrac{72}{${rate}} = ${72 / rate}\text{ years}`,
    answer: 72 / rate,
    kind: "number"
  };
}

// 14. Fraction to decimal, 1/7 to 1/16 (Hard: top numbers above 1, like 3/8). Checked to 3 places.
function makeFractionQuestion() {
  const d = inRange("Fraction to decimal");
  let top = 1;
  if (mathLevel() === "hard") {
    const options = [];
    for (let k = 2; k < d; k++) if (greatestCommonDivisor(k, d) === 1) options.push(k);
    top = pick(options);
  }
  const value = top / d;
  // Does the decimal stop within 6 places (like 0.125), or go on for ever (like 0.142857...)?
  const stops = Number(value.toFixed(6)) === value;
  const shown = stops ? String(value) : value.toFixed(6) + String.raw`\ldots`;
  return {
    question: String.raw`\dfrac{${top}}{${d}} = {?}`,
    solution: String.raw`\dfrac{${top}}{${d}} = ${shown}`,
    answer: value,
    kind: "decimal"
  };
}

function greatestCommonDivisor(a, b) {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

// 15. Split and multiply, e.g. 34 × 7 = 210 + 28. Medium splits 3-digit numbers
// (234 = 200 + 34); Hard multiplies two 2-digit numbers, splitting the second (27 = 20 + 7).
function makeSplitQuestion() {
  const level = mathLevel();
  let a = inRange("Split and multiply");
  if (level === "hard") {
    const b = randomInt(12, 99);
    const tens = b - (b % 10);
    const ones = b % 10 || 1;
    const bFixed = tens + ones;
    return numberQuestion(String.raw`${a} \times ${bFixed}`, a * bFixed,
      String.raw`${a} \times ${bFixed} = ${a} \times ${tens} + ${a} \times ${ones} = ${a * tens} + ${a * ones} = ${a * bFixed}`);
  }
  if (a % 10 === 0) a = a + randomInt(1, 9); // so there's something to split
  const b = randomInt(3, 9);
  const big = level === "easy" ? a - (a % 10) : a - (a % 100);
  const rest = a - big;
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = ${big * b} + ${rest * b} = ${a * b}`);
}

// Which question maker belongs to which trick (matched by the trick's name in tricks.js).
const QUESTION_MAKERS = {
  "Multiply by 11": makeTimes11Question,
  "Square a number ending in 5": makeSquareEnding5Question,
  "Multiply by 5": makeTimes5Question,
  "Multiply by 25": makeTimes25Question,
  "Multiply by 9": makeTimes9Question,
  "Percent swap": makePercentSwapQuestion,
  "Difference of squares": makeDifferenceOfSquaresQuestion,
  "Near 100": makeNear100Question,
  "Square near 50": makeSquareNear50Question,
  "Round and fix": makeRoundAndFixQuestion,
  "Left-to-right adding": makeLeftToRightQuestion,
  "Divisibility rules": makeDivisibilityQuestion,
  "Rule of 72": makeRuleOf72Question,
  "Fraction to decimal": makeFractionQuestion,
  "Split and multiply": makeSplitQuestion
};
