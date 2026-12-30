# Mobility Fusion · Reconstructing daily mobility

[中文](README.md) · [Project page](https://yecao02.github.io/Mobility-fusion-open/) · **[Explore ten cities →](https://yecao02.github.io/Mobility-fusion-open/demo/)**

The **V13.3 H** viewer shows how scene reports, Wi-Fi connections, stable Wi-Fi sessions and periodic GPS fixes contribute to visits, movements and waypoints. The interactive interface is in Chinese.

[![An individual day in Guangzhou with visits, ordered waypoints and a linked four-source timeline](assets/figures/daily-h3.png)](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-211)

## Reconstruction and local processing

[![V13.3 H trajectory reconstruction and V1.5 local processing, with labels in Chinese](assets/figures/mobility-fusion-133h-b.png)](https://yecao02.github.io/Mobility-fusion-open/#architecture)

[Vector diagram](assets/figures/mobility-fusion-133h-b.svg) · [PowerPoint slide](https://yecao02.github.io/Mobility-fusion-open/assets/media/Mobility-Fusion-133H-B.pptx) · [Watch the 23-second animation](https://yecao02.github.io/Mobility-fusion-open/#animation) · [MP4](https://yecao02.github.io/Mobility-fusion-open/assets/media/demo-gz262.mp4?v=daymap4) · [GIF](https://yecao02.github.io/Mobility-fusion-open/assets/media/demo-gz262.gif?v=daymap4)

[Overview A](assets/figures/mobility-fusion-133h-a.svg) and [Detailed diagram B](assets/figures/mobility-fusion-133h-b.svg) are both available as PowerPoint slides on the [project page](https://yecao02.github.io/Mobility-fusion-open/#architecture).

The animation follows [Guangzhou GZ-262](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-262). Each direction takes three seconds to draw. The shopping centre’s H3 cell shows 235 stable Wi-Fi reports as one group. The [daily summary](assets/figures/gz262-day.png) at 00:16 pairs a chronological itinerary with a map of the two trips. Numbered markers identify the three long stays. Metro reports and GPS fixes use distinct symbols, and arrows show each direction.

## From reports to a daily journey

- [Guangzhou GZ-211](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-211) has 131 reports in 16 H3 cells. Switch off **还原轨迹** to explore the four sources separately. Turn it back on to see five visits, four waypoints and two OD links.

- [Guangzhou GZ-089](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-089) has seven visits and three spatial OD links. Select **1 → 2** to see five metro waypoints in order. Visits 2 and 4 share the same H3 cell.
- [Shanghai SH-131](https://yecao02.github.io/Mobility-fusion-open/demo/?city=sh&sample=SH-131) includes four waypoints. Select a movement to highlight its endpoints. Select a visit and click **只看关联** to isolate its supporting reports.

Use the arrow keys to change samples and Esc to clear a selection. **十城概览** opens the city comparison.

## Sample

| Group | Dates | Device-days |
|---|---|---:|
| Guangzhou, Foshan, Shenzhen, Dongguan, Zhuhai, Zhongshan, Huizhou, Jiangmen and Zhaoqing | 24 December 2024 | 500 per city, 4,500 total |
| Shanghai | Random selection across 1–14 May 2026, all dates represented | 500 total |

The sample includes one day per device, drawn from randomly selected partitions. It contains **23,024 visits, 10,812 spatial OD links and 4,245 waypoints**. Of the spatial links, 4,527 have activity evidence at both ends. All 2,242 days with no spatial OD are retained. The city quotas support exploration, not population estimates.

## Reading the map

Toggle **原报** to show or hide all reports. Each dot sits at the centre of the report’s own H3-10 cell. Equal colour sectors identify co-located sources. A hollow dot means that every displayed report in that cell was filtered. Select a dot to inspect the reports and their timings.

The default **空间** layer shows the same OD links as the local research reader. Switch on **活动** to highlight links with confirmed activities at both ends in green. Use **全段** to inspect the full sequence of adjacent visits. Each OD link counts once.

Each selection displays one real device-day. Numbered markers show visits in time order. Purple diamonds indicate waypoints. Arrows connect the recorded endpoints through assigned waypoints in sequence. The precise route between observations remains unknown. Select a marker to inspect its H3 resolution 10 cell, minute-level timeline and linked reports.

This release uses sample numbers, H3-10 cell centres and boundaries, minute-level times and selected public venue names. It omits source UUIDs, raw location fixes and sub-minute timestamps. Daily patterns may still be identifiable. Please do not attempt to identify people.

[Pipeline overview](docs/pipeline-overview.md) · [Sampling, field dictionary and checks](docs/demo-h.md) · [Manifest](demo/data/manifest.json)

## Local use

From the repository root, use Python 3.10 or later.

```sh
python scripts/validate_demo.py
python -m http.server 8080 --bind 127.0.0.1
```

Open [the local viewer](http://127.0.0.1:8080/demo/). For a self-contained HTML file, run `python scripts/build_offline_demo.py --out ../mobility-fusion.html`. Choose a new path outside the repository.

The production engine, source records and linkage files remain private. Earlier extraction scripts document historical releases only.

[Leaflet 1.9.4](demo/vendor/LICENSE.txt) powers the interactive map. Basemap roads and water features © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
