// v0.24.22 五十四侠客：捏人预设与冒险者池字段挂载、初始装备、初始功法映射。
import { describe, expect, it } from "vitest";
import { HERO54_PORTRAIT_PRESETS } from "./bodyPresets.js";
import {
  HERO54_PROFILE_FIELDS, getHero54Profile, starterEquipmentFromCarry, weaponKindForPreset,
} from "./hero54Profile.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/dungeon/adventurersIP.js";
import { CLASSIC_SKILL_BY_ID } from "../../data/kungfu/classicKungfu.js";
import { SKILL_TYPE } from "../../data/kungfu/skillType.js";

describe("54 侠客双表挂载（v0.24.22）", () => {
  it("54 张预设各自对上冒险者池里唯一一人，性别一致", () => {
    expect(HERO54_PORTRAIT_PRESETS).toHaveLength(54);
    const advIds = new Set();
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      const adv = ADVENTURER_IP_BY_NAME[preset.artNpc];
      expect(adv, preset.name).toBeTruthy();
      expect(adv.gender, preset.name).toBe(preset.defaultGender);
      advIds.add(adv.id);
    }
    expect(advIds.size).toBe(54);
  });

  it("档案字段整份取自冒险者池，不读成占位或旧立绘", () => {
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      const adv = ADVENTURER_IP_BY_NAME[preset.artNpc];
      const profile = getHero54Profile(preset.id);
      expect(profile.advId).toBe(adv.id);
      expect(profile.name).toBe(adv.name);
      for (const key of HERO54_PROFILE_FIELDS) expect(profile[key], `${preset.name}.${key}`).toEqual(adv[key] ?? null);
      for (const key of ["title", "faction", "homeDistrict", "brief", "personality", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle"]) {
        expect(typeof profile[key] === "string" && profile[key].trim(), `${preset.name}.${key}`).toBeTruthy();
      }
      expect(Array.isArray(profile.carry)).toBe(true);
      expect(profile.kungfu?.moves?.length, preset.name).toBeGreaterThan(0);
    }
  });

  it("旧八张立绘不算侠客，返回 null", () => {
    expect(getHero54Profile("male")).toBeNull();
    expect(getHero54Profile("nope")).toBeNull();
  });

  it("每人都有兵刃路数，开局功法一主一辅、主修契合兵刃、辅修为内功或轻功", () => {
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      const profile = getHero54Profile(preset);
      expect(weaponKindForPreset(preset), preset.tag).toBeTruthy();
      const [mainId, auxId] = profile.starterKungfuIds;
      const main = CLASSIC_SKILL_BY_ID[mainId];
      const aux = CLASSIC_SKILL_BY_ID[auxId];
      expect(main.fitWeapons, preset.name).toContain(profile.weaponKind);
      expect([SKILL_TYPE.NEIGONG, SKILL_TYPE.QINGGONG]).toContain(aux.type);
      expect(profile.starterKungfu.moves.map((m) => m.name)).toEqual([main.name, aux.name]);
    }
  });

  it("主修在同门类内轮转，不全挤一套", () => {
    const swords = HERO54_PORTRAIT_PRESETS.filter((p) => getHero54Profile(p).weaponKind === "剑");
    expect(new Set(swords.map((p) => getHero54Profile(p).starterKungfuIds[0])).size).toBeGreaterThan(1);
  });

  it("开局装备只取能上身的兵刃/护身/佩饰，品阶简述照读", () => {
    const carry = [
      { name: "青锋剑", category: "weapon", quality: "绿", desc: "剑" },
      { name: "粗布衣", category: "armor", quality: "白" },
      { name: "青稞酒", category: "misc", quality: "白" },
      "火折子",
    ];
    expect(starterEquipmentFromCarry(carry)).toEqual([
      { name: "青锋剑", category: "weapon", categoryText: "兵刃", quality: "绿", desc: "剑" },
      { name: "粗布衣", category: "armor", categoryText: "护身", quality: "白", desc: "" },
    ]);
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      const profile = getHero54Profile(preset);
      const carried = new Set(profile.carry.map((i) => (typeof i === "string" ? i : i.name)));
      for (const item of profile.equipment) expect(carried.has(item.name)).toBe(true);
    }
  });
});
