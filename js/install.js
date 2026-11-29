// ===== Installing the app and working offline =====

// Start the service worker (sw.js), which saves the app for offline use.
// It only works on a real web address (http/https), not when index.html is opened as a file.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js");
}

// Are we already running as the installed app (its own window, no browser bar)?
const runningInstalled = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
document.getElementById("install-link").hidden = runningInstalled;
document.getElementById("install-already").hidden = !runningInstalled;

// Chrome, Edge and Android tell us when the app can be installed with one click.
// We keep that offer and show our own "Install app" button. (iPhone Safari never offers
// this, so iPhone users follow the Share → Add to Home Screen steps instead.)
let installOffer = null;

window.addEventListener("beforeinstallprompt", function (event) {
  event.preventDefault(); // don't show the browser's own banner; we have a button
  installOffer = event;
  document.getElementById("install-button").hidden = false;
});

document.getElementById("install-button").addEventListener("click", function () {
  if (!installOffer) return;
  installOffer.prompt();
  installOffer.userChoice.then(function () {
    installOffer = null;
    document.getElementById("install-button").hidden = true;
  });
});

window.addEventListener("appinstalled", function () {
  document.getElementById("install-button").hidden = true;
  document.getElementById("install-already").hidden = false;
});
