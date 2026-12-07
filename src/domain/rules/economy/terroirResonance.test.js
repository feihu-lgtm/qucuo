// COOK-8B 地方风物共鸣回归锁：三件齐/缺一不触发、+5 只对该地食材、永久幂等、初见好感、
// 世界规则 {changes:{varTree}} 形状、曾得账吃掉卖掉计数不降、spec 全为名录真实条目。
import { describe, expect, it } from "vitest";
import {
  INGREDIENT_ORIGIN, TERROIR_RESONANCE, TERROIR_SYNERGY_BONUS, TERROIR_FIRST_MEET_BONUS,
  npcHomeDistrictOf, readTerroirLedger, resonanceProgress, terroirFirstMeetBonus, terroirResonanceRule, terroirSynergyBonus,
} from "./terroirResonance.js";
import { COOKWARE } from "./cooking.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { markNpcAsKnown, INITIAL_FAVORABILITY } from "../npc/npcAwareness.js";
import { dayOfTime } from "./pouch.js";
import { COOKWARE as CW, cookwareFoundFlag as cwFlag } from "./cooking.js";
const potFlag = (name) => cwFlag(CW.find((c) => c.name === name).id);

const mk = (patch = {}) => ({ time: 24 * 5 + 3, inv: [], flags: [], varTree: { 世界: { 灶艺: {} } }, ...patch });
const applyVt = (state, res) => ({ ...state, varTree: res.changes.varTree(state.varTree) });

describe("spec 与产地表的真实性锁", () => {
  it("spec 锅具全在 COOKWARE 18 口内、食材全在名录内", () => {
    const potNames = new Set(COOKWARE.map((c) => c.name));
    for (const spec of TERROIR_RESONANCE) {
      expect(potNames.has(spec.cookware), spec.cookware).toBe(true);
      for (const ing of spec.ingredients) expect(!!CATALOG_INDEX[ing], ing).toBe(true);
    }
  });
  it("INGREDIENT_ORIGIN 键全为名录真实条目、值为据点真名", () => {
    for (const [name, district] of Object.entries(INGREDIENT_ORIGIN)) {
      expect(!!CATALOG_INDEX[name], name).toBe(true);
      expect(typeof district).toBe("string");
    }
  });
});

describe("共鸣判定：三件齐/缺一不触发", () => {
  const spec = TERROIR_RESONANCE.find((r) => r.district === "雅江");
  it("三件齐 complete，缺一不触发", () => {
    const full = mk({ inv: [{ name: "竹编蒸笼（三层）" }, { name: "雅江嫩豆腐" }, { name: "雅江菜籽油" }] });
    expect(resonanceProgress(full, spec).complete).toBe(true);
    const missingOne = mk({ inv: [{ name: "竹编蒸笼（三层）" }, { name: "雅江嫩豆腐" }] });
    const prog = resonanceProgress(missingOne, spec);
    expect(prog.complete).toBe(false);
    expect(prog.missing).toEqual(["雅江菜籽油"]);
  });
  it("曾得口径：吃掉后（已见账有、背包无）仍算齐", () => {
    const state = mk({
      inv: [],
      varTree: { 世界: { 灶艺: { 风物录已见: ["竹编蒸笼（三层）", "雅江嫩豆腐", "雅江菜籽油"] } } },
    });
    expect(resonanceProgress(state, spec).complete).toBe(true);
  });
  it("锅具另认 cookware_found_ 旗", () => {
    const state = mk({
      inv: [{ name: "雅江嫩豆腐" }, { name: "雅江菜籽油" }],
      flags: [potFlag("竹编蒸笼（三层）")],
    });
    expect(resonanceProgress(state, spec).complete).toBe(true);
  });
});

describe("配合度 +5：只对该地食材", () => {
  const vt = { 世界: { 灶艺: { 风物共鸣: ["雅江"] } } };
  it("雅江食材每样 +5，两样 +10；非雅江料零加成", () => {
    expect(terroirSynergyBonus(vt, [{ name: "雅江嫩豆腐" }])).toBe(TERROIR_SYNERGY_BONUS);
    expect(terroirSynergyBonus(vt, [{ name: "雅江嫩豆腐" }, { name: "雅江菜籽油" }])).toBe(TERROIR_SYNERGY_BONUS * 2);
    expect(terroirSynergyBonus(vt, [{ name: "鱼定村青稞" }])).toBe(0);
    expect(terroirSynergyBonus(vt, [{ name: "牛奶" }])).toBe(0); // 牛奶产地鱼定村未共鸣
  });
  it("无共鸣/空账零加成；字符串料同口径", () => {
    expect(terroirSynergyBonus({ 世界: { 灶艺: {} } }, [{ name: "雅江嫩豆腐" }])).toBe(0);
    expect(terroirSynergyBonus(vt, ["雅江嫩豆腐"])).toBe(TERROIR_SYNERGY_BONUS);
    expect(terroirSynergyBonus({}, [])).toBe(0);
  });
});

describe("初见好感：共鸣地 +5，无共鸣逐字节一致", () => {
  it("无共鸣时与现状逐字节一致（INITIAL_FAVORABILITY 原值）", () => {
    const vt = { 世界: { 灶艺: {} }, 角色: {} };
    const out = markNpcAsKnown(vt, "老孙");
    expect(out.角色.老孙.好感度).toBe(INITIAL_FAVORABILITY);
  });
  it("产地已共鸣：初见额外 +5", () => {
    const home = npcHomeDistrictOf("老孙");
    expect(home).toBeTruthy();
    const vt = { 世界: { 灶艺: { 风物共鸣: [home] } }, 角色: {} };
    const out = markNpcAsKnown(vt, "老孙");
    expect(out.角色.老孙.好感度).toBe(INITIAL_FAVORABILITY + TERROIR_FIRST_MEET_BONUS);
  });
  it("已认识/已有好感不重复加算", () => {
    const home = npcHomeDistrictOf("老孙");
    const vt = { 世界: { 灶艺: { 风物共鸣: [home] }, 已认识人物: ["老孙"] }, 角色: { 老孙: { 好感度: 33 } } };
    const out = markNpcAsKnown(vt, "老孙");
    expect(out.角色.老孙.好感度).toBe(33);
  });
  it("对话先行写入好感的初见也加算（commitRound 先暖场后标认识，Review 0002）", () => {
    const home = npcHomeDistrictOf("老孙");
    // 好感已被对话暖场写入、但尚未标记认识——首次标认识这一刻在既有值上叠加一次
    const vt = { 世界: { 灶艺: { 风物共鸣: [home] } }, 角色: { 老孙: { 好感度: 12 } } };
    const out = markNpcAsKnown(vt, "老孙");
    expect(out.角色.老孙.好感度).toBe(12 + TERROIR_FIRST_MEET_BONUS);
    expect(out.世界.已认识人物).toContain("老孙");
    // 再次标记（已认识）：零重复加算
    const again = markNpcAsKnown(out, "老孙");
    expect(again.角色.老孙.好感度).toBe(12 + TERROIR_FIRST_MEET_BONUS);
  });
  it("好感钳 100：礼物先行喂到 98 的初见加算不破百（Review 修）", () => {
    const home = npcHomeDistrictOf("老孙");
    const vt = { 世界: { 灶艺: { 风物共鸣: [home] } }, 角色: { 老孙: { 好感度: 98 } } };
    const out = markNpcAsKnown(vt, "老孙");
    expect(out.角色.老孙.好感度).toBe(100);
  });

  it("旧识补播种（已认识但没好感值的迁移旧档）不算初见零加成", () => {
    const home = npcHomeDistrictOf("老孙");
    const vt = { 世界: { 灶艺: { 风物共鸣: [home] }, 已认识人物: ["老孙"] }, 角色: {} };
    const out = markNpcAsKnown(vt, "老孙");
    expect(out.角色.老孙.好感度).toBe(INITIAL_FAVORABILITY);
  });

  it("查无此地的人（非名册名字）零加成", () => {
    expect(npcHomeDistrictOf("不存在的人甲")).toBeNull();
    expect(terroirFirstMeetBonus({ 世界: { 灶艺: { 风物共鸣: ["雅江"] } } }, "不存在的人甲")).toBe(0);
  });
});

describe("世界规则：落旗幂等 + 曾得账只增 + changes 形状", () => {
  it("空背包零写入返 null；firstRun 也扫当前背包（旧档已在袋食材不漏记，Review 0004）", () => {
    const state = mk();
    expect(terroirResonanceRule.run(state, { firstRun: true })).toBeNull();
    expect(terroirResonanceRule.run(state, {})).toBeNull();
    // firstRun 带料：照常入账（幂等只增，扫当前背包永远正确）
    const loaded = mk({ inv: [{ name: "雅江嫩豆腐" }] });
    const res = terroirResonanceRule.run(loaded, { firstRun: true });
    expect(res).toBeTruthy();
    expect(readTerroirLedger(applyVt(loaded, res).varTree).seen).toContain("雅江嫩豆腐");
  });

  it("deps 内容指纹：同数换物也触发重扫（定制换锅一进一出长度不变，Review 0003）", () => {
    const a = mk({ inv: [{ name: "雅江嫩豆腐" }] });
    const b = mk({ inv: [{ name: "孟记熟铁炒锅" }] });
    expect(terroirResonanceRule.deps(a)).not.toEqual(terroirResonanceRule.deps(b));
    const c = mk({ inv: [{ name: "雅江嫩豆腐" }] });
    expect(terroirResonanceRule.deps(a)).toEqual(terroirResonanceRule.deps(c));
  });
  it("齐套落共鸣旗+已见账，形状 {changes:{varTree}}，重复跑幂等零变化", () => {
    const state = mk({ inv: [{ name: "竹编蒸笼（三层）" }, { name: "雅江嫩豆腐" }, { name: "雅江菜籽油" }] });
    const res = terroirResonanceRule.run(state, {});
    expect(res).toBeTruthy();
    expect(typeof res.changes.varTree).toBe("function");
    const next = applyVt(state, res);
    const ledger = readTerroirLedger(next.varTree);
    expect(ledger.resonance).toContain("雅江");
    expect(ledger.seen).toEqual(expect.arrayContaining(["竹编蒸笼（三层）", "雅江嫩豆腐", "雅江菜籽油"]));
    // 幂等：同状态再跑返 null 或零变化
    const again = terroirResonanceRule.run(next, {});
    if (again) {
      const twice = applyVt(next, again);
      expect(JSON.stringify(readTerroirLedger(twice.varTree))).toBe(JSON.stringify(readTerroirLedger(next.varTree)));
    }
  });
  it("吃掉卖掉后已见账不降（只增不减）", () => {
    const withItem = mk({ inv: [{ name: "雅江嫩豆腐" }] });
    const res = terroirResonanceRule.run(withItem, {});
    const next = applyVt(withItem, res);
    // 下一时辰背包空了：账里仍在
    const empty = { ...next, inv: [], time: next.time + 1 };
    const res2 = terroirResonanceRule.run(empty, {});
    const final = res2 ? applyVt(empty, res2) : empty;
    expect(readTerroirLedger(final.varTree).seen).toContain("雅江嫩豆腐");
  });
  it("奇珍纪念册：名字/来历/哪天得的，只增不减", () => {
    const inv = [{ name: "独眼狼王心★3", treasureId: "wolf_king", stars: 3, soulOrigin: "你在熊山口手刃了独眼狼王" }];
    const state = mk({ inv });
    const res = terroirResonanceRule.run(state, {});
    const next = applyVt(state, res);
    const t = readTerroirLedger(next.varTree).treasures["独眼狼王心★3"];
    expect(t).toBeTruthy();
    expect(t.origin).toContain("独眼狼王");
    expect(t.day).toBe(Math.floor(state.time / 24));
    // 吃掉后（背包清空）纪念仍在
    const empty = { ...next, inv: [], time: next.time + 24 };
    const res2 = terroirResonanceRule.run(empty, {});
    const final = res2 ? applyVt(empty, res2) : empty;
    expect(readTerroirLedger(final.varTree).treasures["独眼狼王心★3"]).toBeTruthy();
  });
  it("已见账只记食材与锅：兵器书信等杂项不入账（防无限膨胀）", () => {
    const state = mk({ inv: [{ name: "雅江嫩豆腐" }, { name: "锈铁剑" }, { name: "情书一封" }, { name: "孟记熟铁炒锅" }] });
    const res = terroirResonanceRule.run(state, {});
    const next = applyVt(state, res);
    const seen = readTerroirLedger(next.varTree).seen;
    expect(seen).toContain("雅江嫩豆腐");
    expect(seen).toContain("孟记熟铁炒锅");
    expect(seen).not.toContain("锈铁剑");
    expect(seen).not.toContain("情书一封");
  });

  it("奇珍纪念日期口径：dayNow 走 pouch.dayOfTime（与食材 bornDay 同口径）", () => {
    const inv = [{ name: "狼王心★2", treasureId: "wolf", stars: 2 }];
    const state = mk({ inv, time: 24 * 7 + 13 });
    const res = terroirResonanceRule.run(state, {});
    const next = applyVt(state, res);
    const t = readTerroirLedger(next.varTree).treasures["狼王心★2"];
    expect(t.day).toBe(dayOfTime(state.time));
  });

  it("旧档无灶艺字段不炸", () => {
    const legacy = mk({ varTree: {} });
    expect(terroirResonanceRule.run(legacy, {})).toBeNull();
    expect(readTerroirLedger({})).toEqual({ resonance: [], seen: [], treasures: {} });
  });
});
