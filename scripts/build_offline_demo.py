"""Pack a local-only HTML file using the same viewer and a chosen data directory."""
import argparse
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
DEMO = REPO / "demo"


def build(data, output):
    data, output = data.resolve(), output.resolve()
    if output.suffix.lower() != ".html" or output.is_relative_to(REPO):
        raise ValueError("Choose a local HTML output path outside the public repository")
    manifest = json.loads((data / "manifest.json").read_text("utf-8"))
    payload = {"data/manifest.json": manifest}
    for city in manifest["cities"]:
        filename = city["file"]
        if not re.fullmatch(r"data/[a-z]{2}\.json", filename):
            raise ValueError("Unexpected city file")
        rows = json.loads((data / Path(filename).name).read_text("utf-8"))
        if not rows or len(rows) != city["count"]:
            raise ValueError(filename)
        payload[filename] = rows
        mapfile = city["id"] + "-map.json"
        if not re.fullmatch(r"[a-z]{2}-map\.json", mapfile):
            raise ValueError("Unknown map")
        payload["data/" + mapfile] = json.loads((data / mapfile).read_bytes())
    html = (DEMO / "index.html").read_text("utf-8")
    tile_dir = DEMO / "basemap"
    ids = json.loads((tile_dir / "index.json").read_bytes())
    if not all(re.fullmatch(r"(8|10)-[0-9]+-[0-9]+", k) for k in ids):
        raise ValueError("Bad tile index")
    payload["basemap/index.json"] = ids
    payload["tiles"] = {k: json.loads((tile_dir / (k + ".json")).read_bytes()) for k in ids}
    styles = [(DEMO / file).read_text("utf-8") for file in ["vendor/leaflet.css", "viewer.css"]]
    source = [(DEMO / file).read_text("utf-8") for file in ["vendor/leaflet.js", "track.js", "viewer.js"]]
    data_json = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).replace("<", r"\u003c")
    html = re.sub(r'<link rel="stylesheet" href="\./[^"]+">', "", html)
    html = re.sub(r'<script src="\./[^"]+" defer></script>', "", html)
    html = html.replace("<head>", """<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'">""")
    html = html.replace("</head>", "<style>" + "\n".join(styles) + "</style></head>")
    code = 'window.packed=JSON.parse(document.getElementById("local-samples").textContent);'
    sections = ["<script>" + s + "\n</script>" for s in [code] + source]
    html = html.replace("</body>", '<script id="local-samples" type="application/json">' + data_json +
                        "</script>" + "".join(sections) + "</body>")
    with output.open("x", encoding="utf-8") as dest:
        dest.write(html)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--data", type=Path, default=DEMO / "data")
    cli.add_argument("--out", required=True, type=Path)
    args = cli.parse_args()
    build(args.data, args.out)
