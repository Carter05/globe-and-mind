# Makes data/countries.js from the "world-countries" dataset, with populations
# from Natural Earth. You only need to run this again to update the country data.
#
# How to run it (from the project folder):
#   npm pack world-countries@5.1.0 && mkdir wc && tar xzf world-countries-5.1.0.tgz -C wc
#   curl -L -o admin0.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson
#   python3 tools/make-countries.py wc/package/countries.json admin0.geojson
#   rm -r wc world-countries-5.1.0.tgz admin0.geojson   (tidy up)
#
# It writes two lists:
#   COUNTRIES   – the 193 UN members plus Vatican City (used at every difficulty)
#   TERRITORIES – other places with people living there: Greenland, Puerto Rico,
#                 Hong Kong, Taiwan, Kosovo… (only used on Hard)

import json
import sys

# Fixes and notes for places where the capital needs explaining.
CAPITAL_FIXES = {
    "LKA": "Sri Jayawardenepura Kotte",
    "MNG": "Ulaanbaatar",  # the modern English spelling (the dataset says "Ulan Bator")
    "HKG": "Hong Kong",    # Hong Kong and Macau have no separate capital city
    "MAC": "Macau",
    "PYF": "Papeete",
}
NOTES = {
    "ZAF": "South Africa has three capitals: Pretoria, Cape Town and Bloemfontein.",
    "BOL": "La Paz is the seat of government; Sucre is the constitutional capital.",
    "SWZ": "Mbabane is the administrative capital; Lobamba is the royal and legislative capital.",
    "LKA": "Colombo is the largest city and commercial capital.",
    "NLD": "The government sits in The Hague.",
    "MYS": "The government sits in Putrajaya.",
    "BEN": "The government sits in Cotonou.",
    "CIV": "Abidjan is the largest city and economic capital.",
    "ISR": "Jerusalem's status is disputed internationally; many embassies are in Tel Aviv.",
}
# Places with no permanent population, left out completely.
LEFT_OUT = {"ATA", "BVT", "HMD", "UMI", "ATF", "SGS"}

source = json.load(open(sys.argv[1], encoding="utf-8"))
admin0 = json.load(open(sys.argv[2], encoding="utf-8"))["features"]

# Natural Earth population estimates, looked up by three-letter code.
population = {}
for feature in admin0:
    p = feature["properties"]
    for key in (p.get("ISO_A3"), p.get("ADM0_A3"), p.get("ISO_A3_EH")):
        if key and key != "-99":
            population.setdefault(key, p["POP_EST"])

kept = [c for c in source if c["cca3"] not in LEFT_OUT]
codes = {c["cca3"] for c in kept}
un_codes = {c["cca3"] for c in kept if c.get("unMember")}
borders_of = {c["cca3"]: c["borders"] for c in kept}


def shares_border(a, b):
    # Only count a border if BOTH places list each other. This removes
    # one-sided mistakes, like Sri Lanka listing India (they're separated by sea).
    return b in codes and a in borders_of[b] and b in borders_of[a]


countries, territories = [], []
for c in sorted(kept, key=lambda c: c["name"]["common"]):
    code = c["cca3"]
    neighbours = [b for b in c["borders"] if shares_border(code, b)]
    place = {
        "code": code,
        "name": c["name"]["common"],
        "capital": CAPITAL_FIXES.get(code, (c["capital"] or [c["name"]["common"]])[0]),
        "region": c["region"],
        "subregion": c.get("subregion") or c["region"],
        "pop": int(population.get(code, 0)),
        "area": int(c.get("area") or 0),
        # Quick facts for the fact cards, straight from the dataset:
        "flag": c.get("flag", ""),
        "languages": sorted((c.get("languages") or {}).values()),
        "currencies": [cur.get("name", "") + (" (" + cur["symbol"] + ")" if cur.get("symbol") else "")
                       for cur in (c.get("currencies") or {}).values()],
    }
    if code in un_codes:
        # For countries, "borders" holds only other countries; territory neighbours
        # (like French Guiana for Brazil) are kept apart, for Hard.
        place["borders"] = [b for b in neighbours if b in un_codes]
        place["territoryBorders"] = [b for b in neighbours if b not in un_codes]
    else:
        place["borders"] = neighbours
    if code in NOTES:
        place["note"] = NOTES[code]
    (countries if code in un_codes else territories).append("  " + json.dumps(place, ensure_ascii=False))

with open("data/countries.js", "w", encoding="utf-8") as out:
    out.write("// Country data for the Globe games. Made by tools/make-countries.py. Don't edit by hand.\n")
    out.write("// Source: world-countries 5.1.0 by Mohammed Le Doze (https://github.com/mledoze/countries),\n")
    out.write("// licensed under the Open Database License (ODbL). Populations: Natural Earth 5.1.2 (public domain).\n")
    out.write("const COUNTRIES = [\n" + ",\n".join(countries) + "\n];\n\n")
    out.write("// Territories and other places that aren't UN members. Only used on Hard.\n")
    out.write("const TERRITORIES = [\n" + ",\n".join(territories) + "\n];\n")

print("Wrote", len(countries), "countries and", len(territories), "territories to data/countries.js")
