// 心账要记准、怨要能解开（小狐狸实测：「恩·搭话投机」「怨·言语冲撞」四个字等于没记；误会说开了怨还挂着）。
import { describe, expect, it } from "vitest";
import { applyLedgerResolutions, openGrudgeCandidates, parseLedgerResolve } from "./ledgerResolve.js";
import { activeHeartEntries, createHeartLedgerEntry, heartEntryText, normalizeLedgerEntries } from "./npcLedgerCore.js";
import { fallbackDetails } from "../../../engine/ports/ledgerDetail.js";

const vt = () => ({ 角色: { 元朵朵: { 好感度: 43.5, 心账: [
  { id: "hl_27_怨_闺房被迫", tag: "怨", summary: "闺房被迫", turn: 27, delta: -3, detail: "你亮卡强开，她红着脸推你" },
  { id: "hl_31_恩_搭话投机", tag: "恩", summary: "搭话投机", turn: 31, delta: 1, detail: "你说了浑话，她骂你混账却没推开" },
  { id: "hl_30_怨_言语冲撞", tag: "怨", summary: "言语冲撞", turn: 30, delta: -1 },
] } } });

describe("心账记具体内容", () => {
  it("读侧带出具体内容、好感增减与解开状态；写侧记下实际落账的增减", () => {
    const [e] = normalizeLedgerEntries(vt().角色.元朵朵.心账);
    expect(e).toMatchObject({ detail: "你亮卡强开，她红着脸推你", delta: -3, resolved: false });
    expect(heartEntryText(e)).toBe("你亮卡强开，她红着脸推你");
    expect(heartEntryText({ summary: "言语冲撞" })).toBe("言语冲撞");
    expect(createHeartLedgerEntry({ tag: "怨", summary: "言语冲撞", turn: 1, delta: -1 }).delta).toBe(-1);
    expect(createHeartLedgerEntry({ tag: "恩", summary: "x", turn: 1, delta: 0 })).not.toHaveProperty("delta");
  });
  it("记账模型没写成：退回玩家这一句原话，不替人编回话", () => {
    expect(fallbackDetails([{ who: "元朵朵" }], "叫哥哥", true)).toEqual({ 元朵朵: "你说「叫哥哥」" });
    expect(fallbackDetails([{ who: "元朵朵" }], "", true)).toEqual({});
  });
});

describe("怨的解开", () => {
  it("只问未解开的怨，恩不在其列", () => {
    const c = openGrudgeCandidates(vt(), ["元朵朵", "元朵朵", "铁伯"]);
    expect(c.map((x) => x.id)).toEqual(["hl_27_怨_闺房被迫", "hl_30_怨_言语冲撞"]);
  });
  it("模型回话只认名单里的账、要有缘由；名单外与恩一律剔除", () => {
    const c = openGrudgeCandidates(vt(), ["元朵朵"]);
    const out = parseLedgerResolve(JSON.stringify({ resolved: [
      { who: "元朵朵", id: "hl_30_怨_言语冲撞", why: "她知道你那句是玩笑，不是骂她" },
      { who: "元朵朵", id: "hl_31_恩_搭话投机", why: "x" },
      { who: "元朵朵", id: "hl_27_怨_闺房被迫", why: "" },
    ] }), c);
    expect(out).toEqual([{ who: "元朵朵", id: "hl_30_怨_言语冲撞", why: "她知道你那句是玩笑，不是骂她" }]);
    expect(parseLedgerResolve("不是 JSON", c)).toEqual([]);
  });
  it("解开：不删原文，打标记、回补当时扣掉的好感、落一行；再解不重复", () => {
    const { varTree, logs } = applyLedgerResolutions(vt(), [{ who: "元朵朵", id: "hl_27_怨_闺房被迫", why: "说开了" }], 40);
    const rec = varTree.角色.元朵朵;
    expect(rec.好感度).toBe(46.5);
    expect(rec.心账.find((e) => e.id === "hl_27_怨_闺房被迫")).toMatchObject({ resolved: true, resolvedTurn: 40, resolveWhy: "说开了", detail: "你亮卡强开，她红着脸推你" });
    expect(logs[0].text).toContain("放下一笔〔怨·闺房被迫〕");
    expect(logs[1].text).toContain("+3");
    expect(activeHeartEntries(normalizeLedgerEntries(rec.心账)).map((e) => e.id)).toEqual(["hl_31_恩_搭话投机", "hl_30_怨_言语冲撞"]);
    const again = applyLedgerResolutions(varTree, [{ who: "元朵朵", id: "hl_27_怨_闺房被迫", why: "又说" }], 41);
    expect(again.logs).toEqual([]);
    expect(again.varTree.角色.元朵朵.好感度).toBe(46.5);
  });
});
