// ===== Fresh questions: no repeats, no near-repeats, no boring ones =====
// Every maths question goes through freshQuestion(name) instead of calling the trick's
// question maker directly. It asks the maker for up to FRESH_TRIES candidates and keeps
// the first one with no problems:
//   - not one of your last HISTORY_SIZE questions (saved on this device), nor one already
//     asked since the app was opened
//   - not the same main number as the question before (no 47 × 11 then 47 × 12)
//   - not boring (× 1, × 10, numbers ending in 0, the same digit repeated like 44),
//     except in tricks where those numbers are the point (BORING_IS_THE_POINT)
// If every candidate has a problem (a trick with only a few possible questions, such as
// 15² … 95² on Easy), it takes the least bad one: the question asked longest ago.

const HISTORY_SIZE = 200;  // never repeat any of your last 200 questions
const FRESH_TRIES = 150;   // candidates to try before settling for the best one
const BORING_IS_THE_POINT = ["Divisibility rules", "Percent swap", "Rule of 72", "Fraction to decimal"];

let freshAskedThisSession = new Set(); // every question asked since the app was opened
let freshLastMain = null;              // the main number of the previous question

// The numbers a question is about, e.g. "47 \times 11 = {?}" → [47, 11].
// Words (\text{…}) and squares (^2) are left out.
function questionNumbers(tex) {
  const plain = tex.replace(/\\text\{[^}]*\}/g, " ").replace(/\^\{?2\}?/g, " ");
  return (plain.match(/\d+(\.\d+)?/g) || []).map(Number);
}

// The main number: the one the question is really about. Usually the first number
// (47 in "47 \times 11"); for a division the answer (8 in "56 \div 7"), and for a
// fraction the bottom number (7 in 1/7).
function mainNumber(question) {
  const numbers = questionNumbers(question.question);
  if (question.question.includes("\\div")) return question.answer;
  if (question.question.includes("\\dfrac")) return numbers[1];
  return numbers[0];
}

// × 1, × 10 or 0-ending numbers, and repeated digits (22, 333…) make a question too easy.
// In a division only the divisor and the answer count (30 ÷ 6 is fine, 300 ÷ 10 isn't).
function isBoring(question, name) {
  if (BORING_IS_THE_POINT.includes(name) || question.kind !== "number") return false;
  const numbers = questionNumbers(question.question);
  const checked = question.question.includes("\\div") ? [numbers[numbers.length - 1], question.answer] : numbers;
  return checked.some(function (n) {
    const repeatedDigits = n >= 22 && Number.isInteger(n) && /^(\d)\1+$/.test(String(n));
    return n === 1 || n % 10 === 0 || repeatedDigits;
  });
}

// The saved history: "Multiply by 11|medium|47 \times 11 = {?}", newest last.
function questionKey(name, question) {
  return name + "|" + mathLevel() + "|" + question.question;
}

function questionHistory() {
  if (!Array.isArray(progress.recentQuestions)) progress.recentQuestions = [];
  return progress.recentQuestions;
}

// Penalty points for a candidate: 0 = perfect. Worse problems cost more.
function freshnessPenalty(question, name) {
  let penalty = 0;
  if (isBoring(question, name)) penalty = penalty + 10000;
  if (freshLastMain !== null && mainNumber(question) === freshLastMain) penalty = penalty + 5000;
  const history = questionHistory();
  const where = history.lastIndexOf(questionKey(name, question));
  if (where >= 0) {
    const questionsAgo = history.length - where;           // 1 = the last question
    penalty = penalty + 1000 + (HISTORY_SIZE - questionsAgo); // more recent = worse
  } else if (freshAskedThisSession.has(questionKey(name, question))) {
    penalty = penalty + 500;
  }
  return penalty;
}

// A new question for a trick that you haven't seen lately (see the top of this file).
function freshQuestion(name) {
  let best = null;
  let bestPenalty = Infinity;
  for (let tries = 0; tries < FRESH_TRIES && bestPenalty > 0; tries++) {
    const candidate = QUESTION_MAKERS[name]();
    const penalty = freshnessPenalty(candidate, name);
    if (penalty < bestPenalty) {
      best = candidate;
      bestPenalty = penalty;
    }
  }
  rememberQuestion(name, best);
  return best;
}

function rememberQuestion(name, question) {
  const key = questionKey(name, question);
  const history = questionHistory();
  history.push(key);
  if (history.length > HISTORY_SIZE) history.splice(0, history.length - HISTORY_SIZE);
  freshAskedThisSession.add(key);
  freshLastMain = mainNumber(question);
  saveProgress();
}

// ----- Mixed quizzes: the same trick never comes up more than twice in a row -----
let freshRecentTricks = []; // the tricks of the last two questions

// pickOne: a function that picks a trick name (e.g. weighted by review).
function pickRotatedTrick(pickOne, pool) {
  let name = pickOne();
  const twiceAlready = function (candidate) {
    return freshRecentTricks.length === 2 && freshRecentTricks[0] === candidate && freshRecentTricks[1] === candidate;
  };
  for (let tries = 0; tries < 50 && pool.length > 1 && twiceAlready(name); tries++) name = pickOne();
  if (twiceAlready(name) && pool.length > 1) {
    name = pool.find(function (other) { return other !== name; }); // very unlikely: take any other
  }
  freshRecentTricks = freshRecentTricks.concat([name]).slice(-2);
  return name;
}
