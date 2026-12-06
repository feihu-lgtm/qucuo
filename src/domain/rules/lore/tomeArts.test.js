// L1-b 行为级回归：研读资格闸门、绝学入槽、研读效果进评分/回血、双栖双通道
import { describe, expect, it } from "vitest";
import {
  TOME_ART_MOVES, canStudyTome, recordTomeCopy, tomeArtMovesOf,
  tomeCookSynergyBonus, tomeEvilTropeMul, tomeMealHpMul,
} from "./tomeArts.js";
import { INITIAL_HOLDERS } from "./heavenlyTome.js";

const withScroll = (scroll) => ({ inv: [{ name: "x", scrollId: scroll }], flags: [] });
const withCopy = (scroll) => ({ inv: [], flags: [`天烹录抄录_${scroll}`] });

describe("研读资格铁律：真实持卷或真实抄录事实", () => {
  it("持卷实物/抄录事实可研读；空手空账不可", () => {
    expect(canStudyTome(withScroll("shu"), "shu")).toBe(true);
    expect(canStudyTome(withCopy("zang"), "zang")).toBe(true);
    expect(canStudyTome({ inv: [], flags: [] }, "shu")).toBe(false);
    expect(canStudyTome({ inv: [{ name: "别的东西" }], flags: [] }, "dian")).toBe(false);
    expect(canStudyTome({ inv: [], flags: [] }, "qi")).toBe(false); // 未知卷
  });
  it("recordTomeCopy 落账幂等、非法卷拒写", () => {
    const f1 = recordTomeCopy([], "shu");
    expect(f1).toEqual(["天烹录抄录_shu"]);
    expect(recordTomeCopy(f1, "shu")).toBeNull(); // 已抄幂等
    expect(recordTomeCopy([], "qi")).toBeNull();
    // 抄录后卖卷仍可研读（事实留存）
    expect(canStudyTome({ inv: [], flags: f1 }, "shu")).toBe(true);
  });
});

describe("三套绝学入招式槽", () => {
  it("有资格者出对应绝学招、无资格空槽", () => {
    const moves = tomeArtMovesOf(withScroll("shu"));
    expect(moves.length).toBe(1);
    expect(moves[0].name).toBe("庖丁游刃诀");
    expect(moves[0].learnedFromMaster).toBe(true);
    expect(tomeArtMovesOf({ inv: [], flags: [] }).length).toBe(0);
  });
  it("三绝学字段走现有通道：类型/耗能/倍率/白名单特效", () => {
    for (const m of Object.values(TOME_ART_MOVES)) {
      expect(["攻击", "状态", "防御"]).toContain(m.type);
      expect(m.energyCost).toBeGreaterThan(0);
      expect(typeof m.baseDamageMultiplier).toBe("number");
    }
    expect(TOME_ART_MOVES.shu.ignoreDefense).toBe(true); // 破防
    expect(TOME_ART_MOVES.dian.applyStatus).toBe("麻穴"); // 落现有状态槽
  });
});

describe("研读效果进现有评分通道", () => {
  it("蜀卷：自由造菜配合+15（synergyBonus 同沟），无卷为零", () => {
    expect(tomeCookSynergyBonus(withScroll("shu"))).toBe(15);
    expect(tomeCookSynergyBonus(withCopy("shu"))).toBe(15);
    expect(tomeCookSynergyBonus({ inv: [], flags: [] })).toBe(0);
  });
  it("藏卷：炖/烤/焖回血翻倍，其他技法不翻倍", () => {
    expect(tomeMealHpMul(withScroll("zang"), "炖")).toBe(2);
    expect(tomeMealHpMul(withScroll("zang"), "烤")).toBe(2);
    expect(tomeMealHpMul(withScroll("zang"), "炒")).toBe(1);
    expect(tomeMealHpMul({ inv: [], flags: [] }, "炖")).toBe(1);
  });
  it("滇卷：邪道负面减半", () => {
    expect(tomeEvilTropeMul(withCopy("dian"))).toBe(0.5);
    expect(tomeEvilTropeMul({ inv: [], flags: [] })).toBe(1);
  });
});

describe("双栖神兵双通道", () => {
  it("同名同物：既是名录 weapon 又是锅具谱 cookware", async () => {
    const { getContent } = await import("../content/registry.js");
    await import("../content/loadDefaultContent.js");
    const { COOKWARE } = await import("../economy/cooking.js");
    for (const name of ["三星堆仿青铜鼎", "琼隆古墟金银错鼎"]) {
      const weapon = getContent("item", name);
      expect(weapon?.category, name).toBe("weapon");
      expect(weapon?.dualWeapon).toBe(true);
      expect(weapon?.noRandomDrop).toBe(true);
      const potEntry = COOKWARE.find((c) => c.name === name);
      expect(potEntry, `${name} 在锅具谱`).toBeTruthy();
      expect(potEntry.dualWeapon).toBe(true);
    }
  });
  it("双栖锅具谱总数不变（仍 18 口）不污染谱系", async () => {
    const { COOKWARE } = await import("../economy/cooking.js");
    expect(COOKWARE.length).toBe(18);
  });
});
