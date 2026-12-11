# docs 目录

现行口径以源码、测试与 CI 门禁为准。编码先读根目录 `AGENTS.md`，再看 `docs/架构指针图.md`。

## 现行文档

- `docs/架构指针图.md`：编码入口，现行架构与文件指针（受 docs-gate 预算与指针校验约束）。
- `docs/放行采样操作手册.md`：intake / SEAL 放行采样的操作步骤。
- `docs/argonmeow部署须知.md`：部署须知。
- `docs/LLM代理部署.md`：LLM 透传代理（`server/llm-proxy/`）的部署与托管默认配置。
- `docs/世界导览_据点与房间.md`、`docs/世界导览_任务线.md`、`docs/任务攻略手册.md`：玩家向导览与攻略。
- `docs/设计稿_夜色精修.md`：夜色精修界面原型的设计规范（原型生成器引用）。
- `docs/supabase_schema_v2.sql`：问题反馈表结构（`src/infra/bugReport.js` 引用）。

## 生成物（改生成器，不手改）

- `docs/路遇随机事件全集.md` ← `npm run road:doc`
- `docs/美术_夜色素材提示词.md` ← `npm run art:prompts`
- `docs/夜色精修_界面原型.html` ← `npm run design:prototype`

## 归档

`docs/_archive/` 收存历史设计稿、交接文档、提示词稿、工单与总纲（含 `曲措乡_总纲_v3.md` 与 `AI调用链架构说明.md`）。归档内容只供查史，可能与现行代码不符，编码代理默认不读。
