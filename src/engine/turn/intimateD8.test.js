import { describe, expect, it } from "vitest";
import { normalizeIntakeResult } from "./intakeTurn.js";

describe("D8 亲密判意上移 intake（设计稿#1114：布尔升级四级枚举）", () => {
  it("normalizeIntakeResult 缺省补 intimateLevel:none，模型给 caress 透传", () => {
    const v = normalizeIntakeResult({ read: "x", refIds: [], actions: [{ kind: "free_act", target: "才旦", text: "抱住她" }], proposals: [] });
    expect(v.actions[0].intimateLevel).toBe("none");
    const v2 = normalizeIntakeResult({ read: "x", refIds: [], actions: [{ kind: "free_act", target: "才旦", text: "抱住她", intimateLevel: "caress" }], proposals: [] });
    expect(v2.actions[0].intimateLevel).toBe("caress");
  });
  it("旧布尔 intimate 键被 schema 封闭集剥除", () => {
    const v = normalizeIntakeResult({ read: "x", refIds: [], actions: [{ kind: "free_act", target: "才旦", text: "抱住她", intimate: true }], proposals: [] });
    expect(v.actions[0].intimate).toBeUndefined();
    expect(v.actions[0].intimateLevel).toBe("none");
  });
  it("intake schema actions required 含 intimateLevel", async () => {
    const schema = await import("../../domain/rules/judge/intakeSchema.js");
    const txt = JSON.stringify(schema);
    expect(txt).toContain("intimateLevel");
  });
  it("judgePhase 判意来源：真 AI 听意单带 __aiIntake 标记", () => {
    const v = normalizeIntakeResult(null);
    expect(v.__aiIntake).toBeUndefined();
  });
});
