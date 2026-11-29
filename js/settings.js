// ===== The Settings screen =====
// "Reset progress" first asks you to confirm, because it can't be undone.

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
