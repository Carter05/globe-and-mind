# Makes data/map.js (country outlines) from the world-atlas dataset.
# You only need to run this again to update the map.
#
# How to run it (from the project folder):
#   npm pack world-atlas@2.0.2 world-countries@5.1.0
#   mkdir atlas wc && tar xzf world-atlas-2.0.2.tgz -C atlas && tar xzf world-countries-5.1.0.tgz -C wc
#   python3 tools/make-map.py atlas/package/countries-50m.json wc/package/countries.json
#   rm -r atlas wc *.tgz   (tidy up)
#
# The output is MAP_SHAPES: { "FRA": [ring, ring, ...], ... }
# Each ring is a flat list of longitude, latitude pairs: [lon1, lat1, lon2, lat2, ...].
# Holes (like Lesotho inside South Africa) are just extra rings; the app draws with
# the "evenodd" fill rule, which turns a ring inside another ring into a hole.

import json
import sys

TOLERANCE = 0.02  # how far (in degrees) a point can be from the simplified line
DECIMALS = 2      # 2 decimal places of a degree is about 1 km

atlas = json.load(open(sys.argv[1], encoding="utf-8"))
countries = json.load(open(sys.argv[2], encoding="utf-8"))

# world-atlas uses number codes ("250"); our game uses letter codes ("FRA").
number_to_code = {c["ccn3"]: c["cca3"] for c in countries if c.get("ccn3")}


def decode_arcs():
    # TopoJSON stores each arc as small whole-number steps; turn them into lon/lat.
    scale_x, scale_y = atlas["transform"]["scale"]
    move_x, move_y = atlas["transform"]["translate"]
    arcs = []
    for arc in atlas["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append((x * scale_x + move_x, y * scale_y + move_y))
        arcs.append(simplify(points))
    return arcs


def simplify(points):
    # Leave tiny shapes alone (e.g. Vatican City), or they would vanish.
    lons = [p[0] for p in points]
    lats = [p[1] for p in points]
    if max(lons) - min(lons) < 0.2 and max(lats) - min(lats) < 0.2:
        return points
    return douglas_peucker(points)


def douglas_peucker(points):
    # Douglas-Peucker: keep the point furthest from the straight line between
    # the ends; if it's close enough, drop everything in between.
    if len(points) < 3:
        return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    length = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
    furthest, index = 0, 0
    for i in range(1, len(points) - 1):
        px, py = points[i]
        if length == 0:
            distance = ((px - x1) ** 2 + (py - y1) ** 2) ** 0.5
        else:
            distance = abs((x2 - x1) * (y1 - py) - (x1 - px) * (y2 - y1)) / length
        if distance > furthest:
            furthest, index = distance, i
    if furthest <= TOLERANCE:
        return [points[0], points[-1]]
    return douglas_peucker(points[: index + 1])[:-1] + douglas_peucker(points[index:])


def build_ring(arc_indexes, arcs):
    # A ring is several arcs joined end to end. A negative index means "use arc
    # number ~index, backwards".
    ring = []
    for i in arc_indexes:
        points = arcs[i] if i >= 0 else list(reversed(arcs[~i]))
        ring.extend(points if not ring else points[1:])
    return ring


def fix_date_line(ring, code):
    # Some countries cross the 180-degree line, so part of them sits at the "wrong"
    # end of the map (Russia's far east is at about -170). Moving those points by
    # 360 degrees keeps each country in one piece.
    if code in ("RUS", "FJI", "NZL"):  # all their land is east, so -170 means +190
        return [(lon + 360 if lon < 0 else lon, lat) for lon, lat in ring]
    if code == "USA":  # all its land is west, so the Aleutians' +172 means -188
        return [(lon - 360 if lon > 0 else lon, lat) for lon, lat in ring]
    return ring


def flatten(ring, decimals=DECIMALS):
    # [(lon, lat), ...] → [lon, lat, lon, lat, ...], rounded, without repeated points.
    flat = []
    for lon, lat in ring:
        lon, lat = round(lon, decimals), round(lat, decimals)
        if len(flat) >= 2 and flat[-2] == lon and flat[-1] == lat:
            continue
        flat.extend([lon, lat])
    return flat


arcs = decode_arcs()
shapes = {}
for geometry in atlas["objects"]["countries"]["geometries"]:
    code = number_to_code.get(geometry.get("id"))
    if geometry["properties"]["name"] == "Somaliland":
        # The country data follows the UN, where Somaliland is part of Somalia
        # (so Somalia borders Djibouti). Draw it as part of Somalia to match.
        code = "SOM"
    if geometry["properties"]["name"] == "Kosovo":
        code = "UNK"  # the code the country data uses for Kosovo (a territory on Hard)
    if code is None:  # e.g. N. Cyprus: drawn as plain land
        code = "_" + geometry["properties"]["name"]
    if geometry["type"] == "Polygon":
        polygons = [geometry["arcs"]]
    elif geometry["type"] == "MultiPolygon":
        polygons = geometry["arcs"]
    else:
        continue
    rings = shapes.setdefault(code, [])
    for polygon in polygons:
        for arc_indexes in polygon:
            points = fix_date_line(build_ring(arc_indexes, arcs), code)
            ring = flatten(points)
            if len(ring) < 6:  # too small to survive rounding: keep more decimals
                ring = flatten(points, 4)
            if len(ring) >= 6:  # at least 3 points
                rings.append(ring)

with open("data/map.js", "w", encoding="utf-8") as out:
    out.write("// Country outlines for the Globe maps. Made by tools/make-map.py. Don't edit by hand.\n")
    out.write("// Source: world-atlas 2.0.2 (https://github.com/topojson/world-atlas), made with\n")
    out.write("// Natural Earth data (public domain). Each ring is [lon, lat, lon, lat, ...].\n")
    out.write("const MAP_SHAPES = {\n")
    out.write(",\n".join(
        "  " + json.dumps(code) + ": " + json.dumps(rings, separators=(",", ":"))
        for code, rings in sorted(shapes.items())
    ))
    out.write("\n};\n")

points = sum(len(r) // 2 for rings in shapes.values() for r in rings)
print("Wrote", len(shapes), "shapes with", points, "points to data/map.js")
