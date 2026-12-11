// 账本（记忆页）：心账写具体内容与好感增减，说开的怨标出来写为什么，「未解的怨」单独筛，只看某人时一行总账。
import { describe, expect, it } from "vitest";
import { memoryBookRows, memoryBookTally } from "./memoryBookView.js";

const vt = { 角色: { 元朵朵: { 好感度: 46.5, 心账: [
  null,
  { id: "a", tag: "怨", summary: "闺房被迫", turn: 27, delta: -3, detail: "你亮卡强开，她红着脸推你", resolved: true, resolvedTurn: 40, resolveWhy: "说开了" },
  { id: "b", tag: "恩", summary: "搭话投机", turn: 31, delta: 1, detail: "你说了浑话，她骂你混账却没推开" },
  { id: "c", tag: "怨", summary: "言语冲撞", turn: 30, delta: -1 },
] } } };

describe("账本", () => {
  it("心账行带具体内容、好感增减、解开状态；空条目不让内容错位", () => {
    const rows = memoryBookRows(vt, { filter: "heart" });
    const a = rows.find((r) => r.id === "heart:元朵朵:a");
    expect(a).toMatchObject({ tag: "怨", text: "你亮卡强开，她红着脸推你", delta: -3, resolved: true, resolveWhy: "说开了" });
    expect(a.resolvedWhen).toBeTruthy();
    expect(rows.find((r) => r.id === "heart:元朵朵:b")).toMatchObject({ text: "你说了浑话，她骂你混账却没推开", delta: 1, resolved: false });
    expect(rows.find((r) => r.id === "heart:元朵朵:c").text).toBe("言语冲撞");
  });
  it("「未解的怨」只列还压在心上的怨", () => {
    expect(memoryBookRows(vt, { filter: "grudge" }).map((r) => r.id)).toEqual(["heart:元朵朵:c"]);
  });
  it("只看某人：一行总账；没心账的人不给", () => {
    expect(memoryBookTally(vt, "元朵朵")).toMatchObject({ affection: 46.5, 恩: 1, 怨: 2, 怨已说开: 1 });
    expect(memoryBookTally(vt, "铁伯")).toBeNull();
    expect(memoryBookTally(vt, "")).toBeNull();
  });
});
