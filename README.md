# guanshi

跨境电商竞品研究工作台。首个场景是比较 Amazon US 的 3～5 个商品，整理价格、规格、评论样本与历史趋势，并生成可回查证据的中文报告。

**当前进度为 P1 v2 交互原型。** 原型用合成数据演示计划审阅、研究范围变更和报告导出。执行过程与用量在浏览器内模拟，正式应用与服务接入列在下方路线图。

## 原型预览

研究工作台会在扩大研究范围时暂停，列出新增来源、预计用量以及待补的数据。

![研究工作台的扩围确认界面](designs/p1-workbench-v2-20261110/screenshots/workspace-scope-change-desktop.png)

<details>
<summary>查看完整的样例报告截图</summary>

![六部分竞品报告，右侧可查看证据原文与位置](designs/p1-workbench-v2-20261110/screenshots/report-desktop.png)

</details>

## 本地运行

```bash
git clone https://github.com/lshadyxxx/guanshi.git
cd guanshi
python -m http.server 4312 --bind 127.0.0.1 --directory designs
```

浏览器打开 [交互原型](http://127.0.0.1:4312/p1-workbench-v2-20261110/) 或直接看 [宠物饮水机样例报告](http://127.0.0.1:4312/p1-workbench-v2-20261110/#/reports/demo)。原型的样例、前端依赖和字体随仓库提供。

1. 点击「填入合成样例」并生成研究计划。调整数据预算，观察哪些指标变成预计缺口。
2. 确认计划后进入工作台。流程暂停并请求扩围时，比较新增来源和预计用量，再选择批准变更或保持原范围。
3. 打开报告，点击结论旁的 `E` 编号查看证据和资料中的位置。可导出 Markdown 或 JSON。

## 后续路线图

| 阶段 | 交付与验收目标 |
| --- | --- |
| P2 · 导入闭环 | 用 React / TypeScript、FastAPI、LangGraph Worker 和 PostgreSQL 跑通 CSV / JSON 导入、计划确认、后台执行和报告导出。刷新页面后可继续查看同一次研究，结论能回查原始证据。 |
| P3 · 真实数据 | 在权限和预算明确后，接入一个正式商品数据源和一个网页检索渠道。用 3～5 个真实商品验证字段、证据引用和实际用量。 |
| P4 · MVP 验收 | 用 Docker Compose 在干净环境复现研究流程，验证暂停恢复、失败重试和重复计费防护，发布安装说明和验收结果。 |

## 设计与样例

- 从持久化计划到 Worker 恢复，以及审批、预算与证据的设计取舍见 [架构设计](docs/architecture.md)。
- 可用页面、已知限制和第三方许可见 [v2 原型说明](designs/p1-workbench-v2-20261110/README.md)。
- 初版导入格式和合成资料见 [JSON Schema](contracts/import-bundle.schema.json)、[JSON 样例](examples/imports/synthetic-comparison.json) 和 [CSV 样例](examples/imports/products.csv)。
