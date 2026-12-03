# guanshi · 跨境电商竞品研究工作台

面向跨境电商选品和竞品调研，首个场景聚焦 Amazon US。给出 3～5 个商品链接或 ASIN 和一个研究问题，先审阅研究范围和预算，再在工作台跟进数据覆盖，最后从中文报告回查支撑结论的证据。

**当前进度为 P1 v2 可交互原型。** 报告使用合成资料，取数过程和用量在浏览器内模拟。正式应用、模型和真实数据源接入见路线图。

[原型导览](#原型导览) · [本地运行](#本地运行) · [技术方案与路线图](#技术方案与路线图)

## 一个选品案例

> 比较三款宠物饮水机的价格、规格和评论痛点，判断「更容易清洗」和「更低噪声」是否值得进一步验证。

样例包含 3 个商品、8 项指标观测、2 条评论和 6 条证据。历史价格和评论只覆盖部分商品，报告会说明哪些比较有数据支持、哪些问题需要补充调查。[查看合成样例](examples/imports/synthetic-comparison.json)

## 原型导览

### 创建研究

粘贴商品链接或 ASIN 后可预览识别到的商品，输入研究目标并选择观察窗口。也可以从 CSV 或 JSON 导入，原型会显示基础预览。

![创建研究页面，展示三个已识别商品、研究目标、观察窗口和导入入口](designs/p1-workbench-v2-20261110/screenshots/create-desktop.png)

### 审阅计划与预算

确认前可以调整研究维度和数据请求上限。图中将预算从 20 次改为 6 次后，步骤列表把评论取数降为 0 次，商品卡同步把评论样本标为「预计缺口」。

![计划审阅页面，研究预算调为六次后显示预计缺口和更新后的执行步骤](designs/p1-workbench-v2-20261110/screenshots/plan-budget-remap-desktop.png)

### 跟踪执行与确认扩围

工作台并列展示商品数据、研究过程、证据和缺口。样例需要补查泵仓和滤芯规格时，流程暂停并列出拟新增的网页搜索来源及用量。可以批准新版本，也可以按原范围完成，报告会列出仍缺的资料。

![研究工作台，在并排商品卡上方展示当前计划与批准后方案的对照](designs/p1-workbench-v2-20261110/screenshots/workspace-scope-change-desktop.png)

### 阅读报告并回查证据

报告包含研究摘要、商品对比、历史趋势、评论洞察、差异化机会、证据与限制。点击 `E1` 等证据编号可查看原文、取数日期及资料位置。报告支持 Markdown 和 JSON 导出。

![样例报告首屏，展示证据编号、资料覆盖状况和右侧原文栏](designs/p1-workbench-v2-20261110/screenshots/report-overview-desktop.png)

[查看完整六部分报告长图](designs/p1-workbench-v2-20261110/screenshots/report-desktop.png)

<details>
<summary>查看窄屏原型截图</summary>
<p>窄屏可审阅计划，也可在报告底部打开证据面板。</p>
<p>
  <img src="designs/p1-workbench-v2-20261110/screenshots/plan-review-mobile.png" alt="窄屏计划审阅页面" width="280">
  <img src="designs/p1-workbench-v2-20261110/screenshots/evidence-sheet-mobile.png" alt="窄屏报告底部的证据详情面板" width="280">
</p>
</details>

## 研究口径

- **商品和统计口径。** 同父体的子体可以分行比较，父体共享统计只汇总一次。价格保留币种和观测日期，历史趋势按已有观测点计算。
- **评论样本。** 主题频次以实际分析的去重评论为分母。样例中的清洗问题来自两条样本中的一条，报告保留它适用的商品范围和评论原文。
- **差异化机会。** 将「更易清洗」等方向写成可验证的假设，记录依据、适用条件和验证方式。研究报告保留资料缺口及其对结论的影响。

## 本地运行

```bash
git clone https://github.com/lshadyxxx/guanshi.git
cd guanshi
python -m http.server 4312 --bind 127.0.0.1 --directory designs
```

前端依赖、字体和样例都随仓库提供。进入交互原型后选择「填入合成样例」，即可依次体验计划、扩围决策和报告回查。[打开本地交互原型](http://127.0.0.1:4312/p1-workbench-v2-20261110/) · [直接查看本地样例报告](http://127.0.0.1:4312/p1-workbench-v2-20261110/#/reports/demo)

## 技术方案与路线图

现有原型由静态 HTML、React 和本地样例组成，研究记录保存在浏览器 `localStorage`。留存的浏览器检查覆盖输入校验、预算调整、扩围批准、证据回查和报告导出等场景，共 34 项通过。[v2 原型说明](designs/p1-workbench-v2-20261110/README.md) · [原型检查记录](designs/p1-workbench-v2-20261110/checks/verification.json)

正式应用计划使用 React / TypeScript / Vite 和 FastAPI。独立的 LangGraph Worker 负责暂停与恢复，PostgreSQL 保存获批计划、研究状态、用量和图检查点。外部付费调用按动作记录，恢复时复用已完成结果。[查看架构设计](docs/architecture.md)

| 阶段 | 交付与验收目标 |
| --- | --- |
| **P2 · 导入闭环** | 用 CSV 或 JSON 跑通导入、计划确认、后台执行和报告导出。刷新后可找回同一次研究，报告引用能定位到导入资料。 |
| **P3 · 真实数据** | 在权限和预算明确后，接入一个正式商品数据源和一个网页检索渠道。用 3～5 个真实商品核对数据字段、证据引用和实际用量。 |
| **P4 · MVP 验收** | 用 Docker Compose 在干净环境复现研究流程，验证暂停恢复、失败重试和重复计费防护，发布安装说明和验收结果。 |

[导入 JSON Schema](contracts/import-bundle.schema.json) · [JSON 样例](examples/imports/synthetic-comparison.json) · [CSV 样例](examples/imports/products.csv)
