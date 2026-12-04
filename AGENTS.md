# QuCuo (天都·曲措) Agent Engineering Rules

Read this file first before modifying any code. Source code and CI gates are the single source of truth; archived documents in `docs/_archive/` are historical only.

## 1. Five Non-Negotiable Architectural Rules

1. **Single AI Gateway (`withAI`)**
   All new AI calls must be declared via `definePrompt` and invoked through `src/engine/ports/withAI.js`. Do not add new direct `callModel`, `callModelStream`, or `ai.chat` calls anywhere in `src/ui/`, `src/app/`, `src/features/`, or `src/engine/`. Existing legacy callers are capped in `scripts/ratchet.mjs` (`KNOWN_DIRECT_AI_CALL_DEBT`) and may only decrease.

2. **Single State-Write Boundary (`commitRound` / `features/run`)**
   Turn state mutations belong in `src/engine/act/commitRound.js`. Feature transitions belong in pure `src/features/` functions dispatched via `applyResult` in `src/features/run.js`. Never add new direct `setVarTree`, `setVarTreeState`, or `gameActions.set*` calls inside `src/ui/`, `src/app/hooks/`, or `src/features/`. Existing legacy sites are capped in `scripts/ratchet.mjs` (`KNOWN_STATE_WRITE_DEBT`) and may only decrease.

3. **Mandatory Async Stale and Epoch Guards**
   Every async AI call or background task (`withAI`, backfill, pigeon delivery, summary, reunion line) must check `isStale()` or verify save/pending identity after `await` before applying logs, `convo`, `varTree`, or `gameStore` updates. Never capture `gameStore.getState()` before `await` and apply updates against that stale snapshot afterward.

4. **Unified NPC Context and No Parallel Duplicate Subsystems**
   Extend existing `companion`, `npcTrade`, and unified prompt/context helpers instead of creating parallel subsystems or hand-rolling separate NPC context snippets per screen or hook.

5. **AI 调用链说明同步**
   `docs/AI调用链架构说明.md` 是 AI 调用线的活文档。改动 AI 调用入口、回合管线、事实落盘、状态写入口、提示词冰山、结构化输出契约、判官/场记板/十二律时，必须在同一 PR 更新该文档。CI 的 `npm run docs-gate` 在 PR 与 push 上下文缺文档只警告不阻断（v0.x 提速口径）；唯一硬拦截是非 PR 上下文文档残留「本 PR」草稿字样。

6. **版本号持续递增（自 v0.3.0 起）与版本四文件禁改令**
   - **日常开发 PR 严禁修改版本四文件**：`package.json`、`package-lock.json`、`src/utils/version-current.json`、`src/utils/version-history.json`。版本统一由每天收工的单次 Release PR 执行 `version:bump` 发号。
   - Demo 期（v0.x）不要求为内部字段演进写跨细版本旧档热迁移（只保核心存档不炸与银两/气血/装备/状态不变量）。
   - Devin Review 拦截的崩溃、错账、功能失效必修；低优先级 nit/旧档兜底意见最多返工 1 轮，其余标 (aside) 放行留后续单。
   - 历史版本号规则（供 Release PR 遵循）：
   每次面向玩家的发版或更新版本记录时，必须递增语义化版本号（修复升 `patch`、新功能升 `minor`、大改版升 `major`），不得复用上一条版本号。使用 `npm run version:bump -- patch --codename "<标题>" --note "<条目>"` 同步更新 `package.json`、`package-lock.json`、`src/utils/version-current.json` 与 `src/utils/version-history.json`。`repoGuards.test.js` 会校验三处版本号一致且顶部版本严格大于上一条。

## 2. Layer Boundaries

Import direction flows strictly downward:

```text
entry / debug / ui -> app / store -> features / engine -> domain / core / utils -> infra / content
```

Additional hard rules enforced by ESLint and `scripts/ratchet.mjs`:
- `features/` must not import `engine/` or `infra/`.
- `domain/` must not import `ui/`, `app/`, or `infra/`.
- `store/` must not import `ui/`.
- `engine/act/` must not read or write `.current` React refs.
- `src/ui/` must not import `callModel` or `callModelStream`.

## 3. Mandatory Verification Before Finishing

Every PR or local change must pass all checks with zero skipped tests:

- `npm run verify:fast` 真快轨（PR 迭代用）：schemas + copy-gate + 变更文件 eslint + `vitest --changed`(merge-base origin/main) + 静态守卫白名单（repoGuards/boundary/dependencyGuards，改动命中 public/art/** 追加 hero54EdgeGuard）+ test:server + ratchet。基线解析失败时回落全量并打印证据，绝不静默 0 测试。全量回归用 `npm run verify`。
- `npm run verify` runs ESLint, Vitest, and the production Pages build (matches CI).
- `npm run ratchet` enforces all architectural red lines and debt ceilings (matches CI). 结构棘轮低于上限只告警不阻断，周度用 `npm run ratchet:tighten` 一键收紧回写。
- `npm run stats` prints current metrics (`largeFiles`, `externalInfraImports`, `mudRpgHookArgs`, `directAiCalls`, `directStateWrites`).

See `docs/护栏.md` for details on the CI checks and ratchet ceilings.
