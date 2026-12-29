"""Validate the V13.3 H public display contract, offline. Run from any directory."""
import base64
import gzip
import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "demo" / "data"
CITIES = dict(gz="广州", fs="佛山", sz="深圳", dg="东莞", zh="珠海", zs="中山",
              hz="惠州", jm="江门", zq="肇庆", sh="上海")


def require(condition, context):
    if not condition:
        raise ValueError(context)


def read(name):
    return json.loads((ROOT / name).read_bytes())


def verify_maps():
    folder = ROOT.parent / "basemap"
    ids = json.loads((folder / "index.json").read_bytes())
    require(len(set(ids)) == len(ids) and ids, "map keys")
    require({p.name for p in folder.iterdir()} == {"index.json"} | {f"{k}.json" for k in ids}, "map files")
    for k in ids:
        require(re.fullmatch(r"(8|10)-[0-9]+-[0-9]+", k), "tile")
        tile = base64.b64decode(json.loads((folder / (k + ".json")).read_bytes()), validate=True)
        for level, label, line in json.loads(gzip.decompress(tile)):
            require(level in (0, 1, 2, 3, 4, 5, 6, 7, 10, 11) and isinstance(label, str), k)
            require(len(line) % 2 == 0 and all(type(x) is int for x in line), k)


def verify_day(x, geo, key):
    require(set(x) == {"d", "a", "v", "s", "o", "w"} and type(x["d"]) is int, key)
    for name, width in dict(v=9, s=6, a=2, o=7, w=9).items():
        n = 8 if name in ("v", "w") else width
        for row in x[name]:
            require(len(row) == width and all(type(i) is int for i in row[:n]), key)
            if n < width:
                require(re.fullmatch(r"[一-鿿〇A-Za-z0-9·()（）号 /-]{0,64}", row[-1]) is not None, key)
                require(not re.search(r"\d{4}", row[-1]), key)
    require(geo and len(set(g[0] for g in geo)) == len(geo), key)
    for cell, pt, ring in geo:
        require(re.fullmatch(r"8a[0-9a-f]{13}", cell) and len(ring) in (5, 6, 7), key)
        for p in [pt] + ring:
            require(len(p) == 2 and 20 < p[0] < 33 and 110 < p[1] < 124, key)
            require(math.dist(p, pt) < 0.002, key)
    cells = {r[6] for r in x["v"]} | {r[7] for r in x["w"]} | {r[6] for r in x["o"]}
    require(cells == set(range(1, len(geo)+1)), key)
    nv, ns, nw = map(lambda k: len(x[k]), "vsw")
    require(nv > 0 and ns == nv - 1, key)
    last = 0
    for end, state in x["a"]:
        require(last < end <= 1440 and state in (1, 2, 3, 4), key)
        last = end
    require(last == 1440, key)
    labels = set()
    for i, (t, e, role, ok, flag, tr, label, dur, _) in enumerate(x["v"]):
        require(0 <= t <= e <= 1440 and 0 <= dur <= 1440 and 1 <= role <= 3 and ok in (0, 1), key)
        require(flag == int(i == 0) + 2 * int(i == nv-1) and tr in range(5), key)
        require(1 <= label <= len(labels)+1, key)
        labels.add(label)
    for i, (u, v, level, dist, elapsed, overlap) in enumerate(x["s"], 1):
        require((u, v) == (i, i+1) and level in range(3) and dist in range(9), key)
        require(0 <= elapsed <= 1440 and overlap in (-1, 0, 1), key)
    members = Counter()
    for b, src, v, w, kept, n, grid in x["o"]:
        require(0 <= b < 1440 and src in range(4) and kept in (0, 1) and 0 < n < 10000, key)
        require(0 <= v <= nv and 0 <= w <= nw and 1 <= grid <= len(geo), key)
        if w:
            members[w] += n
            require(x["w"][w-1][:2] == [b, src], key)
    for i, (b, src, kind, seg, host, tr, seq, cell_id, _) in enumerate(x["w"], 1):
        require(members[i] == 1 and 1 <= kind <= 10 and tr in range(5) and 0 <= seq <= 1000, key)
        require(0 <= seg <= ns and 0 <= host <= nv and bool(seg) != bool(host), key)
    spatial = sum(s[2] > 0 for s in x["s"])
    return Counter(visits=nv, links=ns, spatial=spatial, activity=sum(s[2] == 2 for s in x["s"]),
                   waypoints=nw, reports=sum(o[5] for o in x["o"]), noOD=int(not spatial))


def main():
    m = read("manifest.json")
    require(set(m) == {"version", "reader", "cities", "step", "stats", "resolution", "obs_grid"}, "manifest fields")
    require((m["version"], m["step"], m["reader"]) == ("V13.3 H", 1, "1.5.1"), "release")
    require([c["id"] for c in m["cities"]] == list(CITIES), "cities")
    require({f.name for f in ROOT.iterdir()} == {"manifest.json"} |
            {code + suffix for code in CITIES for suffix in (".json", "-map.json")}, "unexpected file")
    require(m["resolution"] == 10 and m["obs_grid"] is True, "grid resolution")
    verify_maps()
    total = Counter()
    for c in m["cities"]:
        code = c["id"]
        require(set(c) == {"id", "name", "count", "file", "month", "example", "stats", "days"}, code)
        require(c["file"] == f"data/{code}.json" and c["name"] == CITIES[code], code)
        rows = read(code + ".json")
        require(c["count"] == len(rows) == 500 and 1 <= c["example"] <= 500, code)
        geo = read(code + "-map.json")
        require(len(geo) == len(rows), code)
        stats = Counter()
        for i, x in enumerate(rows, 1):
            stats.update(verify_day(x, geo[i-1], f"{code}-{i}"))
        require(dict(stats) == c["stats"], code)
        days = Counter(str(r["d"]) for r in rows)
        require(dict(days) == c["days"], code)
        require(c["month"] == ("2026-05" if code == "sh" else "2024-12"), code)
        require(set(map(int, days)) == (set(range(1, 15)) if code == "sh" else {24}), code)
        total.update(stats)
    require(dict(total) == m["stats"], "global counts")
    print("Checked 10 cities, 5000 device-days.", dict(total))


if __name__ == "__main__":
    main()
