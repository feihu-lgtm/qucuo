// @vitest-environment jsdom
// COOK-9 食业网界面：分号/徒弟/账房/急报渲染；动作按稳定键（npcId / potName / 届日）交 handleFoodNetwork；
// 急报弹窗回信切写信胶囊、记已阅走 markLettersRead；掌柜不在只标注；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FoodNetworkTab } from "./FoodNetworkTab.jsx";
import { sessionUiStore } from "../../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const DAY = 10;
const STATE = () => ({
  time: DAY * 24 + 10, room: { name: "天都镇", npcs: [] }, innerRoomName: "百花楼·前厅酒肆",
  char: { money: 2000, pigeons: 1, special: {} }, inv: [], deposit: 50, companionState: {}, flags: [],
  varTree: { 世界: {
    食业: {
      apprentices: { a1: { npcId: "a1", name: "小石头", 厨艺: 62, 掌柜: 55, 胆气: 30, trainedDay: null, copied: [] } },
      shops: { tiandu: {
        siteKey: "tiandu", managerId: "a1", pots: [{ name: "玄铁斩骨重刀" }, { name: "峨眉湘妃木筷" }], dishes: [{ name: "牦牛骨汤", technique: "炖", materials: [] }],
        openedDay: 5, lastSettledDay: DAY - 1, till: 120, arrears: 0, arrearsDays: 0, needsHelp: false, lastCollectDay: null,
        incident: { kind: "加征", day: 8, week: 1, status: "open", letterId: "letter_food_tiandu_8" },
      } },
      pantry: 0, lastRemitWeek: 1,
    },
    来信箱: [{ id: "letter_food_tiandu_8", npcName: "小石头", content: "东家，差役又来加征了。", turn: 200, read: false, foodMeta: { shopKey: "tiandu", kind: "加征", day: 8, district: "天都镇", room: "百花楼·前厅酒肆" } }],
  } },
});

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(text));

describe("食业网", () => {
  it("分号卡：在店里当面收账、收回指定的那口锅，按稳定键交 handleFoodNetwork", () => {
    const h = { handleFoodNetwork: vi.fn() };
    act(() => root.render(<FoodNetworkTab state={STATE()} handlers={h} />));
    expect(host.querySelectorAll(".fn-shop")).toHaveLength(7);
    expect(host.textContent).toContain("账房 120 / 600 两");
    expect(host.textContent).toContain("风控「加征」（铺租 ×1.5） · 未化解");
    click(btn("当面收账"));
    expect(h.handleFoodNetwork).toHaveBeenCalledWith("collect", {});
    click(btn("收回峨眉湘妃木筷"));
    expect(h.handleFoodNetwork).toHaveBeenLastCalledWith("reclaim", { potName: "峨眉湘妃木筷" });
  });

  it("账房与钱庄：合计、下一张汇票日、存款", () => {
    act(() => root.render(<FoodNetworkTab state={STATE()} handlers={{}} />));
    expect(host.textContent).toContain("下一张汇票（每 7 日全数划入钱庄存款）第 14 日");
    expect(host.textContent).toContain("钱庄存款50 两");
  });

  it("急报弹窗：从「书信」视图回信出主意——切回正文、开写信胶囊、关灶事簿；记为已阅走 markLettersRead", () => {
    const h = { markLettersRead: vi.fn() };
    sessionUiStore.setState({ kitchenAffairsTab: "network", inputCapsule: null, centerView: "letters" });
    act(() => root.render(<FoodNetworkTab state={STATE()} handlers={h} />));
    click(btn("百花楼·前厅酒肆 · 加征"));
    expect(document.querySelector(".fn-letter-text").textContent).toBe("东家，差役又来加征了。");
    click(btn("记为已阅"));
    expect(h.markLettersRead).toHaveBeenCalledWith("小石头");
    click(btn("回信出主意"));
    expect(sessionUiStore.getState()).toMatchObject({ inputCapsule: { kind: "pigeon", name: "小石头" }, kitchenAffairsTab: null, centerView: "story" });
  });

  it("没有信鸽：回信置灰写明；掌柜已死：分号只标注、其余照常可点", () => {
    const s = STATE();
    s.char.pigeons = 0;
    act(() => root.render(<FoodNetworkTab state={s} handlers={{}} />));
    click(btn("百花楼·前厅酒肆 · 加征"));
    expect(btn("回信出主意").disabled).toBe(true);
    expect(document.body.textContent).toContain("没有信鸽");
    const dead = STATE();
    dead.varTree.世界.生死 = { 小石头: { status: "dead" } };
    act(() => root.render(<FoodNetworkTab state={dead} handlers={{}} />));
    expect(host.textContent).toContain("已不在人世，店里暂无人坐镇");
    expect(btn("当面收账").disabled).toBe(false);
  });
});

describe("PR 921 Review Round 1", () => {
  it("求援急报：回信置灰并写明回信抵不了租；在途急报：回信置灰写明等信到", () => {
    const s = STATE();
    s.varTree.世界.来信箱 = [{ id: "letter_food_tiandu_9", npcName: "小石头", content: "欠租了", turn: 230, read: false, foodMeta: { shopKey: "tiandu", kind: "求援", day: 9, arrears: 30, district: "天都镇", room: "百花楼·前厅酒肆" } }];
    s.varTree.世界.来信待发 = [{ id: "letter_food_tiandu_8", npcName: "小石头", arriveTime: 300, foodMeta: { shopKey: "tiandu", kind: "加征", day: 8, district: "天都镇", room: "百花楼·前厅酒肆" } }];
    act(() => root.render(<FoodNetworkTab state={s} handlers={{}} />));
    click(btn("百花楼·前厅酒肆 · 求援"));
    expect(btn("回信出主意").disabled).toBe(true);
    expect(document.body.textContent).toContain("欠租回信抵不了");
    click(btn("百花楼·前厅酒肆 · 加征"));
    expect(btn("回信出主意").disabled).toBe(true);
    expect(document.body.textContent).toContain("信鸽还在路上，等信到了才能回信出主意");
  });

  it("两口同名锅可同时勾选，盘店按后端契约传两次锅名", () => {
    const h = { handleFoodNetwork: vi.fn() };
    const s = STATE();
    s.room = { name: "锦官城", npcs: [] };
    s.innerRoomName = "醉仙楼";
    s.inv = [{ name: "孟记熟铁炒锅" }, { name: "孟记熟铁炒锅" }];
    s.varTree.世界.食业.apprentices.a3 = { npcId: "a3", name: "二丫", 厨艺: 65, 掌柜: 60, 胆气: 30, trainedDay: null, copied: [] };
    act(() => root.render(<FoodNetworkTab state={s} handlers={h} />));
    const potBtns = [...host.querySelectorAll(".fn-form .fn-op")].filter((b) => b.textContent === "孟记熟铁炒锅");
    expect(potBtns).toHaveLength(2);
    click(potBtns[0]);
    click(potBtns[1]);
    expect(potBtns.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "true"]);
    expect(host.textContent).toContain("挂锅 2/2");
    const dishBtns = [...host.querySelectorAll(".fn-dishes .fn-op")].slice(0, 3);
    dishBtns.forEach((b) => click(b));
    const open = btn("付本金 1200 两盘下醉仙楼");
    expect(open.disabled).toBe(false);
    click(open);
    expect(h.handleFoodNetwork).toHaveBeenCalledWith("open", { managerId: "a3", pots: ["孟记熟铁炒锅", "孟记熟铁炒锅"], dishes: dishBtns.map((b) => b.textContent) });
  });
});

describe("食业网样式红线", () => {
  const files = ["FoodNetworkTab.jsx", "FoodNetworkParts.jsx", "FoodNetworkLetters.jsx", "foodNetwork.css"].map((f) => readFileSync(`src/ui/screens/foodNetwork/${f}`, "utf8"));
  it("零内联 style、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const text of files) {
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
