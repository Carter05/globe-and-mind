// ===== The service worker: makes the app work offline =====
// The browser runs this in the background. Each version of the app is saved as ONE
// complete set of files (PRECACHE_FILES) in a cache named after its version. Pages are
// always answered from that one set, so old and new files are never mixed.
// When the app is updated, the new version downloads its own complete set; once it
// takes over, js/install.js reloads the page once so you see the whole new version.
//
// The list and CACHE_VERSION between the two "GENERATED" lines are written by
// tools/make-sw.py. Run it after changing ANY file: the new version number is what
// tells every installed copy of the app to update itself.

// ----- GENERATED: start -----
const CACHE_VERSION = "fe2505b75099";
const PRECACHE_FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/app.js",
  "js/difficulty.js",
  "js/gamefeel.js",
  "js/globe/capitals.js",
  "js/globe/cities.js",
  "js/globe/daily.js",
  "js/globe/earth.js",
  "js/globe/factcard.js",
  "js/globe/globe.js",
  "js/globe/map.js",
  "js/globe/mapclick.js",
  "js/globe/namethemall.js",
  "js/globe/neighbours.js",
  "js/install.js",
  "js/mind/basics.js",
  "js/mind/fresh.js",
  "js/mind/learn.js",
  "js/mind/lessons.js",
  "js/mind/mix.js",
  "js/mind/questions.js",
  "js/mind/quiz.js",
  "js/mind/tricks.js",
  "js/myprogress.js",
  "js/progress.js",
  "js/settings.js",
  "data/cities.js",
  "data/countries.js",
  "data/facts.js",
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
  "vendor/three/three.min.js",
  "images/earth/earth-2048.jpg",
  "images/earth/earth-4096.jpg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png"
];
// ----- GENERATED: end -----

const CACHE_NAME = "globe-and-mind-" + CACHE_VERSION;

// 1. Install: save every file of this version, straight from the server.
// cache: "reload" skips the browser's ordinary download cache, which could otherwise
// hand back OLD files and fill the new version's set with them.
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(PRECACHE_FILES.map(function (file) {
          return new Request(file, { cache: "reload" });
        }));
      })
      .then(function () { return self.skipWaiting(); }) // take over as soon as it's ready
  );
});

// 2. Activate: delete the sets saved by older versions.
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name.startsWith("globe-and-mind-") && name !== CACHE_NAME) return caches.delete(name);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// 3. Fetch: answer from this version's saved set. Anything not in the set (there
// shouldn't be anything) comes from the network.
self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // Opening the app (any page or #screen) always means index.html.
  const key = request.mode === "navigate" ? "index.html" : request;
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(key, { ignoreSearch: true }).then(function (saved) {
        return saved || fetch(request);
      });
    })
  );
});
