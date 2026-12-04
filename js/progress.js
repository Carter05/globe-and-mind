// ===== Saving progress on this device =====
// Everything is kept in ONE object, saved in the browser's localStorage as text:
//   best     – best results per game:  { "capitals:Europe": { label, score, total, seconds, date } }
//   streak   – days in a row you played: { count: 4, lastDay: "2026-11-29" }
//   items    – how well you know each thing: { "country:FRA": { right, wrong, inRow, first, last } }
//              (first / last: the days it was first and last asked, e.g. "2026-12-04")
//              kinds: "country", "city" (by id) and "trick" (by name)
//   lastRegion – the last map region you looked at (so the map can start there)
//   settings – your choices: { difficulty: { geo: "medium", math: "medium" }, sound: false }
// Answers and best scores are saved separately for each difficulty:
//   items: "easy|country:FRA"   best: "capitals:Europe@easy"
// localStorage can be blocked (e.g. private browsing), so every use is wrapped in
// try/catch: if it fails, the app still works, it just won't remember.

const PROGRESS_KEY = "globe-and-mind-progress";
const MASTERED_IN_A_ROW = 3; // right this many times in a row = mastered

let progress = loadProgress();

function emptyProgress() {
  return {
    best: {}, streak: { count: 0, lastDay: null }, items: {}, lastRegion: null,
    settings: { difficulty: { geo: "medium", math: "medium" }, sound: false, factCards: true, homeSpin: true,
                autoNextMs: 2000,   // maths: pause before the next question (0 = wait for Next)
                padSound: false },  // maths: click when a number pad key is tapped
    daily: {}, // Daily Challenge: { "2026-11-29": { score, points }, best: { score, points, day } }
    mix: { last: null, presets: {} } // Maths Custom mix: last ticked tricks + saved mixes (js/mind/mix.js)
  };
}

// Progress saved before difficulty levels existed counts as Medium.
function upgradeOldProgress(saved) {
  Object.keys(saved.items).forEach(function (key) {
    if (!key.includes("|")) {
      saved.items["medium|" + key] = saved.items[key];
      delete saved.items[key];
    }
  });
  Object.keys(saved.best).forEach(function (key) {
    if (!key.includes("@")) {
      saved.best[key + "@medium"] = saved.best[key];
      saved.best[key + "@medium"].label += " · Medium";
      delete saved.best[key];
    }
  });
  saved.settings = Object.assign(emptyProgress().settings, saved.settings);
  delete saved.unlocked;        // Maths tricks used to be locked until a mastery check: no longer
  delete saved.unlockedChecked;
  // The Borders games "Odd one out" and "Yes or no" were removed: forget their best scores.
  Object.keys(saved.best).forEach(function (key) {
    if (key.startsWith("borders-odd:") || key.startsWith("borders-yesno:")) delete saved.best[key];
  });
  return saved;
}

// ----- Difficulty: remembered separately for Geography ("geo") and Maths ("math") -----
function getDifficulty(section) {
  return progress.settings.difficulty[section] || "medium";
}

function setDifficulty(section, level) {
  progress.settings.difficulty[section] = level;
  saveProgress();
}

// The section an answer belongs to: tricks are maths, everything else is geography.
function sectionOf(kind) {
  return kind === "trick" ? "math" : "geo";
}

function loadProgress() {
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    if (saved) return upgradeOldProgress(Object.assign(emptyProgress(), JSON.parse(saved)));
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
// level: which difficulty to save it under (leave it out for the current one).
function recordAnswer(kind, id, right, level) {
  const key = (level || getDifficulty(sectionOf(kind))) + "|" + kind + ":" + id;
  const item = progress.items[key] || { right: 0, wrong: 0, inRow: 0 };
  item.first = item.first || today(); // the day it was first asked (Learning path: "learned recently")
  item.last = today();                // the day it was last asked (old skills come back for review)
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
// level: which difficulty to look at (leave it out for the current one).
function itemState(kind, id, level) {
  const item = itemRecord(kind, id, level);
  if (!item) return "new";
  return item.inRow >= MASTERED_IN_A_ROW ? "mastered" : "learning";
}

// The saved { right, wrong, inRow } for one thing at one difficulty, or undefined.
function itemRecord(kind, id, level) {
  return progress.items[(level || getDifficulty(sectionOf(kind))) + "|" + kind + ":" + id];
}

// Saves a game result if it beats the best so far, and returns true if it did.
// The current difficulty is added to the key and label automatically.
// Better = a higher share right; if equal, a faster time (when there is a time).
function recordBest(key, label, score, total, seconds, points) {
  const level = getDifficulty(key.startsWith("timed") ? "math" : "geo");
  key = key + "@" + level;
  label = label + " · " + level.charAt(0).toUpperCase() + level.slice(1);
  const old = progress.best[key];
  const share = score / total;
  const oldShare = old ? old.score / old.total : -1;
  const better = !old || share > oldShare ||
    (share === oldShare && points !== undefined && points > (old.points || 0)) ||
    (share === oldShare && seconds !== undefined && (old.seconds === undefined || seconds < old.seconds));
  if (better) {
    progress.best[key] = { label: label, score: score, total: total, seconds: seconds, points: points, date: today() };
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
  const keep = progress.settings; // resetting scores keeps your difficulty and sound choices…
  const keepMix = progress.mix;   // …and your saved maths mixes
  progress = emptyProgress();
  progress.settings = keep;
  progress.mix = keepMix;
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

// How many days ago a day was: daysSince("2026-12-01") on 4 December = 3.
function daysSince(day) {
  return Math.round((new Date(today() + "T12:00:00") - new Date(day + "T12:00:00")) / 86400000);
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
