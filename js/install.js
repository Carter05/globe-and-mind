// ===== Installing the app and working offline =====

// Start the service worker (sw.js), which saves the app for offline use.
// It only works on a real web address (http/https), not when index.html is opened as a file.
// When a new version of the app takes over, reload the page once so every file on screen
// is from the new version. (Only if an older version was running: not on the very first visit.)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  const hadOldVersion = !!navigator.serviceWorker.controller;
  let updateWaiting = false;
  // Never reload in the middle of a game (or on its results): you'd lose your round.
  // Instead, wait until you're back on a menu screen.
  const inAGame = function () {
    return /(-play|-results|^#mind-quiz)$/.test(location.hash);
  };
  const reloadIfSafe = function () {
    if (updateWaiting && !inAGame()) {
      updateWaiting = false;
      location.reload();
    }
  };
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!hadOldVersion) return;
    updateWaiting = true;
    reloadIfSafe();
  });
  window.addEventListener("hashchange", reloadIfSafe);
  navigator.serviceWorker.register("sw.js").then(function (registration) {
    // An installed app is often just brought back to the screen, not reopened, so check
    // for a new version whenever that happens too.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") registration.update();
    });
  });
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
