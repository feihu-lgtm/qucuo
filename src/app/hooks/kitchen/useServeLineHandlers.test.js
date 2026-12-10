// @vitest-environment jsdom
// 起灶统一 W2-2：useServeLineHandlers 与 useKitchenLineHandlers 合并及四类纯结果构造单测。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  duelConcedeResult, recordWishResult, serveDishesResult, useServeLineHandlers, yuweiGrandServeResult,
} from "./useServeLineHandlers.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { readYuweiStars } from "../../../domain/rules/kitchen/chefRoster.js";
import { DUEL_LEDGER_KEY } from "../../../domain/rules/kitchen/chefDuel.js";
import { CONCEDE_FAVOR, concedePayOf } from "../../../domain/rules/kitchen/serveRules.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const baseState = (over = {}) => ({
  time: 24 * 10 + 12,
  char: { money: 30 },
  inv: [
    { name: "溪边青稞米酒", quality: "紫", tags: ["酒", "米酒"] },
    { name: "青稞酒", quality: "蓝", tags: ["酒"] },
  ],
  varTree: {
    世界: {
      驻灶: {
        atStove: true,
        service: "open",
        queue: ["才旦", "卓玛"],
        dishStore: [
          { seq: 1, name: "红烧牦牛", materials: ["牦牛腱子肉"], techniqueId: "烧", flavorId: "xianxiang", base: 92, portions: 2 },
          { seq: 2, name: "松茸鸡汤", materials: ["熊山松茸"], techniqueId: "炖", flavorId: "qingdan", base: 90, portions: 1 },
          { seq: 3, name: "蜂蜜玫瑰酥", materials: ["雪山野蜂蜜"], techniqueId: "烤", flavorId: "tian", base: 86, portions: 1 },
        ],
        wishes: { 才旦: "想吃鲜香的红烧牦牛" },
        roundLog: [],
      },
      灶艺: {
        [DUEL_LEDGER_KEY]: { chuan1: { won: true, score: 82, day: 9 } },
      },
    },
  },
  ...over,
});

describe("serveDishesResult 与去处校验", () => {
  it("按默认营业上席结算：扣份数、结银两好感、心愿销账并写 roundLog", () => {
    const s = baseState();
    const res = serveDishesResult(s, [{ seq: 1, guest: "才旦", wine: "溪边青稞米酒" }]);
    expect(res.served).toHaveLength(1);
    expect(res.changes.char.money).toBeGreaterThan(30);
    const vt = res.changes.varTree(s.varTree);
    expect(readStove(vt).dishStore.find((d) => d.seq === 1).portions).toBe(1);
    expect(readStove(vt).wishes.才旦).toBeUndefined();
    expect(readStove(vt).roundLog).toHaveLength(1);
    expect(res.changes.inv(s.inv)).toHaveLength(1);
  });

  it("自定义去处校验 maxFood 与 wineRule（none / required），拒绝时零状态", () => {
    const s = baseState();
    const noWineDest = {
      key: "picnic", label: "野炊", maxFood: 1, wineRule: "none",
      settle: vi.fn(() => ({ changes: { char: { money: 99 } }, logs: [] })),
    };
    const rTooMany = serveDishesResult(s, [{ seq: 1, guest: "才旦" }, { seq: 2, guest: "才旦" }], noWineDest);
    expect(rTooMany.changes).toEqual({});
    expect(rTooMany.logs[0].text).toContain("最多选 1 道");
    expect(noWineDest.settle).not.toHaveBeenCalled();

    const rNoWine = serveDishesResult(s, [{ seq: 1, guest: "才旦", wine: "溪边青稞米酒" }], noWineDest);
    expect(rNoWine.changes).toEqual({});
    expect(rNoWine.logs[0].text).toContain("不可配酒");

    const reqWineDest = {
      key: "banquet", label: "盛事席", maxFood: 3, wineRule: "required",
      settle: vi.fn(() => ({ changes: {}, logs: [{ t: "stat", text: "ok" }] })),
    };
    const rMissingWine = serveDishesResult(s, [{ seq: 1, guest: "才旦" }], reqWineDest);
    expect(rMissingWine.changes).toEqual({});
    expect(rMissingWine.logs[0].text).toContain("须配一壶酒水");
    expect(reqWineDest.settle).not.toHaveBeenCalled();

    serveDishesResult(s, [{ seq: 1, guest: "才旦", wine: "溪边青稞米酒" }], reqWineDest);
    expect(reqWineDest.settle).toHaveBeenCalledTimes(1);
  });
});

describe("recordWishResult 与 duelConcedeResult", () => {
  it("从叙事文本提取 ⟦心愿⟧ 原话落入 驻灶.wishes", () => {
    const s = baseState();
    const res = recordWishResult(s, "卓玛", "卓玛笑道：⟦心愿⟧想喝一口清淡的松茸汤⟦/心愿⟧");
    const vt = res.changes.varTree(s.varTree);
    expect(readStove(vt).wishes.卓玛).toBe("想喝一口清淡的松茸汤");
  });

  it("踢馆认栽：赔银、看家料入包、好感 +15，二次认栽幂等拒绝", () => {
    const chef = { key: "chuan1", name: "芮阿椒", cuisine: "川菜", cap: 1 };
    const s = baseState();
    const first = duelConcedeResult(s, chef);
    expect(first.conceded.pay).toBe(concedePayOf(1));
    expect(first.conceded.favor).toBe(CONCEDE_FAVOR);
    expect(first.changes.inv(s.inv).some((it) => it.name === "锦官豆瓣酱")).toBe(true);
    const vt = first.changes.varTree(s.varTree);
    const second = duelConcedeResult({ ...s, varTree: vt }, chef);
    expect(second.changes).toEqual({});
    expect(second.logs[0].t).toBe("err");
  });
});

describe("yuweiGrandServeResult（余味 3+1 开席与银簪）", () => {
  it("三菜一米酒四线齐全：触发米酒配甜 +10、扣份数与酒、落星只升不降", () => {
    const s = baseState();
    const res = yuweiGrandServeResult(s, { dishSeqs: [1, 2, 3], wineIndex: 0 });
    expect(res.verdict).toBeTruthy();
    expect(res.verdict.bonusApplied).toBe(10);
    expect(res.verdict.tier).toBe(2);
    const vt = res.changes.varTree(s.varTree);
    expect(readYuweiStars(vt).tier).toBe(2);
    expect(readStove(vt).dishStore.map((d) => `${d.seq}:${d.portions}`)).toEqual(["1:1"]);
    expect(res.changes.inv(s.inv)).toHaveLength(1);
    expect(res.logs.map((l) => l.text).join("\n")).toContain("米酒配甜 +10");
  });

  it("四线不齐或未选酒：零状态拒绝", () => {
    const s = baseState();
    const rIncomplete = yuweiGrandServeResult(s, { dishSeqs: [1, 2], wineIndex: 0 });
    expect(rIncomplete.changes).toEqual({});
    expect(rIncomplete.verdict).toBeNull();
    expect(rIncomplete.logs[0].text).toContain("缺小吃");

    const rNoWine = yuweiGrandServeResult(s, { dishSeqs: [1, 2, 3], wineIndex: null });
    expect(rNoWine.changes).toEqual({});
    expect(rNoWine.logs[0].text).toContain("须配一壶");
  });
});

describe("useKitchenLineHandlers 合并注册", () => {
  let host, root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("将 useServeLineHandlers 合并入 buildingHandlers 且不重名", () => {
    let merged = null;
    let own = null;
    function Probe() {
      own = useServeLineHandlers();
      merged = useKitchenLineHandlers({ handleKitchenEnter: vi.fn(), handleKitchenServe: vi.fn() });
      return null;
    }
    act(() => root.render(React.createElement(Probe)));
    expect(Object.keys(own).sort()).toEqual([
      "handleDuelConcede",
      "handleRecordGuestWish",
      "handleServeDishes",
      "handleYuweiGrandServe",
    ]);
    expect(typeof merged.handleServeDishes).toBe("function");
    expect(typeof merged.handleYuweiGrandServe).toBe("function");
    expect(typeof merged.handleKitchenEnter).toBe("function");
  });
});
