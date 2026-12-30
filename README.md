# Mobility Fusion · 多源手机轨迹重建

[查看项目首页](https://yecao02.github.io/Mobility-fusion-open/)　·　**[打开十城演示 →](https://yecao02.github.io/Mobility-fusion-open/demo/)**　·　[English](README_en.md)

**V13.3 H · V1.5**　从场景识别、Wi-Fi 连接、稳定 Wi-Fi 和定时 GPS 四类上报，查看一天内的到访、移动和沿途线索。

[![广州 GZ-211 的四源原报散点与日内轨迹](assets/figures/daily-h3.png)](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-211)

## 轨迹还原与本地计算

[![V13.3 H 还原四源轨迹，V1.5 分片计算与压缩存储与按需读取](assets/figures/mobility-fusion-133h-b.png)](https://yecao02.github.io/Mobility-fusion-open/#architecture)

[SVG 矢量图](assets/figures/mobility-fusion-133h-b.svg) · [16∶9 演示页](https://yecao02.github.io/Mobility-fusion-open/assets/media/Mobility-Fusion-133H-B.pptx) · **[观看 23 秒还原动画](https://yecao02.github.io/Mobility-fusion-open/#animation)** · [MP4](https://yecao02.github.io/Mobility-fusion-open/assets/media/demo-gz262.mp4?v=daymap4) · [GIF](https://yecao02.github.io/Mobility-fusion-open/assets/media/demo-gz262.gif?v=daymap4)

[方案 A · 简明图](assets/figures/mobility-fusion-133h-a.svg) 与 [方案 B · 详细图](assets/figures/mobility-fusion-133h-b.svg) 都可以在[项目首页](https://yecao02.github.io/Mobility-fusion-open/#architecture)下载为演示页。

动画选用[广州 GZ-262](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-262)。去程与返程各用 3 秒串联途经点。广场所在的 H3-10 格中，235 条稳定 Wi-Fi 上报合为一组展示。第 16 秒的[全天轨迹图](assets/figures/gz262-day.png)左侧按时间列出三次长停和两段移动，右侧在广州底图上标出长停、地铁与 GPS 途经点，箭头区分去程和返程。

## 从原报到一天的活动链

- **[广州 GZ-211](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-211)** 的 131 条原报落在 16 个 H3-10 格里。先关闭“还原轨迹”，逐个开关四类来源，再打开轨迹，查看 5 次到访、4 个途经点和 2 条 OD。

- **[广州 GZ-089](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-089)** 有 7 次到访、6 个途经点和 3 条空间 OD。点选 **1 → 2**，可以沿途看到西塱、文化公园、华林寺、陈家祠、彩虹桥五个地铁站。再看第 2 和第 4 次到访，两者落在同一个 H3-10 格。
- **[上海 SH-131](https://yecao02.github.io/Mobility-fusion-open/demo/?city=sh&sample=SH-131)** 有 4 个途经点。点选移动卡片，检查两端到访和沿途上报。点选到访，再点“只看关联”，可核对参与该节点识别的上报。

用左右方向键翻页，按 Esc 清除选中。点击“十城概览”可比较样本量，或进入另一座城市。

## 5,000 个真实设备日

| 抽样区域 | 日期 | 设备日 |
|---|---|---:|
| 广州、佛山、深圳、东莞、珠海、中山、惠州、江门、肇庆 | 2024-12-24 | 每市 500，共 4,500 |
| 上海 | 2026-05-01 至 05-14，随机抽取，覆盖全部 14 天 | 共 500 |

每台设备只取一天。样本包含 **23,024 次到访、10,812 条空间 OD、4,245 个途经点**。其中 4,527 条空间 OD 的两端都有活动支持。2,242 个设备日没有空间 OD，也可直接浏览。各城市等量抽样，数量仅描述这批样本。

## 地图怎样读

- **原报**可一键开关，按来源分色。散点落在每条上报自己的 H3-10 格心，同格多源时等分着色，空心表示当前格内显示的上报都已过滤。点选散点可核对同格上报的时刻和归属。
- **空间**默认显示本地研究接口的 OD。与本地验收台一样，打开“活动”可用绿色突出其中两端已确认的 OD，打开“全段”可核对完整的相邻顺序。每条 OD 只计一次。
- **编号圆点**按到访先后排列。绿色表示长停，橙色表示短停，蓝色表示 GPS 复现。紫色菱形标注途经点。重叠编号用细引线指回格心。
- **箭头**连接正式移动段的起终点及其有序途经点。点击节点可放大 H3-10 格界，点击“全图”返回全天范围。单次定位之间的实际路线仍未知。
- **时间轴**按分钟展示。点击到访、移动或途经点，关联上报在图上和列表中同步高亮。

公开版使用样本顺序号、H3-10 格心和格界，并保留关联场景中的部分公共场所名称。没有原 UUID、原始定位坐标及秒级时刻。日内位置组合仍可能具有辨识性，请勿用于识别个人。

[重建流程](docs/pipeline-overview.md)　·　[抽样、字段与校验](docs/demo-h.md)　·　[样本汇总](demo/data/manifest.json)

## 在本机运行

使用 Python 3.10 或更高版本，在仓库根目录执行以下命令。

```sh
python scripts/validate_demo.py
python -m http.server 8080 --bind 127.0.0.1
```

打开 [本地演示](http://127.0.0.1:8080/demo/)。也可运行 `python scripts/build_offline_demo.py --out ../mobility-fusion.html`，在仓库外生成可直接打开的单文件版。输出路径须为新文件。

本库发布演示、汇总及校验工具。生产引擎、原始记录和抽样关联表单独管理。历史 V11/V12 文档与提取脚本仅用于复核旧版。

地图交互使用 [Leaflet 1.9.4](demo/vendor/LICENSE.txt)。道路及水系来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
