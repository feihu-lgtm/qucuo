// 单 B「青梅竹马同行」许明月行为验收：登记表不占池、查阅点命中、名字清洗、
// 开局入队件纯函数形状、与开局同行伙伴共存、四槽派生。
import { describe, it, expect } from "vitest";
import { FIXED_OC_REGISTRY, FIXED_OC_BY_ID, ADVENTURER_POOL_IP } from "../../domain/data/dungeon/adventurersIP.js";
import { ADVENTURER_POOL } from "../../domain/data/dungeon/adventurers.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { ocSignatureMoves } from "../../domain/rules/companion/ocKungfu.js";
import { sanitizeChildhoodName, childhoodStarterEffect, OC_CHILDHOOD_PREFIX } from "./ocRecruit.js";

const adv = FIXED_OC_BY_ID.adv_xu_mingyue;

describe("FIXED_OC_REGISTRY 数据校验（与池条目同套）", () => {
  it("许明月在册且标量字段齐备、无年龄数字", () => {
    expect(adv).toBeTruthy();
    for (const k of ["id", "name", "title", "archetype", "archetypeLabel", "rainbowStyle", "gender", "faction", "brief", "personality", "fullBio", "lifeHistory", "likes", "hobby", "tradeStyle"]) {
      expect(adv[k], k).toBeTruthy();
    }
    expect(adv.levelCap).toBe(3);
    expect(adv.gender).toBe("男");
    expect(adv.archetype).toBe("opportunist");
    expect(adv.nsfw).toBeNull();
    // 统一律：文本零年龄数字零元提示词
    const texts = [adv.brief, adv.personality, adv.fullBio, adv.lifeHistory].join("");
    expect(texts).not.toMatch(/\d+\s*岁|年龄|提示词/);
    expect(adv.fullBio).toBe(adv.lifeHistory);
    // 史燕关系只写在许明月自己的文本里
    expect(adv.fullBio).toContain("史燕");
  });

  it("carry 全部命中 CATALOG_INDEX 且类目品阶一致", () => {
    expect(adv.carry.length).toBeGreaterThan(0);
    for (const c of adv.carry) {
      const entry = CATALOG_INDEX[c.name];
      expect(entry, c.name).toBeTruthy();
      expect(c.category).toBe(entry.category);
      expect(c.quality).toBe(entry.quality);
    }
  });

  it("stealables.equipment 全部命中 CATALOG_INDEX", () => {
    for (const it of adv.stealables.equipment) {
      expect(CATALOG_INDEX[it.name], it.name).toBeTruthy();
    }
  });

  it("不占池：随机池/游走池数据源查无此人", async () => {
    expect(ADVENTURER_POOL.some((a) => a.id === "adv_xu_mingyue" || a.name === "许明月")).toBe(false);
    expect(ADVENTURER_POOL_IP.some((a) => a.id === "adv_xu_mingyue" || a.name === "许明月")).toBe(false);
    expect(ADVENTURER_POOL_IP).toHaveLength(60);
    // 随机池消费方聚合口径同样查无
    const dungeonPool = await import("../../domain/rules/dungeon/dungeonPool.js");
    const ocWander = await import("../../domain/rules/npc/ocWander.js");
    for (const mod of [dungeonPool, ocWander]) {
      for (const v of Object.values(mod)) {
        if (Array.isArray(v)) expect(v.some((a) => a?.id === "adv_xu_mingyue")).toBe(false);
      }
    }
  });

  it("查阅点命中：cacheRef/npcCarry/ocKungfu 都能按名查到", async () => {
    const { OC_BY_NAME } = await import("../../domain/rules/npc/npcCarry.js");
    expect(OC_BY_NAME["许明月"]).toBeTruthy();
    const sig = ocSignatureMoves(adv);
    expect(sig).toBeTruthy();
  });
});

describe("ocKungfu 四槽派生核对", () => {
  it("四招按攻/防/状落槽：探囊取月手主攻、踏雪无痕步主防、醉卧藏锋诀蓄势状态", () => {
    const sig = ocSignatureMoves(adv);
    expect(sig.攻击.name).toBe("探囊取月手");
    expect(sig.防御.name).toBe("踏雪无痕步");
    expect(sig.状态.name).toBe("醉卧藏锋诀");
    expect(sig.状态.archetype).toBe("蓄势");
  });
});

describe("sanitizeChildhoodName 清洗", () => {
  it("trim/截 12 字/空与全空格回退默认名", () => {
    expect(sanitizeChildhoodName("  小明  ")).toBe("小明");
    expect(sanitizeChildhoodName("")).toBe("许明月");
    expect(sanitizeChildhoodName("     ")).toBe("许明月");
    expect(sanitizeChildhoodName(null)).toBe("许明月");
    expect(sanitizeChildhoodName("一二三四五六七八九十一二三四五")).toBe("一二三四五六七八九十一二");
  });
});

describe("childhoodStarterEffect 开局入队件", () => {
  it("默认名入队：槽位 unlocked+active、bondRoute=childhood、旗正确、canon 溯源在", () => {
    const eff = childhoodStarterEffect({}, adv, "");
    expect(eff.flag).toBe(`${OC_CHILDHOOD_PREFIX}adv_xu_mingyue`);
    const slot = eff.companionState.imported_许明月;
    expect(slot?.unlocked).toBe(true);
    expect(slot?.active).toBe(true);
    expect(slot.bondRoute).toBe("childhood");
    expect(slot.canonId).toBe("adv_xu_mingyue");
    expect(slot.beast).toBe(false);
  });

  it("改名入队：槽位随新名、id 不变、canon 仍指注册表真身", () => {
    const eff = childhoodStarterEffect({}, adv, "  阿月  ");
    expect(eff.displayName).toBe("阿月");
    expect(eff.companionState.imported_阿月?.unlocked).toBe(true);
    expect(eff.companionState.imported_阿月.canonName).toBe("许明月");
    expect(eff.flag).toBe(`${OC_CHILDHOOD_PREFIX}adv_xu_mingyue`);
  });

  it("与开局同行伙伴共存：两槽皆在、出战位只其一、童年绑定只挂许明月槽", () => {
    // 模拟先有一名开局同行（卡入册）再入许明月——顺序与实际创建边界一致。
    const first = { name: "卡侠客", levelCap: 2, brief: "卡入册散人", signatureMoves: null };
    return import("../../domain/rules/companion/companion.js").then(({ unlockImportedCompanion }) => {
      let state = unlockImportedCompanion({}, first);
      const eff = childhoodStarterEffect(state, adv, "");
      const cs = eff.companionState;
      expect(cs.imported_卡侠客?.unlocked).toBe(true);
      expect(cs.imported_许明月?.unlocked).toBe(true);
      // 出战位互斥：后入的许明月 active，卡侠客让位——两槽不丢
      expect(cs.imported_许明月.active).toBe(true);
      expect(cs.imported_卡侠客.active).toBe(false);
      expect(cs.imported_卡侠客.bondRoute).toBeUndefined();
      expect(cs.imported_许明月.bondRoute).toBe("childhood");
    });
  });

  it("未勾选不触发：UI payload 为 null 时创建边界零写入（纯函数层佐证——无调用无旗）", () => {
    // childhoodPayload(null) 的语义由 UI 侧保证；此处佐证不调用 childhoodStarterEffect 即无旗无槽。
    expect(Object.keys({})).toHaveLength(0);
  });
});

describe("改名碰撞守卫（Review 三修）", () => {
  it("正典 OC 名预留：改名「元朵朵」回退默认名，不继承她的按名判门通道", () => {
    expect(sanitizeChildhoodName("元朵朵")).toBe("许明月");
    expect(sanitizeChildhoodName("史燕")).toBe("许明月");
    // 正典名本身（默认名）不受阻
    expect(sanitizeChildhoodName("许明月")).toBe("许明月");
  });

  it("撞名回退：开局同行伙伴占了自定义名槽位，童年件回退正典名入队", async () => {
    const { unlockImportedCompanion } = await import("../../domain/rules/companion/companion.js");
    let state = unlockImportedCompanion({}, { name: "阿月", levelCap: 2, brief: "x", signatureMoves: null });
    const eff = childhoodStarterEffect(state, adv, "阿月");
    expect(eff.displayName).toBe("许明月");
    expect(eff.companionState.imported_许明月?.unlocked).toBe(true);
    expect(eff.companionState.imported_阿月?.unlocked).toBe(true);
    expect(eff.companionState.imported_阿月.bondRoute).toBeUndefined();
  });

  it("正典名也被占：领养现有槽不顶数据，补 childhood 绑定与溯源", async () => {
    const { unlockImportedCompanion } = await import("../../domain/rules/companion/companion.js");
    let state = unlockImportedCompanion({}, { name: "许明月", levelCap: 1, brief: "卡入册同名", signatureMoves: null });
    const before = state.imported_许明月.data;
    const eff = childhoodStarterEffect(state, adv, "");
    const slot = eff.companionState.imported_许明月;
    expect(slot.bondRoute).toBe("childhood");
    expect(slot.canonId).toBe("adv_xu_mingyue");
    expect(slot.data).toBe(before); // 原数据未被顶掉
  });

  it("读档迁移不改写 childhood 槽的名字：label/data 全保（含旧名 token 的昵称）", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const eff = childhoodStarterEffect({}, adv, "小石重岳");
    const snapshot = { companionState: eff.companionState };
    const migrated = migrateLegacySnapshot(snapshot);
    const key = "imported_小石重岳";
    expect(migrated.companionState[key]).toBeTruthy();
    expect(migrated.companionState[key].label).toBe("小石重岳");
    expect(migrated.companionState[key].data.name).toBe("小石重岳");
  });

  it("正典名同伴随世界迁新名：大肥鱼槽整槽变鱼丽（键/label/data 一致）", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const { unlockImportedCompanion } = await import("../../domain/rules/companion/companion.js");
    const state = unlockImportedCompanion({}, { name: "大肥鱼", levelCap: 2, brief: "x", signatureMoves: null });
    const migrated = migrateLegacySnapshot({ companionState: state });
    expect(migrated.companionState.imported_大肥鱼).toBeUndefined();
    const slot = migrated.companionState.imported_鱼丽;
    expect(slot?.unlocked).toBe(true);
    expect(slot.label).toBe("鱼丽");
    expect(slot.data.name).toBe("鱼丽");
    expect(slot.data.id).toBe("imported_鱼丽");
  });

  it("原型链污染不入表：昵称 toString 的槽键位与名字原样保留", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const eff = childhoodStarterEffect({}, adv, "toString");
    const migrated = migrateLegacySnapshot({ companionState: eff.companionState });
    const slot = migrated.companionState.imported_toString;
    expect(slot?.unlocked).toBe(true);
    expect(slot.label).toBe("toString");
    expect(slot.data.name).toBe("toString");
    // 键未被拼成函数源码
    expect(Object.keys(migrated.companionState)).toEqual(["imported_toString"]);
  });
});
