// COOK-4 行为级回归：四档边界/100 上限/撞名/包浆串味/投毒察觉/知音对照/赋魂数值不变量
import { describe, expect, it } from "vitest";
import {
  EVIL_TROPES, PATINA_STREAK_NEED, PRIVATE_RECIPE_CAP, TREASURE_TEMPLATES,
  addPrivateRecipe, applyTreasureSoul, canRegisterPrivateRecipe, darkDishPayload,
  darkGiftOutcome, dedupeTreasureName, judgeFreestyleCook, judgePoisonAttempt,
  matchPrivateRecipe, patinaEffectOf, previewTier, recipeFingerprint, recordPatinaCook,
  darkGiftHook, isDarkGiftItem, rollTreasure, scrubPatina,
} from "./cookAlchemy.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";

const rngSeq = (seq) => { let i = 0; return () => seq[i++ % seq.length]; };
const strongSpecial = { 体魄: 8, 身法: 8, 根骨: 8, 悟性: 8 };
const meat = (extra = {}) => ({ name: "牦牛腱子肉", tags: ["食材", "肉"], bornDay: 0, ...extra });

describe("奇珍母版", () => {
  it("12 套母版齐备且分区/味觉/保鲜锁定", () => {
    expect(TREASURE_TEMPLATES).toHaveLength(12);
    for (const t of TREASURE_TEMPLATES) {
      expect(t.zone).toBeTruthy();
      expect(t.tasteTags.length).toBeGreaterThan(0);
    }
  });
  it("rollTreasure 模板名直存背包、tags 带分区标签可入食材袋、确定性可复现", async () => {
    const { pouchZoneOf } = await import("./pouch.js");
    const a = rollTreasure("ice_fish", rngSeq([0.5, 0.5]));
    const b = rollTreasure("ice_fish", rngSeq([0.5, 0.5]));
    expect(a).toEqual(b); // 同种子同结果
    expect(a.name).toContain("冰湖珍鱼");
    expect(pouchZoneOf(a)).toBe("鱼");
    expect(a.appraisedValue).toBeGreaterThan(0);
  });
  it("applyTreasureSoul 只换名与来历文字，数值逐项不动；无名零状态变化", () => {
    const t = rollTreasure("wild_beast", rngSeq([0.9, 0.9]));
    const souled = applyTreasureSoul(t, { name: "雪纹里脊", origin: "熊山北壁", taste: "回甘", heat: "文火" });
    expect(souled.name).toBe("雪纹里脊");
    for (const k of ["quality", "stars", "appraisedValue", "treasureId", "shelfDays"]) expect(souled[k]).toBe(t[k]);
    // 超 8 字拒名：原物原样
    expect(applyTreasureSoul(t, { name: "一二三四五六七八九" })).toBe(t);
    expect(applyTreasureSoul(t, {})).toBe(t);
  });
  it("撞名守卫：撞名录加产地前缀，再撞加星数尾注", () => {
    const catalogName = Object.keys(CATALOG_INDEX)[0];
    expect(dedupeTreasureName(catalogName, { district: "熊山" })).toBe(`熊山${catalogName}`);
    expect(dedupeTreasureName(catalogName, { district: "熊山", stars: 3, extraNames: [`熊山${catalogName}`] })).toBe(`熊山${catalogName}·3星`);
    expect(dedupeTreasureName("没撞的名")).toBe("没撞的名");
  });
});

describe("四档自由造菜裁判", () => {
  const base = { special: strongSpecial, ledger: { techUses: { 炖: 20 } }, techniqueId: "炖", day: 0 };
  it("名菜成谱：命中菜谱即成谱", () => {
    const r = judgeFreestyleCook({ ...base, items: [meat()], recipe: { name: "回锅肉" } });
    expect(r.tier).toBe("名菜成谱");
  });
  it("即兴佳肴：高手好料 ≥65", () => {
    const r = judgeFreestyleCook({ ...base, items: [meat(), meat({ name: "雪山雪鸡肉", tags: ["食材", "肉"] })] });
    expect(["即兴佳肴", "名菜成谱"]).toContain(r.tier);
    expect(r.score.total).toBeGreaterThanOrEqual(65);
  });
  it("黑暗料理：馊料过半", () => {
    const spoiled = meat({ name: "臭鱼", tags: ["食材", "鱼"], bornDay: 0, shelfDays: 1 });
    const r = judgeFreestyleCook({ ...base, items: [spoiled], day: 99 });
    expect(r.tier).toBe("黑暗料理");
    expect(r.reasons).toContain("馊料过半");
  });
  it("黑暗料理：毒压不住；压得住则不入黑暗", () => {
    const venom = { name: "剧毒怪料★3", tags: ["食材", "奇珍", "麻痹", "苦腥"], toxic: 60, bornDay: 0 };
    const weak = judgeFreestyleCook({ special: { 根骨: 0, 悟性: 0 }, ledger: null, techniqueId: "炖", items: [venom], day: 0 });
    expect(weak.tier).toBe("黑暗料理");
    expect(weak.reasons).toContain("毒压不住");
    const strong = judgeFreestyleCook({ ...base, items: [venom], day: 0 });
    expect(strong.reasons).not.toContain("毒压不住");
  });
  it("奇味邪道：以毒攻毒词条命中需毒料+压得住+分够", () => {
    const venom = { name: "剧毒怪料★3", tags: ["食材", "奇珍", "麻痹", "苦腥"], toxic: 30, bornDay: 0 };
    const r = judgeFreestyleCook({ ...base, items: [venom], day: 0 });
    if (r.score.total >= 50) {
      expect(r.tier).toBe("奇味邪道");
      expect(r.tropes).toContain("poison_counter");
    }
  });
  it("邪道 5 词条全映射现有状态槽零新字段", async () => {
    const { TROPE_EFFECTS } = await import("./cookAlchemy.js");
    const slots = ["气乱", "麻穴", "淬毒", "昏厥点"];
    for (const tr of EVIL_TROPES) expect(slots).toContain(TROPE_EFFECTS[tr.id].status);
  });
  it("previewTier 与正式判定同口径", () => {
    const args = { ...base, items: [meat()], recipe: { name: "x" } };
    expect(previewTier(args)).toBe(judgeFreestyleCook(args).tier);
  });
});

describe("锅气包浆", () => {
  const cook = (ledger, over = {}) => recordPatinaCook(ledger, { cookwareName: "熊山陶炖罐", techniqueId: "炖", score: 85, ...over });
  it("同锅同系 80+ 连 5 道养出包浆", () => {
    let l = null;
    for (let i = 0; i < PATINA_STREAK_NEED; i += 1) l = cook(l);
    const eff = patinaEffectOf(l, "熊山陶炖罐");
    expect(eff).toBeTruthy();
    expect(eff.synergyBonus).toBe(6); // 陶炖罐十年老汤特化
  });
  it("毒/黑暗料理串味暂停，刷锅或 3 道正经菜养回", () => {
    let l = null;
    for (let i = 0; i < PATINA_STREAK_NEED; i += 1) l = cook(l);
    l = cook(l, { toxic: true, score: 10 });
    expect(patinaEffectOf(l, "熊山陶炖罐")).toBeNull(); // 串味暂停
    for (let i = 0; i < 3; i += 1) l = cook(l);
    expect(patinaEffectOf(l, "熊山陶炖罐")).toBeTruthy(); // 3 道正经菜养回
    // 刷锅立清串味但降一级
    let l2 = null;
    for (let i = 0; i < PATINA_STREAK_NEED; i += 1) l2 = cook(l2);
    l2 = cook(l2, { dark: true });
    l2 = scrubPatina(l2, "熊山陶炖罐");
    expect(l2.patina["熊山陶炖罐"].fouled).toBe(false);
  });
  it("串系断连击不串味", () => {
    let l = cook(null);
    l = cook(l, { techniqueId: "爆", flavorId: null });
    expect(l.patina["熊山陶炖罐"].streak).toBe(0);
    expect(l.patina["熊山陶炖罐"].fouled).toBe(false);
  });
  it("Review 锁：同技法家族不断连——蒸转焯（同水系）streak 照积", async () => {
    const { techniqueFamilyOf } = await import("./cookAlchemy.js");
    expect(techniqueFamilyOf("焯")).toBe(techniqueFamilyOf("蒸"));
    expect(techniqueFamilyOf("炖")).toBe(techniqueFamilyOf("蒸")); // 水系双根同宗（Review 三轮锁）
    expect(techniqueFamilyOf("爆")).not.toBe(techniqueFamilyOf("蒸"));
    expect(techniqueFamilyOf("爆")).toBe(techniqueFamilyOf("炒")); // 油系
    expect(techniqueFamilyOf("烙")).toBe(techniqueFamilyOf("烤")); // 火系
    // 蒸转炖 80+ 不断连（端到端）
    let w = recordPatinaCook(null, { cookwareName: "y", techniqueId: "蒸", score: 85 });
    w = recordPatinaCook(w, { cookwareName: "y", techniqueId: "炖", score: 85 });
    expect(w.patina.y.streak).toBe(2);
    let l = recordPatinaCook(null, { cookwareName: "x", techniqueId: "蒸", score: 85 });
    l = recordPatinaCook(l, { cookwareName: "x", techniqueId: "焯", score: 85 });
    expect(l.patina.x.streak).toBe(2);
  });
  it("Review 锁：同系低分断连——80 以下的菜不串味但连击清零", () => {
    let l = recordPatinaCook(null, { cookwareName: "x", techniqueId: "炖", score: 85 });
    l = recordPatinaCook(l, { cookwareName: "x", techniqueId: "炖", score: 85 });
    expect(l.patina.x.streak).toBe(2);
    l = recordPatinaCook(l, { cookwareName: "x", techniqueId: "炖", score: 70 });
    expect(l.patina.x.streak).toBe(0);
    expect(l.patina.x.fouled).toBe(false); // 低分不串味，只是断了连
  });
  it("金银错鼎满包浆鼎鸣钩确定性", () => {
    let l = null;
    for (let i = 0; i < 15; i += 1) l = recordPatinaCook(l, { cookwareName: "琼隆古墟金银错鼎", techniqueId: "炖", score: 90 });
    const hit = patinaEffectOf(l, "琼隆古墟金银错鼎", () => 0.1);
    expect(hit?.dingResonance).toBe(true);
    const miss = patinaEffectOf(l, "琼隆古墟金银错鼎", () => 0.9);
    expect(miss?.dingResonance).toBeUndefined();
  });
});

describe("私房菜立谱", () => {
  const items = [{ name: "荒野兽肉★2", treasureId: "wild_beast" }];
  it("80+ 即兴/邪道可立，低分不可立", () => {
    expect(canRegisterPrivateRecipe({ tier: "即兴佳肴", score: { total: 85 } })).toBe(true);
    expect(canRegisterPrivateRecipe({ tier: "奇味邪道", score: { total: 80 } })).toBe(true);
    expect(canRegisterPrivateRecipe({ tier: "即兴佳肴", score: { total: 79 } })).toBe(false);
    expect(canRegisterPrivateRecipe({ tier: "黑暗料理", score: { total: 95 } })).toBe(false);
  });
  it("100 道上限、指纹<200B、复刻回名菜成谱档", () => {
    let l = null;
    for (let i = 0; i < PRIVATE_RECIPE_CAP + 5; i += 1) {
      const r = addPrivateRecipe(l, { name: `菜${i}`, items: [{ ...items[0], treasureId: `t${i}` }], techniqueId: "炖", score: 85 });
      l = r.ledger;
    }
    expect(l.privateRecipes).toHaveLength(PRIVATE_RECIPE_CAP);
    expect(l.privateRecipes.every((r) => r.fingerprint.length < 200)).toBe(true);
    const hit = matchPrivateRecipe(l, { items: [{ treasureId: "t3" }], techniqueId: "炖" });
    expect(hit?.name).toBe("菜3");
    // 复刻命中升档：走裁判 recipe 通道
    const verdict = judgeFreestyleCook({ special: strongSpecial, ledger: { techUses: {} }, techniqueId: "炖", items: [meat()], recipe: hit, day: 0 });
    expect(verdict.tier).toBe("名菜成谱");
  });
  it("重谱/撞名/超长按拒", () => {
    const one = addPrivateRecipe(null, { name: "独一份", items, techniqueId: "炖", score: 85 });
    expect(one.added).toBe(true);
    expect(addPrivateRecipe(one.ledger, { name: "别名", items, techniqueId: "炖", score: 85 }).reason).toBe("同谱已在");
    expect(addPrivateRecipe(one.ledger, { name: "独一份", items: [{ treasureId: "zz" }], techniqueId: "爆", score: 85 }).reason).toBe("菜名撞谱");
  });
});

describe("黑暗料理实战", () => {
  it("毒效走现有状态槽：高毒高恶心必出四槽内命中", () => {
    const p = darkDishPayload({ toxicLoad: 90, nausea: 80, rng: () => 0.01 });
    expect(p.hits.length).toBeGreaterThan(0);
    for (const h of p.hits) expect(["气乱", "麻穴", "淬毒", "昏厥点"]).toContain(h.status);
  });
  it("低毒无恶心可食零命中", () => {
    const p = darkDishPayload({ toxicLoad: 0, nausea: 0, rng: () => 0 });
    expect(p.hits).toHaveLength(0);
    expect(p.edible).toBe(true);
  });
  it("投毒察觉：智谋高压低智，被识破且够格接生死战通道、不够格只结仇、未识破毒效照落", () => {
    const clever = judgePoisonAttempt({ actorWits: 30, targetRoot: 1, targetDodge: 1, targetCapable: true, rng: () => 0.99 });
    expect(clever.detected).toBe(false); // 智者下手难察觉
    const caught = judgePoisonAttempt({ actorWits: 0, targetRoot: 10, targetDodge: 10, targetCapable: true, rng: () => 0.01 });
    expect(caught.detected).toBe(true);
    expect(caught.lethalEligible).toBe(true); // 够格 → lethal.js 通道（调用方接线）
    const weak = judgePoisonAttempt({ actorWits: 0, targetRoot: 10, targetDodge: 10, targetCapable: false, rng: () => 0.01 });
    expect(weak.grudgeOnly).toBe(true); // 不够格 → anger.js 结仇
  });
  it("怪人知音 +15~25 vs 常人 -10，读不到字段默认常人", () => {
    const lover = darkGiftOutcome({ name: "怪丐", culinary: { weirdoDarkLover: true } }, { rng: () => 0 });
    expect(lover.affectionDelta).toBeGreaterThanOrEqual(15);
    const lover2 = darkGiftOutcome({ name: "怪丐", culinary: { weirdoDarkLover: true } }, { rng: () => 0.99 });
    expect(lover2.affectionDelta).toBeLessThanOrEqual(25);
    expect(darkGiftOutcome({ name: "常人甲" }, {}).affectionDelta).toBe(-10);
    expect(darkGiftOutcome(null, {}).affectionDelta).toBe(-10);
  });
});

describe("不变量", () => {
  it("全纯函数不改入参（旧档不炸）", () => {
    const ledger = { techUses: { 炖: 3 }, patina: { x: { streak: 1, level: 0 } } };
    const frozen = JSON.parse(JSON.stringify(ledger));
    recordPatinaCook(ledger, { cookwareName: "x", techniqueId: "炖", score: 85 });
    addPrivateRecipe(ledger, { name: "n", items: [{ treasureId: "wild_beast" }], techniqueId: "炖", score: 85 });
    expect(ledger).toEqual(frozen);
    // 空 ledger/undefined 不炸
    expect(() => recordPatinaCook(null, { cookwareName: "x", techniqueId: "炖", score: 85 })).not.toThrow();
    expect(() => matchPrivateRecipe(undefined, {})).not.toThrow();
    expect(() => judgeFreestyleCook({})).not.toThrow();
  });
});

describe("赠礼挂点 darkGiftHook", () => {
  const state = { char: { special: { 悟性: 10 } }, inv: [], varTree: {} };
  const venom = { name: "剧毒怪料★3", tags: ["食材", "奇珍", "苦腥"], toxic: 60, treasureId: "venom_oddity" };
  it("非黑暗物放行 null", () => {
    expect(darkGiftHook({ state, npc: { name: "甲" }, item: { name: "青稞饼" }, nextInv: [], rng: () => 0.5 })).toBeNull();
    expect(isDarkGiftItem({ name: "青稞饼", tags: ["食品", "主食"] })).toBe(false);
    expect(isDarkGiftItem(venom)).toBe(true);
  });
  it("怪人知音照单全收好感 +15~25（ FeatureResult 接管）", async () => {
    const npc = { name: "怪丐", culinary: { weirdoDarkLover: true } };
    const out = darkGiftHook({ state, npc, item: venom, nextInv: [], rng: () => 0.5 });
    expect(out).toBeTruthy();
    const vt = out.changes.varTree({});
    const base = (await import("../../rules/npc/npcAwareness.js")).markNpcAsKnown({}, "怪丐").角色["怪丐"].好感度 ?? 0;
    const delta = vt.角色["怪丐"].好感度 - base;
    expect(delta).toBeGreaterThanOrEqual(15);
    expect(delta).toBeLessThanOrEqual(25);
  });
  it("常人被识破立生气账结仇，够格记 poisonLethalEligible（生死战通道凭据）", () => {
    const npc = { name: "好手", levelCap: 4, hostile: true, special: { 根骨: 30, 身法: 30 } };
    const out = darkGiftHook({ state, npc, item: venom, nextInv: [], rng: () => 0 });
    const vt = out.changes.varTree({});
    expect(vt.角色["好手"].生气状态.active).toBe(true);
    expect(vt.角色["好手"].生气状态.attempts[0].kind).toBe("poison");
    expect(vt.角色["好手"].poisonLethalEligible).toBe(true);
    expect(out.logs[0].text).toContain("识破");
  });
  it("常人未识破吃下中毒：好感 -10、所中毒害落现有状态槽口径", () => {
    const npc = { name: "常人乙", levelCap: 1, special: { 根骨: 0, 身法: 0 } };
    const out = darkGiftHook({ state, npc, item: venom, nextInv: [], rng: () => 0.99 });
    const vt = out.changes.varTree({});
    expect(vt.角色["常人乙"].好感度).toBe(0); // 初见底分 10 + 常人 -10 = 0，delta 恰为 -10
    const bad = vt.角色["常人乙"].所中毒害 || [];
    for (const st of bad) expect(["气乱", "麻穴", "淬毒", "昏厥点"]).toContain(st);
    expect(vt.角色["常人乙"].生气状态).toBeUndefined();
  });
});

describe("Review 三条回归锁", () => {
  it("F1 cookLedgerOf 携带 patina/privateRecipes——跨菜包浆积累、私谱可复刻", async () => {
    const { cookLedgerOf } = await import("./cookArt.js");
    const state = { varTree: { 世界: { 灶艺: { patina: { x: { streak: 3, level: 1 } }, privateRecipes: [{ name: "n", fingerprint: "f" }] } } } };
    const ledger = cookLedgerOf(state);
    expect(ledger.patina.x.streak).toBe(3);
    expect(ledger.privateRecipes).toHaveLength(1);
    // 旧档无字段兜底不炸
    expect(cookLedgerOf({ varTree: { 世界: {} } }).patina).toEqual({});
  });
  it("F3 馊料菜谱照串味——verdict 恒算，成谱不免 foul", async () => {
    // 行为级：烂料做「菜谱菜」verdict 仍判黑暗，venue 凭 verdict.tier 串味
    const spoiled = { name: "臭肉", tags: ["食材", "肉"], bornDay: 0, shelfDays: 1 };
    const v = judgeFreestyleCook({ special: { 根骨: 5, 悟性: 5 }, ledger: null, techniqueId: "炖", items: [spoiled], recipe: { name: "谱上菜" }, day: 99 });
    expect(v.tier).toBe("黑暗料理");
    expect(v.reasons.length).toBeGreaterThan(0);
  });
  it("F2 无名兜底名带谱位序号不撞谱", async () => {
    const { addPrivateRecipe } = await import("./cookAlchemy.js");
    let l = null;
    const r1 = addPrivateRecipe(l, { name: "无名炖第1味", items: [{ treasureId: "a" }], techniqueId: "炖", score: 85 });
    const r2 = addPrivateRecipe(r1.ledger, { name: "无名炖第2味", items: [{ treasureId: "b" }], techniqueId: "炖", score: 85 });
    expect(r1.added && r2.added).toBe(true);
    expect(r2.ledger.privateRecipes).toHaveLength(2);
  });
});

describe("synergyBonus 落账（FEAST-6 Review 0002 回归锁）", () => {
  it("包浆/奇书加成进 parts.synergy 与 total——不存加分总分+未加分五维的假账", () => {
    const base = {
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      ledger: { techUses: {}, arts: null },
      techniqueId: "炒",
      cookware: { quality: "普通" },
      items: [{ name: "鸡肉", tags: [] }],
      day: 1,
    };
    const plain = judgeFreestyleCook(base);
    const boosted = judgeFreestyleCook({ ...base, synergyBonus: 10 });
    expect(boosted.score.parts.synergy).toBe(Math.min(100, plain.score.parts.synergy + 10));
    expect(boosted.score.total).toBeGreaterThanOrEqual(plain.score.total);
    // 缺省 0 与旧调用逐分一致
    expect(judgeFreestyleCook(base).score).toEqual(plain.score);
  });
});
