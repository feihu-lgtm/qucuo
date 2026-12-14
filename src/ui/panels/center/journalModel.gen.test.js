import { describe, expect, it } from "vitest";
import { JOURNAL_FILTERS, buildGenJournal, buildJournal, queryTerms, searchJournal } from "./journalModel.js";

const rec = (id, turn, extra = {}) => ({
  id, turn, clock: `第1日·辰时　第${turn}回合`, category: "书信", label: "飞鸽回信", route: "pigeon.reply",
  names: ["苏唐"], place: "鱼定村", ok: true, output: `回信${id}`, ...extra,
});

describe("卷宗 · 生成", () => {
  it("过滤里有「生成」", () => {
    expect(JOURNAL_FILTERS.map((f) => f.id)).toContain("gen");
  });

  it("同一回合的生成并成一块；行带类别、摘要、人名与标签，展开是检索字段加全文", () => {
    const blocks = buildGenJournal([
      rec("a", 3), rec("b", 3, { category: "心账", label: "心账具体内容", route: "ledger.detail", output: "记下一笔\n第二行" }),
      rec("c", 4, { ok: false, error: "503", output: "" }),
    ]);
    expect(blocks.map((b) => b.rows.length)).toEqual([2, 1]);
    expect(blocks[0].clock).toContain("第3回合");
    const [a, b] = blocks[0].rows;
    expect(a).toMatchObject({ src: "gen", label: "书信", text: "回信a" });
    expect(a.meta).toContain("苏唐");
    expect(b.detail).toContain("心账具体内容（ledger.detail）");
    expect(b.detail).toContain("人名　苏唐");
    expect(b.detail.endsWith("记下一笔\n第二行")).toBe(true);
    expect(blocks[1].rows[0]).toMatchObject({ src: "error", text: "503" });
  });

  it("只留最近 limit 块", () => {
    const records = Array.from({ length: 80 }, (_, i) => rec(`r${i}`, i + 1));
    expect(buildGenJournal(records).length).toBe(60);
    expect(buildGenJournal(records, { limit: Infinity }).length).toBe(80);
  });
});

describe("卷宗 · 检索", () => {
  it("空格分隔的词须同时命中；人名、类别、路由、展开全文都算", () => {
    const blocks = buildGenJournal([
      rec("a", 3, { output: "老孙多给了一勺红糖" }),
      rec("b", 4, { names: ["老孙"], category: "心账", route: "ledger.detail", output: "记一笔" }),
    ], { limit: Infinity });
    expect(queryTerms("  苏唐   红糖 ")).toEqual(["苏唐", "红糖"]);
    const hit = (q) => searchJournal(blocks, q).flatMap((b) => b.rows.map((r) => r.text));
    expect(hit("苏唐 红糖")).toEqual(["老孙多给了一勺红糖"]);
    expect(hit("心账")).toEqual(["记一笔"]);
    expect(hit("ledger.detail")).toEqual(["记一笔"]);
    expect(hit("没有这个词")).toEqual([]);
    expect(searchJournal(blocks, "")).toBe(blocks);
  });

  it("对主栏卷宗同样生效：命令本身命中就留下整块", () => {
    const log = [
      { t: "cmd", text: "> 看 苏唐", turn: 1 }, { t: "desc", text: "她鬓边斜挂半张面具。", turn: 1 },
      { t: "cmd", text: "> 北", turn: 2 }, { t: "desc", text: "你来到天都镇。", turn: 2 },
    ];
    const blocks = buildJournal(log, [], { limit: Infinity });
    expect(searchJournal(blocks, "苏唐").map((b) => b.cmd)).toEqual(["看 苏唐"]);
    expect(searchJournal(blocks, "天都镇").map((b) => b.cmd)).toEqual(["北"]);
  });
});
