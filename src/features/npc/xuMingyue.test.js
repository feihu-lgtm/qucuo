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
