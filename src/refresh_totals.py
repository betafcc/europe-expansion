# /// script
# requires-python = ">=3.10"
# dependencies = ["openpyxl==3.1.5", "pypdf>=6,<8"]
# ///
"""Refresh member totals and world comparisons with 'uv run src/refresh_totals.py'.

Normal builds read totals.json and world.json and require no statistics services.
"""
import csv
import io
import json
import re
import subprocess
from pathlib import Path
from zipfile import ZipFile

import openpyxl
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache" / "stats"
CACHE.mkdir(exist_ok=True, parents=True)
OWID = "https://ourworldindata.org/grapher/"
WDI = "https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.KD?downloadformat=csv"
DESTATIS = "https://www.destatis.de/EN/Themes/Society-Environment/Population/Current-Population/Tables/lrbev01fra.html"
UN_ACCOUNTS = "https://unstats.un.org/unsd/amaapi/api/file/6"
NATO = "https://www.nato.int/content/dam/nato/webready/documents/publications-and-reports/annual-reports/sgar25-en.pdf"


def source(name, url):
    target = CACHE / name
    if not target.is_file():
        temp = target.with_suffix(".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", url, "-o", str(temp)], check=True)
        temp.replace(target)
    return target


def series(name, names=None):
    with source(name + ".csv", OWID + name + ".csv").open(encoding="utf-8-sig") as file:
        rows = csv.reader(file)
        next(rows)
        for country, code, year, value, *extra in rows:
            if code and 1949 <= int(year) <= 2026:
                if names is not None:
                    names[code] = country
                if not value and name == "population-with-un-projections":
                    value = extra[0]
                if value:
                    yield (code, int(year)), float(value)


def population(names):
    values = {k: v for k, v in series("population", names) if k[1] == 1949}
    values.update(series("population-with-un-projections", names))
    west = source("west.html", DESTATIS).read_text()
    rows = re.findall(r'>(19[5-8]\d)</[^>]*>\s*<[^>]*>([\d,]+)<', west)
    assert len(rows) == 40
    for year, value in rows:
        values["DDR", int(year)] = values["DEU", int(year)] - int(value.replace(",", ""))
        values["DEU", int(year)] = int(value.replace(",", ""))
    return values


def economic_output():
    with ZipFile(source("NY.GDP.MKTP.KD.zip", WDI)) as book:
        # Only individual economies have a region in the country metadata.
        meta = next(x for x in book.namelist() if x.startswith("Metadata_Country"))
        records = csv.DictReader(io.TextIOWrapper(book.open(meta), encoding="utf-8-sig"))
        economies = {r["Country Code"]: r["TableName"] for r in records if r["Region"]}
        table = next(x for x in book.namelist() if x.startswith("API_") and x.endswith(".csv"))
        rows = csv.reader(io.TextIOWrapper(book.open(table), encoding="utf-8-sig"))
        years = next(r for r in rows if "Country Code" in r)[4:]
        values = {(r[1], int(y)): float(n) for r in rows if r
                  for y, n in zip(years, r[4:]) if n and y}

    # The World Bank only has the benchmark year for Liechtenstein.
    # Preserve UN real growth rates, scaling the series to that same benchmark.
    book = openpyxl.load_workbook(source("una.xlsx", UN_ACCOUNTS), read_only=True, data_only=True)
    rows = iter(book.active.values)
    years = next(r for r in rows if r[0] == "CountryID")[3:]
    lie = next(r for r in rows if r[1:3] == ("Liechtenstein", "Gross Domestic Product (GDP)"))
    local = dict(zip(years, lie[3:]))
    for year in range(1991, 2025):
        values["LIE", year] = values["LIE", 2015] * local[year] / local[2015]
    book.close()

    # Backcast the World Bank's 1960 level using real growth within each
    # Maddison country series. Never add currency levels from different bases.
    history = dict(series("gdp-maddison-project-database"))
    for (code, year), amount in history.items():
        if 1950 <= year < 1960 and (code, 1960) in values and (code, 1960) in history:
            values[code, year] = values[code, 1960] * amount / history[code, 1960]
    return values, economies


def personnel(names):
    values = dict(series("military-personnel", names))
    for year in range(1955, 1990):
        values["DEU", year] = values["OWID_GFR", year]
    # Iceland has no standing military. These two observations are missing.
    for year in (2000, 2001):
        values["ISL", year] = 0

    # Table 7 lists today's allies for the whole period. Only its total
    # accounts for the year each ally joined.
    text = PdfReader(source("nato25.pdf", NATO)).pages[70].extract_text()
    assert "Table 7: Military personnel" in text
    codes = {name: code for code, name in names.items() if len(code) == 3}
    codes.update({"Slovak Republic": "SVK", "Türkiye": "TUR"})
    allies = {y: {"ISL": 0} for y in range(2014, 2026)}
    totals = {}
    for line in text.splitlines():
        # A few decimals are separated by a space in the PDF text layer.
        match = re.fullmatch(r"(.+?) ((?:[\d,]+\.\d ?){12})", re.sub(r"\. +(\d)", r".\1", line).strip())
        if not match or match[1] == "NATO Europe and Canada":
            continue
        for year, amount in enumerate(match[2].replace(",", "").split(), 2014):
            count = round(float(amount)*1000)
            if match[1] == "NATO Total":
                totals[year] = count
            else:
                allies[year][codes[match[1]]] = count
    assert len(totals) == 12 and all(len(row) == 32 for row in allies.values())
    return values, totals, allies


WEST_LAND = 248620 - 4500  # Germany's first UNFCCC national communication, table 2.7


def world_snapshot(names, pop, gdp, economies, area, service, through):
    """Keep annual country values once. The browser replaces members with the selected bloc."""
    def annual(values, years, eligible, world_code, scale=1):
        result = {year: {} for year in years}
        for (code, year), value in sorted(values.items()):
            if year in result and (code == world_code or code in eligible):
                result[year]["world" if code == world_code else code] = round(value / scale)
        assert all(row["world"] > 0 for row in result.values())
        return result

    countries = {c for c in names if len(c) == 3} | {"OWID_KOS", "DDR"}
    population_data = annual(pop, range(1949, through+1), countries, "OWID_WRL")
    output = annual(gdp, range(1960, 2026), economies, "WLD", 1e6)
    land = {c: round(v) for c, v in area.items() if c in countries}
    land["world"] = round(area["OWID_WRL"])
    split = dict(land, DEU=WEST_LAND, DDR=land["DEU"]-WEST_LAND)

    # COW has no world row. Sum reporting countries, with NATO counted once
    # in the browser. The Germany and West Germany rows overlap in 1990.
    forces = {}
    for (code, year), value in sorted(service.items()):
        if code == "OWID_GFR" or year == 1990 and code == "OWID_GDR":
            continue
        forces.setdefault(year, {})[code] = round(value)

    used = set(land) | {"DDR"}
    for table in (population_data, output, forces):
        for row in table.values():
            used.update(row)
    names = {**economies, **names, "DDR": "East Germany", "TUR": "Türkiye"}
    snapshot = {
        "names": {k: names[k] for k in sorted(used - {"world"})},
        "pop": population_data, "gdp": output, "land": {"split": split, "united": land},
        "personnel": forces
    }
    return snapshot


def main():
    js = 'import {regions,through} from "./src/data.js";console.log(JSON.stringify({regions,through}))'
    source_data = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
    names = {}
    pop = population(names)
    gdp, economies = economic_output()
    area = {code: v for (code, y), v in series("land-area-km") if y == 2023}
    service, nato_totals, allies = personnel(names)
    world = world_snapshot(names, pop, gdp, economies, area, service, source_data["through"])
    # These are country observations without a comparable world series.
    world["earlyGDP"] = {
        year: {code: round(gdp[code, year] / 1e6) for code in sorted(economies) if (code, year) in gdp}
        for year in range(1950, 1960)
    }
    world["natoPersonnel"] = allies
    totals = {}
    for region, history in source_data["regions"].items():
        members = set()
        totals[region] = {}
        for year in range(min(map(int, history["joins"])), source_data["through"]+1):
            members.update(history["joins"].get(str(year), "").split())
            members.difference_update(history.get("exits", {}).get(str(year), "").split())
            # Strict lookups prevent silently publishing partial sums. Use one
            # common observation year for every member, with its date in the UI.
            people = sum(pop[c, year] for c in members)
            # West German territory less inland water, Table 2.7 in Germany's
            # first UNFCCC national communication. Other boundaries stay fixed.
            land = sum(WEST_LAND if c == "DEU" and year < 1990 else area[c] for c in members)
            gdp_year = min(year, 2024 if "LIE" in members else 2025)
            row = {"pop": round(people), "land": round(land)}
            if year >= 1950:
                row["gdp"] = round(sum(gdp[c, gdp_year] for c in members) / 1e6)
                if gdp_year < year:
                    row["gdpYear"] = gdp_year
            if region == "NATO":
                service_year = min(year, 2025)
                row["personnel"] = (nato_totals[service_year] if year >= 2014 else
                                    round(sum(service[c, year] for c in members)))
                if year >= 2014:
                    # Individual entries and the total are independently rounded to 100 people.
                    combined = sum(allies[service_year][c] for c in members)
                    assert abs(combined - row["personnel"]) <= 50 * (len(members) + 1)
                if service_year < year:
                    row["personnelYear"] = service_year
            totals[region][year] = row
    lines = []
    for region, years in totals.items():
        content = ",\n".join(f'    "{y}": {json.dumps(row)}' for y, row in years.items())
        lines.append(f'  "{region}": {{\n{content}\n  }}')
    (ROOT / "src/totals.json").write_text("{\n" + ",\n".join(lines) + "\n}\n")
    # One row per observation year to keep updates reviewable.
    sections = []
    for key, table in world.items():
        rows = ",\n".join(f'    "{y}": {json.dumps(row, separators=(",", ":"))}' for y, row in table.items())
        sections.append(f'  "{key}": {{\n{rows}\n  }}')
    (ROOT / "src/world.json").write_text("{\n" + ",\n".join(sections) + "\n}\n")


if __name__ == "__main__":
    main()
