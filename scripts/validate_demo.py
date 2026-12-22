"""Offline checks for the public V11.1.1 visual projection. Standard library only."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "demo"
CITIES = {"gz", "sz", "fs", "dg", "zs", "zh", "jm", "hz", "zq", "sh"}


def check(ok, location):
    if not ok:
        raise ValueError(location)


def interval(start, end):
    return all(type(x) is int and x % 15 == 0 for x in (start, end)) and 0 <= start <= end <= 1440


def main():
    manifest = json.loads((ROOT / "data/manifest.json").read_text("utf-8"))
    cities = manifest["cities"]
    check(manifest["version"] == "11.1.1" and len(cities) == 10, "version / city count")
    check({m["id"] for m in cities} == CITIES, "cities")
    check({p.name for p in (ROOT / "data").iterdir()} == {x+".json" for x in CITIES | {"manifest"}}, "unexpected public file")
    ids = set()
    total_nodes = total_links = names = 0
    hierarchy = [0, 0, 0, 0]
    for city in cities:
        code = city["id"]
        check(city["file"] == "data/" + code + ".json", code)
        check(city["date"] == ("2026-05-08" if code == "sh" else "2024-12-24"), code)
        samples = json.loads((ROOT / city["file"]).read_text("utf-8"))
        check(city["count"] == len(samples) == 500, code)
        check(city["featured"] in {r["id"] for r in samples}, code)
        for seq, sample in enumerate(samples, 1):
            key = sample["id"]
            check(key == f"{code.upper()}-{seq:03}" and key not in ids, code)
            ids.add(key)
            check(set(sample) == {"id", "nodes", "od", "axis"}, key)
            nodes = sample["nodes"]
            check(nodes[0][4] == 0 and nodes[-1][4] == 3, key)
            last = 0
            for x, y, a, b, role, scene, source, label in nodes:
                check(-180 <= x <= 180 and -90 <= y <= 90 and interval(a,b) and a >= last, key)
                check(role in range(5) and scene in (0, 1, 3, 4, 5) and source in range(4), key)
                check(label is None or (isinstance(label,str) and 2 <= len(label) <= 32 and
                      not re.search(r"[\x00-\x1f<>@\\/]|\d{5}", label)), key)
                last = b
                names += int(label is not None)
            total_nodes += len(nodes)
            for i, j, a, b, tier in sample["od"]:
                check(0 <= i < j < len(nodes) and interval(a,b) and tier in range(4), key)
                check(a == nodes[i][3] and b == nodes[j][2], key)
                total_links += 1
                for h in range(tier + 1):
                    hierarchy[h] += 1
            last = 0
            for a, b, state in sample["axis"]:
                check(a == last and b > a and interval(a,b) and state in (1, 2, 3, 4), key)
                last = b
            check(last == 1440, key)
    print(json.dumps(dict(samples=len(ids), nodes=total_nodes, links=total_links,
                          spatial=hierarchy[1], strict=hierarchy[2], timing=hierarchy[3],
                          named_nodes=names)))


if __name__ == "__main__":
    main()
