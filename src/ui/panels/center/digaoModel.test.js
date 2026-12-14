import { describe, expect, it } from "vitest";
import { assembleCall, buildDigao, DIGAO_FILTERS } from "./digaoModel.js";

const rec = (id, turn, extra = {}) => ({
  id, turn, branchId: "b", clock: `第1日·辰时　第${turn}回合`, route: "turn.main", label: "主叙事回合", category: "正文",
  model: "gemini-3.8-flash", tokensIn: 900, tokensOut: 120, ms: 4200, ok: true, names: ["苏唐"], output: `正文${id}`, ...extra,
});

describe("底稿 · 全文拼凑", () => {
  it("抬头 → System 各块（按酒馆块标名）→ 输入各条带角色 → 输出", () => {
    const text = assembleCall(rec("a", 9), {
      system: [{ role: "system", content: "你是说书人", tavernLabel: "角色定义" }, { role: "system", content: "世界观", tavernBlock: "lore" }],
      messages: [{ role: "user", content: "看 苏唐" }, { role: "assistant", content: "上一回正文" }, { role: "user", content: [{ type: "text", text: "多段" }] }],
    });
    expect(text.split("\n\n")).toEqual([
      "=== 第1日·辰时　第9回合 · 主叙事回合（turn.main） · gemini-3.8-flash · 输入 900　输出 120 · 4.2s",
      "[System · 角色定义]\n你是说书人",
      "[System · lore]\n世界观",
      "[user]\n看 苏唐",
      "[assistant]\n上一回正文",
      "[user]\n多段",
      "[输出]\n正文a",
    ]);
  });

  it("字符串系统提示词；提示词没存时注明；失败带报错", () => {
    expect(assembleCall(rec("b", 1), { system: "单段系统", messages: [] })).toContain("[System]\n单段系统");
    const missing = assembleCall(rec("c", 1), null, { keepTurns: 40 });
    expect(missing).toContain("[提示词] 未保存（本机只保留最近 40 个回合的提示词全文）");
    expect(missing).toContain("[输出]\n正文c");
    const failed = assembleCall(rec("d", 1, { ok: false, error: "503 timeout", output: "" }), null);
    expect(failed).toContain("· 失败");
    expect(failed).toContain("[报错]\n503 timeout");
    expect(failed).not.toContain("[输出]");
  });
});

describe("底稿 · 分块与过滤", () => {
  const records = [
    rec("a", 3), rec("b", 3, { route: "ledger.detail", category: "心账", label: "心账具体内容", output: "记一笔" }),
    rec("c", 4, { names: ["老孙"], output: "老孙抹了把汗" }),
  ];
  it("默认只看主叙事；切到全部看到同回合的心账等调用；同回合并成一块", () => {
    expect(DIGAO_FILTERS.map((f) => f.id)).toEqual(["main", "all"]);
    expect(buildDigao(records).map((b) => b.calls.map((r) => r.id))).toEqual([["a"], ["c"]]);
    expect(buildDigao(records, { filter: "all" }).map((b) => b.calls.map((r) => r.id))).toEqual([["a", "b"], ["c"]]);
  });
  it("检索：人名、类别、输出全文；只留最近 limit 块", () => {
    expect(buildDigao(records, { filter: "all", query: "老孙" }).flatMap((b) => b.calls.map((r) => r.id))).toEqual(["c"]);
    expect(buildDigao(records, { filter: "all", query: "心账 记一笔" }).flatMap((b) => b.calls.map((r) => r.id))).toEqual(["b"]);
    expect(buildDigao(records, { filter: "all", limit: 1 }).map((b) => b.clock)).toEqual(["第1日·辰时　第4回合"]);
  });
});
