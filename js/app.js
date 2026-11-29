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

// Gives a random whole number from min to max (both included).
// Example: randomInt(10, 99) could give 10, 57 or 99.
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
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

// Finds a country by its 3-letter code: countryByCode("FRA") → the France object.
function countryByCode(code) {
  return COUNTRIES.find(function (country) { return country.code === code; });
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

// Run showScreen when the page first opens, and every time the "#" part changes
// (tapping a link or pressing the phone's Back button).
window.addEventListener("hashchange", showScreen);
showScreen();
