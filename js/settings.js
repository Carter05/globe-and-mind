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

// The slowly turning globe on the home screen: On / Off.
function updateHomeSpinButton() {
  const button = document.getElementById("homespin-toggle");
  const on = progress.settings.homeSpin !== false;
  button.textContent = on ? "✓ Spinning globe: On" : "Spinning globe: Off";
  button.setAttribute("aria-pressed", on);
}
document.getElementById("homespin-toggle").addEventListener("click", function () {
  progress.settings.homeSpin = progress.settings.homeSpin === false;
  saveProgress();
  updateHomeSpinButton();
});
updateHomeSpinButton();
});
updateFactCardsButton();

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
