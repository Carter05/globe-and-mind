// ===== The service worker: makes the app work offline =====
// The browser runs this in the background. On the first visit it saves a copy of every
// file in PRECACHE_FILES. After that, files come from that copy (fast, and works with no
// internet), and a fresh copy is fetched in the background for next time.
//
// The list and CACHE_VERSION between the two "GENERATED" lines are written by
// tools/make-sw.py. Run it after changing ANY file: the new version number makes every
// installed copy of the app update itself.

// ----- GENERATED: start -----
const CACHE_VERSION = "2ec801729b44";
const PRECACHE_FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/app.js",
  "js/difficulty.js",
  "js/gamefeel.js",
  "js/globe/borders.js",
  "js/globe/capitals.js",
  "js/globe/cities.js",
  "js/globe/daily.js",
  "js/globe/globe.js",
  "js/globe/map.js",
  "js/globe/mapclick.js",
  "js/globe/neighbours.js",
  "js/install.js",
  "js/mind/learn.js",
  "js/mind/questions.js",
  "js/mind/quiz.js",
  "js/mind/tricks.js",
  "js/myprogress.js",
  "js/progress.js",
  "js/settings.js",
  "data/cities.js",
  "data/countries.js",
  "data/map.js",
  "vendor/katex/katex.min.js",
  "vendor/katex/katex.min.css",
  "vendor/katex/contrib/auto-render.min.js",
  "vendor/katex/fonts/KaTeX_AMS-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2",
  "vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2",
  "vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Main-Bold.woff2",
  "vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2",
  "vendor/katex/fonts/KaTeX_Main-Italic.woff2",
  "vendor/katex/fonts/KaTeX_Main-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2",
  "vendor/katex/fonts/KaTeX_Math-Italic.woff2",
  "vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2",
  "vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2",
  "vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Script-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Size1-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Size2-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Size3-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Size4-Regular.woff2",
  "vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2",
  "vendor/fonts/inter-latin-400-normal.woff2",
  "vendor/fonts/inter-latin-500-normal.woff2",
  "vendor/fonts/inter-latin-600-normal.woff2",
  "vendor/fonts/inter-latin-700-normal.woff2",
  "vendor/fonts/inter-latin-ext-400-normal.woff2",
  "vendor/fonts/inter-latin-ext-500-normal.woff2",
  "vendor/fonts/inter-latin-ext-600-normal.woff2",
  "vendor/fonts/inter-latin-ext-700-normal.woff2",
  "vendor/fonts/playfair-display-latin-600-normal.woff2",
  "vendor/fonts/playfair-display-latin-700-normal.woff2",
  "vendor/fonts/playfair-display-latin-ext-600-normal.woff2",
  "vendor/fonts/playfair-display-latin-ext-700-normal.woff2",
  "vendor/d3/d3-array.min.js",
  "vendor/d3/d3-geo.min.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png"
];
// ----- GENERATED: end -----

const CACHE_NAME = "globe-and-mind-" + CACHE_VERSION;

// 1. Install: save every file.
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(PRECACHE_FILES); })
      .then(function () { return self.skipWaiting(); }) // use the new version straight away
  );
});

// 2. Activate: delete copies saved by older versions.
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name.startsWith("globe-and-mind-") && name !== CACHE_NAME) return caches.delete(name);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// 3. Fetch: answer from the saved copy if we have one, and refresh it in the background.
self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // Opening the app (any page or #screen) always means index.html.
  const key = request.mode === "navigate" ? "index.html" : request;

  event.respondWith(caches.open(CACHE_NAME).then(function (cache) {
    return cache.match(key, { ignoreSearch: true }).then(function (saved) {
      const fresh = fetch(request).then(function (response) {
        if (response.ok) cache.put(key, response.clone());
        return response;
      }).catch(function () {
        return saved; // offline: the saved copy is all we have
      });
      event.waitUntil(fresh.catch(function () {}));
      return saved || fresh;
    });
  }));
});
