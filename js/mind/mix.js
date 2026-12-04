// ===== Custom mix: practise only the tricks you choose =====
// Practice and Timed test each have a "Custom mix" choice in their "Which trick" menu.
// Picking it opens a panel (one per screen, both kept in step) with:
//   - your saved mixes ("presets"), e.g. "Finance tricks": tap one to load it, ✕ to delete it
//   - Select all / Clear
//   - a checklist of every trick, grouped by unit like the Learning path
//   - a box to save the ticked tricks as a new preset
// Saved in progress.mix: { last: ["Multiply by 11", ...], presets: { "Finance tricks": [...] } }
// "last" is always the mix you ticked most recently, so it's remembered next time.

// The ticked tricks (only names that still exist, in teaching order).
function customMix() {
  const chosen = (progress.mix && progress.mix.last) || [];
  return pathOrder().filter(function (name) { return chosen.includes(name); });
}

function saveCustomMix(names) {
  progress.mix.last = names;
  saveProgress();
  drawMixPanels();
}

// The saved preset with exactly the ticked tricks, if there is one (used for the quiz title).
function matchingPreset() {
  const now = customMix().slice().sort().join("|");
  if (now === "") return undefined;
  return Object.keys(progress.mix.presets).find(function (name) {
    return progress.mix.presets[name].slice().sort().join("|") === now;
  });
}

// Builds (or rebuilds) every panel from the saved mix.
function drawMixPanels() {
  document.querySelectorAll(".mix-panel").forEach(drawMixPanel);
}

function drawMixPanel(panel) {
  const chosen = customMix();
  panel.innerHTML = "";

  // 1. Saved presets
  const presetNames = Object.keys(progress.mix.presets).sort();
  if (presetNames.length) {
    const label = document.createElement("p");
    label.className = "picker-label";
    label.textContent = "Your saved mixes";
    panel.appendChild(label);
    const list = document.createElement("div");
    list.className = "preset-list";
    presetNames.forEach(function (name) {
      const chip = document.createElement("span");
      chip.className = "preset";
      chip.innerHTML = '<button type="button" class="preset-load"></button><button type="button" class="preset-delete">✕</button>';
      chip.querySelector(".preset-load").textContent = name + " (" + progress.mix.presets[name].length + ")";
      chip.querySelector(".preset-delete").setAttribute("aria-label", "Delete the mix " + name);
      chip.classList.toggle("chosen", name === matchingPreset());
      chip.querySelector(".preset-load").addEventListener("click", function () {
        saveCustomMix(progress.mix.presets[name].slice());
      });
      chip.querySelector(".preset-delete").addEventListener("click", function () {
        delete progress.mix.presets[name];
        saveProgress();
        drawMixPanels();
      });
      list.appendChild(chip);
    });
    panel.appendChild(list);
  }

  // 2. Select all / Clear, and how many are ticked
  const tools = document.createElement("div");
  tools.className = "mix-tools";
  tools.innerHTML = '<span class="mix-count"></span>' +
    '<button type="button" class="pill mix-all">Select all</button>' +
    '<button type="button" class="pill mix-clear">Clear</button>';
  const usable = chosen.filter(isUnlocked);
  tools.querySelector(".mix-count").textContent = usable.length + " of " + TRICKS.length + " ticked";
  tools.querySelector(".mix-all").addEventListener("click", function () {
    saveCustomMix(TRICKS.map(function (trick) { return trick.name; }).filter(isUnlocked));
  });
  tools.querySelector(".mix-clear").addEventListener("click", function () { saveCustomMix([]); });
  panel.appendChild(tools);

  // 3. The checklist, one box per unit of the Learning path
  MATH_UNITS.forEach(function (unit, index) {
    const tricks = tricksInUnit(unit);
    if (!tricks.length) return; // Mixed mastery has no single tricks
    const box = document.createElement("fieldset");
    box.className = "mix-group";
    box.innerHTML = "<legend></legend>";
    box.querySelector("legend").textContent = (index + 1) + ". " + unit.title;
    tricks.forEach(function (trick) {
      const row = document.createElement("label");
      row.className = "mix-item";
      row.innerHTML = '<input type="checkbox"><span></span>';
      row.querySelector("span").textContent = trick.name;
      const tick = row.querySelector("input");
      tick.checked = chosen.includes(trick.name);
      // Locked (Medium/Hard, mastery check not passed yet): can't be ticked until unlocked in Learn.
      if (!isUnlocked(trick.name)) {
        tick.checked = false;
        tick.disabled = true;
        row.classList.add("locked");
        row.querySelector("span").textContent = trick.name + " 🔒";
      }
      tick.addEventListener("change", function () {
        const names = customMix().filter(function (name) { return name !== trick.name; });
        if (tick.checked) names.push(trick.name);
        saveCustomMix(names);
      });
      box.appendChild(row);
    });
    panel.appendChild(box);
  });

  // 4. Save as a preset
  const save = document.createElement("div");
  save.className = "mix-save";
  save.innerHTML = '<input type="text" maxlength="30" placeholder="Name this mix, e.g. Finance tricks" aria-label="Name for this mix">' +
    '<button type="button" class="btn">Save</button>';
  const nameBox = save.querySelector("input");
  const saveButton = save.querySelector("button");
  saveButton.disabled = usable.length === 0;
  saveButton.addEventListener("click", function () {
    const name = nameBox.value.trim();
    if (!name) {
      nameBox.focus();
      return;
    }
    progress.mix.presets[name] = customMix();
    saveProgress();
    drawMixPanels();
  });
  nameBox.addEventListener("keydown", function (event) {
    if (event.key === "Enter") saveButton.click();
  });
  panel.appendChild(save);

  // The Start button needs at least one ticked trick.
  const screen = panel.closest(".screen");
  const start = screen.querySelector(".mix-start");
  const select = screen.querySelector(".trick-select");
  if (start) start.disabled = select.value === "custom" && usable.length === 0;
  const note = document.createElement("p");
  note.className = "howto mix-locked-note";
  note.textContent = "🔒 = a Medium or Hard trick. Pass its mastery check in Learn to add it to your mixes.";
  panel.appendChild(note);
}

// Shows the panel only when "Custom mix" is picked in that screen's menu. On the Timed test
// screen, a locked trick can't be started: a note explains and links to its lesson.
function updateMixPanelVisibility() {
  document.querySelectorAll(".trick-select").forEach(function (select) {
    const screen = select.closest(".screen");
    screen.querySelector(".mix-panel").hidden = select.value !== "custom";
    const start = screen.querySelector(".mix-start");
    const single = !["mixed", "custom", "review"].includes(select.value);
    const locked = screen.id === "mind-timed" && single && !isUnlocked(select.value);
    start.disabled = (select.value === "custom" && customMix().filter(isUnlocked).length === 0) || locked;
    const note = screen.querySelector(".lock-note");
    if (!note) return;
    note.hidden = !locked;
    if (locked) {
      note.innerHTML = "<p>🔒 This trick unlocks for Timed tests when you pass its mastery check.</p>" +
        '<button type="button" class="pill">Open the lesson</button>';
      note.querySelector("button").addEventListener("click", function () { openLesson(select.value, "#mind-timed"); });
    }
  });
}
// Locks change after a mastery check: refresh when the setup screens are shown.
window.addEventListener("hashchange", function () {
  if (location.hash === "#mind-practice" || location.hash === "#mind-timed") {
    drawMixPanels();
    updateMixPanelVisibility();
  }
});

if (!progress.mix) progress.mix = { last: null, presets: {} };
// First time: start with every trick ticked, so the mix isn't empty.
if (!progress.mix.last) progress.mix.last = TRICKS.map(function (trick) { return trick.name; });
drawMixPanels();
document.querySelectorAll(".trick-select").forEach(function (select) {
  select.addEventListener("change", updateMixPanelVisibility);
});
