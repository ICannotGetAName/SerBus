"""Makes film/city-north.js: the buildings north of film/city-data.js, so the 3D city in
demo_21_50.html reaches Giselastraße, Münchner Freiheit and the Chinese Tower.

    python fetch_city_north.py

film/city-data.js stops at 48.1515 N and holds only buildings that lie wholly inside it.
This takes every building in the strip above it that has at least one corner north of
that edge, so nothing is drawn twice and nothing at the seam goes missing. Same origin,
same encoding: [height dm, base dm, x dm, z dm, x dm, z dm, ...], x east and z south in
metres from 48.1385 N, 11.5845 E. Buildings © OpenStreetMap contributors (ODbL).
"""
import json
import math
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ORIGIN = (48.1385, 11.5845)
KX = math.cos(math.radians(ORIGIN[0])) * 111320
KZ = 110540
EDGE_Z = -1435.5                      # northmost corner in film/city-data.js, in metres
BBOX = (48.1500, 11.5600, 48.1700, 11.6080)  # south, west, north, east

QUERY = f"""[out:json][timeout:120];
(way["building"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
 relation["building"]["type"="multipolygon"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]}););
out geom tags;"""


def number(value):
    m = re.match(r"\s*([0-9]+(?:[.,][0-9]+)?)", str(value or ""))
    return float(m.group(1).replace(",", ".")) if m else None


def heights(tags, area, key):
    """Height and base in metres: from the tags where they exist, otherwise a guess by size."""
    kind = tags.get("building", "yes")
    h = number(tags.get("height")) or number(tags.get("building:height"))
    levels = number(tags.get("building:levels"))
    if h is None and levels is not None:
        h = levels * 3.1 + (2.2 if levels >= 2 else 0.8)
    if h is None:
        if kind in ("garage", "garages", "shed", "kiosk", "hut", "carport", "service", "toilets"):
            h = 3.2
        elif area < 45:
            h = 3.6
        elif area < 140:
            h = 7.5
        else:
            h = 14 + key % 7              # Schwabing blocks: four to six storeys
    base = number(tags.get("min_height"))
    if base is None and number(tags.get("building:min_level")) is not None:
        base = number(tags.get("building:min_level")) * 3.1
    if kind == "roof":
        base = base if base is not None else max(2.4, h - 1.2)
    return max(2.5, min(h, 120)), max(0.0, base or 0.0)


def ring_to_xz(points):
    pts = [((p["lon"] - ORIGIN[1]) * KX, -(p["lat"] - ORIGIN[0]) * KZ) for p in points]
    if len(pts) > 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def area_of(pts):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))) / 2


def main():
    # curl, because the python.org build on macOS often has no CA certificates installed.
    result = subprocess.run(
        ["curl", "-sS", "--fail", "--max-time", "180", "-A", "serbus-pitch-builder/1.0",
         "--data-urlencode", f"data={QUERY}", "https://overpass-api.de/api/interpreter"],
        capture_output=True, check=True)
    data = json.loads(result.stdout)

    rings = []
    for el in data["elements"]:
        tags = el.get("tags", {})
        if el["type"] == "way" and el.get("geometry"):
            rings.append((tags, ring_to_xz(el["geometry"]), el["id"]))
        elif el["type"] == "relation":
            for m in el.get("members", []):
                g = m.get("geometry")
                if m.get("role") == "outer" and g and g[0] == g[-1]:
                    rings.append((tags, ring_to_xz(g), el["id"] * 7 + m.get("ref", 0)))

    out = []
    for tags, pts, ident in rings:
        if len(pts) < 3 or min(z for _, z in pts) >= EDGE_Z:
            continue                       # already in city-data.js
        area = area_of(pts)
        if area < 4:
            continue
        h, base = heights(tags, area, ident)
        row = [round(h * 10), round(base * 10)]
        for x, z in pts:
            row += [round(x * 10), round(z * 10)]
        out.append(row)

    js = "window.CITY_NORTH=" + json.dumps({"origin": list(ORIGIN), "buildings": out}, separators=(",", ":")) + ";\n"
    (HERE / "film" / "city-north.js").write_text(js, encoding="utf8")
    print(f"wrote film/city-north.js: {len(out)} buildings, {len(js) // 1024} KB")


if __name__ == "__main__":
    main()
