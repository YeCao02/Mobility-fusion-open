# Mobility Fusion · Reconstructing daily activity from mobile location data

[简体中文](README.md)

**Mobility Fusion** turns scattered mobile SDK observations into an ordered record of daily activity. It identifies key places, distinguishes different kinds of stops and indicates which trips support each type of analysis.

Consider a journey from a shopping centre through two metro stations to a brief stop at a park. The algorithm can retain all four places in the activity chain while identifying the shopping centre and park as the origin and destination of a single trip.

**[Explore the ten-city demo →](https://yecao02.github.io/Mobility-fusion-open/demo/)**

The demo covers the nine mainland cities of the Greater Bay Area and Shanghai, with 500 device IDs drawn at random in each city. Each sample shows one day. Select a city and sample to explore activity nodes, origin–destination links and a 24-hour timeline together.

**Explore public transit waypoints.** The featured Guangzhou sample `GZ-245` passes through Haizhu Square metro station. Select the purple square on the map or node 07 in the list for details. Use **看途经站** to cycle through samples with transit waypoints in the selected city.

## How V11.1.1 reconstructs a day

![Four observation streams inform an activity chain. Waypoints, daily states and OD eligibility are shown separately.](assets/figures/mobility_fusion_v11_en.svg)

- **Places and activities.** Place records can identify metro stations, shopping centres and parks. Combined with Wi-Fi connections, stable presence and periodic location reports, these clues distinguish sustained stays, brief stops and passing visits. Repeat visits to the same place remain visible.
- **Journey structure.** A trip may pass several metro stations. The chain retains the stations as waypoints while a single link connects the surrounding activities. With consecutive days of observations, the algorithm also checks sessions on both sides of midnight to identify stays that continue into the next day.
- **Time and travel flows.** The timeline distinguishes session-supported locations, inferred presence, intervals with movement evidence and unknown time. Origin–destination (OD) links have three successively stricter eligibility criteria for spatial flows, trip counts and travel time.

## Demo sample

| Region | Date shown | Device-days |
|---|---|---:|
| Greater Bay Area, nine mainland cities | 2024-12-24 | 4,500 |
| Shanghai | 2026-05-08 | 500 |

The sample contains **25,600 nodes and 10,545 within-day links**. The public view uses random sample codes, grid centres and 15-minute time bins. Selected public place names are retained. The first node of the day determines the sample city in the Greater Bay Area. Trips may cross city boundaries.

[Pipeline overview, in Chinese](docs/pipeline-overview.md) · [Sampling and validation, in Chinese](docs/demo-v11.md)
