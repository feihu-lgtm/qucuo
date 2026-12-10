// @vitest-environment jsdom
// 按档上色两种用法：正文里人名、物名、菜名直接上色（第六档流光、人物带 ✦）；「」里的物名按档上色不当对白；
// 同一件东西在正文和说明里用同一组流光数；索引按 state 缓存。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TierName from "./TierName.jsx";
import LogEntry from "./LogEntry.jsx";
import { gameStore } from "../../store/gameStore.js";
import { buildTierNameIndex, tierNameIndexView } from "../../store/tierNameIndexView.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const STATE = {
  room: { name: "鱼定村", npcs: [{ name: "元朵朵", levelCap: 5, glow: { h: 40, o: 10, d: "纵落", t: 3 } }, { name: "荆棘", levelCap: 4 }, { name: "大公鸡", beast: true, levelCap: 5 }] },
  inv: [{ name: "霜刃", category: "weapon", quality: "红" }, { name: "半袋青稞", category: "misc", tags: ["食材"], quality: "蓝" }],
  varTree: { 世界: { 驻灶: { dishStore: [{ seq: 1, name: "松茸炖雪鸡", base: 82, portions: 2 }] } } },
};

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("TierName", () => {
  it("一到五档只上品阶色；第六档流光，四个数经 CSS 变量传入，可带闪烁符号", () => {
    act(() => root.render(<><TierName tier={2}>溪上白鹭</TierName><TierName tier={5} glow={{ h: 10, o: 20, d: "横扫", t: 4 }} mark="✦">元朵朵</TierName></>));
    expect(host.querySelector(".tier-3").textContent).toBe("溪上白鹭");
    const g = host.querySelector(".tier-glow");
    expect(g.className).toContain("tier-glow--h");
    expect(g.style.getPropertyValue("--tg-h")).toBe("10");
    expect(g.style.getPropertyValue("--tg-h2")).toBe("30");
    expect(g.style.getPropertyValue("--tg-p")).toBe("4s");
    expect(host.querySelector(".tier-mark").dataset.mark).toBe("✦");
  });
});

describe("正文名字索引", () => {
  it("人、物、菜与全部档位名各归一档；兽类不收；同名以实体为准", () => {
    const idx = buildTierNameIndex(STATE);
    expect(idx.byName.get("元朵朵")).toMatchObject({ tier: 5, mark: "✦", glow: { h: 40, o: 10, d: "v", t: 3 } });
    expect(idx.byName.get("荆棘")).toMatchObject({ tier: 4, glow: null });
    expect(idx.byName.has("大公鸡")).toBe(false);
    expect(idx.byName.get("霜刃").tier).toBe(5);
    expect(idx.byName.get("半袋青稞").tier).toBe(2);
    expect(idx.byName.get("松茸炖雪鸡").tier).toBe(3);
    expect(idx.byName.get("龙渊泰阿").tier).toBe(5);
    expect(idx.byName.get("只应天上").mark).toBe("✶");
    expect(tierNameIndexView(STATE)).toBe(tierNameIndexView({ ...STATE })); // 同一组输入只算一次
  });
});

describe("LogEntry 正文上色", () => {
  it("名字直接上色、第六档流光；「」里的物名按档上色不当对白；对白照旧", () => {
    gameStore.setState({ ...gameStore.getState(), ...STATE });
    act(() => root.render(<LogEntry entry={{ t: "sys", text: "  脚步声近，荆棘走了过来，身后跟着元朵朵。你拾起「霜刃」，她说「好刀」。" }} color="var(--text)" />));
    expect(host.querySelector(".tier-5").textContent).toBe("荆棘");
    const glows = [...host.querySelectorAll(".tier-glow")].map((n) => n.textContent);
    expect(glows).toEqual(["元朵朵", "霜刃"]);
    expect(host.querySelector(".tier-mark").textContent).toBe("元朵朵");
    expect(host.textContent).toContain("「好刀」");
  });
  it("零内联样式字面量；流光样式在 motion.css 第 9 节", () => {
    expect(readFileSync("src/ui/components/TierName.jsx", "utf8")).not.toMatch(/style=\{\{/);
    const css = readFileSync("src/ui/motion.css", "utf8");
    for (const sel of [".tier-glow--h", ".tier-glow--v", ".tier-glow--r", ".tier-mark", "@keyframes tier-breathe"]) expect(css).toContain(sel);
    expect(css).not.toMatch(/@keyframes tier-[\w-]+\s*\{[^}]*background-position/); // 只动位移、缩放、透明度
  });
});
