import { describe, expect, it } from "vitest";
import { appendWhisper, applyLedgerDetails, buildMemoryBook, ledgerKey, memoryDelta, memoryLedgerResult, patchLedgerLogs } from "./memoryLedger.js";
import { parseLedgerDetail } from "./ledgerDetail.js";
import { fillLedgerDetailsInBackground } from "../../../engine/ports/ledgerDetail.js";
import { createMockAi } from "../../../engine/ports/ai.js";

const before = { 角色: { 元朵朵: { 心账: [] } }, 世界: { 知识领域: { 事实: { f1: { 摘要: "旧事", 知晓者: { 元朵朵: { 途径: "亲历" } } } } } } };
const after = {
  角色: { 元朵朵: { 心账: [{ id: "hl_28_恩_搭话投机", tag: "恩", summary: "搭话投机", turn: 28, place: "鱼定村" }] } },
  世界: { 知识领域: { 事实: {
    f1: { 摘要: "旧事", 知晓者: { 元朵朵: { 途径: "亲历" }, 苏唐: { 途径: "传闻" } } },
    f2: { 摘要: "你在村口与恶人动了手", 知晓者: { 主角: { 途径: "亲历" }, 大公鸡: { 途径: "亲历" } }, 诞生回合: 12 },
  } } },
};

describe("记忆上账", () => {
  it("做差只取本回合新落的心账与新知情者，主角不算", () => {
    const d = memoryDelta(before, after);
    expect(d.heart.map((h) => h.who)).toEqual(["元朵朵"]);
    expect(d.know.find((k) => k.id === "f1").knowers.map((k) => k.name)).toEqual(["苏唐"]);
    expect(d.know.find((k) => k.id === "f2").knowers.map((k) => k.name)).toEqual(["大公鸡"]);
  });
  it("账行先落事实，新心账的具体内容交记账模型：上账只给待补条目、不用正则摘原话", () => {
    const res = memoryLedgerResult({ beforeTree: before, afterTree: after });
    expect(res.logs.every((l) => l.t === "stat" && l.memory)).toBe(true);
    expect(res.logs[0].text).toBe("  📒 元朵朵记下一笔〔恩·搭话投机〕");
    expect(res.logs[0].memoryKey).toBe(ledgerKey("元朵朵", "hl_28_恩_搭话投机"));
    expect(res.detailJobs).toEqual([{ who: "元朵朵", id: "hl_28_恩_搭话投机", tag: "恩", summary: "搭话投机" }]);
    expect(res.logs.some((l) => l.text.includes("大公鸡知道了：你在村口与恶人动了手（亲历）"))).toBe(true);
  });
  it("模型回来：写进心账条目、接到账行末尾，名单外的人剔除", () => {
    const res = memoryLedgerResult({ beforeTree: before, afterTree: after });
    const details = parseLedgerDetail('{"detail":{"元朵朵":"你问「怎么啦」，元朵朵回「你还有脸问」","苏唐":"不在名单"}}', ["元朵朵"]);
    expect(details).toEqual({ 元朵朵: "你问「怎么啦」，元朵朵回「你还有脸问」" });
    expect(applyLedgerDetails(after, res.detailJobs, details).角色.元朵朵.心账[0].detail).toContain("你还有脸问");
    const log = patchLedgerLogs(res.logs, res.detailJobs, details);
    expect(log[0].text).toBe("  📒 元朵朵记下一笔〔恩·搭话投机〕：你问「怎么啦」，元朵朵回「你还有脸问」");
    expect(patchLedgerLogs(log, res.detailJobs, details)[0].text).toBe(log[0].text); // 不重复接
  });
  it("后台补写走记账模型，过期不写", async () => {
    const res = memoryLedgerResult({ beforeTree: before, afterTree: after });
    let tree = after;
    let log = res.logs;
    const ai = createMockAi(['{"detail":{"元朵朵":"你说「有什么事」，元朵朵没接话"}}']);
    const ok = await fillLedgerDetailsInBackground({
      jobs: res.detailJobs, cmd: "有什么事", narration: "元朵朵别过脸去。", isTalk: true, ai, apiCfg: {},
      setVarTree: (fn) => { tree = fn(tree); }, setLog: (fn) => { log = fn(log); },
    });
    expect(ok).toBe(true);
    expect(tree.角色.元朵朵.心账[0].detail).toBe("你说「有什么事」，元朵朵没接话");
    expect(log[0].text).toContain("元朵朵没接话");
    const stale = await fillLedgerDetailsInBackground({ jobs: res.detailJobs, narration: "x", ai: createMockAi(['{"detail":{"元朵朵":"x"}}']), apiCfg: {}, setVarTree: () => { throw new Error("不该写"); }, isStale: () => true });
    expect(stale).toBe(false);
  });
  it("没有新记忆不出账", () => {
    expect(memoryLedgerResult({ beforeTree: after, afterTree: after })).toBe(null);
  });
  it("记忆页合心账、知晓、低语三类，按回合倒序", () => {
    const tree = { ...after, 角色: { 元朵朵: { 心账: [{ ...after.角色.元朵朵.心账[0], detail: "你说「怎么啦」" }] } } };
    tree.世界 = { ...tree.世界, 低语录: appendWhisper({}, { turn: 30, a: "苏唐", b: "元朵朵", line: "苏唐与元朵朵凑在一旁，低声说了几句话。", reveal: "苏唐说起一件事。" }) };
    const rows = buildMemoryBook(tree);
    expect(rows.map((r) => r.kind)).toEqual(["whisper", "heart", "know", "know"]);
    expect(rows[0].reveal).toBe("苏唐说起一件事。");
    expect(rows[1].text).toBe("你说「怎么啦」");
    expect(rows.find((r) => r.id === "know:f2").who).toBe("大公鸡");
  });
});
