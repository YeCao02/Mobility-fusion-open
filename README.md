# Mobility Fusion · 多源手机轨迹重建

[查看项目首页](https://yecao02.github.io/Mobility-fusion-open/)　·　**[打开十城演示 →](https://yecao02.github.io/Mobility-fusion-open/demo/)**　·　[English](README_en.md)

**V13.3 H · V1.5**　从场景识别、Wi-Fi 连接、稳定 Wi-Fi 和定时 GPS 四类上报，查看一天内的到访、移动和沿途线索。

[![广州样本的日内活动链、城市到访分布、四源时间轴和关联记录](assets/figures/demo-h.png)](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-043)

## 从两个例子开始

- **[广州 GZ-043](https://yecao02.github.io/Mobility-fusion-open/demo/?city=gz&sample=GZ-043)** 有 5 次到访和 4 段相邻连接。切换“空间 OD”，第 3 至第 4 次到访相距不足 150 米，保留两个节点，3 条空间 OD 仍清晰可见。
- **[上海 SH-131](https://yecao02.github.io/Mobility-fusion-open/demo/?city=sh&sample=SH-131)** 有 4 个途经点。点选移动卡片，检查两端到访和沿途上报。点选到访，再点“只看关联”，可核对参与该节点识别的上报。

用左右方向键翻页，按 Esc 清除选中。点击“十城概览”可比较样本量，或进入另一座城市。

## 5,000 个真实设备日

| 抽样区域 | 日期 | 设备日 |
|---|---|---:|
| 广州、佛山、深圳、东莞、珠海、中山、惠州、江门、肇庆 | 2024-12-24 | 每市 500，共 4,500 |
| 上海 | 2026-05-01 至 05-14，随机抽取，覆盖全部 14 天 | 共 500 |

每台设备只取一天。样本包含 **23,024 次到访、10,812 条空间 OD、4,245 个途经点**。其中 4,527 条空间 OD 的两端都有活动支持。2,242 个设备日没有空间 OD，也可直接浏览。各城市等量抽样，数量仅描述这批样本。

单日图按先后顺序显示节点，同一字母表示当天同一粗格。时间以 15 分钟为一档。城市地图汇总全组 500 台设备，每格至少 10 台到访。单日图与地图之间没有位置对照表。公开文件省略了 UUID、个人坐标、真实格号、具体场所名称及精确时刻。

[重建流程](docs/pipeline-overview.md)　·　[抽样、字段与校验](docs/demo-h.md)　·　[样本汇总](demo/data/manifest.json)

## 在本机运行

使用 Python 3.10 或更高版本，在仓库根目录执行以下命令。

```sh
python scripts/validate_demo.py
python -m http.server 8080 --bind 127.0.0.1
```

打开 [本地演示](http://127.0.0.1:8080/demo/)。也可运行 `python scripts/build_offline_demo.py --out ../mobility-fusion.html`，在仓库外生成可直接打开的单文件版。输出路径须为新文件。

本库发布演示、汇总及校验工具。生产引擎、原始记录和抽样关联表单独管理。历史 V11/V12 文档与提取脚本仅用于复核旧版。

底图道路及水系来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
