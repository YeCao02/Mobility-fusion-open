# Mobility Fusion · Reconstructing daily mobility from location observations

[中文](README.md)

**Mobility Fusion V12.0** combines scene, Wi-Fi and GPS observations from mobile SDKs to reconstruct daily activity chains. It identifies places and distinguishes sustained stays, short stops and observations along the way.

For example, a device leaves a mall, passes a metro station, records one GPS fix and stops briefly in a park. The mall and the park form the endpoints of one trip. The station and the GPS fix supply evidence along the way.

**[Explore the ten-city demo →](https://yecao02.github.io/Mobility-fusion-open/demo/)**

In the featured Guangzhou example, select the purple square at Liede Station or the blue GPS diamond, then choose **查看完整连接** (show the full connection). The map highlights Guangzhou Library and Tianhe Park as the two endpoints.

![V12.0 separates activities and waypoints, then evaluates trips, time intervals and transfers between stays](assets/figures/mobility_fusion_v12_en.svg)

## Reading a day

- **Places and activities.** Scene records identify places such as stations, malls and parks. Wi-Fi connections, stable Wi-Fi observations and GPS fixes help distinguish sustained stays, short stops and waypoints. A place can appear in several visits on the same day.
- **Time and continuity.** The timeline separates session evidence, inferred presence, movement evidence and unknown periods. Consecutive days can provide context for stays and trips spanning midnight.
- **Flows and durations.** Spatial origin–destination (OD) links describe flows. Strict OD checks for activity at both endpoints. Timed trips also require reliable departure and arrival times. Point intervals are evaluated separately. Transfers between sustained stays can include intervening short stops.

## Demo data

| Area | Version and date | What the viewer shows |
|---|---|---|
| Nine mainland cities of the Greater Bay Area | V12.0 · 2024-12-24 | Aggregate counts for 500 randomly sampled device-days per city. Independent synthetic examples illustrate the map and timeline. |
| Shanghai | V11.1.1 · 2026-05-08 | 500 previously published historical examples with gridded locations and 15-minute time bins. |

The nine-city sample assigns each device-day to the city of its first eligible visit. Days without spatial OD links remain in the sample. The synthetic examples illustrate how to read the data and cannot estimate city travel rates.

[Pipeline overview (Chinese)](docs/pipeline-overview.md) · [Sampling, fields and validation (Chinese)](docs/demo-v12.md)
