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
  // d comes from MATH_RANGES, but stays well below m so both numbers have the same number of
  // digits. Picked evenly from what's allowed (not squeezed to the limit, which would repeat it).
  const r = range("Difference of squares");
  const d = randomInt(r[0], Math.max(r[0], Math.min(r[1], Math.floor(m / 4))));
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

// 10. Round and fix, e.g. 298 × 4 = 1200 − 8, or 19 × 6 = 120 − 6.
function makeRoundAndFixQuestion() {
  const level = mathLevel();
  // Easy rounds to tens (19 × 6 = 20 × 6 − 6), Medium to hundreds, Hard to thousands.
  const rounded = level === "hard" ? 1000 * randomInt(1, 4) : level === "easy" ? 10 * randomInt(2, 9) : 100 * randomInt(2, 9);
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

// 12. Divisibility rules for 2, 3, 4, 5, 6, 9 and 10. Half the answers are yes, half no.
// Easy asks 2, 3, 5, 10; Medium adds 4 and 9; Hard asks the trickier 3, 4, 6 and 9.
function makeDivisibilityQuestion() {
  const k = pick({ easy: [2, 3, 5, 10], medium: [2, 3, 4, 5, 9, 10], hard: [3, 4, 6, 9] }[mathLevel()]);
  const wantYes = Math.random() < 0.5;
  let n = inRange("Divisibility rules");
  for (let tries = 0; tries < 500 && (n % k === 0) !== wantYes; tries++) n = inRange("Divisibility rules");
  const word = n % k === 0 ? "yes" : "no";
  return {
    question: String.raw`\text{Is }${n}\text{ divisible by }${k}\text{?}`,
    solution: divisibilityReason(n, k) + String.raw` \Rightarrow \text{${word}}`,
    answer: word,
    kind: "yesno"
  };
}

// The quick test for one divisor, as TeX (without the final yes/no).
function divisibilityReason(n, k) {
  const last = n % 10;
  const lastTwo = n % 100;
  const sum = digitSum(n);
  const digits = String(n).split("").join("+"); // 741 → "7+4+1"
  if (k === 2) return String.raw`\text{last digit }${last}\text{ is ${last % 2 === 0 ? "even" : "odd"}}`;
  if (k === 5) return String.raw`\text{last digit }${last}\text{ ${last === 0 || last === 5 ? "is" : "isn't"} 0 or 5}`;
  if (k === 10) return String.raw`\text{last digit }${last}\text{ ${last === 0 ? "is" : "isn't"} 0}`;
  if (k === 3 || k === 9) {
    return String.raw`${digits} = ${sum}` + (sum % k === 0 ? String.raw` = ${k} \times ${sum / k}` : String.raw`\text{, not a multiple of }${k}`);
  }
  if (k === 4) {
    return String.raw`\text{last two digits }${lastTwo}` + (lastTwo % 4 === 0 ? String.raw` = 4 \times ${lastTwo / 4}` : String.raw`\text{ isn't a multiple of }4`);
  }
  // k === 6: it must pass both the 2 test and the 3 test.
  return String.raw`\text{even? ${last % 2 === 0 ? "yes" : "no"}};\ ${digits} = ${sum}\ (\div 3\text{? ${sum % 3 === 0 ? "yes" : "no"}})`;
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

// ===== Times tables & division (16 onwards) =====

// 16. Times tables 2–12. Steps build from ×5 or ×10: 7 × 8 = 7 × 5 + 7 × 3 = 35 + 21 = 56.
function makeTimesTableQuestion() {
  const r = range("Times tables 2–12");
  const a = randomInt(r[0], r[1]);
  const b = randomInt(r[0], r[1]);
  return numberQuestion(String.raw`${a} \times ${b}`, a * b, tableSteps(a, b));
}

function tableSteps(a, b) {
  if (b <= 5 || b === 10) return String.raw`${a} \times ${b} = ${a * b}`;
  const base = b > 10 ? 10 : 5;
  return String.raw`${a} \times ${b} = ${a} \times ${base} + ${a} \times ${b - base} = ${a * base} + ${a * (b - base)} = ${a * b}`;
}

// 17. Times tables 13–20. Easy/Medium: teen × small (16 × 7 = 70 + 42).
// Hard: teen × teen with (10 + x)(10 + y) = (a + y) × 10 + x × y, e.g. 13 × 14 = 170 + 12.
function makeTeensQuestion() {
  const name = "Times tables 13–20";
  const level = mathLevel();
  const a = inRange(name);
  if (level === "hard") {
    const b = inRange(name);
    const x = a - 10;
    const y = b - 10;
    return numberQuestion(String.raw`${a} \times ${b}`, a * b,
      String.raw`${a} \times ${b} = (${a} + ${y}) \times 10 + ${x} \times ${y} = ${(a + y) * 10} + ${x * y} = ${a * b}`);
  }
  const b = randomInt(2, level === "easy" ? 5 : 9);
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = 10 \times ${b} + ${a - 10} \times ${b} = ${10 * b} + ${(a - 10) * b} = ${a * b}`);
}

// 18. 2-digit × 1-digit: tens, then ones, then add (47 × 6 = 240 + 42).
function makeTwoByOneQuestion() {
  let a = inRange("2-digit × 1-digit");
  if (a % 10 === 0) a = a + 1; // so there are ones to multiply
  const b = { easy: randomInt(3, 6), medium: randomInt(3, 9), hard: randomInt(6, 9) }[mathLevel()];
  const tens = a - (a % 10);
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = ${tens * b} + ${(a % 10) * b} = ${a * b}`);
}

// 19. 2-digit × 2-digit: split the second number into tens and ones (34 × 27 = 680 + 238).
function makeTwoByTwoQuestion() {
  const a = inRange("2-digit × 2-digit");
  let b = inRange("2-digit × 2-digit");
  if (b % 10 === 0) b = b + 1;
  const tens = b - (b % 10);
  const ones = b % 10;
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = ${a} \times ${tens} + ${a} \times ${ones} = ${a * tens} + ${a * ones} = ${a * b}`);
}

// A chain of doublings or halvings as TeX: "37 → 74 → 148".
function chain(start, steps, double) {
  const values = [start];
  for (let i = 0; i < steps; i++) values.push(double ? values[i] * 2 : values[i] / 2);
  return values.join(String.raw` \rightarrow `);
}

// 20. Doubling: ×2 = double once, ×4 = twice, ×8 = three times.
function makeDoublingQuestion() {
  const k = pick({ easy: [2, 4], medium: [4, 8], hard: [8] }[mathLevel()]);
  const n = inRange("Doubling (×2, ×4, ×8)");
  return numberQuestion(String.raw`${n} \times ${k}`, n * k,
    String.raw`${n} \times ${k}:\ ` + chain(n, Math.log2(k), true));
}

// 21. Multiply by 12 = ×10 + ×2.
function makeTimes12Question() {
  const n = inRange("Multiply by 12");
  return numberQuestion(String.raw`${n} \times 12`, n * 12,
    String.raw`${n} \times 12 = ${n * 10} + ${n * 2} = ${n * 12}`);
}

// 22. Multiply by 15 = ×10 plus half of that.
function makeTimes15Question() {
  const n = inRange("Multiply by 15");
  return numberQuestion(String.raw`${n} \times 15`, n * 15,
    String.raw`${n} \times 15 = ${n * 10} + ${n * 5} = ${n * 15}`);
}

// 23. Double and halve: 16 × 25 = 8 × 50 = 4 × 100. Halve the even number and double the
// other until the even number runs out or the other reaches a multiple of 100.
function makeDoubleHalveQuestion() {
  const level = mathLevel();
  const b = pick({ easy: [5, 15, 25, 35, 45], medium: [5, 15, 25, 35, 45], hard: [25, 75, 125, 35] }[level]);
  const half = inRange("Double and halve");
  const a = level === "hard" ? (b === 125 ? 8 : 4) * half : 2 * half;
  const steps = [String.raw`${a} \times ${b}`];
  let x = a;
  let y = b;
  while (x % 2 === 0 && y % 100 !== 0 && steps.length < 5) {
    x = x / 2;
    y = y * 2;
    steps.push(String.raw`${x} \times ${y}`);
  }
  return numberQuestion(String.raw`${a} \times ${b}`, a * b, steps.join(" = ") + String.raw` = ${a * b}`);
}

// 24. Halving: ÷2 = halve once, ÷4 = twice, ÷8 = three times.
function makeHalvingQuestion() {
  const k = pick({ easy: [2, 4], medium: [4, 8], hard: [8] }[mathLevel()]);
  const q = inRange("Halving (÷2, ÷4, ÷8)");
  const n = q * k;
  return numberQuestion(String.raw`${n} \div ${k}`, n / k,
    String.raw`${n} \div ${k}:\ ` + chain(n, Math.log2(k), false));
}

// A division question whose answer may be a decimal (Hard, ÷5 and ÷25).
function divisionQuestion(tex, answer, solution) {
  const made = numberQuestion(tex, answer, solution);
  if (!Number.isInteger(answer)) made.kind = "decimal";
  return made;
}

// 25. Divide by 5: double, then ÷ 10 (85 ÷ 5 = 170 ÷ 10 = 17). Hard: any number (83 ÷ 5 = 16.6).
function makeDivide5Question() {
  const n = mathLevel() === "hard" ? inRange("Divide by 5") : 5 * inRange("Divide by 5");
  return divisionQuestion(String.raw`${n} \div 5`, n / 5,
    String.raw`${n} \div 5 = ${n * 2} \div 10 = ${n / 5}`);
}

// 26. Divide by 25: × 4, then ÷ 100 (325 ÷ 25 = 1300 ÷ 100 = 13). Hard: any number (130 ÷ 25 = 5.2).
function makeDivide25Question() {
  const n = mathLevel() === "hard" ? inRange("Divide by 25") : 25 * inRange("Divide by 25");
  return divisionQuestion(String.raw`${n} \div 25`, n / 25,
    String.raw`${n} \div 25 = ${n * 4} \div 100 = ${n / 25}`);
}

// 27. Chunking: 156 ÷ 12 = 120 ÷ 12 + 36 ÷ 12 = 10 + 3 = 13.
function makeChunkingQuestion() {
  const d = { easy: randomInt(3, 9), medium: randomInt(11, 19), hard: randomInt(12, 29) }[mathLevel()];
  let q = inRange("Chunking");
  if (q % 10 === 0) q = q + 1; // so there's a second chunk
  const tens = q - (q % 10);
  const ones = q % 10;
  return numberQuestion(String.raw`${d * q} \div ${d}`, (d * q) / d,
    String.raw`${d * q} \div ${d} = ${d * tens} \div ${d} + ${d * ones} \div ${d} = ${tens} + ${ones} = ${q}`);
}

// 28. Times tables backwards: 56 ÷ 7 = 8 because 7 × 8 = 56. Hard divides by 13–20.
function makeBackwardsQuestion() {
  const r = range("Times tables backwards");
  const d = mathLevel() === "hard" ? randomInt(13, 20) : randomInt(r[0], r[1]);
  const q = randomInt(r[0], r[1]);
  return numberQuestion(String.raw`${d * q} \div ${d}`, (d * q) / d,
    String.raw`${d} \times ${q} = ${d * q} \Rightarrow ${d * q} \div ${d} = ${q}`);
}

// 29. Estimate first: 391 ÷ 17 ≈ 400 ÷ 20 = 20; check 17 × 23 = 391, so 23.
function makeEstimateQuestion() {
  const d = { easy: randomInt(11, 19), medium: randomInt(11, 49), hard: randomInt(21, 99) }[mathLevel()];
  const q = inRange("Estimate first");
  const n = d * q;
  const roundD = Math.max(10, Math.round(d / 10) * 10); // 17 → 20
  const estimate = Math.round(n / roundD);              // 391 ÷ 20 ≈ 20
  return numberQuestion(String.raw`${n} \div ${d}`, n / d,
    String.raw`${n} \div ${d} \approx ${estimate * roundD} \div ${roundD} = ${estimate};\ \text{check } ${d} \times ${q} = ${n} \Rightarrow ${q}`);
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
  "Split and multiply": makeSplitQuestion,
  "Times tables 2–12": makeTimesTableQuestion,
  "Times tables 13–20": makeTeensQuestion,
  "2-digit × 1-digit": makeTwoByOneQuestion,
  "2-digit × 2-digit": makeTwoByTwoQuestion,
  "Doubling (×2, ×4, ×8)": makeDoublingQuestion,
  "Multiply by 12": makeTimes12Question,
  "Multiply by 15": makeTimes15Question,
  "Double and halve": makeDoubleHalveQuestion,
  "Halving (÷2, ÷4, ÷8)": makeHalvingQuestion,
  "Divide by 5": makeDivide5Question,
  "Divide by 25": makeDivide25Question,
  "Chunking": makeChunkingQuestion,
  "Times tables backwards": makeBackwardsQuestion,
  "Estimate first": makeEstimateQuestion
};
