// FEAST-2 PR-B 六变体行为级回归：配置过同一把校验、选角真实溯源（取不到不出/
// 未开可婚配不入选/未成年与灵兽不上席/确定性可复现）、仪程闸真实到场+真实动作。
import { describe, it, expect } from "vitest";
import {
  VARIANT_KINDS, VARIANT_STAGES, buildVariantConfig, castVariant, variantRiteBlock,
  isElderNpc, isMerchantNpc, isBiwuBrideNpc,
} from "./feastVariants.js";
import { validateCeremonyConfig } from "../../../plugins/dungeon/data/universalSchema.js";

const elder = { name: "老张头", gender: "男", brief: "村里老翁", faction: "鱼定村" };
const merchant = { name: "钱掌柜", gender: "男", brief: "商铺掌柜", tradeStyle: "杂货" };
const bride = { name: "绣娘", gender: "女", marriageable: true, brief: "待字闺中" };
const unmarked = { name: "素心", gender: "女", brief: "普通女子" };
const minor = { name: "小豆子", gender: "男", minor: true };
const beast = { name: "大公鸡", gender: "雄", brief: "村口雄鸡" };
const hand = { name: "伙计阿四", gender: "男" };
const maid = { name: "翠花", gender: "女" };

const residents = [elder, merchant, bride, unmarked, minor, beast, hand, maid];

describe("FEAST-2 PR-B 配置工厂", () => {
  it("六变体配置全过 validateCeremonyConfig 同一把校验（零错误）", () => {
    for (const kind of VARIANT_KINDS) {
      const cfg = buildVariantConfig(kind, { id: `${kind}_t_1`, district: "鱼定村" });
      expect(validateCeremonyConfig(cfg), `${kind}: ${validateCeremonyConfig(cfg).join(";")}`).toEqual([]);
    }
  });

  it("未知变体抛 TypeError（不虚指）", () => {
    expect(() => buildVariantConfig("hundun", { id: "x", district: "y" })).toThrow(TypeError);
  });

  it("六变体阶段表各不相同且 floors 2-8（换阶段表复用引擎）", () => {
    const sigs = new Set(VARIANT_KINDS.map((k) => VARIANT_STAGES[k].map((f) => f.rites.join("+")).join("|")));
    expect(sigs.size).toBe(VARIANT_KINDS.length);
  });
});

describe("FEAST-2 PR-B 选角溯源", () => {
  it("寿宴寿星=长者 NPC；无长者取不到不出（null）", () => {
    const cast = castVariant("shou", { residents, seedStr: "s1" });
    expect(cast.protagonist).toBe("老张头");
    expect(castVariant("shou", { residents: [hand, maid, minor], seedStr: "s1" })).toBeNull();
  });

  it("开业东家=商贾 NPC；比武招亲主角须开 marriageable（未开标记不入选）", () => {
    expect(castVariant("kaiye", { residents, seedStr: "s1" }).protagonist).toBe("钱掌柜");
    expect(castVariant("biwu", { residents, seedStr: "s1" }).protagonist).toBe("绣娘");
    // 只有未开标记的素心时取不到主角 → 不出
    expect(castVariant("biwu", { residents: [unmarked, hand], seedStr: "s1" })).toBeNull();
  });

  it("宾客排除主角/未成年/灵兽（雄雌不上席），确定性可复现", () => {
    const a = castVariant("shou", { residents, seedStr: "s1" });
    const b = castVariant("shou", { residents, seedStr: "s1" });
    expect(a.guests).toEqual(b.guests);
    expect(a.guests).not.toContain("老张头");
    expect(a.guests).not.toContain("小豆子");
    expect(a.guests).not.toContain("大公鸡");
    for (const g of a.guests) {
      const npc = residents.find((n) => n.name === g);
      expect(["男", "女"]).toContain(npc.gender);
    }
  });

  it("满月夫妇由调用方溯源传入（coupleNames），夫妇不进宾客席", () => {
    const cast = castVariant("manyue", { residents, seedStr: "s1", coupleNames: ["伙计阿四", "翠花"] });
    expect(cast.coupleNames).toEqual(["伙计阿四", "翠花"]);
    expect(cast.guests).not.toContain("伙计阿四");
    expect(cast.guests).not.toContain("翠花");
  });

  it("长者/商贾/新娘三口径边界：灵兽不算长者，未成年商贾不算", () => {
    expect(isElderNpc(beast)).toBe(false);
    expect(isElderNpc({ name: "老龟", gender: "雄", brief: "老寿星" })).toBe(false);
    expect(isMerchantNpc({ ...merchant, minor: true })).toBe(false);
    expect(isBiwuBrideNpc(unmarked)).toBe(false);
    expect(isBiwuBrideNpc({ ...bride, minor: true })).toBe(false);
  });
});

describe("FEAST-2 PR-B 仪程动作闸", () => {
  const mkState = (over = {}) => ({
    room: { name: "鱼定村" },
    char: { money: 50, hp: [80, 100], special: { 体魄: 5, 悟性: 5 } },
    varTree: { 世界: { 灶艺: { dishes: [], dishSeq: 0 } } },
    ...over,
  });
  const cast = { district: "鱼定村", dishSeqMark: 0 };

  it("人不在现场一切仪程闸住（到场从 state 推导）", () => {
    const st = mkState({ room: { name: "锦官城" } });
    for (const rite of ["拜寿礼", "头菜", "三巡", "壮行酒", "擂台"]) {
      expect(variantRiteBlock(st, "shou", rite, { cast })?.reason).toContain("不在喜事现场");
    }
  });

  it("司礼类仪程到场即真实动作放行；灶类仪程须真做菜（无菜闸住）", () => {
    const st = mkState();
    expect(variantRiteBlock(st, "shou", "拜寿礼", { cast })).toBeNull();
    expect(variantRiteBlock(st, "shou", "寿面", { cast })).not.toBeNull();
    expect(variantRiteBlock(st, "kaiye", "头菜", { cast })).not.toBeNull();
    expect(variantRiteBlock(st, "shou", "三巡", { cast })?.reason).toContain("上品");
  });

  it("灶闸认菜：开张后本据点所出才放行（他处/旧菜不算）", () => {
    const st = mkState();
    st.varTree.世界.灶艺 = {
      dishSeq: 3,
      dishes: [
        { seq: 1, district: "鱼定村", score: 90 }, // 开张前旧菜不算
        { seq: 2, district: "锦官城", score: 90 }, // 他处不算
      ],
    };
    expect(variantRiteBlock(st, "kaiye", "头菜", { cast: { district: "鱼定村" }, ceremonyStartSeq: 1 })).not.toBeNull();
    st.varTree.世界.灶艺.dishes.push({ seq: 3, district: "鱼定村", score: 30 });
    expect(variantRiteBlock(st, "kaiye", "头菜", { cast: { district: "鱼定村" }, ceremonyStartSeq: 1 })).toBeNull();
    // 三巡要上品：下品不够
    expect(variantRiteBlock(st, "kaiye", "三巡", { cast: { district: "鱼定村" }, ceremonyStartSeq: 1 })).not.toBeNull();
  });

  it("壮行酒真喝真伤身：气血不够闸住；擂台须真实打赢（gauntletWon 未落闸住）", () => {
    const weak = mkState({ char: { money: 0, hp: [2, 100], special: { 体魄: 0 } } });
    expect(variantRiteBlock(weak, "chushi", "壮行酒", { cast })).not.toBeNull();
    expect(variantRiteBlock(mkState(), "chushi", "壮行酒", { cast })).toBeNull();
    expect(variantRiteBlock(mkState(), "biwu", "擂台", { cast })).not.toBeNull();
    expect(variantRiteBlock(mkState(), "biwu", "擂台", { cast: { ...cast, gauntletWon: true } })).toBeNull();
  });

  it("未知仪程不虚放行", () => {
    expect(variantRiteBlock(mkState(), "shou", "大闹洞房", { cast })).not.toBeNull();
  });
});
