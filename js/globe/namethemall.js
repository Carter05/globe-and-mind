// ===== Globe > Name them all =====
// Type as many countries as you can from memory. Each one you get fills in on the globe
// (with a short glow) and stays coloured. A counter shows how many you have, and a list
// shows them grouped by continent.
// Options: the whole world or one continent, and a timer (5, 10, 15 minutes or none).
// Difficulty changes only the map: Easy = faint borders, Medium = fainter, Hard = no
// borders (and no names on the globe at any level, as they'd give the answers away).
// When you give up or time runs out, the ones you missed turn red; tap any country to see its name.
// Best scores are saved per continent and timer (and per difficulty, like every game).

const NAMES_BORDERS = { easy: 0.6, medium: 0.3, hard: 0 }; // border strength per difficulty
const NAMES_REGION_ORDER = ["Africa", "Americas", "Asia", "Europe", "Oceania"];
const NAMES_REGION_WORDS = { Africa: "Africa", Americas: "The Americas", Asia: "Asia", Europe: "Europe", Oceania: "Australia & the Pacific" };

// Spelling slips: how many letters can be wrong, missing or extra, by the length of what
// you typed (letters only). Short names must be exact, so "Iran" never becomes "Iraq".
const NAMES_SLIPS = [{ from: 9, slips: 2 }, { from: 5, slips: 1 }];

// More names people type, on top of COUNTRY_ALIASES (neighbours.js). Written the way
// namesNormalise() makes them: lower case, letters only, "the" dropped, "St" → "saint".
const NAMES_ALIASES = {
  unitedstates: "USA", america: "USA", us: "USA", usa: "USA", unitedstatesofamerica: "USA",
  uk: "GBR", unitedkingdom: "GBR", britain: "GBR", greatbritain: "GBR",
  czechrepublic: "CZE", czechia: "CZE",
  ivorycoast: "CIV", cotedivoire: "CIV",
  drc: "COD", drcongo: "COD", congokinshasa: "COD", democraticrepublicofthecongo: "COD",
  democraticrepublicofcongo: "COD", zaire: "COD",
  congo: "COG", congobrazzaville: "COG", republicofcongo: "COG",
  caboverde: "CPV", swaziland: "SWZ", burma: "MMR", easttimor: "TLS",
  macedonia: "MKD", vatican: "VAT", holysee: "VAT", holland: "NLD",
  turkey: "TUR", turkiye: "TUR", uae: "ARE", emirates: "ARE",
  car: "CAF", png: "PNG", saotome: "STP", bosnia: "BIH", trinidad: "TTO", antigua: "ATG",
  saintkitts: "KNA", saintvincent: "VCT", dprk: "PRK", republicofkorea: "KOR",
  russianfederation: "RUS", laopdr: "LAO", federatedstatesofmicronesia: "FSM",
  kyrgyzrepublic: "KGZ", bruneidarussalam: "BRN", persia: "IRN", ceylon: "LKA"
};

let namesPool = [];        // the countries to name in this game
let namesFound = [];       // codes you've named, in order
let namesRegion = "all";
let namesMinutes = 10;     // 0 = no time limit
let namesStarted = 0;      // when the game started (milliseconds)
let namesClockTimer = null;
let namesOver = false;     // true once you've given up or the time ran out
let namesLookup = [];      // { key, code }: every name and alias, made once (namesMakeLookup)

// ----- Understanding what was typed -----

// "St. Lucia " → "saintlucia", "The Gambia" → "gambia", "Côte d'Ivoire" → "cotedivoire".
function namesNormalise(text) {
  return text.toLowerCase().trim()
    .replace(/^the\s+/, "")
    .replace(/\bst\.?\s+/g, "saint ")
    .replace(/&/g, "and")
    .normalize("NFD").replace(/[̀-ͯ]/g, "") // é → e
    .replace(/[^a-z]/g, "");
}

function namesMakeLookup() {
  if (namesLookup.length) return;
  COUNTRIES.forEach(function (country) {
    namesLookup.push({ key: namesNormalise(country.name), code: country.code });
  });
  const aliases = Object.assign({}, COUNTRY_ALIASES, NAMES_ALIASES);
  Object.keys(aliases).forEach(function (key) {
    if (countryByCode(aliases[key])) namesLookup.push({ key: key, code: aliases[key] });
  });
}

// How many single-letter changes turn a into b (the "edit distance"): 1 for "Austrlia" →
// "Australia" (one letter missing). Stops counting once it's over the limit.
function namesEditDistance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = [];
  for (let j = 0; j <= b.length; j++) previous.push(j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowBest = i;
    for (let j = 1; j <= b.length; j++) {
      const swap = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + swap));
      rowBest = Math.min(rowBest, row[j]);
    }
    if (rowBest > limit) return limit + 1; // already too different
    previous = row;
  }
  return previous[b.length];
}

// What did the player mean? Returns { code } for one country, { maybe: [codes] } when a
// slip is just as close to two countries (e.g. "Nigerr": Niger or Nigeria?), or {}.
// One answer can never count for two countries: an exact name always wins, and a slip
// that fits two countries equally well counts for neither.
function namesMatch(text) {
  const typed = namesNormalise(text);
  if (!typed) return {};
  const exact = namesLookup.find(function (entry) { return entry.key === typed; });
  if (exact) return { code: exact.code };
  const rule = NAMES_SLIPS.find(function (r) { return typed.length >= r.from; });
  if (!rule) return {};
  let best = rule.slips + 1;
  let codes = [];
  namesLookup.forEach(function (entry) {
    if (entry.key.length < 4) return; // never guess at short aliases like "us"
    const distance = namesEditDistance(typed, entry.key, rule.slips);
    if (distance > rule.slips) return; // too different to be a slip
    if (distance < best) { best = distance; codes = [entry.code]; }
    else if (distance === best && !codes.includes(entry.code)) codes.push(entry.code);
  });
  if (codes.length === 1) return { code: codes[0] };
  if (codes.length > 1) return { maybe: codes };
  return {};
}

// ----- Playing -----

function startNames() {
  namesMakeLookup();
  namesRegion = document.getElementById("names-region").value;
  namesMinutes = Number(document.getElementById("names-time").value);
  namesPool = COUNTRIES.filter(function (country) { return namesRegion === "all" || country.region === namesRegion; });
  namesFound = [];
  namesOver = false;
  namesStarted = Date.now();

  location.hash = "globe-names-play";
  showScreen();
  placeGlobe("names-globe-slot");
  clearWorldMarks();
  setGlobeBorderStrength(NAMES_BORDERS[getDifficulty("geo")]);
  jumpToRegion(namesRegion);
  worldOnTap = namesTap;

  const input = document.getElementById("names-answer");
  input.disabled = false;
  input.value = "";
  document.getElementById("names-add").disabled = false;
  document.getElementById("names-giveup").hidden = false;
  document.getElementById("names-again").hidden = true;
  document.getElementById("names-howto").textContent = "Type a country and press Enter. Small spelling slips are fine.";
  namesSay("", "");
  namesDrawList();
  namesUpdateCounter();
  clearInterval(namesClockTimer);
  namesClockTimer = setInterval(namesTick, 1000);
  namesTick();
  input.focus({ preventScroll: true });
}

function namesGuess(text) {
  if (namesOver) return;
  const match = namesMatch(text);
  if (match.maybe) {
    namesSay("Did you mean " + match.maybe.map(function (code) { return countryByCode(code).name; }).join(" or ") +
      "? Type it again a bit more exactly.", "close");
    return;
  }
  const country = countryByCode(match.code);
  if (!country) {
    namesSay("“" + text.trim() + "” isn't a country I know. Check the spelling?", "wrong");
    return;
  }
  if (namesFound.includes(country.code)) {
    namesSay("You already have " + country.name + ".", "close");
    return;
  }
  if (!namesPool.includes(country)) {
    namesSay(country.name + " isn't in " + NAMES_REGION_WORDS[namesRegion] + ", so it doesn't count here.", "close");
    return;
  }
  namesFound.push(country.code);
  recordAnswer("country", country.code, true);
  playSound("right");
  markCountry(country.code, "is-right"); // fills in with a short glow (see markCountry), then stays green
  showRegionOf(country.code, country.region); // turn the globe to its continent if it's out of sight
  namesSay("✓ " + country.name, "right");
  namesDrawList();
  namesUpdateCounter();
  if (namesFound.length === namesPool.length) namesFinish("You named every one!");
}

function namesTick() {
  const seconds = Math.floor((Date.now() - namesStarted) / 1000);
  const clock = document.getElementById("names-clock");
  if (namesMinutes === 0) {
    clock.textContent = "⏱ " + namesClockText(seconds);
    return;
  }
  const left = Math.max(0, namesMinutes * 60 - seconds);
  clock.textContent = "⏱ " + namesClockText(left) + " left";
  clock.classList.toggle("is-low", left <= 30);
  if (left === 0) namesFinish("Time's up!");
}

function namesClockText(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function namesUpdateCounter() {
  document.getElementById("names-count").textContent = namesFound.length + " / " + namesPool.length;
}

function namesSay(message, kind) {
  const feedback = document.getElementById("names-feedback");
  feedback.className = "feedback " + kind;
  feedback.innerHTML = message ? "<p></p>" : "";
  if (message) feedback.querySelector("p").textContent = message;
}

// The list of names you've got, grouped by continent (with the missed ones in red at the end).
function namesDrawList() {
  const list = document.getElementById("names-list");
  list.innerHTML = "";
  NAMES_REGION_ORDER.forEach(function (region) {
    const inRegion = namesPool.filter(function (country) { return country.region === region; });
    if (inRegion.length === 0) return;
    const found = inRegion.filter(function (country) { return namesFound.includes(country.code); });
    const group = document.createElement("section");
    group.className = "names-group";
    group.innerHTML = "<h3></h3><ul class='chips'></ul>";
    group.querySelector("h3").textContent = NAMES_REGION_WORDS[region] + " · " + found.length + " / " + inRegion.length;
    const chips = group.querySelector("ul");
    const sortByName = function (a, b) { return a.name.localeCompare(b.name); };
    found.sort(sortByName).forEach(function (country) { namesChip(chips, "✓ " + country.name, ""); });
    if (namesOver) {
      inRegion.filter(function (country) { return !namesFound.includes(country.code); })
        .sort(sortByName).forEach(function (country) { namesChip(chips, "✗ " + country.name, "missed"); });
    }
    list.appendChild(group);
  });
}

function namesChip(list, text, kind) {
  const chip = document.createElement("li");
  chip.textContent = text;
  if (kind) chip.className = kind;
  list.appendChild(chip);
}

// Tapping the globe: show the country's name (only ones you've named, until the end).
function namesTap(code) {
  const country = countryByCode(code);
  if (!country || !namesPool.includes(country)) return;
  if (!namesOver && !namesFound.includes(code)) return; // no peeking during the game
  clearGlobeLabels();
  labelCountry(code, country.name);
}

// Gave up, or the time ran out: show what you missed.
function namesFinish(why) {
  if (namesOver) return;
  namesOver = true;
  clearInterval(namesClockTimer);
  const seconds = Math.round((Date.now() - namesStarted) / 1000);
  const clock = document.getElementById("names-clock");
  clock.textContent = "⏱ " + namesClockText(Math.min(seconds, namesMinutes ? namesMinutes * 60 : seconds)) + " played";
  clock.classList.remove("is-low");
  document.getElementById("names-answer").disabled = true;
  document.getElementById("names-add").disabled = true;
  document.getElementById("names-giveup").hidden = true;
  document.getElementById("names-again").hidden = false;
  document.getElementById("names-howto").textContent = "Missed countries are in red. Tap any country to see its name.";

  namesPool.forEach(function (country) {
    if (!namesFound.includes(country.code)) markCountry(country.code, "is-missed");
  });
  jumpToRegion(namesRegion);
  const isBest = recordBest("names-" + namesRegion + "-" + namesMinutes, namesBestLabel(namesRegion, namesMinutes),
    namesFound.length, namesPool.length, seconds);
  namesSay(why + " You named " + namesFound.length + " of " + namesPool.length +
    (namesMinutes === 0 ? " in " + namesClockText(seconds) : "") + "." + (isBest ? " 🏆 New best!" : ""),
    namesFound.length === namesPool.length ? "right" : "");
  if (namesFound.length > 0) celebrate();
  namesDrawList();
  document.getElementById("names-again").focus({ preventScroll: true });
}

function namesBestLabel(region, minutes) {
  return "Name them all · " + regionLabel(region) + " · " + (minutes === 0 ? "No time limit" : minutes + " min");
}

// ----- The start screen -----

// What the chosen difficulty does, and your best for the chosen continent and time.
function namesUpdateSetup() {
  const level = getDifficulty("geo");
  document.getElementById("names-level-note").textContent =
    { easy: "Easy: faint borders on the globe.", medium: "Medium: very faint borders.",
      hard: "Hard: no borders and no names on the globe." }[level];
  const region = document.getElementById("names-region").value;
  const minutes = Number(document.getElementById("names-time").value);
  const best = progress.best["names-" + region + "-" + minutes + "@" + level];
  document.getElementById("names-best").textContent = best ? "Your best: " + best.score + " / " + best.total : "";
}

document.getElementById("names-start").addEventListener("click", startNames);
document.getElementById("names-again").addEventListener("click", function () { location.hash = "globe-names"; });
document.getElementById("names-giveup").addEventListener("click", function () { namesFinish("Here's what you missed."); });
document.getElementById("names-form").addEventListener("submit", function (event) {
  event.preventDefault(); // stop the form from reloading the page
  const input = document.getElementById("names-answer");
  const text = input.value;
  input.value = "";
  input.focus({ preventScroll: true }); // keep the keyboard open for the next name
  if (text.trim() !== "") namesGuess(text);
});
["names-region", "names-time"].forEach(function (id) {
  document.getElementById(id).addEventListener("change", namesUpdateSetup);
});
document.querySelector("#globe-names .difficulty-picker").addEventListener("click", function () {
  setTimeout(namesUpdateSetup, 0); // after the picker has saved the new choice
});
window.addEventListener("hashchange", function () {
  if (location.hash === "#globe-names") namesUpdateSetup();
  // Leaving the game: stop the clock and put the normal borders back for the other games.
  if (location.hash !== "#globe-names-play") {
    clearInterval(namesClockTimer);
    namesOver = true; // a game you walk away from is over (Start begins a new one)
    setGlobeBorderStrength(1);
  }
});
namesUpdateSetup();

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-names-play") location.hash = "globe-names";
