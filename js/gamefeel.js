// ===== Game feel: points, combo, timer, hints, celebration and sounds =====
// Shared by every game, so they all feel the same. A game:
//   1. calls startRound("capitals-hud") when it starts (builds the points / combo / hint / timer bar)
//   2. calls startQuestion({ timer, onTimeout, hints, onHint }) for each question
//   3. calls scoreAnswer(right) after each answer (returns the points won)
//   4. calls finishRoundFeel() at the end (confetti) and uses roundSummaryText() in its results
// Point values are in POINTS (js/difficulty.js).

let feelHud = null;         // the bar showing points, combo, hint button and timer
let feelPoints = 0;
let feelCombo = 0;          // right answers in a row
let feelBestCombo = 0;
let feelStart = 0;          // when the current question started
let feelLastAnswer = 0;     // when the last answer was given (for games with several answers)
let feelLimit = 0;          // seconds allowed for this question (0 = no timer)
let feelTicker = null;      // moves the timer bar along
let feelOnTimeout = null;
let feelHintsLeft = 0;
let feelHintNumber = 0;     // how many hints used on this question
let feelOnHint = null;
let feelAudio = null;       // the browser's sound maker (made on first use)

function startRound(hudId) {
  stopQuestion();
  feelHud = document.getElementById(hudId);
  feelHud.innerHTML =
    '<span class="hud-points"><strong>0</strong> pts</span>' +
    '<span class="hud-combo" aria-live="polite"></span>' +
    '<button type="button" class="hint-btn" hidden>💡 Hint</button>' +
    '<div class="timer-bar" hidden><div class="timer-fill"></div></div>';
  feelHud.querySelector(".hint-btn").addEventListener("click", useHint);
  feelPoints = 0;
  feelCombo = 0;
  feelBestCombo = 0;
  updateHud();
}

// options: { timer: seconds (0 = none), onTimeout(), hints: how many (Infinity = no limit),
//            onHint(hintNumber) – shows hint 1, 2, 3… for this question }
function startQuestion(options) {
  stopQuestion();
  feelStart = performance.now();
  feelLastAnswer = feelStart;
  feelLimit = options.timer || 0;
  feelOnTimeout = options.onTimeout || null;
  feelHintsLeft = options.onHint ? (options.hints || 0) : 0;
  feelHintNumber = 0;
  feelOnHint = options.onHint || null;
  updateHintButton();

  const bar = feelHud.querySelector(".timer-bar");
  bar.hidden = !feelLimit;
  if (feelLimit) {
    bar.classList.remove("low");
    feelHud.querySelector(".timer-fill").style.width = "100%";
    feelTicker = setInterval(tickTimer, 100);
  }
}

function tickTimer() {
  const left = feelLimit - (performance.now() - feelStart) / 1000;
  feelHud.querySelector(".timer-fill").style.width = Math.max(0, 100 * left / feelLimit) + "%";
  feelHud.querySelector(".timer-bar").classList.toggle("low", left < feelLimit * 0.3);
  if (left <= 0) {
    stopQuestion();
    if (feelOnTimeout) feelOnTimeout();
  }
}

// Stops the timer (and hides the hint button) when a question is over.
function stopQuestion() {
  clearInterval(feelTicker);
  feelTicker = null;
  if (feelHud) feelHud.querySelector(".hint-btn").hidden = true;
}

function useHint() {
  if (!feelHintsLeft || !feelOnHint) return;
  feelHintsLeft = feelHintsLeft - 1;
  feelHintNumber = feelHintNumber + 1;
  playSound("hint");
  const more = feelOnHint(feelHintNumber); // the game returns false when it has no more hints
  if (more === false) feelHintsLeft = 0;
  updateHintButton();
}

function updateHintButton() {
  const button = feelHud.querySelector(".hint-btn");
  button.hidden = !feelOnHint || feelHintsLeft <= 0;
  button.textContent = feelHintsLeft === Infinity || feelHintsLeft <= 0 ? "💡 Hint" : "💡 Hint (" + feelHintsLeft + " left)";
}

// After each answer: updates points and combo, plays a sound, and returns the points won.
// Speed bonus: with a timer, the more time left the bigger it is; without one, full
// bonus within POINTS.fastSeconds, none after POINTS.slowSeconds.
// keepClock: true for games where one question has several answers (naming neighbours
// or cities): the timer keeps running and the speed bonus counts from the last answer.
function scoreAnswer(right, keepClock) {
  const seconds = (performance.now() - (keepClock ? feelLastAnswer : feelStart)) / 1000;
  feelLastAnswer = performance.now();
  if (!keepClock) stopQuestion();
  if (!right) {
    feelCombo = 0;
    updateHud();
    playSound("wrong");
    return 0;
  }
  feelCombo = feelCombo + 1;
  feelBestCombo = Math.max(feelBestCombo, feelCombo);
  const speed = feelLimit && !keepClock
    ? Math.max(0, 1 - seconds / feelLimit)
    : Math.min(1, Math.max(0, (POINTS.slowSeconds - seconds) / (POINTS.slowSeconds - POINTS.fastSeconds)));
  const gained = POINTS.correct + Math.round(POINTS.speedBonus * speed) +
    Math.min(POINTS.comboMax, POINTS.comboStep * (feelCombo - 1));
  feelPoints = feelPoints + gained;
  updateHud();
  floatText("+" + gained);
  playSound(feelCombo >= 3 ? "combo" : "right");
  return gained;
}

function updateHud() {
  if (!feelHud) return;
  feelHud.querySelector(".hud-points strong").textContent = feelPoints.toLocaleString("en");
  const combo = feelHud.querySelector(".hud-combo");
  combo.textContent = feelCombo >= 2 ? "🔥 ×" + feelCombo + " combo" : "";
  combo.classList.remove("bump");
  void combo.offsetWidth; // restart the little "bump" animation
  if (feelCombo >= 2) combo.classList.add("bump");
}

// "+150" floats up from the points and fades away.
function floatText(text) {
  const float = document.createElement("span");
  float.className = "float-points";
  float.textContent = text;
  feelHud.appendChild(float);
  setTimeout(function () { float.remove(); }, 1000);
}

// "1,240 pts · best combo ×5"
function roundSummaryText() {
  return feelPoints.toLocaleString("en") + " pts" + (feelBestCombo >= 2 ? " · best combo ×" + feelBestCombo : "");
}

function finishRoundFeel() {
  stopQuestion();
  if (feelPoints > 0) celebrate();
}

// ----- Celebration: a short burst of gold and purple confetti -----
function celebrate() {
  playSound("fanfare");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.getElementById("confetti");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.hidden = false;
  const colours = ["#d8b25a", "#e9c874", "#7d55c7", "#b9a0ea", "#f3efe6"];
  const pieces = [];
  for (let i = 0; i < 140; i++) {
    pieces.push({
      x: canvas.width / 2 + (Math.random() - 0.5) * 80,
      y: canvas.height * 0.35,
      speedX: (Math.random() - 0.5) * 14,
      speedY: -Math.random() * 14 - 4,
      size: 5 + Math.random() * 6,
      turn: Math.random() * Math.PI,
      colour: colours[i % colours.length]
    });
  }
  const start = performance.now();
  function step(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(function (piece) {
      piece.speedY += 0.45; // gravity
      piece.speedX *= 0.99;
      piece.x += piece.speedX;
      piece.y += piece.speedY;
      piece.turn += 0.2;
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.turn);
      ctx.fillStyle = piece.colour;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    });
    if (now - start < 1800) requestAnimationFrame(step);
    else canvas.hidden = true;
  }
  requestAnimationFrame(step);
}

// ----- Sounds: tiny tones made by the browser (no sound files). Off unless turned on. -----
const SOUNDS = {
  // each note: [frequency in Hz, start time in s, length in s]
  right: [[660, 0, 0.09], [880, 0.08, 0.16]],
  combo: [[660, 0, 0.08], [880, 0.07, 0.08], [1175, 0.14, 0.18]],
  wrong: [[196, 0, 0.12], [147, 0.1, 0.22]],
  hint: [[523, 0, 0.12]],
  tap: [[1400, 0, 0.025]],   // number pad click (its own setting: progress.settings.padSound)
  fanfare: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.35]]
};

// evenIfMuted: true for sounds with their own setting (the number pad click).
function playSound(name, evenIfMuted) {
  if (!progress.settings.sound && !evenIfMuted) return;
  try {
    feelAudio = feelAudio || new (window.AudioContext || window.webkitAudioContext)();
  } catch (error) {
    return; // this browser can't make sounds: carry on silently
  }
  const now = feelAudio.currentTime;
  SOUNDS[name].forEach(function (note) {
    const tone = feelAudio.createOscillator();
    const volume = feelAudio.createGain();
    tone.type = name === "wrong" ? "triangle" : "sine";
    tone.frequency.value = note[0];
    // Fade in and out quickly, so there are no clicks.
    volume.gain.setValueAtTime(0.0001, now + note[1]);
    volume.gain.exponentialRampToValueAtTime(name === "tap" ? 0.06 : 0.18, now + note[1] + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + note[1] + note[2]);
    tone.connect(volume).connect(feelAudio.destination);
    tone.start(now + note[1]);
    tone.stop(now + note[1] + note[2] + 0.05);
  });
}

// The 🔇 / 🔊 button in the top bar.
function updateSoundButton() {
  const button = document.getElementById("sound-toggle");
  const on = progress.settings.sound;
  button.textContent = on ? "🔊" : "🔇";
  button.setAttribute("aria-label", on ? "Sound on. Tap to turn off." : "Sound off. Tap to turn on.");
  button.setAttribute("aria-pressed", on);
}

// ----- End-of-round summary: the places you missed, lit up on the globe -----
// codes: countries to show; places: [{ lon, lat, name }] for cities.
function showMissedOnGlobe(slotId, codes, places) {
  const slot = document.getElementById(slotId);
  const spots = [];
  places = places || [];
  slot.hidden = codes.length === 0 && places.length === 0;
  if (slot.hidden) return;
  placeGlobe(slotId);
  clearWorldMarks();
  codes.forEach(function (code) {
    if (!globeShapes[code]) return;
    markCountry(code, "is-missed");
    labelCountry(code, countryByCode(code).name);
    spots.push({ lon: globeShapes[code].centre[0], lat: globeShapes[code].centre[1] });
  });
  places.forEach(function (place) {
    addPin(place.lon, place.lat, "is-wrong");
    labelAt(place.lon, place.lat, place.name);
    spots.push(place);
  });
  if (spots.length) setTimeout(function () { glideToPlaces(spots); }, 150);
}

// ----- Answer by: "choosing" from 4, or "typing" (Medium lets you pick) -----
function answerMode(selectId) {
  const setting = geoSettings().answerBy;
  return setting === "either" ? document.getElementById(selectId).value : setting;
}

// "Answer by" drop-downs only show on Medium (Easy is always choosing, Hard always typing).
function updateAnswerByFields() {
  const either = geoSettings().answerBy === "either";
  document.querySelectorAll(".answer-by").forEach(function (field) { field.hidden = !either; });
}

// Are two names the same, ignoring capitals, accents, spaces and a trailing "City"?
function sameName(a, b) {
  const clean = function (name) { return normaliseName(name).replace(/city$/, ""); };
  return clean(a) === clean(b);
}

document.getElementById("sound-toggle").addEventListener("click", function () {
  progress.settings.sound = !progress.settings.sound;
  saveProgress();
  updateSoundButton();
  playSound("right");
});
updateSoundButton();
updateAnswerByFields();
document.addEventListener("difficultychange", updateAnswerByFields);
