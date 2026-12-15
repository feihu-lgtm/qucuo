import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ItemThumb from "./ItemThumb.jsx";
import DuelSettleCard from "./DuelSettleCard.jsx";
import EffectReceiptCard from "./EffectReceiptCard.jsx";
import LootCard from "./LootCard.jsx";

const sword = { id: "it_q1", name: "青鸢尾", category: "weapon", quality: "橙", atk: 88, desc: "细窄长剑" };
const ring = { id: "it_q2", name: "铁扳指", category: "accessory", quality: "绿", sixDim: { 身法: 1 } };

const html = (type, props) => renderToStaticMarkup(createElement(type, props));

describe("ItemThumb 物品缩略图", () => {
  it("挂品阶与形制图：青鸢尾标注为镖与飞刀，取镖的形制图", () => {
    const out = html(ItemThumb, { item: sword, size: "sm" });
    expect(out).toContain('class="item-thumb item-thumb--sm is-high"');
    expect(out).toContain('data-quality="橙"');
    expect(out).toContain(encodeURIComponent("青鸢尾") + ".webp");
  });

  it("低品不加外沿微光；没有物品对象时不渲染", () => {
    expect(html(ItemThumb, { item: ring })).not.toContain("is-high");
    expect(html(ItemThumb, { item: null })).toBe("");
  });
});

describe("物品获得卡挂缩略图", () => {
  it("战斗结算卡：每件战利品行首有缩略图，副行列攻防六维", () => {
    const entries = [
      { t: "affection", settlePart: "title", text: "　◈ 陈虎方 切磋 柳青鸢 · 战斗结算" },
      { t: "loot", settlePart: "loot", item: sword },
      { t: "loot", settlePart: "loot", item: ring },
    ];
    const out = html(DuelSettleCard, { entries });
    expect(out.match(/class="item-thumb /g)).toHaveLength(2);
    expect(out).toContain("攻 88");
    expect(out).toContain("身法 +1");
    expect(out).toContain("一行 ⇄ 大卡"); // 点一下原地换成大卡，不在下面展开
  });

  it("天机落账卡：物品回执带缩略图，武学回执不带", () => {
    const item = html(EffectReceiptCard, { receipt: { kind: "grant_item", factId: "F1_1", item: sword }, onAction: () => {} });
    expect(item).toContain("item-thumb");
    expect(item).toContain("佩挂");
    const skill = html(EffectReceiptCard, {
      receipt: { kind: "bestow_skill", factId: "F1_2", skill: { id: "kf1", name: "断崖一剑", type: "招式", quality: "紫" } },
      onAction: () => {},
    });
    expect(skill).not.toContain("item-thumb");
  });

  it("完整大卡：物品卡名号上方有大图，偷师招式卡没有", () => {
    expect(html(LootCard, { entry: { t: "loot", item: sword, source: "duel" } })).toContain("item-thumb--lg");
    const skillCard = html(LootCard, { entry: { t: "loot", skill: { name: "断崖一剑", quality: "紫" }, source: "steal" } });
    expect(skillCard).not.toContain("item-thumb");
  });
});
