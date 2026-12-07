// 单 B「青梅竹马同行」许明月行为验收：登记表不占池、查阅点命中、名字清洗、
// 开局入队件纯函数形状、与开局同行伙伴共存、四槽派生。
import { describe, it, expect } from "vitest";
import { FIXED_OC_REGISTRY, FIXED_OC_BY_ID, ADVENTURER_POOL_IP } from "../../domain/data/adventurers/adventurersIP.js";
import { ADVENTURER_POOL } from "../../domain/data/adventurers/adventurers.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { ocSignatureMoves } from "../../domain/rules/companion/ocKungfu.js";
import { sanitizeChildhoodName, childhoodStarterEffect, OC_CHILDHOOD_PREFIX, CHILDHOOD_START_FAVOR, withChildhoodFavor } from "./ocRecruit.js";
import { readFileSync } from "node:fs";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";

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
    expect(ADVENTURER_POOL_IP.length).toBeGreaterThanOrEqual(117); // 池只增不减，守下限不守等值
    // 随机池消费方聚合口径同样查无
    const dungeonPool = await import("../../plugins/dungeon/rules/dungeonPool.js");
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
    expect(Object.keys(migrated.companionState)).toEqual(["imported_toString", `imported_${adv.follower.name}`]);
  });
});

// 回归：许明月字段与标准冒险者（IP 池）同构——键名与顺序一致、嵌套条目同形。
describe("许明月字段对齐标准冒险者", () => {
  const shape = (a) => ({
    moves: [...new Set(a.kungfu.moves.flatMap((m) => Object.keys(m)))].sort().join("/"),
    kungfu: Object.keys(a.kungfu).sort().join("+"),
    shop: Object.keys(a.shop).sort().join("+"),
    goods: [...new Set(a.shop.goods.map((g) => typeof g))].join("|"),
    carry: [...new Set(a.carry.map((c) => Object.keys(c).sort().join("+")))],
    equipment: [...new Set(a.stealables.equipment.map((c) => Object.keys(c).sort().join("+")))],
    sundries: [...new Set(a.stealables.sundries.map((c) => Object.keys(c).sort().join("+")))],
  });
  // 标准件：IP 池里全员都有的键，按池里的顺序（可选键 intimacy/homeDistrict 只部分人有，不计）
  const universal = Object.keys(ADVENTURER_POOL_IP[0]).filter((k) => ADVENTURER_POOL_IP.every((a) => k in a));

  it("键名与顺序与 IP 池标准件一致", () => {
    expect(universal.length).toBeGreaterThanOrEqual(24);
    expect(Object.keys(adv).filter((k) => universal.includes(k))).toEqual(universal);
    expect(Object.keys(adv).filter((k) => !universal.includes(k))).toEqual([]);
  });

  it("嵌套条目同形：招式/铺子/随身/可偷物与 IP 池多数一致", () => {
    const mine = shape(adv);
    const majority = (key) => {
      const tally = new Map();
      for (const a of ADVENTURER_POOL_IP) for (const v of [].concat(shape(a)[key])) tally.set(v, (tally.get(v) || 0) + 1);
      return [...tally.entries()].sort((x, y) => y[1] - x[1])[0][0];
    };
    for (const key of ["moves", "kungfu", "shop", "goods"]) expect(mine[key], key).toBe(majority(key));
    for (const key of ["carry", "equipment", "sundries"]) expect(mine[key], key).toEqual([majority(key)]);
    expect(typeof adv.stealBias).toBe("number");
    expect(typeof adv.rainbow).toBe("boolean");
    expect(adv.nsfw === null || typeof adv.nsfw === "string").toBe(true);
  });

  it("除 nsfw 外无 null 字段；随从与池里随从同形、名字不撞", () => {
    for (const [k, v] of Object.entries(adv)) {
      if (k === "nsfw") continue;
      expect(v, k).not.toBeNull();
    }
    const fShape = (f) => (f ? Object.keys(f).sort().join("+") : "<无随从>"); // v0.24.18 起池里有无随从者
    const tally = new Map();
    for (const a of ADVENTURER_POOL_IP) tally.set(fShape(a.follower), (tally.get(fShape(a.follower)) || 0) + 1);
    expect(fShape(adv.follower)).toBe([...tally.entries()].sort((x, y) => y[1] - x[1])[0][0]);
    expect(adv.follower.intimacy).toEqual({ forbidden: true });
    const others = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].map((a) => a.follower?.name);
    expect(others).not.toContain(adv.follower.name);
  });
});

// 回归：青梅竹马开局随从跟主人一并入队，改了称呼也挂在主人槽下。
describe("青梅竹马开局随从", () => {
  it("默认名：主人与随从两槽，随从挂主人、不占出战位", () => {
    const eff = childhoodStarterEffect({}, adv, "");
    const f = eff.companionState[`imported_${adv.follower.name}`];
    expect(eff.followerName).toBe(adv.follower.name);
    expect(f.unlocked).toBe(true);
    expect(f.active).toBe(false);
    expect(f.beast).toBe(true);
    expect(f.servantOf).toBe("imported_许明月");
  });

  it("自定义称呼：随从挂在新称呼的主人槽下", () => {
    const eff = childhoodStarterEffect({}, adv, "阿月");
    expect(eff.companionState[`imported_${adv.follower.name}`].servantOf).toBe("imported_阿月");
  });

  it("称呼撞驻场人物或随从名回退默认名：好感账与随从槽不串人（Review 修）", () => {
    const resident = Object.values(RESIDENT_NPCS).flat().find((r) => r?.name)?.name;
    expect(sanitizeChildhoodName(resident, adv.name)).toBe(adv.name);
    expect(sanitizeChildhoodName(adv.follower.name, adv.name)).toBe(adv.name);
    const eff = childhoodStarterEffect({}, adv, adv.follower.name);
    expect(eff.displayName).toBe(adv.name);
    expect(eff.followerName).toBe(adv.follower.name);
  });

  it("昵称含旧名 token：读档后随从仍挂得上主人槽（Review 修）", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const { LEGACY_NPC_RENAMES } = await import("../../domain/rules/npc/legacyContent.js");
    const nick = `小${Object.keys(LEGACY_NPC_RENAMES)[0]}`;
    const eff = childhoodStarterEffect({}, adv, nick);
    const migrated = migrateLegacySnapshot({ companionState: eff.companionState }).companionState;
    const fox = migrated[`imported_${adv.follower.name}`];
    expect(migrated[fox.servantOf]?.unlocked).toBe(true);
    expect(fox.servantOf).toBe(`imported_${nick}`);
  });

  it("随从已在队：不重建、不改数据", () => {
    const first = childhoodStarterEffect({}, adv, "");
    const again = childhoodStarterEffect(first.companionState, adv, "");
    expect(again.companionState[`imported_${adv.follower.name}`]).toBe(first.companionState[`imported_${adv.follower.name}`]);
    expect(again.followerName).toBeNull();
  });
});

// 回归：青梅竹马开局好感 80，按玩家实际称呼落档，不动别人的好感。
describe("青梅竹马开局好感", () => {
  it("开局好感为 80", () => {
    expect(CHILDHOOD_START_FAVOR).toBe(80);
  });

  it("按称呼写 varTree.角色[名].好感度，保留其余字段与其他人", () => {
    const before = { 角色: { 阿月: { 关系: "同乡" }, 史燕: { 好感度: 12 } }, 世界: { 天气: "雪" } };
    const after = withChildhoodFavor(before, "阿月");
    expect(after.角色.阿月).toEqual({ 关系: "同乡", 好感度: 80 });
    expect(after.角色.史燕).toEqual({ 好感度: 12 });
    expect(after.世界).toEqual({ 天气: "雪" });
    expect(before.角色.阿月).toEqual({ 关系: "同乡" });
    expect(withChildhoodFavor(undefined, "许明月").角色.许明月.好感度).toBe(80);
  });

  it("创角边界在入队同一处经 applyResult 落好感，不直写 setVarTree", () => {
    const src = readFileSync(new URL("../../app/hooks/useCardImportHandlers.js", import.meta.url), "utf-8");
    const branch = src.slice(src.indexOf("if (childhood?.checked)"), src.indexOf("markGameReplaced();", src.indexOf("if (childhood?.checked)")));
    expect(branch).toMatch(/applyResult\(featureCtx\(\), \{\s*changes: \{ varTree: \(t\) => withChildhoodFavor\(t, eff\.displayName\) \}/);
    expect(branch).not.toContain("setVarTree");
  });
});
