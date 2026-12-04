// docs-gate 决策纯函数单测（DOCS-1 口径）：
//   硬拦截=必读文本超预算 / 指针路径不存在 / 非 PR 上下文残留「本 PR」；
//   触链未更新指针图只警告 exit 0（v0.x 提速口径不变）。
import { describe, expect, it } from "vitest";
import { DOC_PATH, REQUIRED_TEXT_BUDGET_BYTES, decideDocsGate, evaluateChangedFiles, extractPointers, findMissingPointers } from "./checkAiChainDocs.mjs";

describe("decideDocsGate", () => {
  it("PR 上下文触链未更新指针图=警告 exit 0", () => {
    const d = decideDocsGate({ watched: ["src/engine/runTurn.js"], prContext: true });
    expect(d).toEqual({ verdict: "warn-missing", exitCode: 0 });
  });

  it("push/非 PR 上下文触链未更新=警告 exit 0（不留 PR 绿合后 main 红的倒挂）", () => {
    expect(decideDocsGate({ watched: ["src/engine/runTurn.js"] })).toEqual({ verdict: "warn-missing", exitCode: 0 });
  });

  it("非 PR 上下文指针图残留「本 PR」=exit 1；PR 上下文不硬拦", () => {
    expect(decideDocsGate({ docHasDraft: true })).toEqual({ verdict: "fail-draft", exitCode: 1 });
    expect(decideDocsGate({ watched: ["src/engine/act/x.js"], docHasDraft: true, prContext: true }).verdict).toBe("warn-missing");
  });

  it("必读文本超出 15 KB 预算=exit 1，不论上下文", () => {
    for (const prContext of [true, false]) {
      expect(decideDocsGate({ requiredBytes: REQUIRED_TEXT_BUDGET_BYTES + 1, prContext })).toEqual({ verdict: "fail-budget", exitCode: 1 });
    }
    expect(decideDocsGate({ requiredBytes: REQUIRED_TEXT_BUDGET_BYTES }).verdict).toBe("pass");
  });

  it("指针指向不存在的路径=exit 1", () => {
    expect(decideDocsGate({ missingPointers: ["AGENTS.md → src/nope.js"] })).toEqual({ verdict: "fail-pointer", exitCode: 1 });
  });

  it("未触链=通过；触链且指针图同轮更新=通过", () => {
    expect(decideDocsGate({}).verdict).toBe("pass");
    expect(decideDocsGate({ watched: ["src/engine/runTurn.js"], docUpdated: true }).verdict).toBe("pass");
  });
});

describe("evaluateChangedFiles / extractPointers", () => {
  it("绑定的是指针图，不再是归档长文", () => {
    expect(DOC_PATH).toBe("docs/架构指针图.md");
    expect(evaluateChangedFiles(["src/engine/runTurn.js", DOC_PATH]).docUpdated).toBe(true);
    expect(evaluateChangedFiles(["src/engine/runTurn.js", "docs/_archive/AI调用链架构说明.md"]).docUpdated).toBe(false);
    expect(evaluateChangedFiles(["src/engine/act/actCall.test.js"]).watched).toEqual([]);
  });

  it("只抽仓库根目录下带扩展名或以 / 结尾的反引号路径，去重", () => {
    const text = "见 `src/engine/runTurn.js`、`docs/_archive/`、`npm run verify`、`commitRound`，再见 `src/engine/runTurn.js`。";
    expect(extractPointers(text)).toEqual(["src/engine/runTurn.js", "docs/_archive/"]);
  });
});

describe("根级文件指针（Devin Review：Docs gate skips root-file pointers）", () => {
  it("抽出根级 dotfile 与带扩展名的根级文件，子目录路径照旧", () => {
    const text = "Devin 由 `.devinignore` 不索引；禁改 `package.json`、`package-lock.json`；规则见 `AGENTS.md`，配置 `vite.config.js`，指针图 `docs/架构指针图.md`，拒读 `.claude/settings.json`。";
    expect(extractPointers(text)).toEqual([
      ".devinignore", "package.json", "package-lock.json", "AGENTS.md", "vite.config.js", "docs/架构指针图.md", ".claude/settings.json",
    ]);
  });

  it("命令、裸符号与带点号的非文件标识符不算路径", () => {
    const text = "`npm run verify`、`npm run verify:fast`、`vitest --changed`、`commitRound`、`isStale()`、`turn.intake`、`roam.reaction`、`life.vignette`、`v0.x`";
    expect(extractPointers(text)).toEqual([]);
  });

  it("端到端：根级文件缺失 → findMissingPointers 报出 → decideDocsGate 硬拦截", () => {
    const entries = [
      { file: "AGENTS.md", text: "禁改 `package.json` 与 `package-lock.json`，命令 `npm run verify`。" },
      { file: DOC_PATH, text: "Devin 由 `.devinignore` 不索引，`commitRound` 是写入边界。" },
    ];
    const gone = new Set([".devinignore", "package.json"]);
    const missingPointers = findMissingPointers(entries, (p) => !gone.has(p));
    expect(missingPointers).toEqual([`AGENTS.md → package.json`, `${DOC_PATH} → .devinignore`]);
    expect(decideDocsGate({ missingPointers })).toEqual({ verdict: "fail-pointer", exitCode: 1 });
    expect(decideDocsGate({ missingPointers: findMissingPointers(entries, () => true) }).verdict).toBe("pass");
  });
});
