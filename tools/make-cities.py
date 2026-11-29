# Makes data/cities.js from Natural Earth's "populated places" dataset.
# You only need to run this again to update the city data.
#
# How to run it (from the project folder):
#   curl -L -o places.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_populated_places_simple.geojson
#   npm pack world-countries@5.1.0 && mkdir wc && tar xzf world-countries-5.1.0.tgz -C wc
#   python3 tools/make-cities.py places.geojson wc/package/countries.json
#   rm -r places.geojson wc world-countries-5.1.0.tgz   (tidy up)
#
# Natural Earth is public domain. "pop" is pop_max: the whole metro area's population.

import json
import sys

MIN_POPULATION = 100000  # keep cities this big or bigger (the game's levels start at 300,000)

places = json.load(open(sys.argv[1], encoding="utf-8"))["features"]
countries = json.load(open(sys.argv[2], encoding="utf-8"))

# Natural Earth gives two-letter codes ("FR"); our game uses three-letter codes ("FRA").
game_codes = {c["cca3"] for c in countries if c.get("unMember")}
two_to_three = {c["cca2"]: c["cca3"] for c in countries if c["cca3"] in game_codes}

# Places that aren't among the 194 countries but that the UN counts as part of one.
# (Taiwan, Kosovo, Palestine and overseas territories stay out: they aren't in the
# game's country list, so "which country?" would have no right answer.)
PART_OF = {"HK": "CHN", "MO": "CHN", "Somaliland": "SOM"}

# Local spellings where English uses another name. The local one is kept as an
# alternative name, so typing either works.
ENGLISH_NAMES = {
    "København": "Copenhagen", "Antwerpen": "Antwerp", "Göteborg": "Gothenburg",
    "Nürnberg": "Nuremberg", "Ṭarābulus": "Tripoli", "Ismaïlia": "Ismailia", "Damanhûr": "Damanhur",
}

# Countries that officially have more than one capital: keep Natural Earth's capital flags.
# Everywhere else, a city is the capital if it matches the capital in data/countries.js,
# so the Cities and Capitals games always agree (Natural Earth sometimes marks the seat
# of government, or an old capital, instead).
SEVERAL_CAPITALS = {"ZAF", "BOL"}
countries_js = open("data/countries.js", encoding="utf-8").read()
our_countries = json.loads(countries_js[countries_js.index("["):countries_js.rindex("]") + 1])


def simple(name):
    # "Port-of-Spain" → "portofspain", "Bogotá" → "bogota"
    import unicodedata
    name = unicodedata.normalize("NFD", name)
    return "".join(ch for ch in name.lower() if "a" <= ch <= "z")


official_capital = {c["code"]: simple(c["capital"]) for c in our_countries}
INVISIBLE = "\u200e\u200f\u200b\ufeff"  # hidden characters that sneak into some names

cities = []
skipped = []
for place in places:
    p = place["properties"]
    if p["pop_max"] < MIN_POPULATION:
        continue
    code = two_to_three.get(p["iso_a2"]) or PART_OF.get(p["iso_a2"]) or PART_OF.get(p["adm0name"])
    if code is None and p["adm0_a3"] in game_codes:
        code = p["adm0_a3"]
    if code is None:
        skipped.append(p["name"] + " (" + p["adm0name"] + ")")
        continue
    name = "".join(ch for ch in p["name"] if ch not in INVISIBLE).strip()
    local_name = name if name in ENGLISH_NAMES else None
    name = ENGLISH_NAMES.get(name, name)
    if code in SEVERAL_CAPITALS:
        is_capital = p["adm0cap"] == 1
    else:
        is_capital = simple(name) == official_capital[code]
    city = {
        "id": p["ne_id"],
        "name": name,
        "country": code,
        "lat": round(p["latitude"], 3),
        "lon": round(p["longitude"], 3),
        "pop": p["pop_max"],
        "capital": is_capital,
    }
    # Other names people might type, like "Bombay" for Mumbai (Natural Earth separates them with "|").
    alternatives = [a.strip() for a in (p.get("namealt") or "").split("|") if a.strip() and a.strip() != name]
    if p.get("nameascii") and p["nameascii"] != name:
        alternatives.append(p["nameascii"])
    if local_name:
        alternatives.append(local_name)
    if alternatives:
        city["alt"] = alternatives
    cities.append(city)

cities.sort(key=lambda c: -c["pop"])  # biggest first

with open("data/cities.js", "w", encoding="utf-8") as out:
    out.write("// Cities for the Globe > Cities game. Made by tools/make-cities.py. Don't edit by hand.\n")
    out.write("// Source: Natural Earth 5.1.2, 1:10m Populated Places (public domain), naturalearthdata.com\n")
    out.write("// pop = metro-area population (Natural Earth's pop_max). Biggest city first.\n")
    out.write("const CITIES = [\n")
    out.write(",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in cities))
    out.write("\n];\n")

print("Wrote", len(cities), "cities to data/cities.js")
print("Skipped (not one of the 194 countries):", ", ".join(skipped) or "none")
