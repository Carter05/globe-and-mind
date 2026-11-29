// ===== The "My progress" screen =====
// Shows the streak, a world map coloured by how well you know each country,
// trick accuracy and best scores. Everything comes from `progress` (progress.js).
// It's rebuilt every time the screen is opened, so it's always up to date.

let progressMapDrawn = false;

function showMyProgress() {
  const streak = currentStreak();
  document.getElementById("progress-streak").textContent = streak === 0
    ? "Play any game today to start a streak."
    : "🔥 " + streak + "-day streak" + (progress.streak.lastDay === today() ? "" : " · play today to keep it going!");

  showCountryProgress();
  showTrickProgress();
  showBestScores();
  if (typeof showCityProgress === "function") showCityProgress(); // added by cities.js
}

// Colours the map and counts countries in each state.
function showCountryProgress() {
  const svg = document.getElementById("progress-map");
  if (!progressMapDrawn) {
    progressMapDrawn = true;
    const topLeft = projectPoint(-170, 78, WORLD_VIEW);
    const bottomRight = projectPoint(190, -56, WORLD_VIEW);
    svg.setAttribute("viewBox", [topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y].join(" "));
    Object.keys(MAP_SHAPES).forEach(function (code) {
      if (code !== "ATA") drawCountry(svg, code, WORLD_VIEW, "land");
    });
  }

  const counts = { mastered: 0, learning: 0, new: 0 };
  COUNTRIES.forEach(function (country) {
    const state = itemState("country", country.code);
    counts[state] = counts[state] + 1;
    svg.querySelectorAll('[data-code="' + country.code + '"]').forEach(function (shape) {
      shape.classList.remove("state-mastered", "state-learning", "state-new");
      shape.classList.add("state-" + state);
    });
  });
  document.getElementById("count-mastered").textContent = counts.mastered;
  document.getElementById("count-learning").textContent = counts.learning;
  document.getElementById("count-new").textContent = counts.new;
}

// One row per trick: accuracy and state.
function showTrickProgress() {
  const list = document.getElementById("progress-tricks");
  list.innerHTML = "";
  TRICKS.forEach(function (trick) {
    const item = progress.items["trick:" + trick.name];
    const row = document.createElement("li");
    row.className = "progress-row";
    const state = itemState("trick", trick.name);
    const accuracy = item ? Math.round(100 * item.right / (item.right + item.wrong)) + "% right" : "Not tried yet";
    row.innerHTML = '<span></span><span class="state-word state-' + state + '"></span>';
    row.children[0].textContent = trick.name;
    row.children[1].textContent = item ? accuracy + " · " + stateWord(state) : accuracy;
    list.appendChild(row);
  });
}

function showBestScores() {
  const list = document.getElementById("progress-best");
  list.innerHTML = "";
  const keys = Object.keys(progress.best).sort();
  if (keys.length === 0) {
    list.innerHTML = "<li>No games finished yet.</li>";
    return;
  }
  keys.forEach(function (key) {
    const best = progress.best[key];
    const row = document.createElement("li");
    row.className = "progress-row";
    row.innerHTML = "<span></span><strong></strong>";
    row.children[0].textContent = best.label;
    row.children[1].textContent = best.score + " / " + best.total +
      (best.seconds !== undefined ? " in " + formatTime(best.seconds) : "");
    list.appendChild(row);
  });
}

function stateWord(state) {
  return { mastered: "Mastered", learning: "Learning", new: "Not seen yet" }[state];
}

// Rebuild whenever the screen is opened.
window.addEventListener("hashchange", function () {
  if (location.hash === "#progress") showMyProgress();
});
if (location.hash === "#progress") showMyProgress();
