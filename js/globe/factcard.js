// ===== Fact cards: shown after each answer in Capitals and Map click =====
// Quick facts come straight from the country data (data/countries.js), so they're always
// accurate: flag, capital, population, area, continent, languages, currency, neighbours.
// "Did you know?" facts come from data/facts.js (each with a source link); places with
// several facts show the next one each time. On Hard the card is one short line, so the
// game stays fast. Cards can be switched off in Settings.

function factCardsOn() {
  return progress.settings.factCards !== false;
}

// Fills the box (by id) with a card about the country. Returns true if a card was shown.
function showFactCard(boxId, country) {
  const box = document.getElementById(boxId);
  box.innerHTML = "";
  box.hidden = !factCardsOn();
  if (!factCardsOn()) return false;

  const card = document.createElement("div");
  card.className = "fact-card";
  const title = document.createElement("p");
  title.className = "fact-title";
  title.textContent = (country.flag ? country.flag + " " : "") + country.name;
  card.appendChild(title);

  if (getDifficulty("geo") === "hard") {
    // Hard: one short line, no fun fact.
    const line = document.createElement("p");
    line.className = "fact-line";
    line.textContent = [country.capital, populationText(country), country.region].filter(Boolean).join(" · ");
    card.appendChild(line);
  } else {
    const list = document.createElement("dl");
    list.className = "fact-list";
    factRows(country).forEach(function (row) {
      const label = document.createElement("dt");
      label.textContent = row[0];
      const value = document.createElement("dd");
      value.textContent = row[1];
      list.appendChild(label);
      list.appendChild(value);
    });
    card.appendChild(list);

    const fun = nextFunFact(country.code);
    if (fun) {
      const fact = document.createElement("p");
      fact.className = "fact-fun";
      fact.innerHTML = "💡 <strong>Did you know?</strong> <span></span> ";
      fact.querySelector("span").textContent = fun.text;
      const link = document.createElement("a");
      link.href = fun.source;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Source";
      fact.appendChild(link);
      card.appendChild(fact);
    }
  }
  box.appendChild(card);
  return true;
}

// The quick facts, as [label, value] rows. Anything missing from the data is left out.
function factRows(country) {
  const neighbours = bordersOf(country).map(function (code) { return countryByCode(code).name; });
  return [
    ["Capital", country.capital],
    ["Population", populationText(country) && populationText(country) + " (2019 estimate)"],
    ["Area", country.area ? country.area.toLocaleString("en") + " km²" : ""],
    ["Continent", country.region + (country.subregion && country.subregion !== country.region ? " (" + country.subregion + ")" : "")],
    ["Languages", (country.languages || []).join(", ")],
    ["Currency", (country.currencies || []).join(", ")],
    ["Neighbours", neighbours.length ? neighbours.join(", ") : "None (no land borders)"]
  ].filter(function (row) { return row[1]; });
}

// "about 68 million", or "" when the data has no population.
function populationText(country) {
  return country.pop ? "about " + formatPopulation(country.pop) : "";
}

// The next "Did you know?" fact for a place (taking turns if it has several), or null.
function nextFunFact(code) {
  const facts = FUN_FACTS[code];
  if (!facts) return null;
  progress.factsSeen = progress.factsSeen || {};
  const index = (progress.factsSeen[code] || 0) % facts.length;
  progress.factsSeen[code] = index + 1;
  saveProgress();
  return facts[index];
}

// Clears and hides a fact card box (at the start of a new question).
function hideFactCard(boxId) {
  const box = document.getElementById(boxId);
  box.innerHTML = "";
  box.hidden = true;
}
