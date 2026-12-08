// SMITHY 进阶：18 位名匠对齐（含 11 位美女铁匠）、108 把十二路外功专属兵器、18 项本地改造服务与镇店锻造
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { RESIDENT_NPCS } from "../domain/data/npc/residentNpcs.js";
import { NPC_POOL } from "../domain/data/npc/npcPool.js";
import { CATALOG, CATALOG_INDEX } from "../domain/data/items/catalog.js";
import { QUCUO_SHOPS } from "../domain/data/shops/shopCatalog.js";
import { SMITHY_TRIALS } from "../domain/data/shops/smithyTrials.js";
import { SMITHY_SERVICES } from "../domain/data/shops/smithyServices.js";
import { applySmithyService, forgeSmithyWeapon, forgeWeaponOf } from "../domain/rules/economy/smithyService.js";
import { smithyServiceView } from "../store/smithyServiceView.js";
import pack2 from "../content/item/smithy-2.js";
import { ownedCookware } from "../domain/rules/economy/cooking.js";
import { inboundLetterResult } from "../features/pigeon/inbound.js";
import { restockGear } from "../domain/rules/npc/gearRestock.js";
import { makeNamedItem } from "../domain/data/items/catalog.js";

const ALL = Object.values(RESIDENT_NPCS).flat();
const DESIGN_SMITHS = {
  天都镇: "孟小棠", 鱼定村: "赵青禾", 打箭炉: "炉城铁匠郭三", 锦官城: "沈清锋", 雅江: "江小五", 焚风渡: "沙蝎·艾力克",
  丹霞城: "格桑拉姆", 琼隆古墟: "天铁匠首·贡布", 鱼定土司: "石云衣", 大草甸: "铁掌·塔杰", 喇嘛庙: "铜匠·强巴", 天龙营: "阿依娜",
  广汉: "樊枯", 蜀南唐堡: "唐九巧", 雾隐寨: "蓝银儿", 雪山派: "陆雪凝", 黑风寨: "黑风阿玛", 玉泉寨: "阿木兰",
};
const BEAUTIES = ["孟小棠", "赵青禾", "江小五", "格桑拉姆", "石云衣", "阿依娜", "唐九巧", "蓝银儿", "陆雪凝", "黑风阿玛", "阿木兰"];
const OLD = ["孟老汉", "赵老栓", "水老鬼·周锚", "沙蝎·阿卜杜", "扎西多吉", "巴登匠官", "铁掌洛桑", "老铜匠次仁", "铁砧·哈桑", "唐九机", "阿银婆", "白眉剑匠·陆沉", "黑风老匠·嘎玛", "阿木铁匠"];
const AGE = /\d+\s*岁|[一二三四五六七八九十廿百两]岁|年纪|年方|芳龄|岁数|岁(?!月)|少年|少女|童年|幼年|幼时|年少|年幼|年轻|年迈|老迈|中年|晚年|年长|年过|年龄|少时|及笄|弱冠|而立|不惑|花甲|古稀|耄耋|豆蔻/;
const WEAPONS = Object.values(pack2.item);
const W108 = [...WEAPONS, ...CATALOG.filter((e) => e.artRoute && !pack2.item[e.name])];
const LOW = new Set(["鱼定村", "玉泉寨", "黑风寨", "大草甸"]);

describe("18 位名匠对齐与美女铁匠替换", () => {
  it("十八据点坐镇名匠与设计稿第三章一致，试刀对照表同步", () => {
    for (const [d, name] of Object.entries(DESIGN_SMITHS)) expect(RESIDENT_NPCS[d].some((n) => n.name === name), `${d}/${name}`).toBe(true);
    expect(Object.fromEntries(SMITHY_TRIALS.map((t) => [t.district, t.smith]))).toEqual(DESIGN_SMITHS);
  });
  it("11 位美女铁匠均为女性；旧名匠全部退场；全仓零重名、零年龄词", () => {
    for (const name of BEAUTIES) expect(ALL.find((n) => n.name === name)?.gender, name).toBe("女");
    const names = [...ALL.map((n) => n.name), ...NPC_POOL.map((n) => n.name)];
    for (const old of OLD) expect(names, old).not.toContain(old);
    // 十八名匠在常驻名册与游走池里各只出现一次（不与既有 NPC、游方厨师、名厨撞名）
    for (const name of Object.values(DESIGN_SMITHS)) expect(names.filter((n) => n === name), name).toHaveLength(1);
    for (const name of Object.values(DESIGN_SMITHS)) {
      const n = ALL.find((x) => x.name === name);
      const text = [n.brief, n.personality, n.lifeHistory, n.fullBio, n.likes, n.hobby, n.tradeStyle, n.title].join("");
      expect(text, name).not.toMatch(AGE);
    }
  });
  it("天都镇与黑风寨的旧重名文案已清理", () => {
    expect(readFileSync("src/content/district/天都镇.js", "utf8")).not.toContain("孟老汉");
    expect(readFileSync("src/domain/data/buildings/locations/tiandu.js", "utf8")).not.toContain("孟老汉");
    expect(readFileSync("src/content/district/黑风寨.js", "utf8")).not.toContain("贡布的铁棚");
    expect(readFileSync("src/content/item/smithy-1.js", "utf8")).not.toMatch(/孟老汉|阿卜杜派人|陆沉的信/);
  });
});

describe("108 把十二路外功专属兵器", () => {
  it("108 把全进名录、零重名、每铺白绿蓝紫橙红各一把", () => {
    expect(W108).toHaveLength(108);
    expect(new Set(W108.map((e) => e.name)).size).toBe(108);
    for (const t of SMITHY_TRIALS) {
      const mine = W108.filter((e) => (e.tags || []).includes(t.key));
      expect(mine.map((e) => e.quality).sort(), t.key).toEqual(["橙", "白", "紫", "红", "绿", "蓝"].sort());
    }
  });
  it("十二路外功配额与设计稿一致", () => {
    const count = {};
    for (const e of W108) count[e.artRoute] = (count[e.artRoute] || 0) + 1;
    expect(count).toEqual({ 刀法: 15, 奇门: 15, 枪法: 12, 剑法: 10, 斧法: 10, 暗器投掷: 10, 棍法: 8, 拳法: 6, 掌法: 6, 腿法: 6, 毒术药理: 6, 指爪: 4 });
  });
  it("试刀兵刃各铺一把且只经来信；橙/红只经镇店锻造，不进任何货架与随机池", () => {
    const shelf = new Set(Object.values(QUCUO_SHOPS).flatMap((s) => s.items.map((it) => it.name)));
    for (const t of SMITHY_TRIALS) {
      expect(CATALOG_INDEX[t.item].tags, t.item).toContain("试刀");
      expect(shelf.has(t.item)).toBe(false);
    }
    for (const e of W108.filter((x) => x.quality === "橙" || x.quality === "红")) {
      expect(e.forgeOnly, e.name).toBe(e.quality);
      expect(e.noRandomDrop, e.name).toBe(true);
      expect(shelf.has(e.name), e.name).toBe(false);
    }
  });
  it("货架梯度：新手村与山寨最高蓝品，其余铺最高紫品", () => {
    for (const t of SMITHY_TRIALS) {
      for (const it of QUCUO_SHOPS[t.key].items.filter((x) => x.category !== "misc")) {
        expect(LOW.has(t.district) ? ["白", "绿", "蓝"] : ["白", "绿", "蓝", "紫"], `${t.key}/${it.name}`).toContain(it.quality);
      }
    }
  });
});

describe("18 项本地改造服务与镇店锻造", () => {
  const at = (district, inner, over = {}) => ({
    time: 24 * 3, room: { name: district }, innerRoomName: inner,
    char: { money: 1000 }, inv: [], varTree: { 角色: {}, 世界: {} }, ...over,
  });
  const apply = (s, r) => ({ ...s, inv: r.changes.inv(s.inv), char: r.changes.char(s.char), varTree: r.changes.varTree ? r.changes.varTree(s.varTree) : s.varTree });
  const sword = { id: "w1", name: "寒铁长剑", category: "weapon", quality: "紫", atk: 40 };

  it("十八家铺子各有一项本地改造", () => {
    expect(Object.keys(SMITHY_SERVICES).sort()).toEqual(SMITHY_TRIALS.map((t) => t.key).sort());
  });

  it("寒泉二次淬剑：扣钱扣锻材、攻击上涨、记一铺一次；第二次拒绝；不在铺里拒绝", () => {
    const s0 = at("雪山派", "寒泉淬剑庐", { inv: [sword, { id: "m1", name: "寒泉淬冰晶" }] });
    const r = applySmithyService(s0, { itemId: "w1" });
    expect(r.ok).toBe(true);
    const s1 = apply(s0, r);
    const after = s1.inv.find((it) => it.id === "w1");
    expect(after.atk).toBe(Math.round(40 * 1.12));
    expect(after.smithyMods).toEqual(["寒泉淬剑庐"]);
    expect(s1.char.money).toBe(880);
    expect(s1.inv.some((it) => it.name === "寒泉淬冰晶")).toBe(false);
    expect(applySmithyService({ ...s1, inv: [...s1.inv, { id: "m2", name: "寒泉淬冰晶" }] }, { itemId: "w1" }).ok).toBe(false);
    expect(applySmithyService({ ...s0, innerRoomName: "山门" }, { itemId: "w1" }).ok).toBe(false);
  });

  it("缺钱、缺锻材、好感不足、铭名不合规都拒绝且不动账", () => {
    expect(applySmithyService(at("雪山派", "寒泉淬剑庐", { inv: [sword] }), { itemId: "w1" }).changes).toBeUndefined();
    expect(applySmithyService(at("雪山派", "寒泉淬剑庐", { char: { money: 5 }, inv: [sword, { id: "m", name: "寒泉淬冰晶" }] }), { itemId: "w1" }).changes).toBeUndefined();
    const tianInv = [sword, { id: "a", name: "天铁陨屑" }, { id: "b", name: "古象雄矿渣" }];
    expect(applySmithyService(at("琼隆古墟", "天铁矿炉坊", { inv: tianInv }), { itemId: "w1" }).ok).toBe(false);
    const fav = { 角色: { "天铁匠首·贡布": { 好感度: 60 } }, 世界: {} };
    expect(applySmithyService(at("琼隆古墟", "天铁矿炉坊", { inv: tianInv, varTree: fav }), { itemId: "w1" }).ok).toBe(true);
    expect(applySmithyService(at("锦官城", "铸剑坊", { inv: [sword] }), { itemId: "w1", engraveName: "x" }).ok).toBe(false);
    const named = applySmithyService(at("锦官城", "铸剑坊", { inv: [sword] }), { itemId: "w1", engraveName: "寒江雪" });
    expect(named.changes.inv([sword])[0]).toMatchObject({ name: "寒铁长剑", engraveName: "寒江雪" }); // 名字是身份，刻铭另记
  });

  it("镇店锻造：橙要好感 60、红要好感 80；锻成入包、扣钱扣锻材、每铺每档终身一把", () => {
    const mats = (n) => Array.from({ length: n }, (_, i) => [{ id: `x${i}`, name: "雪线寒铁" }, { id: `y${i}`, name: "寒泉淬冰晶" }]).flat();
    const tree = (fav) => ({ 角色: { 陆雪凝: { 好感度: fav } }, 世界: {} });
    expect(forgeSmithyWeapon(at("雪山派", "寒泉淬剑庐", { inv: mats(2), varTree: tree(50) }), { tier: "橙" }).ok).toBe(false);
    const s0 = at("雪山派", "寒泉淬剑庐", { inv: mats(2), varTree: tree(65) });
    const r = forgeSmithyWeapon(s0, { tier: "橙" });
    expect(r.ok).toBe(true);
    const s1 = apply(s0, r);
    const orange = forgeWeaponOf("寒泉淬剑庐", "橙");
    expect(s1.inv.filter((it) => it.name === orange)).toHaveLength(1);
    expect(s1.inv.filter((it) => it.name === orange)[0].atk).toBeGreaterThan(0);
    expect(s1.char.money).toBe(700);
    expect(forgeSmithyWeapon({ ...s1, inv: [...s1.inv, ...mats(2)] }, { tier: "橙" }).ok).toBe(false);
    expect(forgeSmithyWeapon({ ...s1, inv: mats(2), varTree: { ...s1.varTree, 角色: { 陆雪凝: { 好感度: 70 } } } }, { tier: "红" }).ok).toBe(false);
    const red = forgeSmithyWeapon({ ...s1, char: { money: 900 }, inv: mats(2), varTree: { ...s1.varTree, 角色: { 陆雪凝: { 好感度: 85 } } } }, { tier: "红" });
    expect(red.ok).toBe(true);
  });

  it("界面视图：可改装备清单、镇店锻造两档与完成态", () => {
    const v = smithyServiceView({ inv: [sword, { id: "z", name: "金疮药", category: "misc" }], varTree: { 世界: { 铁匠账: { forged: { 寒泉淬剑庐: { 橙: 3 } } } } } }, "寒泉淬剑庐");
    expect(v.smith).toBe("陆雪凝");
    expect(v.service.items.map((it) => it.id)).toEqual(["w1"]);
    expect(v.forge.map((f) => [f.tier, f.done])).toEqual([["橙", true], ["红", false]]);
  });

  it("面板零内联样式、样式零硬编码颜色", () => {
    expect(readFileSync("src/ui/screens/buildings/SmithyServicesPanel.jsx", "utf8")).not.toMatch(/style=\{\{/);
    expect(readFileSync("src/ui/screens/buildings/smithyServices.css", "utf8")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});

describe("Review 回归（#964）", () => {
  const at = (district, inner, over = {}) => ({
    time: 24 * 3, room: { name: district }, innerRoomName: inner,
    char: { money: 1000 }, inv: [], varTree: { 角色: {}, 世界: {} }, ...over,
  });

  it("刻铭不改物品名：兼作炊具的金银错鼎刻铭后灶台仍认得这口锅", () => {
    const ding = { ...makeNamedItem("琼隆古墟金银错鼎"), id: "ding" };
    expect(ding.category).toBe("weapon");
    const r = applySmithyService(at("锦官城", "铸剑坊", { inv: [ding] }), { itemId: "ding", engraveName: "镇山铜鼎" });
    expect(r.ok).toBe(true);
    const inv = r.changes.inv([ding]);
    expect(inv[0]).toMatchObject({ name: "琼隆古墟金银错鼎", engraveName: "镇山铜鼎" });
    expect(inv[0].desc).toContain("刻铭「镇山铜鼎」");
    expect(ownedCookware(inv).map((c) => c.name)).toContain("琼隆古墟金银错鼎");
  });

  it("消印真正去掉门派标签与原主印记、其余标签保留；没有可消印记的装备拒绝", () => {
    const blade = { ...makeNamedItem("血槽铁刀"), id: "b", fromNpc: "血刀部某人" };
    const acid = { id: "acid", name: "黑市消印酸" };
    const r = applySmithyService(at("焚风渡", "热风黑炉坊", { inv: [blade, acid] }), { itemId: "b" });
    expect(r.ok).toBe(true);
    const after = r.changes.inv([blade, acid]).find((it) => it.id === "b");
    expect(after.tags).toEqual(["武器"]);
    expect(after.fromNpc).toBeUndefined();
    expect(after.name).toBe("血槽铁刀");
    const plain = { id: "p", name: "寒铁长剑", category: "weapon", quality: "紫", atk: 40, tags: ["铁匠铺"] };
    expect(applySmithyService(at("焚风渡", "热风黑炉坊", { inv: [plain, acid] }), { itemId: "p" }).ok).toBe(false);
  });

  it("在途旧试刀信（兵刃已退役、终身记号已记）送达时换成接替的新试刀兵刃，不空着落地", () => {
    const letter = { id: "L-old", npcName: "沈清锋", arriveTime: 100, sentAt: 96, smithyTrial: { key: "青莲铸剑坊", item: "青莲试水软剑" } };
    const state = { time: 100, char: { name: "你" }, inv: [], varTree: { 角色: { 沈清锋: { 好感度: 60 } }, 世界: { 来信待发: [letter], 来信箱: [], 信件记忆: { "smithy_trial:青莲铸剑坊": 4 } } } };
    const r = inboundLetterResult(state, letter, "", () => 0.5);
    const tree = r.changes.varTree(state.varTree);
    const entry = tree.角色.沈清锋.飞鸽.at(-1);
    expect(entry.giftItem).toMatchObject({ name: "青莲试剑青锋", id: "trial_青莲铸剑坊" });
    expect(entry.giftClaimed).toBe(false);
    expect(entry.content).toContain("青莲试剑青锋");
  });

  it("NPC 补装备不会补出试刀兵刃、镇店橙红或其他不进随机池的兵器", () => {
    const restock = Array.from({ length: 60 }, (_, i) => ({ lostKey: `k${i}`, category: "weapon", quality: ["紫", "橙", "红", "蓝"][i % 4], dueDay: 0 }));
    const npcState = Object.fromEntries(Array.from({ length: 8 }, (_, j) => [`npc${j}`, { name: `某人${j}`, restock }]));
    const out = restockGear({ time: 24 * 5, room: { name: "锦官城", npcs: [] }, npcState });
    const picked = Object.values(out.npcState).flatMap((r) => r.trade?.bought || []);
    expect(picked.length).toBeGreaterThan(100);
    for (const it of picked) {
      const e = CATALOG_INDEX[it.name];
      expect(!!(e.noRandomDrop || e.forgeOnly || (e.tags || []).includes("试刀")), it.name).toBe(false);
    }
  });
});
