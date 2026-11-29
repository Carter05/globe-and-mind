// ===== Question makers for Practice and Timed test =====
// Each function makes ONE random question and returns an object with 4 parts:
//   question – TeX shown to the player, e.g. "43 \times 11 = {?}"
//   solution – TeX shown afterwards, with the trick's steps, e.g. "27 \times 9 = 270 - 27 = 243"
//   answer   – the correct answer, worked out directly with JavaScript (e.g. n * 11)
//   kind     – how the answer is checked:
//                "number"  – a whole number, must match exactly
//                "decimal" – a decimal, must be within 0.001 (3 decimal places)
//                "yesno"   – the player taps Yes or No; answer is "yes" or "no"
//
// String.raw`...` lets us write TeX like \times with one backslash, and ${...}
// still drops numbers into the text: String.raw`${n} \times 11` → "43 \times 11".
// randomInt(min, max) and pick(list) come from app.js.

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

// 1. Multiply by 11. Half the questions (2 out of 4) need carrying, e.g. 87 × 11.
function makeTimes11Question() {
  const wantCarry = Math.random() < 0.5; // like tossing a coin
  let n = randomInt(10, 99);
  while ((digitSum(n) >= 10) !== wantCarry) {
    n = randomInt(10, 99); // keep picking until we get the kind we want
  }
  const first = Math.floor(n / 10);
  const last = n % 10;
  const sum = first + last;
  const steps = sum < 10
    ? String.raw`${first}\,\underline{${sum}}\,${last}`
    : String.raw`${first}+${last}=${sum},\ \text{carry }1`;
  return numberQuestion(String.raw`${n} \times 11`, n * 11,
    String.raw`${n} \times 11:\ ${steps} \Rightarrow ${n * 11}`);
}

// 2. Square a number ending in 5, e.g. 35².
function makeSquareEnding5Question() {
  const n = randomInt(1, 9);
  const x = n * 10 + 5;
  return numberQuestion(String.raw`${x}^2`, x * x,
    String.raw`${x}^2:\ ${n} \times ${n + 1} = ${n * (n + 1)} \Rightarrow ${x * x}`);
}

// 3. Multiply by 5. Uses even numbers so halving gives a whole number.
function makeTimes5Question() {
  const n = 2 * randomInt(6, 49);
  return numberQuestion(String.raw`${n} \times 5`, n * 5,
    String.raw`${n} \times 5 = ${n / 2} \times 10 = ${n * 5}`);
}

// 4. Multiply by 25. Uses multiples of 4 so dividing by 4 gives a whole number.
function makeTimes25Question() {
  const quarter = randomInt(3, 25);
  const n = quarter * 4;
  return numberQuestion(String.raw`${n} \times 25`, n * 25,
    String.raw`${n} \times 25 = ${quarter} \times 100 = ${n * 25}`);
}

// 5. Multiply by 9.
function makeTimes9Question() {
  const n = randomInt(12, 99);
  return numberQuestion(String.raw`${n} \times 9`, n * 9,
    String.raw`${n} \times 9 = ${n * 10} - ${n} = ${n * 9}`);
}

// 6. Percent swap, e.g. 8% of 50 = 50% of 8 = 4.
// y is an easy percentage; x is chosen so the answer is a whole number.
function makePercentSwapQuestion() {
  const y = pick([10, 20, 25, 50]);
  const step = 100 / y;
  let x = y;
  while (x === y) {
    x = step * randomInt(1, Math.floor(96 / step));
  }
  const answer = (x * y) / 100;
  return numberQuestion(String.raw`${x}\%\text{ of }${y}`, answer,
    String.raw`${x}\%\text{ of }${y} = ${y}\%\text{ of }${x} = ${answer}`);
}

// 7. Difference of squares, e.g. 47 × 53 = 50² − 3².
function makeDifferenceOfSquaresQuestion() {
  const middle = 10 * randomInt(2, 9);
  const d = randomInt(1, 5);
  const a = middle - d;
  const b = middle + d;
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = ${middle}^2 - ${d}^2 = ${middle * middle} - ${d * d} = ${a * b}`);
}

// 8. Near 100, e.g. 97 × 96 → 93 | 12.
// Numbers are 91–99, so the distances multiply to at most 81 (always fits in two digits).
function makeNear100Question() {
  const a = randomInt(91, 99);
  const b = randomInt(91, 99);
  const left = a - (100 - b);
  const right = String((100 - a) * (100 - b)).padStart(2, "0"); // 6 → "06"
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b}:\ ${left} \,\vert\, ${right} = ${a * b}`);
}

// 9. Square near 50, e.g. 53² = 2800 + 9. d can be negative (47 = 50 − 3).
function makeSquareNear50Question() {
  let d = 0;
  while (d === 0) {
    d = randomInt(-9, 9);
  }
  const n = 50 + d;
  return numberQuestion(String.raw`${n}^2`, n * n,
    String.raw`${n}^2 = ${(25 + d) * 100} + ${d * d} = ${n * n}`);
}

// 10. Round and fix, e.g. 298 × 4 = 1200 − 8.
function makeRoundAndFixQuestion() {
  const rounded = 100 * randomInt(2, 9);
  const off = randomInt(1, 3);
  const n = rounded - off;
  const m = randomInt(3, 9);
  return numberQuestion(String.raw`${n} \times ${m}`, n * m,
    String.raw`${n} \times ${m} = ${rounded * m} - ${off * m} = ${n * m}`);
}

// 11. Left-to-right adding, e.g. 476 + 358 = 700 + 120 + 14.
function makeLeftToRightQuestion() {
  const a = randomInt(100, 899);
  const b = randomInt(100, 899);
  const hundreds = (Math.floor(a / 100) + Math.floor(b / 100)) * 100;
  const tens = ((Math.floor(a / 10) % 10) + (Math.floor(b / 10) % 10)) * 10;
  const ones = (a % 10) + (b % 10);
  return numberQuestion(String.raw`${a} + ${b}`, a + b,
    String.raw`${a} + ${b} = ${hundreds} + ${tens} + ${ones} = ${a + b}`);
}

// 12. Divisibility by 3. Half the numbers divide by 3, half don't.
function makeDivisibilityQuestion() {
  const wantYes = Math.random() < 0.5;
  let n = randomInt(100, 999);
  while ((n % 3 === 0) !== wantYes) {
    n = randomInt(100, 999);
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

// 13. Rule of 72. Rates all divide 72 exactly, so the answer is a whole number.
function makeRuleOf72Question() {
  const rate = pick([2, 3, 4, 6, 8, 9, 12, 18]);
  return {
    question: String.raw`\begin{gathered}\text{Doubling time at }${rate}\%\\ \approx {?}\text{ years}\end{gathered}`,
    solution: String.raw`\dfrac{72}{${rate}} = ${72 / rate}\text{ years}`,
    answer: 72 / rate,
    kind: "number"
  };
}

// 14. Fraction to decimal, 1/7 to 1/16. Checked to 3 decimal places.
function makeFractionQuestion() {
  const d = randomInt(7, 16);
  const value = 1 / d;
  // Does the decimal stop within 6 places (like 0.125), or go on for ever (like 0.142857...)?
  const stops = Number(value.toFixed(6)) === value;
  const shown = stops ? String(value) : value.toFixed(6) + String.raw`\ldots`;
  return {
    question: String.raw`\dfrac{1}{${d}} = {?}`,
    solution: String.raw`\dfrac{1}{${d}} = ${shown}`,
    answer: value,
    kind: "decimal"
  };
}

// 15. Split and multiply, e.g. 34 × 7 = 210 + 28.
function makeSplitQuestion() {
  const tens = 10 * randomInt(1, 9);
  const ones = randomInt(1, 9);
  const a = tens + ones;
  const b = randomInt(3, 9);
  return numberQuestion(String.raw`${a} \times ${b}`, a * b,
    String.raw`${a} \times ${b} = ${tens * b} + ${ones * b} = ${a * b}`);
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
