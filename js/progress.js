// ===== Saving progress on this device =====
// Everything is kept in ONE object, saved in the browser's localStorage as text:
//   best     – best results per game:  { "capitals:Europe": { label, score, total, seconds, date } }
//   streak   – days in a row you played: { count: 4, lastDay: "2026-11-29" }
//   items    – how well you know each thing: { "country:FRA": { right, wrong, inRow } }
//              kinds: "country", "city" (by id) and "trick" (by name)
//   lastRegion – the last map region you looked at (so the map can start there)
// localStorage can be blocked (e.g. private browsing), so every use is wrapped in
// try/catch: if it fails, the app still works, it just won't remember.

const PROGRESS_KEY = "globe-and-mind-progress";
const MASTERED_IN_A_ROW = 3; // right this many times in a row = mastered

let progress = loadProgress();

function emptyProgress() {
  return { best: {}, streak: { count: 0, lastDay: null }, items: {}, lastRegion: null };
}

function loadProgress() {
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    if (saved) return Object.assign(emptyProgress(), JSON.parse(saved));
  } catch (error) {
    // storage blocked or the saved text was broken: start fresh
  }
  return emptyProgress();
}

function saveProgress() {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch (error) {
    // storage blocked or full: nothing we can do, the game carries on
  }
}

// Call after every answer: recordAnswer("country", "FRA", true)
function recordAnswer(kind, id, right) {
  const key = kind + ":" + id;
  const item = progress.items[key] || { right: 0, wrong: 0, inRow: 0 };
  if (right) {
    item.right = item.right + 1;
    item.inRow = item.inRow + 1;
  } else {
    item.wrong = item.wrong + 1;
    item.inRow = 0; // a mistake starts the "in a row" count again
  }
  progress.items[key] = item;
  markPlayedToday();
  saveProgress();
}

// "mastered" (3 right in a row), "learning" (seen), or "new" (never asked).
function itemState(kind, id) {
  const item = progress.items[kind + ":" + id];
  if (!item) return "new";
  return item.inRow >= MASTERED_IN_A_ROW ? "mastered" : "learning";
}

// Saves a game result if it beats the best so far, and returns true if it did.
// Better = a higher share right; if equal, a faster time (when there is a time).
function recordBest(key, label, score, total, seconds) {
  const old = progress.best[key];
  const share = score / total;
  const oldShare = old ? old.score / old.total : -1;
  const better = !old || share > oldShare ||
    (share === oldShare && seconds !== undefined && (old.seconds === undefined || seconds < old.seconds));
  if (better) {
    progress.best[key] = { label: label, score: score, total: total, seconds: seconds, date: today() };
    saveProgress();
  }
  return better && score > 0; // only celebrate a best when you actually scored something
}

// Daily streak: playing on the day after your last day adds one; missing a day restarts at 1.
function markPlayedToday() {
  const day = today();
  if (progress.streak.lastDay === day) return;
  progress.streak.count = progress.streak.lastDay === dayBefore(day) ? progress.streak.count + 1 : 1;
  progress.streak.lastDay = day;
}

// The streak still counts if you played today or yesterday; otherwise it's 0.
function currentStreak() {
  const day = today();
  const last = progress.streak.lastDay;
  return last === day || last === dayBefore(day) ? progress.streak.count : 0;
}

function resetProgress() {
  progress = emptyProgress();
  saveProgress();
}

function rememberRegion(region) {
  progress.lastRegion = region;
  saveProgress();
}

// Today's date on this device as "2026-11-29".
function today() {
  return dateText(new Date());
}

function dayBefore(day) {
  const date = new Date(day + "T12:00:00"); // midday avoids daylight-saving surprises
  date.setDate(date.getDate() - 1);
  return dateText(date);
}

function dateText(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + dayOfMonth;
}

// "all" → "Whole world", "Europe" → "Europe"
function regionLabel(region) {
  return region === "all" ? "Whole world" : region;
}

// Adds "🏆 New best!" after a results summary when it's a new best.
function showNewBest(elementId, isNewBest) {
  if (isNewBest) document.getElementById(elementId).textContent += " · 🏆 New best!";
}
