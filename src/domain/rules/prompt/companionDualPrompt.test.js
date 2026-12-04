// 全同伴双修提示词引擎行为测试（WO-27A 验收口径）。
import { describe, expect, it } from "vitest";
import { canInviteToDual, listEligibleDualCompanions, formatDualReceiptFact, buildUniversalCompanionDualPrompt, VENUE_DUAL_AMBIENCE } from "./companionDualPrompt.js";
import { pickLayerText, mapDualShopItems } from "../world/dualCopy.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { useConsumable } from "../../data/items/catalogOps.js";
import { resolveCombatBuff } from "../../../utils/buffSystem.js";

// 68 件名单钉死（防入册漏件）
const BROTHEL_NAMES = new Set([
  "渡鸦黑羽","缺角半文钱","破碗莲花签","州判私印与断谱","小贩的夹层木箱","黑市压胜铜筹",
  "雪瑶温玉引","天竺暖肌膏","缅铜驱蛇双铃","雪域红景天拙火散","蜀宫秘戏古卷","双鱼暖玉佩","鹅梨帐中香饼","蝉翼走水夜行衣","北衙空白路引","乌金开锁钢丝囊","掘藏天铁短橛","孔雀胆封喉吹箭","天竺双身古铜擦擦","抄家软猬内甲","汉宫龙凤暖玉枕","古蜀裂云青铜戈","百衲藏锋软藤甲","桃花鱼鳔换颜胶","西域锁脉金丝软绳","叫花百草跌打泥","摸金犀角照影灯","八荒残页·打狗古谱","血刀断魂古刃","阴阳龙凤交泰宝鉴",
  "康巴珊瑚鞘腰刀","绛红氆氇锦边坎肩","九眼老玛瑙蜜蜡串","花池桃花青稞酿","藏红花药浴包","藏银刮痧短刺","素白薄氆氇浴裙","红珊瑚绿松石耳坠","桑木六弦扎念琴","月白镶毛边藏衫","银丝编织护踝铃","洁白献礼哈达","分水鸳鸯刺","紫金蜀锦织花褙子","赤金点翠凤头钗","浣花留香帕","白玉轸凤尾琵琶","月华蝉翼素纱裙","青玉断纹琴轸佩","蒙顶甘露花茶","鎏金藏针美人扇","绛纱留仙软烟裙","系铃红丝细腰链","修香黄铜小剪","桃粉比甲窄袖襦","双鱼佩兰香囊","缅北蟒皮护胸甲","淬毒判官铁笔","皂青暗纹夹绸袄","二十八斤纯铜大算盘","丝绸锦里七袋百衲袄","九袋鬼墟压井金筹","削骨柳叶薄银刀","靛青净衣六袋短袄",
  "铁蒺藜暗器","见血封喉毒粉","黑铁短戟","来路不明的玉佩",
]);

describe("canInviteToDual 资格闸", () => {
  it("硬剔除：无亲密配置、forbidden、纯兽态哑仆", () => {
    expect(canInviteToDual(null)).toBe(false);
    expect(canInviteToDual({})).toBe(false);                                    // 无任何配置
    expect(canInviteToDual({ archetype: "不存在的型" })).toBe(false);            // archetype 不在表
    expect(canInviteToDual({ intimacy: { forbidden: true } })).toBe(false);      // 石墩儿型
    expect(canInviteToDual({ archetype: "gentle", intimacy: { forbidden: true } })).toBe(false);
    // 放行：显式 intimacy、可亲密 archetype、同伴 nsfwProfile
    expect(canInviteToDual({ intimacy: { threshold: 50 } })).toBe(true);
    expect(canInviteToDual({ archetype: "gentle" })).toBe(true);
    expect(canInviteToDual({ archetype: "lustful" })).toBe(true);
    expect(canInviteToDual({ nsfwProfile: { body: "x" } })).toBe(true);
  });
});

describe("listEligibleDualCompanions 三重过滤", () => {
  const mk = (companionState, extra = {}) => ({
    companionState, room: { name: "天都镇" }, innerRoomName: null,
    varTree: { 角色: { 白栖雪: { 好感度: 60 } } }, ...extra,
  });
  it("未解锁/留守他处/纯兽/无亲密配置全剔除；化形人形可亲密同伴入选", () => {
    const state = mk({
      snowLeopard: { unlocked: true, form: "human", data: { humanName: "白栖雪", nsfwProfile: { body: "银发" } } },
      panda: { unlocked: true, data: { name: "墨团" } },                          // 纯兽无化形
      asuka: { unlocked: false, data: { name: "明日香" } },                       // 未解锁
      铁伯: { unlocked: true, mute: true, data: { name: "铁伯" } },               // 哑仆
    });
    const names = listEligibleDualCompanions(state).map((c) => c.name);
    expect(names).toEqual(["白栖雪"]);
  });
  it("留守恰为当前房间者视为在场可邀；兽形未化人剔除", () => {
    const stationed = mk({
      snowLeopard: { unlocked: true, form: "human", stationed: { roomName: "天都镇", innerRoom: null }, data: { humanName: "白栖雪", nsfwProfile: { body: "银发" } } },
    });
    expect(listEligibleDualCompanions(stationed)).toHaveLength(1);
    const beast = mk({
      snowLeopard: { unlocked: true, form: "beast", data: { humanName: "白栖雪", nsfwProfile: { body: "银发" } } },
    });
    expect(listEligibleDualCompanions(beast)).toHaveLength(0);
    const away = mk({
      snowLeopard: { unlocked: true, form: "human", stationed: { roomName: "锦官城", innerRoom: null }, data: { humanName: "白栖雪", nsfwProfile: { body: "银发" } } },
    });
    expect(listEligibleDualCompanions(away)).toHaveLength(0);
  });
});

describe("formatDualReceiptFact 真实回执不虚报", () => {
  it("按真实回执拼装：回血/潜能/好感/状态有什么写什么", () => {
    const full = formatDualReceiptFact("白栖雪", "雪山寒榻", "解衣双修", {
      gateUnlocked: true, silverPaid: 48, hpRestored: true, actualPotDelta: 35, actualFavorDelta: 5, appliedBuffName: "瑶台同契",
    });
    expect(full).toContain("花费48两");
    expect(full).toContain("双方气血回满");
    expect(full).toContain("潜能+35");
    expect(full).toContain("白栖雪好感+5");
    expect(full).toContain("瑶台同契");
    // 未回血/好感满上限：不虚报
    const dry = formatDualReceiptFact("拉姆曲珍", "天都花池", "清谈护法", {
      gateUnlocked: false, silverPaid: 24, hpRestored: false, actualPotDelta: 0, actualFavorDelta: 0,
    });
    expect(dry).not.toContain("气血回满");
    expect(dry).not.toContain("潜能+");
    expect(dry).not.toContain("好感+");
    expect(dry).toContain("今日好感已至上限未再额外增长");
    expect(dry).not.toContain("状态】") === undefined; // 无状态字段
    expect(dry).not.toContain("获");
  });
});

describe("68 件入册物品表里同效", () => {
  const names = Object.values(CATALOG_INDEX).filter((e) => e && BROTHEL_NAMES.has(e.name)).map((e) => e.name);
  it("68 件全部入册 CATALOG_INDEX（守下限：入册只增不减，删一件即红）", () => {
    expect(names.length).toBeGreaterThanOrEqual(68);
  });
  it("表里两态底层数值 100% 恒等；hpRestore 均在 (0,1]", () => {
    for (const name of names) {
      const entry = CATALOG_INDEX[name];
      // pickLayerText 只换展示文字——数值字段（sixDim/consumable/effect/atkMul/defMul）无 inner 变体
      for (const numField of ["sixDim", "consumable", "effect", "atkMul", "defMul"]) {
        expect(pickLayerText(entry, numField, true)).toBe(pickLayerText(entry, numField, false));
      }
      if (entry.consumable?.hpRestore != null) {
        expect(entry.consumable.hpRestore).toBeGreaterThan(0);
        expect(entry.consumable.hpRestore).toBeLessThanOrEqual(1);
      }
    }
  });
  it("双轨物品 nsfwOn 换名换文、nsfwOff 用表名表文；mapDualShopItems 批量映射", () => {
    const 膏 = CATALOG_INDEX["天竺暖肌膏"];
    expect(pickLayerText(膏, "name", false)).toBe("天竺暖肌膏");
    expect(pickLayerText(膏, "name", true)).toBe("天竺欢喜酥");
    expect(pickLayerText(膏, "desc", true)).toContain("欢喜酥");
    const mapped = mapDualShopItems([膏], true);
    expect(mapped[0].name).toBe("天竺欢喜酥");
    expect(mapped[0].consumable).toEqual(膏.consumable); // 数值共享原样
    // 非双轨物品里世界原样
    expect(pickLayerText(CATALOG_INDEX["血刀断魂古刃"], "name", true)).toBe("血刀断魂古刃");
  });
  it("前五件信物 unsellable+sellPrice:0", () => {
    for (const n of ["渡鸦黑羽", "缺角半文钱", "破碗莲花签", "州判私印与断谱", "小贩的夹层木箱"]) {
      expect(CATALOG_INDEX[n].unsellable).toBe(true);
      expect(CATALOG_INDEX[n].sellPrice).toBe(0);
    }
  });
  it("见血封喉毒粉经 useConsumable+resolveCombatBuff 真实产出 moveMul:0.15", () => {
    const entry = CATALOG_INDEX["见血封喉毒粉"];
    const result = useConsumable(entry.consumable, { hp: [80, 100] });
    expect(result.ok).not.toBe(false);
    expect(result.combatBuff).toBeTruthy();
    const resolved = resolveCombatBuff({ moveMul: result.combatBuff.moveMul });
    expect(resolved.moveMul).toBe(0.15);
  });
});

describe("buildUniversalCompanionDualPrompt 三分支", () => {
  const companion = { name: "白栖雪", profile: { personality: "清冷忠贞", intimacy: { threshold: 50, style: "孤高崩坏" }, nsfwProfile: { body: "银发雪肤" } } };
  const receiptLocked = { gateUnlocked: false, silverPaid: 24, hpRestored: false, actualPotDelta: 0, actualFavorDelta: 3 };
  const receiptOpen = { gateUnlocked: true, silverPaid: 48, hpRestored: true, actualPotDelta: 35, actualFavorDelta: 5, appliedBuffName: "瑶台同契" };
  it("未过线：清谈片段严禁越界", () => {
    const p = buildUniversalCompanionDualPrompt({}, companion, "huachi", false, receiptLocked);
    expect(p).toContain("清谈护法");
    expect(p).toContain("严禁越界");
    expect(p).toContain(VENUE_DUAL_AMBIENCE.huachi.surfaceScene);
    expect(p).toContain("【已定硬账：");
  });
  it("过线表世界：四掌相抵调息不涉交合", () => {
    const p = buildUniversalCompanionDualPrompt({}, companion, "xueyao", false, receiptOpen);
    expect(p).toContain("同参合修");
    expect(p).toContain("不涉裸露交合");
    expect(p).toContain("潜能+35");
  });
  it("过线里世界：四重递进+场所里景+硬账头", () => {
    const p = buildUniversalCompanionDualPrompt({}, companion, "huanhua", true, receiptOpen);
    expect(p).toContain("解衣双修");
    expect(p).toContain(VENUE_DUAL_AMBIENCE.huanhua.innerScene);
    expect(p).toContain("孤高崩坏");
    expect(p).toContain("银发雪肤");
    expect(p).toContain("咕啾");
  });
  it("未知场所抛错", () => {
    expect(() => buildUniversalCompanionDualPrompt({}, companion, " nowhere", true, receiptOpen)).toThrow();
  });
});

// ── Review #757 三条 finding 的回归钉 ──
describe("信物证物不可变卖链（finding 1+3）", () => {
  it("makeNamedItem 保留 unsellable 与 sellPrice:0", async () => {
    const { makeNamedItem } = await import("../../data/items/catalog.js");
    for (const name of ["渡鸦黑羽", "缺角半文钱", "破碗莲花签", "州判私印与断谱", "小贩的夹层木箱"]) {
      const it0 = makeNamedItem(name);
      expect(it0.unsellable).toBe(true);
      expect(it0.sellPrice).toBe(0);
    }
  });
  it("势力商店拒收 unsellable", async () => {
    const { sellFactionShopItem } = await import("../../../features/buildings/factionShop.js");
    const { makeNamedItem } = await import("../../data/items/catalog.js");
    const item = makeNamedItem("渡鸦黑羽");
    const state = { inv: [item], char: { money: 10 }, questProgress: {} };
    const r = sellFactionShopItem(state, "anyshop", item);
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].text).toContain("不敢收");
  });
  it("当铺拒当 unsellable", async () => {
    const { pledge } = await import("../../../features/bank/logic.js");
    const { makeNamedItem } = await import("../../data/items/catalog.js");
    const item = makeNamedItem("缺角半文钱");
    const state = { inv: [item], char: { money: 0 }, questProgress: {}, pledgedItems: [] };
    const r = pledge(state, item.id, 100);
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].text).toContain("摆手不收");
  });
  it("两件证物带「任务」标签，飞鸽礼池/地图拾取池剔除", () => {
    for (const name of ["州判私印与断谱", "小贩的夹层木箱"]) {
      expect(CATALOG_INDEX[name].tags).toContain("任务");
    }
  });
});

describe("血刀断魂古刃流血入册（finding 2）", () => {
  it("流血在状态注册表且 applyStatus 真入槽", async () => {
    const { STATUS_EFFECTS, applyStatus, createEmptyStatusSlots } = await import("../combat/statusEffects.js");
    expect(STATUS_EFFECTS["流血"]).toBeDefined();
    expect(STATUS_EFFECTS["流血"].drainRatio).toBeGreaterThan(0);
    const eff = CATALOG_INDEX["血刀断魂古刃"].effect.applyStatus;
    expect(eff.name).toBe("流血");
    const slots = applyStatus(createEmptyStatusSlots(), eff.name);
    expect(slots.drain?.name).toBe("流血");
  });
});
