import { describe, expect, it } from "vitest";
import {
  BRANCH_DAILY_PROFIT_CAP,
  COMPANION_PERKS,
  DAILY_POTENTIAL_CAP,
  LEGAL_PERK_EFFECT_KEYS,
  MAX_EQUIPPED_PERKS,
  PLAYER_PERKS,
  SYNERGY_PERKS,
  applyBranchProfitWithCap,
  applyDailyPotentialWithCap,
  computeActivePerkModifiers,
  createPerkState,
  equipPlayerPerk,
  getActiveSynergyPerks,
  unequipPlayerPerk,
  unlockPlayerPerk,
  validateAllPerks,
} from "./perks.js";
import { applyBondDelta } from "../companion/companionBonds.js";
import {
  setActiveCompanion,
  setReserveCompanion,
  unlockImportedCompanion,
  unlockSnowLeopard,
  unlockSuTang,
} from "../companion/companion.js";

describe("COMP-2 特质 Perk 引擎强断言验收守卫", () => {
  it("强断言②：66 个 Perk 全量自检通过，所有修饰键 100% 属于合法白名单", () => {
    expect(PLAYER_PERKS).toHaveLength(24);
    expect(COMPANION_PERKS).toHaveLength(36);
    expect(SYNERGY_PERKS).toHaveLength(6);
    expect(validateAllPerks()).toEqual([]);
    const legal = new Set(LEGAL_PERK_EFFECT_KEYS);
    for (const p of [...PLAYER_PERKS, ...COMPANION_PERKS, ...SYNERGY_PERKS]) {
      for (const k of Object.keys(p.effects)) expect(legal.has(k), `${p.id}.${k}`).toBe(true);
    }
  });

  it("主角常驻 Perk 严格限制 8 槽上限，未解锁不可装配", () => {
    let ps = createPerkState();
    ps = equipPlayerPerk(ps, "PK-01");
    expect(ps.equipped).toEqual([]);

    for (const p of PLAYER_PERKS.slice(0, 10)) ps = unlockPlayerPerk(ps, p.id);
    for (const p of PLAYER_PERKS.slice(0, 10)) ps = equipPlayerPerk(ps, p.id);
    expect(ps.equipped).toHaveLength(MAX_EQUIPPED_PERKS);
    expect(ps.equipped).not.toContain("PK-09");

    ps = unequipPlayerPerk(ps, "PK-01");
    ps = equipPlayerPerk(ps, "PK-09");
    expect(ps.equipped).toHaveLength(MAX_EQUIPPED_PERKS);
    expect(ps.equipped).toContain("PK-09");
  });

  it("协同 Perk 必须通过 companionBonds.readBond 判定，且一人 active + 一人 reserve 即可触发", () => {
    let cs = unlockSuTang({});
    cs = unlockImportedCompanion(cs, { name: "福贵", levelCap: 4 });
    cs = setActiveCompanion(cs, "suTang");
    cs = setReserveCompanion(cs, "imported_福贵");

    // 默契不足 50 不触发
    cs = applyBondDelta(cs, "苏唐", "福贵", 45, "初合灶");
    expect(getActiveSynergyPerks(cs)).toEqual([]);

    // 达到 50 默契触发《小灶大账房》基础档
    cs = applyBondDelta(cs, "苏唐", "福贵", 10, "默契掌勺");
    const mid = getActiveSynergyPerks(cs);
    expect(mid).toHaveLength(1);
    expect(mid[0]).toMatchObject({ id: "syn_sutang_fugui", bondTier: "默契", upgraded: false });
    expect(mid[0].activeEffects.cookScoreFloorBonus).toBe(5);

    // 达到 80 过命升档
    cs = applyBondDelta(cs, "苏唐", "福贵", 30, "过命搭档");
    const high = getActiveSynergyPerks(cs);
    expect(high[0]).toMatchObject({ bondTier: "过命", upgraded: true });
    expect(high[0].activeEffects.cookScoreFloorBonus).toBe(8);
  });

  it("硬顶守卫：厨武潜能日上限 15、分号日净利总上限 120 绝不突破", () => {
    let cs = unlockImportedCompanion({}, { name: "福贵", levelCap: 4 });
    cs = setActiveCompanion(cs, "imported_福贵");
    let ps = createPerkState(["PK-23"], ["PK-23"]);
    const { modifiers } = computeActivePerkModifiers({
      perkState: ps,
      companionState: cs,
      flags: { comp_quest_fugui_A: true },
    });
    expect(applyDailyPotentialWithCap(14, modifiers)).toBe(DAILY_POTENTIAL_CAP);
    expect(applyBranchProfitWithCap(115, modifiers)).toBe(BRANCH_DAILY_PROFIT_CAP);

    // 校验元朵朵基础 Perk 顺应「多花钱」人设（shopPriceMul > 0）
    let dcs = unlockImportedCompanion({}, { name: "元朵朵", levelCap: 1 });
    dcs = setActiveCompanion(dcs, "imported_元朵朵");
    const dMod = computeActivePerkModifiers({ companionState: dcs }).modifiers;
    expect(dMod.shopPriceMul).toBeGreaterThan(0);
    expect(dMod.rareRefreshRateBonus).toBe(0.25);

    // 校验白栖雪非双人同场
    const bcs = unlockSnowLeopard({});
    expect(getActiveSynergyPerks(bcs)).toEqual([]);
  });
});
