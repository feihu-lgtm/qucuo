# 曲措 · 编码代理规则

源码、测试与 CI 门禁是唯一事实源。先读本文件，再按 `docs/架构指针图.md` 找文件。`docs/_archive/` 是历史设计、交接与提示词归档，不代表现行口径，非必要不读。

## 命令（交付前全部通过，零跳过）

- `npm run verify:fast`：PR 迭代快轨（schemas、copy-gate、变更文件 ESLint、`vitest --changed`、静态守卫、test:server、ratchet）。基线解析失败会回落全量。
- `npm run verify`：全量 ESLint + Vitest + Pages 构建，与 CI 一致。`npm run verify:props`：属性测试。
- `npm run ratchet`：架构红线与债务上限，只减不增；`npm run ratchet:tighten` 收紧回写。
- `npm run docs-gate`：必读文本预算与指针校验。`npm run stats`：现行指标。

## 硬规则

1. **版本四文件禁改**：日常 PR 不得修改 `package.json`、`package-lock.json`、`src/utils/version-current.json`、`src/utils/version-history.json`。版本只由收工的单次 Release PR 用 `npm run version:bump` 发号，`src/tests/repoGuards.test.js` 校验一致性与严格递增。
2. **单一 AI 网关**：新 AI 调用用 definePrompt 声明并经 `src/engine/ports/withAI.js` 发出；旧直调由 `scripts/ratchet.mjs` 封顶。
3. **单一写入边界**：回合状态只经 `src/engine/act/commitRound.js` 写；功能转移是 `src/features/` 纯函数，经 `src/features/run.js` 的 applyResult 派发；旧直写由 ratchet 封顶。
4. **层级方向**：entry/debug/ui → app/store → features/engine → domain/core/utils → infra/content，只许向下依赖，ESLint 与 ratchet 执法。
5. **异步护栏（无机器执法，必须自觉）**：任何 await 之后，先过 isStale() 或核对存档与待办身份，再写日志、convo、varTree 或 gameStore；禁止在 await 前截取 gameStore 快照、之后据此回写。
6. **不建平行子系统**：扩展 companion、npcTrade 与统一提示词/上下文助手，不为单屏另造 NPC 上下文片段。灶台同理：起灶场合一律走起灶外壳（指针图六之八），不另造烹饪弹窗。
7. **必读文本预算**：本文件加 `docs/架构指针图.md` 合计不超过 15 KB，反引号路径必须真实存在，`npm run docs-gate` 硬拦截。能写成 lint、测试或类型的规则，转成代码后删文。
8. **任务设计原则**：写或改任务（`src/content/quest/`）前先读 `docs/任务设计原则.md`。

## 流程

- 只开 PR，不自行合并。Devin Review 拦截的崩溃、错账、功能失效必修；nit 与旧档兜底意见最多返工一轮。
- Demo 期（v0.x）不要求跨细版本旧档热迁移，只保核心存档不炸，以及银两、气血、装备、状态不变量。
