// ===== Shared code used by the whole app =====

// Shows one screen at a time.
// The screen is chosen by the part of the web address after "#".
// Example: "index.html#mind" shows <section id="mind">.
function showScreen() {
  const name = location.hash.slice(1) || "home"; // slice(1) removes the "#"
  let target = document.getElementById(name);

  // If there's no screen with that name yet, show "Coming soon" instead.
  if (!target || !target.classList.contains("screen")) {
    target = document.getElementById("coming-soon");
  }

  // Hide every screen except the target.
  document.querySelectorAll(".screen").forEach(function (screen) {
    screen.hidden = screen !== target;
  });

  window.scrollTo(0, 0); // start each screen at the top
}

// Where random numbers come from. Normally the browser's Math.random, but the Daily
// Challenge swaps in a "seeded" one, so everyone gets the same questions (js/globe/daily.js).
let randomSource = Math.random;

// Gives a random whole number from min to max (both included).
// Example: randomInt(10, 99) could give 10, 57 or 99.
function randomInt(min, max) {
  return Math.floor(randomSource() * (max - min + 1)) + min;
}

// Picks one random item from a list: pick([10, 20, 50]) could give 20.
function pick(list) {
  return list[randomInt(0, list.length - 1)];
}

// Returns a shuffled copy of a list (the original list isn't changed).
// It walks backwards through the list, swapping each item with a random earlier one.
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

// ----- Globe helpers (use COUNTRIES from data/countries.js) -----

// Every place in the data: the 194 countries plus territories (Greenland, Taiwan…).
function allPlaces() {
  return COUNTRIES.concat(TERRITORIES);
}

// Finds a country (or territory) by its 3-letter code: countryByCode("FRA") → France.
function countryByCode(code) {
  return allPlaces().find(function (country) { return country.code === code; });
}

// ----- Difficulty (settings in js/difficulty.js) -----

// The settings for the current Geography difficulty, e.g. geoSettings().timer.
function geoSettings() {
  return DIFFICULTY.geo[getDifficulty("geo")];
}

function mathSettings() {
  return DIFFICULTY.math[getDifficulty("math")];
}

// Is this one of the "big and well-known" countries used on Easy?
function isFamous(country) {
  return COUNTRIES.includes(country) && (country.pop >= FAMOUS_COUNTRIES.minPopulation ||
    country.area >= FAMOUS_COUNTRIES.minArea || FAMOUS_COUNTRIES.alsoInclude.includes(country.code));
}

// The places in play at the current Geography difficulty (or "level"), in a region (or "all").
//   Easy: famous countries · Medium: countries over 1 million people · Hard: everything
function geoPool(region, level) {
  const places = DIFFICULTY.geo[level || getDifficulty("geo")].places;
  const pool = places === "everything" ? allPlaces()
    : places === "famous" ? COUNTRIES.filter(isFamous)
    : COUNTRIES.filter(function (country) { return country.pop >= 1000000; });
  return pool.filter(function (country) { return region === "all" || country.region === region; });
}

// A country's neighbours at the current difficulty. On Hard, territories count too
// (French Guiana is Brazil's neighbour); on Easy and Medium, only countries do.
function bordersOf(country) {
  const hard = geoSettings().places === "everything";
  const neighbours = hard ? country.borders.concat(country.territoryBorders || []) : country.borders;
  return neighbours.filter(function (code) {
    return hard || COUNTRIES.some(function (c) { return c.code === code; });
  });
}

// Builds the Easy / Medium / Hard picker inside every <div class="difficulty-picker" data-section="geo|math">.
// All pickers for a section stay in step, and your choice is remembered.
function buildDifficultyPickers() {
  document.querySelectorAll(".difficulty-picker").forEach(function (picker) {
    const section = picker.dataset.section;
    picker.innerHTML = '<span class="picker-label">Difficulty</span><div class="segmented" role="radiogroup" aria-label="Difficulty"></div><p class="picker-blurb"></p>';
    ["easy", "medium", "hard"].forEach(function (level) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.level = level;
      button.setAttribute("role", "radio");
      button.textContent = DIFFICULTY[section][level].label;
      button.addEventListener("click", function () {
        setDifficulty(section, level);
        updateDifficultyPickers();
        document.dispatchEvent(new CustomEvent("difficultychange", { detail: section }));
      });
      picker.querySelector(".segmented").appendChild(button);
    });
  });
  updateDifficultyPickers();
}

function updateDifficultyPickers() {
  document.querySelectorAll(".difficulty-picker").forEach(function (picker) {
    const level = getDifficulty(picker.dataset.section);
    picker.querySelectorAll("button").forEach(function (button) {
      const chosen = button.dataset.level === level;
      button.classList.toggle("chosen", chosen);
      button.setAttribute("aria-checked", chosen);
    });
    picker.querySelector(".picker-blurb").textContent = DIFFICULTY[picker.dataset.section][level].blurb;
  });
}

// All countries in a region, or every country if region is "all".
function countriesInRegion(region) {
  return COUNTRIES.filter(function (country) {
    return region === "all" || country.region === region;
  });
}

// ----- Keyboard shortcuts (for computers) -----
// 1–4 pick a choice (in yes/no questions 1 = Yes, 2 = No). Space or Enter go to the
// next question. Ignored while you're typing in a box, so Enter still submits answers.
document.addEventListener("keydown", function (event) {
  if (event.defaultPrevented) return; // already used, e.g. typed into the maths number pad
  if (event.target.matches("input, select, textarea")) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const screen = document.querySelector(".screen:not([hidden])");
  if (!screen) return;

  if (event.key >= "1" && event.key <= "4") {
    const choices = Array.from(screen.querySelectorAll(".choices .choice, #quiz-yesno:not([hidden]) button"))
      .filter(function (button) { return !button.disabled; });
    const choice = choices[Number(event.key) - 1];
    if (choice) {
      event.preventDefault();
      choice.click();
    }
    return;
  }

  if (event.key === " " || event.key === "Enter") {
    // The browser already presses a focused button with Space/Enter, so don't press it twice.
    // (A button that has just been hidden or disabled can still look "focused": ignore those.)
    const focused = event.target;
    if (focused.matches("button, a") && !focused.disabled && focused.offsetParent !== null) return;
    const next = Array.from(screen.querySelectorAll(".next-btn")).find(function (button) {
      return !button.hidden && !button.disabled;
    });
    if (next) {
      event.preventDefault(); // stop Space from scrolling the page
      next.click();
    }
  }
});

// ----- Distances on the Earth (used by Map click and Cities) -----

// Distance between two places along the Earth's surface (the "haversine" formula).
function distanceKm(a, b) {
  const toRadians = function (degrees) { return degrees * Math.PI / 180; };
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)); // 6371 km = the Earth's radius
}

// 1234.5 → "1,235 km"
function formatKm(km) {
  return Math.round(km).toLocaleString("en") + " km";
}

buildDifficultyPickers();

// Run showScreen when the page first opens, and every time the "#" part changes
// (tapping a link or pressing the phone's Back button).
window.addEventListener("hashchange", showScreen);
showScreen();
