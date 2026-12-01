// ===== The 3D Earth, drawn with WebGL (three.js, in vendor/three) =====
// WebGL draws on the graphics chip (GPU), which is much faster than drawing every country
// outline with the main processor on every frame (what the old canvas globe did).
//
// How it works, in plain words:
//   - The Earth is one ball (a "sphere mesh"). Its picture comes from a hidden
//     "country ID map": a flat world map where every country is painted in its own
//     colour number (1, 2, 3… ; 0 = sea). The graphics chip looks up that number for
//     every pixel of the ball and colours it.
//   - To highlight a country we change ONE entry in a tiny colour list (earthStates):
//     no shapes are redrawn, so it's instant.
//   - "Which country is under my finger?" = read one pixel of the ID map (instant).
//   - Borders are ONE combined line object uploaded to the graphics chip once, in two
//     versions: light (zoomed out) and detailed (zoomed in).
// globe.js decides WHAT to show (view, marks, hover); this file only draws it.

const EARTH_BORDER_RADIUS = 1.0015;   // borders float a hair above the ball, so they're never hidden
// Border detail: from each zoom level on, keep points at least this many degrees apart
// (0 = every point). Zoomed out, the Earth is small, so fewer points look just as good.
const EARTH_BORDER_LEVELS = [{ zoom: 0, step: 0.4 }, { zoom: 1.5, step: 0.12 }, { zoom: 4, step: 0 }];

let earth = null;   // everything three.js needs; null if WebGL isn't available (see setUpEarth)

// Can this device draw WebGL at all?
function webglAvailable() {
  try {
    if (typeof THREE === "undefined") return false;
    const test = document.createElement("canvas");
    return !!(test.getContext("webgl2") || test.getContext("webgl"));
  } catch (error) {
    return false;
  }
}

// Builds the 3D Earth inside the globe's box. Returns false (and leaves earth = null)
// if anything goes wrong, so globe.js can fall back to the flat map.
function setUpEarth(stage, overlayCanvas) {
  if (!webglAvailable()) return false;
  try {
    // Edge smoothing (antialias) costs a lot on weak graphics chips; phone screens are so
    // sharp that it isn't needed there.
    const renderer = makeEarthRenderer(!isSmallScreen());
    const canvas = renderer.domElement;
    stage.insertBefore(canvas, overlayCanvas);

    const ids = makeCountryIdMap(isSmallScreen() ? 2048 : 4096);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
    camera.position.set(0, 0, 10);
    const globe = new THREE.Group(); // turned so the place we look at faces the camera
    scene.add(globe);

    const material = makeEarthMaterial(ids.landMask);
    const ball = new THREE.Mesh(makeSphere(isSmallScreen() ? 96 : 160, isSmallScreen() ? 48 : 80), material);
    globe.add(ball);

    // All borders as ONE line object per detail level (see EARTH_BORDER_LEVELS).
    const borderMaterial = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
    const borderLevels = EARTH_BORDER_LEVELS.map(function (level) {
      const lines = new THREE.LineSegments(makeBorderGeometry(Object.keys(MAP_SHAPES), level.step), borderMaterial);
      globe.add(lines);
      return { zoom: level.zoom, lines: lines };
    });

    earth = {
      renderer: renderer, canvas: canvas, scene: scene, camera: camera, globe: globe,
      material: material, borderMaterial: borderMaterial,
      borderLevels: borderLevels,
      ids: ids,
      fills: {},      // code → coloured country shape (made the first time it's needed, then kept)
      outlines: {},   // code → its crisp outline
      shown: [],      // fills and outlines showing right now
      glowFill: null  // the right answer's fill, which pulses
    };
    return true;
  } catch (error) {
    console.warn("Globe & Mind: WebGL Earth failed to start (" + error.message + ").");
    earth = null;
    return false;
  }
}

// The WebGL drawing surface. smoothEdges = antialiasing (costly on weak graphics chips).
function makeEarthRenderer(smoothEdges) {
  const renderer = new THREE.WebGLRenderer({ antialias: smoothEdges, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0); // see-through: the page background shows behind the ball
  renderer.domElement.className = "earth-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  return renderer;
}

// The last automatic quality step (see watchFrameSpeed in globe.js): swap in a drawing
// surface without edge smoothing. Returns false if smoothing was already off.
// (Textures and shapes are kept; three.js re-sends them to the new surface by itself.)
function earthDropSmoothing() {
  if (!earth || !earth.renderer.getContextAttributes().antialias) return false;
  const old = earth.renderer;
  const renderer = makeEarthRenderer(false);
  renderer.domElement.hidden = old.domElement.hidden;
  old.domElement.replaceWith(renderer.domElement);
  old.dispose();
  earth.renderer = renderer;
  earth.canvas = renderer.domElement;
  return true;
}

// Phones get lighter versions of everything.
function isSmallScreen() {
  return Math.min(screen.width, screen.height) < 700 || matchMedia("(pointer: coarse)").matches;
}

// ----- The country ID map -----

// Paints every country in its own colour number on a hidden flat world map
// (longitude → x, latitude → y). Returns the map for the graphics chip (texture) and a
// copy of the numbers for finding the country under a finger (lookup).
function makeCountryIdMap(width) {
  const height = width / 2;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true }); // we read it back once: keep it off the GPU
  const codes = Object.keys(MAP_SHAPES).filter(function (code) { return code !== "ATA"; });
  const codeById = [null];      // number → country code (0 = sea)
  const idByCode = {};
  codes.forEach(function (code, i) { codeById.push(code); idByCode[code] = i + 1; });
  // Each number gets a scrambled colour, so an edge pixel that the browser blends from two
  // colours (see the clean-up below) almost never looks exactly like a third country.
  const colourOf = function (id) { return id === 0 ? [0, 0, 0] : [id, (id * 53 + 101) % 256, (id * 151 + 37) % 256]; };

  ctx.fillStyle = "rgb(0,0,0)"; // start with solid sea (number 0); a blank canvas is see-through, not sea
  ctx.fillRect(0, 0, width, height);
  const toX = function (lon) { return (lon + 180) / 360 * width; };
  const toY = function (lat) { return (90 - lat) / 180 * height; };
  codes.forEach(function (code) {
    ctx.fillStyle = "rgb(" + colourOf(idByCode[code]).join(",") + ")";
    // Countries that cross the 180° line are stored in one piece (longitudes past 180),
    // so draw them a second time shifted one world-width left to cover the wrap.
    [0, -360].forEach(function (shift) {
      ctx.beginPath();
      MAP_SHAPES[code].forEach(function (ring) {
        for (let i = 0; i < ring.length; i += 2) {
          const x = toX(ring[i] + shift), y = toY(ring[i + 1]);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      });
      ctx.fill("evenodd");
    });
  });

  // The browser smooths shape edges, which mixes two colours into an in-between one.
  // Clean up: a pixel only counts if it's EXACTLY a country's colour (or sea); in-between
  // pixels copy their left-hand neighbour. At the same time we make the land/sea mask the
  // graphics chip uses (white = land), which may stay smooth at the edges.
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = image.data;
  const lookup = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < lookup.length; p++, i += 4) {
    const id = pixels[i];
    const expected = id < codeById.length ? colourOf(id) : null;
    const clean = expected && pixels[i + 1] === expected[1] && pixels[i + 2] === expected[2];
    lookup[p] = clean ? id : (p > 0 ? lookup[p - 1] : 0);
    const land = lookup[p] > 0 ? 255 : 0;
    pixels[i] = land; pixels[i + 1] = land; pixels[i + 2] = land; pixels[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  const landMask = new THREE.CanvasTexture(canvas);
  landMask.anisotropy = 4;
  return { landMask: landMask, lookup: lookup, width: width, height: height, codeById: codeById, idByCode: idByCode };
}

// The country (code) at a longitude/latitude, or null for the sea. Instant.
function earthCountryAt(lon, lat) {
  if (!earth) return null;
  const ids = earth.ids;
  const x = Math.floor(((((lon + 180) % 360) + 360) % 360) / 360 * ids.width);
  const y = Math.floor((90 - lat) / 180 * ids.height);
  if (y < 0 || y >= ids.height) return null;
  return ids.codeById[ids.lookup[y * ids.width + x]] || null;
}

// ----- Shapes for the graphics chip -----

// A point on the ball (radius r) for a longitude/latitude. Longitude 0, latitude 0 faces
// the camera (+z); east is +x and north is +y, matching the flat maps' directions.
function earthPoint(lon, lat, r) {
  const a = lon * Math.PI / 180, b = lat * Math.PI / 180;
  return [r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)];
}

// The ball itself, with "uv" picture coordinates that match the flat ID map.
function makeSphere(columns, rows) {
  const positions = [], uvs = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    const lat = 90 - 180 * row / rows;
    for (let col = 0; col <= columns; col++) {
      const lon = -180 + 360 * col / columns;
      positions.push.apply(positions, earthPoint(lon, lat, 1));
      uvs.push(col / columns, 1 - row / rows);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col, b = a + columns + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions, 3)); // on a ball, normal = position
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

// Every outline of the given countries as one set of line pieces. step > 0 skips points
// closer than "step" degrees (the light version for zoomed-out views).
function makeBorderGeometry(codes, step) {
  const positions = [];
  codes.forEach(function (code) {
    if (code === "ATA") return;
    MAP_SHAPES[code].forEach(function (ring) {
      let last = null;
      const total = ring.length / 2;
      for (let k = 0; k <= total; k++) {
        const i = (k % total) * 2; // k === total closes the ring back to its first point
        const lon = ring[i], lat = ring[i + 1];
        if (last && step && k < total && Math.abs(lon - last[0]) + Math.abs(lat - last[1]) < step) continue;
        if (last) positions.push.apply(positions, earthPoint(last[0], last[1], EARTH_BORDER_RADIUS).concat(earthPoint(lon, lat, EARTH_BORDER_RADIUS)));
        last = [lon, lat];
      }
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

// ----- The ball's look (the "shader": a tiny program the graphics chip runs per pixel) -----

function makeEarthMaterial(landMask) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMask: { value: landMask },
      uLand: { value: new THREE.Color("#e7dcc4") },
      uSea: { value: new THREE.Color("#1c2231") }
    },
    vertexShader: [
      "varying vec2 vUv;",
      "varying vec3 vNormal;",
      "void main() {",
      "  vUv = uv;",
      "  vNormal = normalize(normalMatrix * normal);",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform sampler2D uMask;",
      "uniform vec3 uLand;",
      "uniform vec3 uSea;",
      "varying vec2 vUv;",
      "varying vec3 vNormal;",
      "void main() {",
      "  float land = texture2D(uMask, vUv).r;",            // 1 = land, 0 = sea, smooth at coasts
      "  vec3 colour = mix(uSea, uLand, land);",
      "  float light = 0.72 + 0.28 * max(vNormal.z, 0.0);", // a little darker towards the edge
      "  gl_FragColor = vec4(colour * light, 1.0);",
      "  #include <colorspace_fragment>",                   // three.js: convert to the screen's colour space
      "}"
    ].join("\n")
  });
}

// Sets the land and sea colours (from the CSS colour tokens; they change with dark mode).
function setEarthColours(land, sea) {
  if (!earth) return;
  earth.material.uniforms.uLand.value.set(land);
  earth.material.uniforms.uSea.value.set(sea);
}

// ----- Highlights -----

// marks: code → CSS colour; hover: code or null; glowing: the "right answer" code that pulses.
// Shows a coloured shape and a crisp outline for each. The shapes are made once and kept,
// so after the first time, highlighting is just switching them on: instant.
function setEarthHighlights(marks, hover, hoverColour, glowing) {
  if (!earth) return;
  earth.shown.forEach(function (object) { object.visible = false; });
  earth.shown = [];
  earth.glowFill = null;
  const show = function (code, colour, strength, outlineColour) {
    const fill = countryFill(code);
    if (!fill) return null;
    fill.material.color.set(colour);
    fill.material.opacity = strength;
    const line = countryOutline(code);
    line.material.color.set(outlineColour);
    fill.visible = line.visible = true;
    earth.shown.push(fill, line);
    return fill;
  };
  if (hover && !marks[hover]) show(hover, hoverColour, 0.55, hoverColour);
  Object.keys(marks).forEach(function (code) {
    const fill = show(code, marks[code], 0.85, "#ffffff");
    if (code === glowing) earth.glowFill = fill;
  });
}

// A country as a solid shape lying on the ball (made the first time, then kept).
// Its outline is cut into triangles on a flat longitude/latitude map (three.js's
// ShapeUtils does the cutting); big triangles are then split into smaller ones so the
// shape follows the curve of the Earth instead of cutting through it.
function countryFill(code) {
  if (earth.fills[code]) return earth.fills[code];
  if (typeof globeShapes === "undefined" || !globeShapes[code] || !globeShapes[code].full) return null;
  const positions = [];
  globeShapes[code].full.geometry.coordinates.forEach(function (polygon) {
    const rings = polygon.map(function (ring) {
      return ring.slice(0, -1).map(function (point) { return new THREE.Vector2(point[0], point[1]); }); // drop the repeated last point
    });
    const points = [].concat.apply([], rings);
    THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)).forEach(function (face) {
      addCurvedTriangle(positions, points[face[0]], points[face[1]], points[face[2]], 0);
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const fill = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 // always just above the ball
  }));
  fill.renderOrder = 1;
  fill.visible = false;
  earth.globe.add(fill);
  earth.fills[code] = fill;
  return fill;
}

// Adds a triangle (corners in longitude/latitude). While its longest side is over 0.75
// degrees, it's cut in two across that side. (Cutting the longest side, rather than into 4,
// keeps long thin triangles from multiplying; small pieces hug the ball closely enough that
// any hairline gaps between neighbours stay far thinner than a pixel.)
function addCurvedTriangle(positions, a, b, c, depth) {
  const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a);
  const longest = Math.max(ab, bc, ca);
  if (longest > 0.75 && depth < 30) {
    if (longest === ab) {
      const m = a.clone().lerp(b, 0.5);
      addCurvedTriangle(positions, a, m, c, depth + 1); addCurvedTriangle(positions, m, b, c, depth + 1);
    } else if (longest === bc) {
      const m = b.clone().lerp(c, 0.5);
      addCurvedTriangle(positions, a, b, m, depth + 1); addCurvedTriangle(positions, a, m, c, depth + 1);
    } else {
      const m = c.clone().lerp(a, 0.5);
      addCurvedTriangle(positions, a, b, m, depth + 1); addCurvedTriangle(positions, m, b, c, depth + 1);
    }
    return;
  }
  [a, b, c].forEach(function (corner) {
    positions.push.apply(positions, earthPoint(corner.x, corner.y, 1.0008));
  });
}

// Makes every country's shape ahead of time, a few at a time while the device has nothing
// else to do (biggest countries first), so the first highlight never has to wait.
function prepareFillsWhenIdle() {
  if (!earth || typeof globeCodes === "undefined") return;
  const waiting = globeCodes.slice().sort(function (a, b) { return globeShapes[b].width - globeShapes[a].width; });
  const later = window.requestIdleCallback || function (work) { return setTimeout(function () { work({ timeRemaining: function () { return 8; } }); }, 50); };
  const work = function (deadline) {
    while (waiting.length && deadline.timeRemaining() > 2) countryFill(waiting.shift());
    if (waiting.length) later(work);
  };
  later(work);
}

// A country's crisp outline (made the first time, then kept).
function countryOutline(code) {
  if (!earth.outlines[code]) {
    const line = new THREE.LineSegments(makeBorderGeometry([code], 0),
      new THREE.LineBasicMaterial({ transparent: true, depthWrite: false }));
    line.renderOrder = 2;
    line.visible = false;
    earth.globe.add(line);
    earth.outlines[code] = line;
  }
  return earth.outlines[code];
}

// ----- Drawing a frame -----

// Matches the drawing size to the box on screen. ratio = screen pixels per CSS pixel.
function resizeEarth(width, height, ratio) {
  if (!earth) return;
  earth.renderer.setPixelRatio(ratio);
  earth.renderer.setSize(width, height, false);
  earth.canvas.style.width = width + "px";
  earth.canvas.style.height = height + "px";
}

// Draws the Earth turned so (lon, lat) faces us, with radius pixelsRadius on screen.
// pulse (0…1) makes the right answer glow.
function renderEarth(view, width, height, pixelsRadius, pulse) {
  if (!earth) return;
  // The camera frame in "Earth radiuses": the ball (radius 1) then covers pixelsRadius pixels.
  const halfWidth = width / 2 / pixelsRadius, halfHeight = height / 2 / pixelsRadius;
  const camera = earth.camera;
  camera.left = -halfWidth; camera.right = halfWidth;
  camera.top = halfHeight; camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
  // Turn the Earth: first round its axis (longitude), then tip it (latitude).
  earth.globe.rotation.set(view.lat * Math.PI / 180, -view.lon * Math.PI / 180, 0, "XYZ");
  // Show the border detail level that fits this zoom (the last level whose zoom we've reached).
  let chosen = earth.borderLevels[0];
  earth.borderLevels.forEach(function (level) { if (view.zoom >= level.zoom) chosen = level; });
  earth.borderLevels.forEach(function (level) { level.lines.visible = level === chosen; });
  if (earth.glowFill) earth.glowFill.material.opacity = 0.7 + 0.3 * (pulse || 0); // the right answer pulses
  earth.renderer.render(earth.scene, camera);
}

function showEarth(visible) {
  if (earth) earth.canvas.hidden = !visible;
}
