import { buildHero54BodyProfile, resolvePortraitBodyPreset, defaultSelectablePortraitIdForGender } from "./hero54Profile.js";
import { BODY_FIELDS, PUBLIC_FIELDS, emptyBodyProfile } from "./bodyProfile.js";
import { applyBodyPreset } from "./bodyPresets.js";
// v0.24.22 五十四侠客：捏人预设与冒险者池字段挂载、初始装备、初始功法映射。
import { describe, expect, it } from "vitest";
import { HERO54_PORTRAIT_PRESETS } from "./bodyPresets.js";
import {
  HERO54_PROFILE_FIELDS, getHero54Profile, starterEquipmentFromCarry, weaponKindForPreset,
} from "./hero54Profile.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/adventurers/adventurersIP.js";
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

describe("54 侠客体貌 12 项与选人对齐", () => {
  const MALE_WORDS = /胡茬|短须|胡须|阳具|鸡巴|蛋蛋|囊袋|喉结|公狗腰/;
  const FEMALE_WORDS = /双乳|酥胸|乳晕|花穴|嫩穴|花唇|抹胸|蜜水/;
  const women = HERO54_PORTRAIT_PRESETS.filter((p) => p.defaultGender === "女");
  const men = HERO54_PORTRAIT_PRESETS.filter((p) => p.defaultGender === "男");

  it("男女各 27 位，每人 12 项都有字且各不相同", () => {
    expect(women).toHaveLength(27);
    expect(men).toHaveLength(27);
    const seen = new Set();
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      const body = buildHero54BodyProfile(preset);
      for (const f of BODY_FIELDS) expect(String(body[f.key] || "").trim(), `${preset.name}.${f.key}`).toBeTruthy();
      seen.add(JSON.stringify(body));
    }
    expect(seen.size).toBe(54);
  });

  it("女侠 12 项绝无男性字眼，公开 7 项不漏私密描写；私密层取自专属 nsfw", () => {
    for (const preset of women) {
      const body = buildHero54BodyProfile(preset);
      for (const f of BODY_FIELDS) expect(body[f.key], `${preset.name}.${f.key}`).not.toMatch(MALE_WORDS);
      const adv = ADVENTURER_IP_BY_NAME[preset.artNpc];
      const nsfwHead = String(adv.nsfw).slice(0, 12);
      for (const f of PUBLIC_FIELDS) expect(body[f.key], `${preset.name}.${f.key}`).not.toContain(nsfwHead);
      expect(body.intimate.slice(0, 12)).toBe(nsfwHead.replace(/喉结/g, "颈侧"));
    }
  });

  it("男侠 12 项绝无女性字眼", () => {
    for (const preset of men) {
      const body = buildHero54BodyProfile(preset);
      for (const f of BODY_FIELDS) expect(body[f.key], `${preset.name}.${f.key}`).not.toMatch(FEMALE_WORDS);
    }
  });

  it("雪满弓（h54_43）是女侠，体貌照她的弓与羊毛袄写", () => {
    const body = buildHero54BodyProfile("h54_43");
    expect(HERO54_PORTRAIT_PRESETS.find((p) => p.id === "h54_43").defaultGender).toBe("女");
    expect(body.clothing).toContain("牛角反曲弓");
    expect(body.scars).toContain("弓弦");
  });

  it("从立春·折柳剑切到雪满弓，12 项整份替换、不留男侠字段", () => {
    const first = applyBodyPreset(emptyBodyProfile(), resolvePortraitBodyPreset("h54_01"), { includeIntimate: true });
    const next = applyBodyPreset(first, resolvePortraitBodyPreset("h54_43"), { includeIntimate: true });
    expect(next).toEqual(applyBodyPreset(emptyBodyProfile(), resolvePortraitBodyPreset("h54_43"), { includeIntimate: true }));
    for (const f of BODY_FIELDS) expect(next[f.key]).not.toBe(first[f.key]);
    for (const f of BODY_FIELDS) expect(next[f.key]).not.toMatch(MALE_WORDS);
  });

  it("旧立绘 id 回落 getPortraitPreset；默认可选立绘按性别", () => {
    expect(resolvePortraitBodyPreset("male").id).toBe("male");
    expect(defaultSelectablePortraitIdForGender("女")).toBe("h54_02");
    expect(defaultSelectablePortraitIdForGender("男")).toBe("h54_01");
    expect(defaultSelectablePortraitIdForGender("其他")).toBe("h54_01");
  });
});
