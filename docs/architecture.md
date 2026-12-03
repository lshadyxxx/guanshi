# guanshi 架构设计

这份设计用于 P2 及后续实现。当前公开原型使用浏览器内的模拟状态和合成资料演示研究流程。[查看原型说明](../designs/p1-workbench-v2-20261110/README.md)

## 运行结构

采用模块化单体。React / TypeScript / Vite 提供交互界面，FastAPI 处理业务接口，独立 Worker 执行 LangGraph 研究图。API 与 Worker 共享后端业务模块。PostgreSQL 保存业务状态、唤醒任务和图检查点，导入文件及证据资料存放在本地持久化卷。首版以 Docker Compose 自托管为目标。

```mermaid
flowchart LR
    UI["React / TypeScript / Vite"] --> API["FastAPI"]
    API --> DB[(PostgreSQL)]
    Worker["LangGraph Worker"] --> DB
    API --> Files["本地资料卷"]
    Worker --> Files
```

## 人工确认与预算

研究计划保存目标、商品、维度、数据来源和预算。用户编辑时生成新版本，执行使用已批准版本。范围内的补查可自动进行。增加商品、收费来源或预算时暂停执行，待用户确认后继续。用户选择保持原范围时，报告列出剩余的数据缺口。

## 暂停、恢复与外部调用

PostgreSQL 中的业务状态负责记录研究进度、批准和证据，唤醒任务负责启动或恢复执行，LangGraph 检查点保存图执行位置。恢复时依据业务动作台账复用已完成的外部调用。供应商请求结果不明时保留额度占用，等待核对后处理。

## 证据与报告

商品快照、观测值和评论样本都关联证据 ID。报告区分事实、推断和待验证假设，并记录评论样本分母、数据覆盖和缺失原因。首个工程里程碑使用合成资料验证从文件导入到报告引用的完整链路。[查看导入 Schema](../contracts/import-bundle.schema.json)
