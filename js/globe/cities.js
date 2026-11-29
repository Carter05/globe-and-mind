// ===== Globe > Cities =====
// Three games, picked from the "Game" dropdown:
//   "country" – City → country: tap which country a city is in (4 choices)
//   "map"     – Find the city: tap where it is on the map, scored by distance
//   "name"    – Country's cities: a country is highlighted; type its biggest cities
// Each can be a Quick game or Learn a region (everything in your filter once).
// Filters: continent, plus the difficulty (which sets how big the cities are: js/difficulty.js).

// ----- Settings you can change -----
const CITIES_QUICK_ROUNDS = 10;   // cities in a quick game
const COUNTRY_QUICK_ROUNDS = 5;   // countries in a quick "Country's cities" game
const MOST_CITIES_TO_NAME = 5;    // "name the 5 biggest cities"
const PERFECT_KM = 100;           // Find the city: closer than this = perfect (1 point)
const CLOSE_KM = 500;             // closer than this = close (½ point)

// ----- The game in progress -----
let citiesGame = "country"; // "country", "map" or "name"
let citiesRounds = [];      // cities (or, for "name", countries) in order
let citiesIndex = 0;
let citiesScore = 0;        // points so far (can include ½ points)
let citiesPossible = 0;     // points there were to get
let citiesMissed = [];      // cities (or countries) to retry
let citiesShowBar = false;  // show the progress bar (learn mode and retries)
let citiesAnswered = false;
let citiesTargets = [];     // "name": the cities to find this round
let citiesFound = [];       // "name": ids of cities found this round
let citiesHint = 0;         // "name": wrong guesses since the last find (1 = letter hint, 2 = population hint)

// Is this city big enough for the game at a difficulty? (level: "easy", "medium" or "hard")
// Easy also includes the capitals of famous countries if they have over 1 million people.
function cityInPlay(city, level) {
  const settings = DIFFICULTY.geo[level];
  if (city.pop >= settings.minCityPopulation) return true;
  return level === "easy" && city.capital && city.pop >= 1000000 && isFamous(countryByCode(city.country));
}

// Any city that's in the game at some difficulty (Hard has the most).
function cityInGame(city) {
  return cityInPlay(city, "hard");
}

function cityRegion(city) {
  return countryByCode(city.country).region;
}

// The cities in play at a difficulty (default: the current one) and continent, biggest first.
function citiesInFilter(region, level) {
  level = level || getDifficulty("geo");
  return CITIES.filter(function (city) {
    return cityInPlay(city, level) && (region === "all" || cityRegion(city) === region);
  });
}

// City names used in more than one country (London, Barcelona, Hyderabad…), worked out once.
const DUPLICATE_CITY_NAMES = (function () {
  const countriesByName = {};
  CITIES.forEach(function (city) {
    if (!cityInGame(city)) return;
    const key = normaliseName(city.name);
    countriesByName[key] = countriesByName[key] || [];
    if (!countriesByName[key].includes(city.country)) countriesByName[key].push(city.country);
  });
  return Object.keys(countriesByName).filter(function (key) { return countriesByName[key].length > 1; });
})();

// "London (United Kingdom)" when the name is shared, otherwise just "Lagos".
function cityLabel(city) {
  return DUPLICATE_CITY_NAMES.includes(normaliseName(city.name))
    ? city.name + " (" + countryByCode(city.country).name + ")"
    : city.name;
}

// ----- Starting a game -----

function startCities() {
  citiesGame = document.getElementById("cities-game").value;
  const run = document.getElementById("cities-run").value;
  const region = document.getElementById("cities-region").value;
  const pool = shuffle(citiesPool(region));
  if (pool.length === 0) return; // the count on the setup screen already says "nothing matches"
  const quick = citiesGame === "name" ? COUNTRY_QUICK_ROUNDS : CITIES_QUICK_ROUNDS;
  playCities(run === "learn" ? pool : pool.slice(0, quick), run === "learn", region);
}

// Cities for "country" and "map"; countries that have cities for "name".
function citiesPool(region) {
  const cities = citiesInFilter(region);
  if (citiesGame !== "name") return cities;
  const codes = [];
  cities.forEach(function (city) {
    if (!codes.includes(city.country) && MAP_SHAPES[city.country]) codes.push(city.country);
  });
  return codes.map(countryByCode);
}

function retryCities() {
  playCities(shuffle(citiesMissed), true);
}

// startRegion: where the map starts looking (left out for "Retry missed": the map stays put).
function playCities(rounds, showBar, startRegion) {
  citiesRounds = rounds;
  citiesIndex = 0;
  citiesScore = 0;
  citiesPossible = 0;
  citiesMissed = [];
  citiesShowBar = showBar;

  if (citiesGame === "country") {
    location.hash = "globe-cities-play";
    showScreen();
  } else if (citiesGame === "map") {
    openMapScreen({
      back: "#globe-cities",
      howto: "Tap where the city is: under " + PERFECT_KM + " km = 1 point, under " + CLOSE_KM + " km = ½ point.",
      onTap: handleCityTap,
      onNext: nextCity
    });
  } else {
    openMapScreen({
      back: "#globe-cities",
      howto: "Type the blue country's biggest cities. Wrong guesses earn hints.",
      onTap: null, // tapping the map doesn't answer in this game
      onNext: nextCity,
      onGiveUp: function () { finishCountryCities(); },
      onAnswer: guessCountryCity
    });
  }
  // Set the starting view BEFORE the first round, because a round may glide the map
  // (to the country in "Country's cities"), and jumping afterwards would cancel that glide.
  if (citiesGame !== "country" && startRegion) jumpToRegion(startingRegion(startRegion));
  showCityRound();
}

function showCityRound() {
  citiesAnswered = false;
  if (citiesGame === "country") showCityToCountryRound();
  else if (citiesGame === "map") showFindCityRound();
  else showCountryCitiesRound();
}

// "Score 3 of 5" plus the progress bar, or "City 4 of 10 · Score 3".
function cityStatus(word) {
  if (citiesShowBar) return "Score " + formatPoints(citiesScore) + " of " + formatPoints(citiesPossible);
  return word + " " + (citiesIndex + 1) + " of " + citiesRounds.length + " · Score " + formatPoints(citiesScore);
}

// ===== Game 1: City → country =====

function showCityToCountryRound() {
  const city = citiesRounds[citiesIndex];
  document.getElementById("cities-status").textContent = cityStatus("City");
  document.getElementById("cities-progress").hidden = !citiesShowBar;
  if (citiesShowBar) {
    document.getElementById("cities-progress-fill").style.width = (100 * citiesIndex / citiesRounds.length) + "%";
    document.getElementById("cities-progress-text").textContent = citiesIndex + " / " + citiesRounds.length;
  }
  document.getElementById("cities-prompt").textContent = "Which country is " + city.name + " in?";

  // The globe waits (showing it would give the answer away) until you've answered.
  placeGlobe("cities-globe-slot");
  clearWorldMarks();

  const box = document.getElementById("cities-choices");
  box.innerHTML = "";
  countryChoicesFor(city).forEach(function (country) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = country.name;
    button.dataset.code = country.code;
    button.addEventListener("click", function () { checkCityCountry(button, city); });
    box.appendChild(button);
  });
  document.getElementById("cities-feedback").innerHTML = "";
  document.getElementById("cities-next").hidden = true;
}

// The right country plus 3 others: its neighbours first (tricky), then same continent.
// Countries that have a city with the SAME name are left out, so only one answer is right.
function countryChoicesFor(city) {
  const right = countryByCode(city.country);
  const sameName = CITIES.filter(function (other) {
    return normaliseName(other.name) === normaliseName(city.name);
  }).map(function (other) { return other.country; });
  const allowed = function (country) {
    return country && !sameName.includes(country.code);
  };
  let others = shuffle(right.borders.map(countryByCode).filter(allowed)).slice(0, 2);
  shuffle(COUNTRIES.filter(function (c) { return c.region === right.region; })).forEach(function (c) {
    if (others.length < 3 && allowed(c) && !others.includes(c)) others.push(c);
  });
  return shuffle([right].concat(others));
}

function checkCityCountry(clicked, city) {
  const right = clicked.dataset.code === city.country;
  const country = countryByCode(city.country);
  recordAnswer("city", city.id, right);
  citiesPossible = citiesPossible + 1;
  if (right) citiesScore = citiesScore + 1;
  else citiesMissed.push(city);

  document.querySelectorAll("#cities-choices .choice").forEach(function (button) {
    button.disabled = true;
    if (button.dataset.code === city.country) button.classList.add("is-right");
  });
  if (!right) clicked.classList.add("is-wrong");
  // Now show where it is: its country lights up and the globe flies there.
  markCountry(city.country, right ? "is-right" : "is-focus");
  addPin(city.lon, city.lat, right ? "is-right" : "is-wrong");
  labelAt(city.lon, city.lat, city.name);
  glideToCountry(city.country);
  if (!right) shakeGlobe();

  const feedback = document.getElementById("cities-feedback");
  feedback.className = "feedback " + (right ? "right" : "wrong");
  feedback.innerHTML = "<p></p><small></small>";
  feedback.querySelector("p").textContent = (right ? "✓ Yes! " : "✗ ") + city.name + " is in " + country.name + ".";
  feedback.querySelector("small").textContent = (city.capital ? "It's the capital. " : "") +
    "About " + formatPopulation(city.pop) + " people live there.";

  const next = document.getElementById("cities-next");
  next.textContent = citiesIndex === citiesRounds.length - 1 ? "See results" : "Next city →";
  next.hidden = false;
  next.focus();
}

// ===== Game 2: Find the city =====

function showFindCityRound() {
  const city = citiesRounds[citiesIndex];
  newMapQuestion(cityStatus("City"), "Find " + cityLabel(city));
  hideLabelFor(city.country); // on Easy, don't write the city's country on the globe
  if (citiesShowBar) setMapProgress(citiesIndex, citiesRounds.length);
}

// Called by worldmap.js with the tapped country (ignored here) and the tapped place.
function handleCityTap(code, place) {
  if (citiesAnswered) return;
  if (!place) return; // tapped off the edge of the globe
  citiesAnswered = true;
  const city = citiesRounds[citiesIndex];
  const km = distanceKm(place, city);
  const perfect = km < PERFECT_KM;
  const close = km < CLOSE_KM;

  recordAnswer("city", city.id, perfect);
  citiesPossible = citiesPossible + 1;
  citiesScore = citiesScore + (perfect ? 1 : close ? 0.5 : 0);
  if (!perfect) citiesMissed.push(city);

  // Draw a line from your guess to the real spot, then the two pins on top.
  addLine(place, city);
  addPin(place.lon, place.lat, perfect ? "is-right" : close ? "is-close" : "is-wrong");
  addPin(city.lon, city.lat, "is-right");
  labelAt(city.lon, city.lat, city.name);
  if (!perfect) glideToPlaces([place, city]);

  const distance = formatKm(km);
  if (perfect) sayOnMap("✓ Perfect! " + distance + " away. +1 point", "right");
  else if (close) sayOnMap("≈ Close: " + distance + " away. +½ point", "close");
  else sayOnMap("✗ " + distance + " away. The green pin is " + city.name + ".", "wrong");
  showMapNext(citiesIndex === citiesRounds.length - 1 ? "Results →" : "Next →");
}

// Distance between two places along the Earth's surface (the "haversine" formula).
function distanceKm(a, b) {
  const toRadians = function (degrees) { return degrees * Math.PI / 180; };
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)); // 6371 km = the Earth's radius
}

// ===== Game 3: Country's cities =====

function showCountryCitiesRound() {
  const country = citiesRounds[citiesIndex];
  citiesTargets = citiesInFilter("all").filter(function (city) {
    return city.country === country.code;
  }).slice(0, MOST_CITIES_TO_NAME); // CITIES is sorted biggest first
  citiesFound = [];
  citiesHint = 0;

  const count = citiesTargets.length;
  newMapQuestion(cityStatus("Country"), count === 1
    ? "Name the biggest city in " + country.name
    : "Name the " + count + " biggest cities in " + country.name);
  if (citiesShowBar) setMapProgress(citiesIndex, citiesRounds.length);
  markCountry(country.code, "is-focus");
  glideToCountry(country.code);
}

function guessCountryCity(text) {
  const country = citiesRounds[citiesIndex];
  const typed = normaliseName(text);
  const matches = function (city) { return cityHasName(city, typed); };

  const already = citiesTargets.find(function (city) { return matches(city) && citiesFound.includes(city.id); });
  const target = citiesTargets.find(function (city) { return matches(city) && !citiesFound.includes(city.id); });
  if (already) {
    sayOnMap("You already found " + already.name + ".", "");
    return;
  }
  if (target) {
    citiesFound.push(target.id);
    citiesHint = 0;
    recordAnswer("city", target.id, true);
    addPin(target.lon, target.lat, "is-right");
    labelAt(target.lon, target.lat, target.name);
    addMapChip(target.name);
    sayOnMap("✓ " + target.name + "!", "right");
    document.getElementById("map-status").textContent = cityStatus("Country") +
      " · Found " + citiesFound.length + " of " + citiesTargets.length;
    if (citiesFound.length === citiesTargets.length) finishCountryCities();
    return;
  }

  // Not on the list: is it a smaller city in this country, a city elsewhere, or unknown?
  const smaller = CITIES.find(function (city) { return city.country === country.code && matches(city); });
  if (smaller) {
    sayOnMap("✓ " + smaller.name + " is in " + country.name + ", but it isn't one of these. Keep going!", "");
    return;
  }
  const elsewhere = CITIES.find(matches);
  const message = elsewhere
    ? "✗ " + elsewhere.name + " is in " + countryByCode(elsewhere.country).name + "."
    : "✗ I don't know that city.";
  sayOnMap(message + " " + nextCityHint(), "wrong");
}

// Hint about the biggest city not found yet: first its first letter, then its population.
function nextCityHint() {
  const city = citiesTargets.find(function (c) { return !citiesFound.includes(c.id); });
  citiesHint = citiesHint + 1;
  const letter = city.name.charAt(0);
  if (citiesHint === 1) return "Hint: one starts with “" + letter + "”.";
  return "Hint: “" + letter + "…” has about " + formatPopulation(city.pop) + " people.";
}

// Ends the round: all found, or the player gave up.
function finishCountryCities() {
  const country = citiesRounds[citiesIndex];
  const missed = citiesTargets.filter(function (city) { return !citiesFound.includes(city.id); });
  missed.forEach(function (city) {
    recordAnswer("city", city.id, false);
    addPin(city.lon, city.lat, "is-wrong");
    labelAt(city.lon, city.lat, city.name);
    addMapChip(city.name, "missed");
  });
  citiesScore = citiesScore + citiesFound.length;
  citiesPossible = citiesPossible + citiesTargets.length;
  if (missed.length > 0) citiesMissed.push(country);

  sayOnMap(missed.length === 0
    ? "✓ You found them all!"
    : "✗ You missed: " + missed.map(function (c) { return c.name; }).join(", ") + ".", missed.length === 0 ? "right" : "wrong");
  showMapNext(citiesIndex === citiesRounds.length - 1 ? "Results →" : "Next →");
}

// Does the city go by this (normalised) name? Checks other names too, and "X City" = "X".
function cityHasName(city, typed) {
  const withoutCity = function (name) { return name.replace(/city$/, ""); };
  return [city.name].concat(city.alt || []).some(function (name) {
    const normal = normaliseName(name);
    return normal === typed || withoutCity(normal) === withoutCity(typed);
  });
}

// ===== Moving on and results =====

function nextCity() {
  // Stop if the player has left the game (or another map game has taken over the map screen).
  if (citiesGame !== "country" && mapNextHandler !== nextCity) return;
  citiesIndex = citiesIndex + 1;
  if (citiesIndex === citiesRounds.length) {
    finishCities();
  } else {
    showCityRound();
  }
}

function finishCities() {
  const run = document.getElementById("cities-run").value;
  const region = document.getElementById("cities-region").value;
  const unit = citiesGame === "map" ? " points" : citiesGame === "name" ? " cities found" : " right";
  document.getElementById("cities-summary").textContent =
    formatPoints(citiesScore) + " / " + citiesPossible + unit;

  const gameNames = { country: "City → country", map: "Find the city", name: "Country's cities" };
  const label = "Cities · " + gameNames[citiesGame] + " · " + regionLabel(region) +
    (run === "learn" ? " · Learn a continent" : "");
  showNewBest("cities-summary", recordBest("cities-" + citiesGame + "-" + run + ":" + region,
    label, citiesScore, citiesPossible));

  const review = document.getElementById("cities-review");
  review.innerHTML = citiesMissed.length === 0 ? "<p>No mistakes. Brilliant!</p>" : "<h2>To practise</h2>";
  citiesMissed.forEach(function (item) {
    const row = document.createElement("p");
    row.className = "review-item";
    row.textContent = citiesGame === "name" ? item.name : item.name + " — " + countryByCode(item.country).name;
    review.appendChild(row);
  });
  document.getElementById("cities-retry").hidden = citiesMissed.length === 0;
  location.hash = "globe-cities-results";
}

// ----- Formatting -----

// 7206000 → "7.2 million", 568700 → "570,000"
function formatPopulation(pop) {
  if (pop >= 1000000) return (Math.round(pop / 100000) / 10) + " million";
  return (Math.round(pop / 10000) * 10000).toLocaleString("en");
}

function formatKm(km) {
  return Math.round(km).toLocaleString("en") + " km";
}

// 7.5 → "7½"
function formatPoints(points) {
  return Math.floor(points) + (points % 1 ? "½" : "");
}

// ----- The setup screen -----

// Shows how many cities (or countries) match, so you know what you're starting.
function updateCitiesCount() {
  citiesGame = document.getElementById("cities-game").value;
  const pool = citiesPool(document.getElementById("cities-region").value);
  const word = citiesGame === "name" ? " countries" : " cities";
  document.getElementById("cities-count").textContent = pool.length === 0
    ? "No cities match. Try another continent or difficulty."
    : pool.length + word + " match these choices.";
  document.getElementById("cities-start").disabled = pool.length === 0;
}

// ----- My progress: cities mastered per continent and difficulty -----
function showCityProgress() {
  const regions = ["Africa", "Americas", "Asia", "Europe", "Oceania"];
  const levels = ["easy", "medium", "hard"];
  let html = "<h2>Cities</h2><p class=\"howto\">Mastered cities out of the total, per continent and difficulty.</p>" +
    "<table class=\"progress-table\"><tr><th>Continent</th>";
  levels.forEach(function (level) { html += "<th>" + DIFFICULTY.geo[level].label + "</th>"; });
  html += "</tr>";
  regions.forEach(function (region) {
    html += "<tr><td>" + (region === "Oceania" ? "Australia &amp; Pacific" : region === "Americas" ? "The Americas" : region) + "</td>";
    levels.forEach(function (level) {
      const cities = citiesInFilter(region, level);
      const mastered = cities.filter(function (city) { return itemState("city", city.id, level) === "mastered"; }).length;
      html += "<td>" + (cities.length === 0 ? "–" : mastered + " / " + cities.length) + "</td>";
    });
    html += "</tr>";
  });
  document.getElementById("progress-cities-section").innerHTML = html + "</table>";
}

// ----- Set up -----

// Typing suggestions: every city name in the game (each name once).
const cityNameList = document.getElementById("city-names");
const seenCityNames = {};
CITIES.forEach(function (city) {
  if (!cityInGame(city) || seenCityNames[city.name]) return;
  seenCityNames[city.name] = true;
  const option = document.createElement("option");
  option.value = city.name;
  cityNameList.appendChild(option);
});

["cities-game", "cities-region"].forEach(function (id) {
  document.getElementById(id).addEventListener("change", updateCitiesCount);
});
updateCitiesCount();
document.addEventListener("difficultychange", updateCitiesCount);
document.getElementById("cities-start").addEventListener("click", startCities);
document.getElementById("cities-again").addEventListener("click", startCities);
document.getElementById("cities-retry").addEventListener("click", retryCities);
document.getElementById("cities-next").addEventListener("click", nextCity);

// Opened (or refreshed) in the middle of a game? Go back to the start screen.
if (location.hash === "#globe-cities-play" || location.hash === "#globe-cities-results") {
  location.hash = "globe-cities";
}
