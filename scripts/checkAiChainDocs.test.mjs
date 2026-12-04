// docs-gate 决策纯函数单测（v0.x 提速改造口径）：
//   缺文档 PR/push 都只警告 exit 0；唯一硬拦截=非 PR 上下文残留「本 PR」。
import { describe, expect, it } from "vitest";
import { decideDocsGate } from "./checkAiChainDocs.mjs";

describe("decideDocsGate", () => {
  it("PR 上下文缺文档=警告 exit 0", () => {
    const d = decideDocsGate({ watched: ["src/engine/runTurn.js"], docUpdated: false, docHasDraft: false, prContext: true });
    expect(d).toEqual({ verdict: "warn-missing", exitCode: 0 });
  });

  it("push/非 PR 上下文缺文档=警告 exit 0（不留 PR 绿合后 main 红的倒挂）", () => {
    const d = decideDocsGate({ watched: ["src/engine/runTurn.js"], docUpdated: false, docHasDraft: false, prContext: false });
    expect(d).toEqual({ verdict: "warn-missing", exitCode: 0 });
  });

  it("非 PR 上下文文档残留「本 PR」=exit 1（唯一保留的硬拦截）", () => {
    const d = decideDocsGate({ watched: [], docUpdated: false, docHasDraft: true, prContext: false });
    expect(d).toEqual({ verdict: "fail-draft", exitCode: 1 });
  });

  it("PR 上下文残留「本 PR」不硬拦（PR 迭代期草稿合理）但缺文档仍警告", () => {
    const d = decideDocsGate({ watched: ["src/engine/act/x.js"], docUpdated: false, docHasDraft: true, prContext: true });
    expect(d).toEqual({ verdict: "warn-missing", exitCode: 0 });
  });

  it("未触链=通过；触链且文档已同轮更新=通过", () => {
    expect(decideDocsGate({ watched: [], docUpdated: false, docHasDraft: false, prContext: false }).verdict).toBe("pass");
    expect(decideDocsGate({ watched: ["src/engine/runTurn.js"], docUpdated: true, docHasDraft: false, prContext: false }).verdict).toBe("pass");
  });
});
