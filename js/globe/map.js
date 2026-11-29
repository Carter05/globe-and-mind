// ===== Drawing countries as an SVG map =====
// Shapes come from MAP_SHAPES in data/map.js. Each country is a list of "rings"
// (outlines), and each ring is a flat list: [lon, lat, lon, lat, ...].
//
// To turn longitude/latitude into x/y on screen we use a simple flat map:
//   x = longitude × k      y = −latitude   (minus, because SVG's y goes DOWN the screen)
// k = cos(latitude in the middle of the view). Far from the equator, lines of
// longitude are closer together, so k squashes east–west distances to match.
// Without it, countries like Norway would look much too wide.

// The world map (Map click) uses the Mercator projection instead (set view.mercator = true):
// the same flat map Google Maps uses. It keeps every country's shape right when you
// zoom in anywhere, at the cost of making places near the poles look too big.

const MAP_ASPECT = 4 / 3; // the map is 4 units wide for every 3 units tall
const SVG_NS = "http://www.w3.org/2000/svg"; // SVG elements need this "namespace" name

// The area to show around a country, as { minLon, maxLon, minLat, maxLat, k }.
// Uses the country's main land only, so far-away islands (like France's
// overseas territories) don't zoom the map out to half the world.
function viewAround(code) {
  const box = mainLandBox(code);

  // Add a margin so the neighbours show around it (at least 2 degrees).
  const lonPad = Math.max((box.maxLon - box.minLon) * 0.3, 2);
  const latPad = Math.max((box.maxLat - box.minLat) * 0.3, 2);
  const view = {
    minLon: box.minLon - lonPad,
    maxLon: box.maxLon + lonPad,
    minLat: Math.max(box.minLat - latPad, -85),
    maxLat: Math.min(box.maxLat + latPad, 85)
  };
  view.k = Math.cos(((view.minLat + view.maxLat) / 2) * Math.PI / 180);

  // Widen or heighten the area so it has the same shape as the map (4:3).
  const width = (view.maxLon - view.minLon) * view.k;
  const height = view.maxLat - view.minLat;
  if (width / height < MAP_ASPECT) {
    const extraLon = (height * MAP_ASPECT - width) / view.k / 2;
    view.minLon -= extraLon;
    view.maxLon += extraLon;
  } else {
    const extraLat = (width / MAP_ASPECT - height) / 2;
    view.minLat -= extraLat;
    view.maxLat += extraLat;
  }
  return view;
}

// The longitude/latitude box around a country's main land: its biggest piece, plus
// any piece at least a quarter that size (so Malaysia's two halves both count, but
// France's islands on the other side of the world don't).
function mainLandBox(code) {
  const rings = MAP_SHAPES[code];
  const biggest = Math.max.apply(null, rings.map(ringArea));
  let box = null;
  rings.forEach(function (ring) {
    if (ringArea(ring) >= biggest * 0.25) box = growBox(box, ring);
  });
  return box;
}

// Points the SVG's "camera" (its viewBox) at the view, and clears old drawings.
function startMap(svg, view) {
  svg.innerHTML = "";
  const x = view.minLon * view.k;
  const y = -view.maxLat;
  const width = (view.maxLon - view.minLon) * view.k;
  const height = view.maxLat - view.minLat;
  svg.setAttribute("viewBox", x + " " + y + " " + width + " " + height);
  svg.appendChild(svgElement("rect", { x: x, y: y, width: width, height: height, class: "map-sea" }));
}

// Draws one country as a <path>. Returns the path, or null if it's not in view.
function drawCountry(svg, code, view, className) {
  const rings = (MAP_SHAPES[code] || []).filter(function (ring) {
    return boxesOverlap(growBox(null, ring), view);
  });
  if (rings.length === 0) return null;
  const path = svgElement("path", {
    d: ringsToPath(rings, view),
    class: "shape " + className,
    "data-code": code,
    "fill-rule": "evenodd",                 // a ring inside a ring becomes a hole
    "vector-effect": "non-scaling-stroke"   // borders stay thin however far we zoom
  });
  svg.appendChild(path);
  return path;
}

// Is a country too small to see in this view? (e.g. Monaco, Vatican City)
function isTiny(code, view) {
  const box = growBox(null, [].concat.apply([], MAP_SHAPES[code]));
  return (box.maxLon - box.minLon) < (view.maxLon - view.minLon) * 0.02;
}

// A good spot for a country's label or dot: the middle of its points that are in view.
function centrePoint(code, view) {
  let sumX = 0, sumY = 0, count = 0;
  MAP_SHAPES[code].forEach(function (ring) {
    for (let i = 0; i < ring.length; i += 2) {
      const lon = ring[i], lat = ring[i + 1];
      if (lon >= view.minLon && lon <= view.maxLon && lat >= view.minLat && lat <= view.maxLat) {
        const point = projectPoint(lon, lat, view);
        sumX += point.x;
        sumY += point.y;
        count++;
      }
    }
  });
  return count === 0 ? null : { x: sumX / count, y: sumY / count };
}

// Turns a longitude/latitude into x/y map units for this view.
function projectPoint(lon, lat, view) {
  if (view.mercator) return { x: lon, y: -mercatorY(lat) };
  return { x: lon * view.k, y: -lat };
}

// Mercator's "stretched" latitude: the further from the equator, the more stretched.
function mercatorY(lat) {
  const limited = Math.max(-85, Math.min(85, lat)); // the poles would be infinitely far away
  return (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (limited * Math.PI) / 360));
}

// ----- Small helpers -----

// Makes an SVG element with attributes: svgElement("rect", { x: 0, y: 0 }).
function svgElement(tag, attributes) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.keys(attributes).forEach(function (name) {
    element.setAttribute(name, attributes[name]);
  });
  return element;
}

// Turns rings into SVG path text: "M x y L x y L x y Z" (Move, Line to…, close).
function ringsToPath(rings, view) {
  return rings.map(function (ring) {
    let d = "";
    for (let i = 0; i < ring.length; i += 2) {
      const point = projectPoint(ring[i], ring[i + 1], view);
      d += (i === 0 ? "M" : "L") + point.x.toFixed(3) + " " + point.y.toFixed(3);
    }
    return d + "Z";
  }).join("");
}

// Area of a ring in "square degrees" (the shoelace formula). Only used to compare sizes.
function ringArea(ring) {
  let total = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    total += ring[i] * ring[j + 1] - ring[j] * ring[i + 1];
  }
  return Math.abs(total / 2);
}

// Makes a box bigger so it also covers a ring. Pass null to start a new box.
function growBox(box, ring) {
  box = box || { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity };
  for (let i = 0; i < ring.length; i += 2) {
    box.minLon = Math.min(box.minLon, ring[i]);
    box.maxLon = Math.max(box.maxLon, ring[i]);
    box.minLat = Math.min(box.minLat, ring[i + 1]);
    box.maxLat = Math.max(box.maxLat, ring[i + 1]);
  }
  return box;
}

function boxesOverlap(a, b) {
  return a.minLon <= b.maxLon && a.maxLon >= b.minLon && a.minLat <= b.maxLat && a.maxLat >= b.minLat;
}
