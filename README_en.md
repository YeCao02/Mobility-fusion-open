# Mobility Fusion · Reconstructing daily mobility

[中文](README.md) · [Project page](https://yecao02.github.io/Mobility-fusion-open/) · **[Explore ten cities →](https://yecao02.github.io/Mobility-fusion-open/demo/)**

The **V13.3 H** viewer uses the **V1.5** reader to show how scene reports, Wi-Fi connections, stable Wi-Fi sessions and periodic GPS fixes contribute to visits, movements and waypoints. The interactive interface is in Chinese.

[![A day in Guangzhou, the sample-wide map, the four-source timeline and linked evidence](assets/figures/demo-h.png)](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-043)

## Two starting points

- [Guangzhou GZ-043](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-043) has five visits and four consecutive pairs. Select **空间 OD** to see the three spatial movements. Visits 3 and 4 remain distinct even though their separation is below 150 m.
- [Shanghai SH-131](https://yecao02.github.io/Mobility-fusion-open/demo/?city=sh&sample=SH-131) includes four waypoints. Select a movement to highlight its endpoints. Select a visit and click **只看关联** to isolate its supporting reports.

Use the arrow keys to change samples and Esc to clear a selection. **十城概览** opens the city comparison.

## Sample

| Group | Dates | Device-days |
|---|---|---:|
| Guangzhou, Foshan, Shenzhen, Dongguan, Zhuhai, Zhongshan, Huizhou, Jiangmen and Zhaoqing | 24 December 2024 | 500 per city, 4,500 total |
| Shanghai | Random selection across 1–14 May 2026, all dates represented | 500 total |

The sample includes one day per device, drawn from randomly selected partitions. It contains **23,024 visits, 10,812 spatial OD links and 4,245 waypoints**. Of the spatial links, 4,527 have activity evidence at both ends. All 2,242 days with no spatial OD are retained. The city quotas support exploration, not population estimates.

The sequence diagram uses day-specific letters for recurring coarse areas and 15-minute time bins. The map counts distinct devices across all 500 samples in the group and displays cells with at least ten devices. No individual map key, UUID, personal coordinates, cell address, venue name or precise timestamp is published.

[Pipeline overview](docs/pipeline-overview.md) · [Sampling, field dictionary and checks](docs/demo-h.md) · [Manifest](demo/data/manifest.json)

## Local use

From the repository root, use Python 3.10 or later.

```sh
python scripts/validate_demo.py
python -m http.server 8080 --bind 127.0.0.1
```

Open [the local viewer](http://127.0.0.1:8080/demo/). For a self-contained HTML file, run `python scripts/build_offline_demo.py --out ../mobility-fusion.html`. Choose a new path outside the repository.

The production engine, source records and linkage files remain private. Earlier extraction scripts document historical releases only.

Basemap roads and water features © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
