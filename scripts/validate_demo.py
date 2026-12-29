"""Validate the V13.3 H public display contract, offline. Run from any directory."""
import json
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


def verify_map(code):
    obj = read(code + "-map.json")
    require(set(obj) == {"layers", "hexes", "bar"}, code)
    require(len(obj["layers"]) == 4 and obj["hexes"], code)
    for ctr, n, ring in obj["hexes"]:
        require(type(n) is int and 10 <= n <= 500 and len(ring) in (5, 6), code)
        for p in [ctr] + ring:
            require(len(p) == 2 and all(type(x) is int and -50 <= x <= 1050 for x in p), code)
    for layer in obj["layers"]:
        for part in layer:
            require(len(part) >= 2, code)
            for p in part:
                require(len(p) == 2 and all(type(x) is int and -50 <= x <= 1050 for x in p), code)


def verify_day(x, key):
    require(set(x) == {"d", "a", "v", "s", "o", "w"} and type(x["d"]) is int, key)
    for name, width in dict(v=8, s=6, a=2, o=6, w=7).items():
        require(all(len(row) == width and all(type(i) is int for i in row) for row in x[name]), key)
    nv, ns, nw = map(lambda k: len(x[k]), "vsw")
    require(nv > 0 and ns == nv - 1, key)
    last = 0
    for end, state in x["a"]:
        require(last < end <= 96 and state in (1, 2, 3, 4), key)
        last = end
    require(last == 96, key)
    labels = set()
    for i, (t, e, role, ok, flag, tr, label, dur) in enumerate(x["v"]):
        require(0 <= t <= e <= 96 and 0 <= dur <= 96 and 1 <= role <= 3 and ok in (0, 1), key)
        require(flag == int(i == 0) + 2 * int(i == nv-1) and tr in range(5), key)
        require(1 <= label <= len(labels)+1, key)
        labels.add(label)
    for i, (u, v, level, dist, elapsed, overlap) in enumerate(x["s"], 1):
        require((u, v) == (i, i+1) and level in range(3) and dist in range(9), key)
        require(0 <= elapsed <= 96 and overlap in (-1, 0, 1), key)
    members = Counter()
    for b, src, v, w, kept, n in x["o"]:
        require(0 <= b < 96 and src in range(4) and kept in (0, 1) and 0 < n < 10000, key)
        require(0 <= v <= nv and 0 <= w <= nw, key)
        if w:
            members[w] += n
            require(x["w"][w-1][:2] == [b, src], key)
    for i, (b, src, kind, seg, host, tr, seq) in enumerate(x["w"], 1):
        require(members[i] == 1 and 1 <= kind <= 10 and tr in range(5) and 0 <= seq <= 1000, key)
        require(0 <= seg <= ns and 0 <= host <= nv and bool(seg) != bool(host), key)
    spatial = sum(s[2] > 0 for s in x["s"])
    return Counter(visits=nv, links=ns, spatial=spatial, activity=sum(s[2] == 2 for s in x["s"]),
                   waypoints=nw, reports=sum(o[5] for o in x["o"]), noOD=int(not spatial))


def main():
    m = read("manifest.json")
    require(set(m) == {"version", "reader", "cities", "step", "stats"}, "manifest fields")
    require((m["version"], m["step"], m["reader"]) == ("V13.3 H", 15, "1.5.1"), "release")
    require([c["id"] for c in m["cities"]] == list(CITIES), "cities")
    require({f.name for f in ROOT.iterdir()} == {"manifest.json"} |
            {code + suffix for code in CITIES for suffix in (".json", "-map.json")}, "unexpected file")
    total = Counter()
    for c in m["cities"]:
        code = c["id"]
        require(set(c) == {"id", "name", "count", "file", "month", "example", "stats", "days"}, code)
        require(c["file"] == f"data/{code}.json" and c["name"] == CITIES[code], code)
        rows = read(code + ".json")
        require(c["count"] == len(rows) == 500 and 1 <= c["example"] <= 500, code)
        verify_map(code)
        stats = Counter()
        for i, x in enumerate(rows, 1):
            stats.update(verify_day(x, f"{code}-{i}"))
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
