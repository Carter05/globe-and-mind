// ===== Question makers for Practice and Drills =====
// Each function makes ONE random question and returns an object like:
//   { tex: "43 \\times 11", answer: 473 }
//   tex    – the question in TeX, so KaTeX can draw it
//            (in normal JS text, write \\times with two backslashes)
//   answer – the correct number, worked out directly with JavaScript (e.g. n * 11)
//
// randomInt(min, max) from app.js gives a random whole number, e.g. randomInt(10, 99).

// Trick 1: Multiply by 11
// 2 out of 4 questions (half) need carrying, e.g. 87 × 11, where 8 + 7 = 15.
function makeTimes11Question() {
  const wantCarry = Math.random() < 0.5; // like tossing a coin

  // Keep picking numbers until we get one of the kind we want.
  let n = randomInt(10, 99);
  while ((digitSum(n) >= 10) !== wantCarry) {
    n = randomInt(10, 99);
  }

  return { tex: n + " \\times 11", answer: n * 11 };
}

// Adds the digits of a two-digit number: digitSum(87) = 8 + 7 = 15.
function digitSum(n) {
  return Math.floor(n / 10) + (n % 10);
}

// Which question maker belongs to which trick (matched by the trick's name in tricks.js).
// Tricks that aren't listed here show as "Coming soon" in Practice.
const QUESTION_MAKERS = {
  "Multiply by 11": makeTimes11Question
};
