# Makes data/countries.js from the "world-countries" dataset.
# You only need to run this again to update the country data.
#
# How to run it (from the project folder):
#   npm pack world-countries@5.1.0          (downloads the dataset as a .tgz file)
#   tar xzf world-countries-5.1.0.tgz       (unpacks it into a "package" folder)
#   python3 tools/make-countries.py package/countries.json
#   rm -r package world-countries-5.1.0.tgz (tidy up)

import json
import sys

# Fixes and notes for countries where the capital needs explaining.
CAPITAL_FIXES = {
    "LKA": "Sri Jayawardenepura Kotte",
    "MNG": "Ulaanbaatar",  # the modern English spelling (the dataset says "Ulan Bator")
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

source = json.load(open(sys.argv[1], encoding="utf-8"))

# Keep UN member states (193) plus Vatican City, which the dataset also marks.
kept = [c for c in source if c.get("unMember")]
codes = {c["cca3"] for c in kept}
borders_of = {c["cca3"]: c["borders"] for c in kept}


def shares_border(a, b):
    # Only count a border if BOTH countries list each other. This removes
    # one-sided mistakes, like Sri Lanka listing India (they're separated by sea).
    return b in codes and a in borders_of[b] and b in borders_of[a]

lines = []
for c in sorted(kept, key=lambda c: c["name"]["common"]):
    country = {
        "code": c["cca3"],
        "name": c["name"]["common"],
        "capital": CAPITAL_FIXES.get(c["cca3"], c["capital"][0]),
        "region": c["region"],
        "borders": [b for b in c["borders"] if shares_border(c["cca3"], b)],
    }
    if c["cca3"] in NOTES:
        country["note"] = NOTES[c["cca3"]]
    lines.append("  " + json.dumps(country, ensure_ascii=False))

with open("data/countries.js", "w", encoding="utf-8") as out:
    out.write("// Country data for the Globe games. Made by tools/make-countries.py. Don't edit by hand.\n")
    out.write("// Source: world-countries 5.1.0 by Mohammed Le Doze (https://github.com/mledoze/countries),\n")
    out.write("// licensed under the Open Database License (ODbL).\n")
    out.write("const COUNTRIES = [\n" + ",\n".join(lines) + "\n];\n")

print("Wrote", len(lines), "countries to data/countries.js")
