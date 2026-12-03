// WO-26H 加拍结算行为测试 + 文案静态守卫（Gemini 复核 a/b 项）。
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { auctionExtraWin, AUCTION_EXTRA_LOT } from "./logic.js";

const base = (extra = {}) => ({
  char: { money: 1000, hp: [50, 100], special: {} },
  inv: [],
  ...extra,
});

describe("auctionExtraWin 加拍结算", () => {
  it("成交：扣钱、拍品进背包（实例化走 catalog），写事实 settle", () => {
    const st = base();
    const r = auctionExtraWin(st, { price: 600, origin: "苯门掘藏队挖出前朝伏藏" });
    // changes 是 updateField 切片变换函数，实结后断言账面对得上
    const afterChar = r.changes.char(st.char);
    expect(afterChar.money).toBe(400);
    const afterInv = r.changes.inv(st.inv);
    const lot = afterInv.find((i) => typeof i === "object" && i.name === AUCTION_EXTRA_LOT.name);
    expect(lot).toBeTruthy();
    expect(r.settle).toBe(`拍得「${AUCTION_EXTRA_LOT.name}」，花费600两`);
  });

  it("背包已有该物时不重复发拍品、不扣钱", () => {
    const owned = base({ inv: [{ id: "x1", name: AUCTION_EXTRA_LOT.name, quality: "紫" }] });
    const r = auctionExtraWin(owned, { price: 600 });
    expect(r.changes).toBeUndefined();
    expect(r.logs).toEqual([]);
  });

  it("钱不够不成交", () => {
    const r = auctionExtraWin(base({ char: { money: 100 } }), { price: 600 });
    expect(r.changes).toBeUndefined();
  });
});

describe("本单新增 settle/日志文案静态守卫：纯机制事实、无场景动作句", () => {
  it("auctionExtraWin 的 settle/sys 日志不含地点动作描写", () => {
    const src = readFileSync(new URL("./logic.js", import.meta.url), "utf8");
    // 加拍段（AUCTION_EXTRA_LOT 之后）的 settle/log 不得写场景动作：
    // 红布包、掌槌落、伙计递这类戏文属预制成品叙事，违禁
    const extraSection = src.slice(src.indexOf("AUCTION_EXTRA_LOT = Object.freeze"));
    expect(extraSection).not.toMatch(/红布|掌槌落|伙计把|递到手上|司仪|厅里/);
    const r = auctionExtraWin(base(), { price: 600 });
    expect(r.settle).not.toMatch(/红布|掌槌|伙计|递到|在锦官城|在拍卖行/);
    for (const log of r.logs) expect(log.text).not.toMatch(/红布|掌槌|伙计|递到/);
  });
});
