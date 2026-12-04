// ===== The Settings screen =====
// "Reset progress" first asks you to confirm, because it can't be undone.

// Fact cards after answers: On / Off.
function updateFactCardsButton() {
  const button = document.getElementById("factcards-toggle");
  const on = factCardsOn();
  button.textContent = on ? "✓ Fact cards: On" : "Fact cards: Off";
  button.setAttribute("aria-pressed", on);
}
document.getElementById("factcards-toggle").addEventListener("click", function () {
  progress.settings.factCards = !factCardsOn();
  saveProgress();
  updateFactCardsButton();
});
updateFactCardsButton();

// Maths: how long to wait before the next question comes by itself (0 = Off).
function updateAutoNextButtons() {
  document.querySelectorAll("#autonext-choice button").forEach(function (button) {
    const chosen = Number(button.dataset.ms) === progress.settings.autoNextMs;
    button.classList.toggle("chosen", chosen);
    button.setAttribute("aria-checked", chosen);
  });
}
document.querySelectorAll("#autonext-choice button").forEach(function (button) {
  button.addEventListener("click", function () {
    progress.settings.autoNextMs = Number(button.dataset.ms);
    saveProgress();
    updateAutoNextButtons();
  });
});
updateAutoNextButtons();

document.getElementById("reset-start").addEventListener("click", function () {
  document.getElementById("reset-confirm").hidden = false;
  document.getElementById("reset-start").hidden = true;
  document.getElementById("reset-done").hidden = true;
});

document.getElementById("reset-cancel").addEventListener("click", function () {
  document.getElementById("reset-confirm").hidden = true;
  document.getElementById("reset-start").hidden = false;
});

document.getElementById("reset-yes").addEventListener("click", function () {
  resetProgress();
  document.getElementById("reset-confirm").hidden = true;
  document.getElementById("reset-start").hidden = false;
  document.getElementById("reset-done").hidden = false;
});
