// ===== The "My progress" screen =====
// Shows the streak, a world map coloured by how well you know each country,
// city and trick progress, and best scores. Everything comes from `progress` (progress.js).
// Progress is kept separately per difficulty; the tabs at the top choose which one to show.
// It's rebuilt every time the screen is opened, so it's always up to date.

let progressMapDrawn = false;
let progressView = null; // which difficulty the tabs show ("easy", "medium", "hard")

function showMyProgress() {
  if (!progressView) progressView = getDifficulty("geo");
  updateProgressTabs();

  const streak = currentStreak();
  document.getElementById("progress-streak").textContent = streak === 0
    ? "Play any game today to start a streak."
    : "🔥 " + streak + "-day streak" + (progress.streak.lastDay === today() ? "" : " · play today to keep it going!");

  showCountryProgress();
  showTrickProgress();
  showBestScores();
  if (typeof showCityProgress === "function") showCityProgress(); // added by cities.js
}

function updateProgressTabs() {
  document.querySelectorAll("#progress-tabs button").forEach(function (button) {
    const chosen = button.dataset.level === progressView;
    button.classList.toggle("chosen", chosen);
    button.setAttribute("aria-checked", chosen);
  });
}

// Colours the map and counts places in each state (at the difficulty being shown).
function showCountryProgress() {
  const svg = document.getElementById("progress-map");
  if (!progressMapDrawn) {
    progressMapDrawn = true;
    const topLeft = projectPoint(-170, 78, PROGRESS_MAP_VIEW);
    const bottomRight = projectPoint(190, -56, PROGRESS_MAP_VIEW);
    svg.setAttribute("viewBox", [topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y].join(" "));
    Object.keys(MAP_SHAPES).forEach(function (code) {
      if (code !== "ATA") drawCountry(svg, code, PROGRESS_MAP_VIEW, "land");
    });
  }

  // The places in play at that difficulty (Hard includes territories).
  const places = DIFFICULTY.geo[progressView].places;
  const pool = places === "everything" ? allPlaces()
    : places === "famous" ? COUNTRIES.filter(isFamous)
    : COUNTRIES.filter(function (country) { return country.pop >= 1000000; });

  svg.querySelectorAll(".shape").forEach(function (shape) {
    shape.classList.remove("state-mastered", "state-learning", "state-new");
  });
  const counts = { mastered: 0, learning: 0, new: 0 };
  pool.forEach(function (country) {
    const state = itemState("country", country.code, progressView);
    counts[state] = counts[state] + 1;
    svg.querySelectorAll('[data-code="' + country.code + '"]').forEach(function (shape) {
      shape.classList.add("state-" + state);
    });
  });
  document.getElementById("count-mastered").textContent = counts.mastered;
  document.getElementById("count-learning").textContent = counts.learning;
  document.getElementById("count-new").textContent = counts.new;
}

// One row per trick: accuracy and state (at the difficulty being shown).
function showTrickProgress() {
  const list = document.getElementById("progress-tricks");
  list.innerHTML = "";
  pathOrder().map(trickByName).forEach(function (trick) {
    const item = itemRecord("trick", trick.name, progressView);
    const row = document.createElement("li");
    row.className = "progress-row";
    const state = itemState("trick", trick.name, progressView);
    const accuracy = item ? Math.round(100 * item.right / (item.right + item.wrong)) + "% right" : "Not tried yet";
    row.innerHTML = '<span></span><span class="state-word state-' + state + '"></span>';
    row.children[0].textContent = trick.name;
    row.children[1].textContent = item ? accuracy + " · " + stateWord(state) : accuracy;
    list.appendChild(row);
  });
}

// Best scores at the difficulty being shown.
function showBestScores() {
  const list = document.getElementById("progress-best");
  list.innerHTML = "";
  const keys = Object.keys(progress.best).filter(function (key) {
    return key.endsWith("@" + progressView);
  }).sort();
  if (keys.length === 0) {
    list.innerHTML = "<li class=\"progress-row\">No games finished on " + DIFFICULTY.geo[progressView].label + " yet.</li>";
    return;
  }
  keys.forEach(function (key) {
    const best = progress.best[key];
    const row = document.createElement("li");
    row.className = "progress-row";
    row.innerHTML = "<span></span><strong></strong>";
    row.children[0].textContent = best.label.replace(/ · (Easy|Medium|Hard)$/, "");
    row.children[1].textContent = formatBest(best);
    list.appendChild(row);
  });
}

// "8 / 10", "9 / 10 in 1:13", or "1,240 pts" for games scored in points.
function formatBest(best) {
  return best.score + " / " + best.total + (best.seconds !== undefined ? " in " + formatTime(best.seconds) : "") +
    (best.points ? " · " + best.points.toLocaleString("en") + " pts" : "");
}

function stateWord(state) {
  return { mastered: "Mastered", learning: "Learning", new: "Not seen yet" }[state];
}

// The flat map used on this screen (Mercator, the whole world).
const PROGRESS_MAP_VIEW = { mercator: true, minLon: -180, maxLon: 190, minLat: -58, maxLat: 84 };

// The Easy / Medium / Hard tabs.
document.querySelectorAll("#progress-tabs button").forEach(function (button) {
  button.addEventListener("click", function () {
    progressView = button.dataset.level;
    showMyProgress();
  });
});

// Rebuild whenever the screen is opened.
window.addEventListener("hashchange", function () {
  if (location.hash === "#progress") showMyProgress();
});
if (location.hash === "#progress") showMyProgress();
