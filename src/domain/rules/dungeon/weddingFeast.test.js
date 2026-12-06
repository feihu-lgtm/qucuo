// FEAST-2 成亲六阶段行为级回归测试：选角三锁（未开标记/未成年/取不到不出）、
// 配置过 ceremony 校验、仪程闸边界（到场 state 推导不可伪造/挡酒气血代价/对诗悟性/灶棚做菜 seq 溯源）、
// 随礼档次与敬酒人情确定性。
import { describe, it, expect } from "vitest";
import {
  buildWeddingConfig, isMinorNpc, isMarriageableNpc, pairWeddingCouple,
  castWeddingGuests, weddingRiteBlock, weddingStageBlock, weddingGiftTier,
  weddingToastFavor, weddingDrinkHpCost, playerAtWedding,
  WEDDING_STAGES, WEDDING_POEM_WITS, WEDDING_RITE_HOURS,
} from "./weddingFeast.js";
import { validateCeremonyConfig } from "../../../plugins/dungeon/data/universalSchema.js";
import { startCeremony, advanceCeremonyClock, completeRite, currentStage } from "./ceremony.js";

const mkNpc = (over = {}) => ({ name: "某甲", gender: "男", faction: "民", marriageable: true, ...over });
const CAST = { district: "鱼定村", couple: ["泽仁", "才旦"], guests: [], dishSeqMark: 0 };
const mkState = (over = {}) => ({
  room: { name: "鱼定村" },
  char: { money: 100, hp: 80, special: { 体魄: 5, 悟性: 5 }, ...(over.char || {}) },
  varTree: { 世界: { 灶艺: { dishes: [], dishSeq: 0 } }, ...(over.varTree || {}) },
  ...(over.room ? { room: over.room } : {}),
});
const CTX = { cast: CAST, ceremonyStartSeq: 0 };

describe("FEAST-2 成亲配置工厂", () => {
  it("六阶段齐全且过 ceremony 引擎校验", () => {
    const cfg = buildWeddingConfig({ id: "w1", district: "鱼定村" });
    expect(WEDDING_STAGES.map((f) => f.id)).toEqual(["shuo", "li", "ying", "bai", "xi", "hui"]);
    expect(cfg.floors).toHaveLength(6);
    expect(validateCeremonyConfig(cfg)).toEqual([]);
  });

  it("配置可直接 startCeremony 且钟推进六阶段", () => {
    const cfg = buildWeddingConfig({ id: "w1", district: "鱼定村" });
    let c = startCeremony(cfg, "seed1", { startHour: 8, present: ["participant"] });
    expect(currentStage(cfg, c).id).toBe("shuo");
    c = advanceCeremonyClock(cfg, c, 3);
    expect(currentStage(cfg, c).id).toBe("li");
  });

  it("仪程可经引擎 completeRite 落账", () => {
    const cfg = buildWeddingConfig({ id: "w1", district: "鱼定村" });
    let c = startCeremony(cfg, "seed1", { startHour: 8, present: ["participant"] });
    c = completeRite(cfg, c, "合八字");
    expect(c.doneRites).toContain("合八字");
  });
});

describe("FEAST-2 未成年与可婚配锁", () => {
  it("显式 minor 标记判未成年", () => {
    expect(isMinorNpc({ name: "小童", minor: true })).toBe(true);
  });
  it("称谓命中判未成年", () => {
    expect(isMinorNpc({ name: "阿旺", title: "牧童" })).toBe(true);
    expect(isMinorNpc(mkNpc())).toBe(false);
  });
  it("成年+具名无标记不入选（测试锁未开标记者不被选中）", () => {
    expect(isMarriageableNpc(mkNpc({ marriageable: undefined }))).toBe(false);
    expect(isMarriageableNpc(mkNpc({ marriageable: true }))).toBe(true);
  });
  it("未成年即使开标记也不入选", () => {
    expect(isMarriageableNpc(mkNpc({ minor: true }))).toBe(false);
    expect(isMarriageableNpc(mkNpc({ title: "小姑娘" }))).toBe(false);
  });
});

describe("FEAST-2 新人配对溯源", () => {
  const zhang = mkNpc({ name: "张三", gender: "男" });
  const li = mkNpc({ name: "李四", gender: "女" });
  it("同势力男女可配对", () => {
    const p = pairWeddingCouple([zhang, li], "s");
    expect(p).not.toBeNull();
    expect(p.source).toBe("faction");
  });
  it("不同势力不配对——取不到就出 null（绝不硬凑）", () => {
    expect(pairWeddingCouple([zhang, mkNpc({ name: "李四", gender: "女", faction: "兵" })], "s")).toBeNull();
  });
  it("互指 betrothed 关系标记优先于势力配对", () => {
    const a = mkNpc({ name: "阿大", gender: "男", faction: "民", betrothed: "阿花" });
    const b = mkNpc({ name: "阿花", gender: "女", faction: "商", betrothed: "阿大" });
    const p = pairWeddingCouple([zhang, li, a, b], "s");
    expect(p.source).toBe("betrothed");
    expect([p.a.name, p.b.name].sort()).toEqual(["阿大", "阿花"]);
  });
  it("单指 betrothed 不算互指", () => {
    const a = mkNpc({ name: "阿大", gender: "男", faction: "x", betrothed: "阿花" });
    const b = mkNpc({ name: "阿花", gender: "女", faction: "y" });
    expect(pairWeddingCouple([a, b], "s")).toBeNull();
  });
  it("未开标记者不参与配对（候选池全体无标记 → null）", () => {
    const m = mkNpc({ name: "张三", gender: "男", marriageable: undefined });
    const w = mkNpc({ name: "李四", gender: "女", marriageable: undefined });
    expect(pairWeddingCouple([m, w], "s")).toBeNull();
  });
  it("同 seed 确定性稳定", () => {
    const pool = [zhang, li, mkNpc({ name: "王五", gender: "男" }), mkNpc({ name: "赵六", gender: "女" })];
    expect(pairWeddingCouple(pool, "same")).toEqual(pairWeddingCouple(pool, "same"));
  });
});

describe("FEAST-2 宾客选角", () => {
  const residents = [
    mkNpc({ name: "宾客一" }), mkNpc({ name: "宾客二" }), mkNpc({ name: "宾客三" }),
    mkNpc({ name: "新人男" }), mkNpc({ name: "新人女" }),
    mkNpc({ name: "娃娃兵", minor: true }),
  ];
  it("排除新人与未成年，不造假人", () => {
    const g = castWeddingGuests(residents, ["新人男", "新人女"], "s", 10);
    expect(g).not.toContain("新人男");
    expect(g).not.toContain("新人女");
    expect(g).not.toContain("娃娃兵");
    expect(g.length).toBe(3);
  });
  it("空池出空席", () => {
    expect(castWeddingGuests([], [], "s")).toEqual([]);
  });
  it("同 seed 名单稳定", () => {
    expect(castWeddingGuests(residents, [], "s1")).toEqual(castWeddingGuests(residents, [], "s1"));
  });
});

describe("FEAST-2 到场推导（不可传参伪造）", () => {
  it("playerAtWedding 只看 state.room 对照 cast.district", () => {
    expect(playerAtWedding(mkState(), CAST)).toBe(true);
    expect(playerAtWedding(mkState({ room: { name: "锦官城" } }), CAST)).toBe(false);
    expect(playerAtWedding({ char: {} }, CAST)).toBe(false);
  });
  it("人不在场一切仪程拦截——state 推导，无 ctx 传参", () => {
    const away = mkState({ room: { name: "锦官城" } });
    expect(weddingRiteBlock(away, "合八字", CTX)).not.toBeNull();
    expect(weddingRiteBlock(away, "敬茶", CTX)).not.toBeNull();
    expect(weddingRiteBlock(away, "挡酒", CTX)).not.toBeNull();
  });
});

describe("FEAST-2 仪程动作闸", () => {
  it("司礼类仪程到场即放行（含议彩礼——主家出资不摊派贺客）", () => {
    for (const r of ["合八字", "唱礼单", "高堂礼", "敬茶", "归宁礼", "议彩礼"]) {
      expect(weddingRiteBlock(mkState(), r, CTX)).toBeNull();
    }
  });
  it("挡酒：气血扛得住放行、扛不住拦截（真实代价闸）", () => {
    const cost = weddingDrinkHpCost(5); // 体魄5 → 30-20=10
    expect(cost).toBe(10);
    expect(weddingRiteBlock(mkState({ char: { hp: cost + 1, special: { 体魄: 5, 悟性: 5 } } }), "挡酒", CTX)).toBeNull();
    expect(weddingRiteBlock(mkState({ char: { hp: cost, special: { 体魄: 5, 悟性: 5 } } }), "挡酒", CTX)).not.toBeNull();
  });
  it("weddingDrinkHpCost 体魄单调递减且 clamp [6,30]", () => {
    expect(weddingDrinkHpCost(0)).toBe(30);
    expect(weddingDrinkHpCost(6)).toBe(6);
    expect(weddingDrinkHpCost(99)).toBe(6);
    expect(weddingDrinkHpCost(3)).toBe(18);
  });
  it("对诗：悟性不足拦截、达标放行（边界）", () => {
    const dull = mkState({ char: { hp: 80, special: { 体魄: 5, 悟性: WEDDING_POEM_WITS - 1 } } });
    expect(weddingRiteBlock(dull, "对诗", CTX)).not.toBeNull();
    expect(weddingRiteBlock(mkState(), "对诗", CTX)).toBeNull();
  });
  it("头菜：未做菜拦截；盛事开张前旧菜不算；开张后本地新菜放行", () => {
    const st = mkState();
    expect(weddingRiteBlock(st, "头菜", CTX)).not.toBeNull();
    st.varTree.世界.灶艺.dishes = [{ name: "旧菜", district: "鱼定村", score: 90, seq: 1 }];
    expect(weddingRiteBlock(st, "头菜", { ...CTX, ceremonyStartSeq: 1 })).not.toBeNull();
    st.varTree.世界.灶艺.dishes = [{ name: "新菜", district: "鱼定村", score: 50, seq: 2 }];
    expect(weddingRiteBlock(st, "头菜", { ...CTX, ceremonyStartSeq: 1 })).toBeNull();
  });
  it("头菜：他处做菜不算", () => {
    const st = mkState();
    st.varTree.世界.灶艺.dishes = [{ name: "外菜", district: "锦官城", score: 90, seq: 5 }];
    expect(weddingRiteBlock(st, "头菜", { ...CTX, ceremonyStartSeq: 1 })).not.toBeNull();
  });
  it("三巡：下品不够，上品放行（minTier 边界）", () => {
    const st = mkState();
    st.varTree.世界.灶艺.dishes = [{ name: "粗菜", district: "鱼定村", score: 50, seq: 5 }];
    expect(weddingRiteBlock(st, "三巡", { ...CTX, ceremonyStartSeq: 1 })).not.toBeNull();
    st.varTree.世界.灶艺.dishes = [{ name: "好菜", district: "鱼定村", score: 70, seq: 5 }];
    expect(weddingRiteBlock(st, "三巡", { ...CTX, ceremonyStartSeq: 1 })).toBeNull();
  });
  it("未知仪程拦截", () => {
    expect(weddingRiteBlock(mkState(), "不存在的仪程", CTX)).not.toBeNull();
  });
});

describe("FEAST-2 阶段整体闸（一件不过整体零推进）", () => {
  it("说亲阶段：人到场即放行", () => {
    expect(weddingStageBlock(mkState(), "shuo", CTX)).toBeNull();
  });
  it("开席阶段：未做菜拦截并报仪程名", () => {
    const hit = weddingStageBlock(mkState(), "xi", CTX);
    expect(hit).not.toBeNull();
    expect(hit.rite).toBe("头菜");
  });
  it("迎亲阶段：气血不够挡酒整体拦截", () => {
    const weak = mkState({ char: { hp: 1, special: { 体魄: 5, 悟性: 5 } } });
    const hit = weddingStageBlock(weak, "ying", CTX);
    expect(hit).not.toBeNull();
    expect(hit.rite).toBe("挡酒");
  });
  it("未知阶段拦截", () => {
    expect(weddingStageBlock(mkState(), "xi2", CTX)).not.toBeNull();
  });
  it("旧档无灶艺字段不炸", () => {
    const bare = { room: { name: "鱼定村" }, char: { money: 100, hp: 80, special: { 体魄: 5, 悟性: 5 } } };
    expect(() => weddingStageBlock(bare, "xi", CTX)).not.toThrow();
    expect(weddingStageBlock(bare, "shuo", CTX)).toBeNull();
  });
});

describe("FEAST-2 参与者线确定性账目", () => {
  it("随礼三档边界", () => {
    expect(weddingGiftTier(0)).toBeNull();
    expect(weddingGiftTier(1).key).toBe("thin");
    expect(weddingGiftTier(4).key).toBe("thin");
    expect(weddingGiftTier(5).key).toBe("normal");
    expect(weddingGiftTier(19).key).toBe("normal");
    expect(weddingGiftTier(20).key).toBe("thick");
    expect(weddingGiftTier(NaN)).toBeNull();
  });
  it("敬酒人情 clamp 1-5 确定性", () => {
    expect(weddingToastFavor(0)).toBe(1);
    expect(weddingToastFavor(3)).toBe(3);
    expect(weddingToastFavor(99)).toBe(5);
  });
  it("仪程耗时常数正值（真实耗时经引擎推钟）", () => {
    expect(WEDDING_RITE_HOURS).toBeGreaterThan(0);
  });
});

describe("FEAST-2 真实驻场数据锁", () => {
  it("鱼定村驻场表：开标记者可配对，苏唐未开标记永不入选", async () => {
    const { RESIDENT_NPCS } = await import("../../data/npc/residentNpcs.js");
    const residents = RESIDENT_NPCS["鱼定村"] || [];
    expect(residents.length).toBeGreaterThan(0);
    const sutang = residents.find((n) => n.name === "苏唐");
    expect(sutang).toBeTruthy();
    expect(isMarriageableNpc(sutang)).toBe(false);
    const caidan = residents.find((n) => n.name === "才旦");
    expect(isMarriageableNpc(caidan)).toBe(true);
    // 同势力成年男女在场 → 能配出真新人；灵兽家禽 gender 为雄/雌天然不入池
    const pair = pairWeddingCouple(residents, "鱼定村|test");
    expect(pair).not.toBeNull();
    expect(pair.source).toBe("faction");
    expect([pair.a.name, pair.b.name]).not.toContain("苏唐");
  });
});
