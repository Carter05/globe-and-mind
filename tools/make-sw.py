# Updates the file list and version in sw.js (the offline service worker).
# Run this after changing ANY file, from the project folder:
#   python3 tools/make-sw.py
# The version is a fingerprint of every file, so it changes whenever a file changes,
# and that tells installed copies of the app to update.

import glob
import hashlib
import json
import re

FILES = (
    ["index.html", "manifest.webmanifest"]
    + sorted(glob.glob("css/*.css"))
    + sorted(glob.glob("js/**/*.js", recursive=True))
    + sorted(glob.glob("data/*.js"))
    + ["vendor/katex/katex.min.js", "vendor/katex/katex.min.css", "vendor/katex/contrib/auto-render.min.js"]
    + sorted(glob.glob("vendor/katex/fonts/*.woff2"))  # browsers only use the .woff2 fonts
    + sorted(glob.glob("vendor/fonts/*.woff2"))         # Playfair Display and Inter
    + sorted(glob.glob("vendor/d3/*.js"))               # d3-geo draws the globe
    + sorted(glob.glob("vendor/three/*.js"))            # three.js draws the 3D Earth (WebGL)
    + sorted(glob.glob("images/earth/*.jpg"))           # NASA Blue Marble (phone and computer sizes)
    + ["icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
       "icons/apple-touch-icon.png", "icons/favicon-32.png"]
)

fingerprint = hashlib.sha256()
for name in FILES:
    fingerprint.update(name.encode())
    fingerprint.update(open(name, "rb").read())
version = fingerprint.hexdigest()[:12]

generated = (
    "// ----- GENERATED: start -----\n"
    "const CACHE_VERSION = " + json.dumps(version) + ";\n"
    "const PRECACHE_FILES = " + json.dumps(["./"] + FILES, indent=2) + ";\n"
    "// ----- GENERATED: end -----"
)
sw = open("sw.js", encoding="utf-8").read()
sw = re.sub(r"// ----- GENERATED: start -----.*?// ----- GENERATED: end -----", lambda m: generated, sw, flags=re.S)
open("sw.js", "w", encoding="utf-8").write(sw)
print("sw.js: version", version, "with", len(FILES) + 1, "files")
