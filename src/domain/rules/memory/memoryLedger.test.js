import { describe, expect, it } from "vitest";
import { appendWhisper, buildMemoryBook, concreteDetail, memoryDelta, memoryLedgerResult } from "./memoryLedger.js";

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
  it("具体内容写你说了什么、对方回了哪一句", () => {
    const detail = concreteDetail({ who: "元朵朵", cmd: "怎么啦 有什么事", isTalk: true, prose: ["元朵朵脆生生地哼了一声，「你还有脸问怎么啦？」"] });
    expect(detail).toBe("你说「怎么啦 有什么事」，元朵朵回了一句「你还有脸问怎么啦？」");
  });
  it("玩家问话带出对方名字时，不把玩家的话错记成对方回复，只取对方真正开口那句", () => {
    const multiLine = concreteDetail({
      who: "元朵朵",
      cmd: "要喝茶吗？",
      isTalk: true,
      prose: ["你问元朵朵，「要喝茶吗？」", "元朵朵点头道：「好啊。」"],
    });
    expect(multiLine).toBe("你说「要喝茶吗？」，元朵朵回了一句「好啊。」");

    const sameLine = concreteDetail({
      who: "元朵朵",
      cmd: "要喝茶吗？",
      isTalk: true,
      prose: ["你问元朵朵，「要喝茶吗？」元朵朵点头道：「好啊。」"],
    });
    expect(sameLine).toBe("你说「要喝茶吗？」，元朵朵回了一句「好啊。」");

    const ambiguous = concreteDetail({
      who: "元朵朵",
      cmd: "要喝茶吗？",
      isTalk: true,
      prose: ["你问元朵朵，「要喝茶吗？」", "「不知怎么回事。」"],
    });
    expect(ambiguous).toBe("你说「要喝茶吗？」");

    const pronounLed = concreteDetail({
      who: "元朵朵",
      cmd: "要喝茶吗？",
      isTalk: true,
      prose: ["元朵朵把茶盏搁在案上。她低声道「好啊。」"],
    });
    expect(pronounLed).toBe("你说「要喝茶吗？」，元朵朵回了一句「好啊。」");

    const subjectSwitched = concreteDetail({
      who: "元朵朵",
      cmd: "要喝茶吗？",
      isTalk: true,
      prose: ["元朵朵坐在案旁。苏唐推门进来。他低声道「先别忙。」"],
    });
    expect(subjectSwitched).toBe("你说「要喝茶吗？」");
  });
  it("落成账行（stat）并给新心账补上 detail", () => {
    const res = memoryLedgerResult({ beforeTree: before, afterTree: after, cmd: "怎么啦 有什么事", isTalk: true, prose: [] });
    expect(res.logs.every((l) => l.t === "stat" && l.memory)).toBe(true);
    expect(res.logs[0].text).toContain("元朵朵记下一笔〔恩·搭话投机〕：你说「怎么啦 有什么事」");
    expect(res.logs.some((l) => l.text.includes("大公鸡知道了：你在村口与恶人动了手（亲历）"))).toBe(true);
    const tree = res.changes.varTree(after);
    expect(tree.角色.元朵朵.心账[0].detail).toBe("你说「怎么啦 有什么事」");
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
