// customs 接线行为回归（调度三硬要求+四条验收）：
// ①每包至少一宴取对包；②必备缺失确定性扣分记事实行；③包禁忌只并入属该包宾客（异包不受）；
// ④势力 ripple 只挂玩家亲手行动终局一次、走既有 applyFactionRipple 账；
// ⑤种子只进 facts（提示词）不进日志正文；⑥旧档无包不炸。
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CUSTOMS, customsFor } from "../../plugins/dungeon/data/customs/index.js";
import {
  packForCast, requiredBanquetOf, packTaboosOf, missingRequired, dinerBelongsToPack, customsSeedFacts, packAnchoredAt, rippleTargetOf, townTargetOf,
} from "./customsWiring.js";
import { probeBanquetRound, settleBanquetRound } from "./feastBanquet.js";
import { buildVariantConfig } from "../../plugins/dungeon/rules/feastVariants.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { FUNERAL_KIND } from "../../plugins/dungeon/rules/funeralVariants.js";
import { allResidentNpcs } from "../../domain/data/npc/residentNpcs.js";

const dish = (seq, over = {}) => ({
  seq, name: `菜${seq}`, district: "鱼定村", time: 10, score: 62,
  techniqueId: "炖", flavorId: "qingdan", materials: ["熊猫笋"], ...over,
});
const applyChanges = (state, changes) => {
  let out = { ...state };
  for (const [k, v] of Object.entries(changes || {})) {
    out[k] = typeof v === "function" ? v(out[k]) : v;
  }
  return out;
};
function seedFeast(kind, { id = `${kind}_鱼定村_1`, district = "鱼定村", stageHint = "xi", cast = {} } = {}) {
  const config = buildVariantConfig(kind, { id, district });
  const inst = {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { kind, district, protagonist: "老张头", guests: ["宾客甲", "宾客乙"], dishSeqMark: 0, ...cast },
  };
  if (stageHint) inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === stageHint), hour: 0, stageStartHour: 0 };
  return { id, config, inst };
}
const mkState = (inst, id, dishes = [], over = {}) => ({
  time: 10,
  room: { name: inst.cast?.district || "鱼定村" },
  char: { name: "测试侠", money: 100, hp: [100, 100], special: { 体魄: 8 } },
  inv: [], skills: [],
  varTree: { 世界: { 盛事: { [id]: inst }, 灶艺: { dishes, dishSeq: dishes.length } }, 角色: {} },
  ...over,
});
// 把宴事推到最后一巡前夜：round=2、mark 已吃进旧菜
const atFinalRound = (inst, mark) => {
  inst.banquet = { round: 2, mark, history: [
    { round: 1, dishSeqs: [], roundAvg: 50, offended: [] },
    { round: 2, dishSeqs: [], roundAvg: 50, offended: [] },
  ] };
  return inst;
};

describe("customs 接线·包定位与名录", () => {
  it("19 包每包至少一宴取对包（faction 与 aliases 全命中）", () => {
    for (const c of CUSTOMS) {
      expect(packForCast({ district: c.faction })?.id, `${c.id} faction 定位`).toBe(c.id);
      for (const alias of c.aliases || []) {
        expect(packForCast({ district: alias })?.id, `${c.id} alias ${alias}`).toBe(c.id);
      }
    }
  });
  it("19 包每包至少一个真实名册主家能经 packForCast 取到（调度裁决回归）", () => {
    for (const c of CUSTOMS) {
      const host = allResidentNpcs().find((npc) => {
        const cast = { district: npc.homeDistrict, protagonist: npc.name };
        return packForCast(cast)?.id === c.id;
      });
      expect(host, `${c.id} 无名册主家可取到`).toBeTruthy();
    }
  });
  it("主家 faction 优先于据点：青城派主家在锦官城办宴取青城包", () => {
    const qc = allResidentNpcs().find((n) => n.faction === "青城派");
    expect(qc, "名册须有青城派人物").toBeTruthy();
    expect(packForCast({ district: "锦官城", protagonist: qc.name })?.id).toBe("qingcheng_emei");
    // 死者不作主家：deceased 不参与定位
    expect(packForCast({ district: "无名小村", deceased: qc.name })).toBe(null);
  });
  it("cast.faction 兜底定位；无包旧档返回 null 不炸", () => {
    expect(packForCast({ district: "无名小村", faction: "喇嘛庙" })?.id).toBe("lama");
    expect(packForCast({ district: "无名小村" })).toBe(null);
    expect(packForCast(null)).toBe(null);
    expect(requiredBanquetOf(null, "shou")).toEqual([]);
    expect(customsSeedFacts(null, "shou")).toEqual([]);
  });
  it("必备名录比对确定性：菜名包含必备词即命中，缺的全列出", () => {
    const req = ["青稞酒", "手抓羊肉"];
    expect(missingRequired(["青稞酒敬上", "别的菜"], req)).toEqual(["手抓羊肉"]);
    expect(missingRequired(["青稞酒", "手抓羊肉一盘"], req)).toEqual([]);
  });
  it("种子行只含短词组拼接（提示词种子形状）", () => {
    const lines = customsSeedFacts(customsFor("喇嘛庙"), "shou");
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.startsWith("风俗种子"))).toBe(true);
  });
});

describe("customs 接线·掌勺终局（玩家亲手行动）", () => {
  it("三巡圆满：必备全缺——每道 -3 记 meterLog 事实行、customsSettled 幂等、势力 ripple 入既有账", () => {
    const { id, inst } = seedFeast("shou");
    atFinalRound(inst, 0);
    const st = mkState(inst, id, [dish(1), dish(2), dish(3)]);
    expect(probeBanquetRound(st, { id }).pass).toBe(true);
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    const feast = next.varTree.世界.盛事[id];
    expect(feast.banquet.round).toBe(3);
    expect(feast.customsSettled).toBe(true);
    // 鱼定村 feast 必备 4 项全缺 → 寿数扣 4×3=12（基准 50 起）
    expect(feast.customsMissing).toEqual(["老孙饭馆的糌粑", "青稞酒", "手抓羊肉", "醪糟红糖羹"]);
    const logs = (feast.meterLog || []).filter((m) => String(m.reason || "").startsWith("缺必备席面"));
    expect(logs).toHaveLength(4);
    // 势力 ripple：鱼定村声誉 +2 走既有势力账
    expect(next.varTree.世界.势力声誉?.["鱼定村"]).toBe(2);
    // 幂等：三巡已毕 probe 拒，重跑 zero ripple 翻倍
    expect(probeBanquetRound(next, { id }).pass).toBe(false);
  });
  it("必备菜真上席则不扣：菜名包含必备词命中", () => {
    const { id, inst } = seedFeast("shou");
    // 前两巡已上齐三样必备（seq10-12 吃进 mark），末巡补醪糟红糖羹——四样全命中
    inst.banquet = { round: 2, mark: 12, history: [
      { round: 1, dishSeqs: [10, 11], roundAvg: 55, offended: [] },
      { round: 2, dishSeqs: [12], roundAvg: 55, offended: [] },
    ] };
    const st = mkState(inst, id, [
      dish(10, { name: "青稞酒敬宾客" }), dish(11, { name: "手抓羊肉大盘" }),
      dish(12, { name: "老孙饭馆的糌粑" }), dish(13, { name: "醪糟红糖羹" }),
    ]);
    const next = applyChanges(st, settleBanquetRound(st, { id }).changes);
    const feast = next.varTree.世界.盛事[id];
    expect(feast.customsMissing).toEqual([]);
    expect((feast.meterLog || []).filter((m) => String(m.reason || "").startsWith("缺必备席面"))).toHaveLength(0);
  });
  it("facts 提示词含种子与缺失事实；无任何日志正文带种子词", () => {
    const { id, inst } = seedFeast("shou");
    atFinalRound(inst, 0);
    const st = mkState(inst, id, [dish(1)]);
    const out = settleBanquetRound(st, { id });
    expect(out.facts).toContain("风俗种子");
    expect(out.facts).toContain("必备席面缺失");
    for (const line of out.logs || []) expect(line.text || "").not.toContain("风俗种子");
  });
});

describe("customs 接线·禁忌只并入属该包宾客", () => {
  const mkLamaFeast = () => {
    const config = buildVariantConfig("shou", { id: "shou_喇嘛庙_1", district: "喇嘛庙" });
    const inst = {
      ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
      cast: { kind: "shou", district: "喇嘛庙", protagonist: "喇嘛阿卡", guests: ["宾客甲"], dishSeqMark: 0 },
    };
    inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === "xi"), hour: 0, stageStartHour: 0 };
    return { id: "shou_喇嘛庙_1", config, inst };
  };
  const meatDish = (seq) => dish(seq, { district: "喇嘛庙", name: `红烧肉${seq}`, materials: ["野猪肉"], techniqueId: "烧", flavorId: "xiangla" });

  it("喇嘛庙席：属包宾客（档案取不着的本地人）荤菜犯忌——好感真扣礼数真跌", () => {
    const { id, inst } = mkLamaFeast();
    const st = mkState(inst, id, [meatDish(1)], { room: { name: "喇嘛庙" } });
    const out = settleBanquetRound(st, { id });
    expect(out.facts).toContain("犯忌动怒的宾客");
    const next = applyChanges(st, out.changes);
    expect(next.varTree.角色?.["喇嘛阿卡"]?.好感度).toBe(0); // 0 起扣 10 夹 0
  });
  it("同桌异包宾客不受该禁忌：dinerBelongsToPack 判定", () => {
    const pack = customsFor("喇嘛庙");
    expect(dinerBelongsToPack({ faction: "喇嘛庙" }, pack, "喇嘛庙")).toBe(true);
    expect(dinerBelongsToPack({ homeDistrict: "喇嘛庙" }, pack, "喇嘛庙")).toBe(true);
    expect(dinerBelongsToPack({ faction: "青城派", homeDistrict: "天都镇" }, pack, "喇嘛庙")).toBe(false);
    expect(dinerBelongsToPack({}, pack, "喇嘛庙")).toBe(false);
  });
});

describe("customs 接线·Review 二轮回归", () => {
  it("0001 峨眉主家在锦官城办宴：锦官城本地宾客不背峨眉忌口（不套全桌）", () => {
    const pack = customsFor("青城派");
    // 锦官城本地人：faction/homeDistrict 均不命中青城/峨眉 → 非本包人
    expect(dinerBelongsToPack({ faction: "锦官城", homeDistrict: "锦官城" }, pack)).toBe(false);
    // 青城派本人才背
    expect(dinerBelongsToPack({ faction: "青城派" }, pack)).toBe(true);
    expect(dinerBelongsToPack({ faction: "峨眉派" }, pack)).toBe(true);
    // 包锚点判定：faction 包外办宴，档案取不着的宾客不株连
    expect(packAnchoredAt(pack, "锦官城")).toBe(false);
    expect(packAnchoredAt(customsFor("锦官城"), "锦官城")).toBe(true);
  });
  it("0001 行为级：青城主家锦官城设席，荤菜犯忌名单不含锦官城本地宾客", () => {
    const qc = allResidentNpcs().find((n) => n.faction === "青城派");
    const local = allResidentNpcs().find((n) => n.homeDistrict === "锦官城" && !["青城派", "峨眉派"].includes(n.faction));
    expect(qc && local, "名册须有青城派与锦官城本地人物").toBeTruthy();
    const config = buildVariantConfig("shou", { id: "shou_锦官城_9", district: "锦官城" });
    const inst = {
      ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
      cast: { kind: "shou", district: "锦官城", protagonist: qc.name, guests: [local.name], dishSeqMark: 0 },
    };
    inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === "xi"), hour: 0, stageStartHour: 0 };
    const id = "shou_锦官城_9";
    const st = mkState(inst, id, [dish(1, { district: "锦官城", name: "红烧肘子", materials: ["野猪肉"], techniqueId: "烧", flavorId: "xiangla" })], { room: { name: "锦官城" } });
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    // 青城主家犯忌动怒，锦官城本地宾客不背忌口
    expect(next.varTree.角色?.[local.name]?.好感度 ?? 0, "本地宾客好感不得因主家忌口被扣").not.toBeLessThan(0);
    expect(out.facts || "").not.toContain(`犯忌动怒的宾客：${local.name}`);
    const feast = next.varTree.世界.盛事[id];
    expect((feast.meterLog || []).filter((m) => m.reason === "席面犯忌").length <= 1).toBe(true);
  });
  it("0003 ripple 只落 factionWeb 真实节点：唐门族宴赏唐门不赏地名；无节点城镇不空挂", () => {
    const tang = customsFor("唐门");
    expect(rippleTargetOf(tang)).toBe("唐门");
    expect(rippleTargetOf(customsFor("鱼定村"))).toBe("鱼定村");
    expect(rippleTargetOf(customsFor("天都镇"))).toBe(null);
    // 审计补链：丹霞城落坐地势力萨迦世家（与店铺价格同源）；天都镇无坐地势力，改落城镇声望（townRep.test.js）
    expect(rippleTargetOf(customsFor("丹霞城"))).toBe("萨迦世家");
    expect([townTargetOf(customsFor("天都镇")), townTargetOf(customsFor("丹霞城"))]).toEqual(["天都镇", null]);
    expect(rippleTargetOf(null)).toBe(null);
  });
  it("0002 唐门主家在锦官城办宴：取唐堡包不取锦官城包", () => {
    const tang = allResidentNpcs().find((n) => n.faction === "唐门" || n.faction === "唐门二房");
    expect(tang, "名册须有唐门人物").toBeTruthy();
    expect(packForCast({ district: "锦官城", protagonist: tang.name })?.id).toBe("tangmen");
    expect(customsFor("唐门")?.id).toBe("tangmen");
  });
});

describe("customs 接线·护栏", () => {
  it("世界规则自动散席/未到场零 ripple：applyFactionRipple 只在掌勺 settle 一处接线", () => {
    const src = (f) => readFileSync(f, "utf8");
    const hits = [
      "src/features/dungeon/feastBanquet.js",
      "src/features/dungeon/customsWiring.js",
    ];
    // 扫描盛事相关链：lifeEventsRule/ceremony/feastVariant/funeralFeud 不得直调 ripple
    for (const f of [
      "src/plugins/dungeon/rules/lifeEventsRule.js",
      "src/plugins/dungeon/rules/ceremony.js",
      "src/features/dungeon/feastVariant.js",
      "src/features/dungeon/funeralFeud.js",
    ]) {
      expect(src(f), f).not.toContain("applyFactionRipple");
    }
    expect(src(hits[0])).toContain("applyFactionRipple");
  });
  it("Review 0001：主奖励按实际场地落账——焚风渡办丹霞包归噶举山人，丹霞城办归萨迦世家（两地存盘）", () => {
    const settleAt = (district) => {
      const id = `shou_${district}_1`;
      const config = buildVariantConfig("shou", { id, district });
      const inst = {
        ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
        cast: { kind: "shou", district, protagonist: "老张头", guests: [], dishSeqMark: 0 },
      };
      inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === "xi"), hour: 0, stageStartHour: 0 };
      atFinalRound(inst, 0);
      const st = mkState(inst, id, [dish(1, { district })], { room: { name: district } });
      return applyChanges(st, settleBanquetRound(st, { id }).changes).varTree.世界;
    };
    const fenfeng = settleAt("焚风渡");
    expect(fenfeng.势力声誉?.["噶举山人"]).toBe(2);
    expect(fenfeng.势力声誉?.["萨迦世家"] ?? 0).toBeLessThan(2);
    const danxia = settleAt("丹霞城");
    expect(danxia.势力声誉?.["萨迦世家"]).toBe(2);
    expect(danxia.势力声誉?.["噶举山人"] ?? 0).toBeLessThan(2);
  });
  it("明确势力包不随场地改归属；场地不在包锚点时照旧", () => {
    expect(rippleTargetOf(customsFor("喇嘛庙"), "锦官城")).toBe("喇嘛庙");
    expect(rippleTargetOf(customsFor("丹霞城"), "焚风渡")).toBe("噶举山人");
    expect(rippleTargetOf(customsFor("丹霞城"), "锦官城")).toBe("萨迦世家");
    expect(townTargetOf(customsFor("天都镇"), "天都镇")).toBe("天都镇");
  });
  it("旧档无包宴席照常三巡不炸、无种子无 ripple", () => {
    const config = buildVariantConfig("shou", { id: "shou_无名小村_1", district: "无名小村" });
    const inst = {
      ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
      cast: { kind: "shou", district: "无名小村", protagonist: "老张头", guests: [], dishSeqMark: 0 },
    };
    inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === "xi"), hour: 0, stageStartHour: 0 };
    atFinalRound(inst, 0);
    const id = "shou_无名小村_1";
    const st = mkState(inst, id, [dish(1, { district: "无名小村" })], { room: { name: "无名小村" } });
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    const feast = next.varTree.世界.盛事[id];
    expect(feast.banquet.round).toBe(3);
    expect(feast.customsSettled).toBe(true);
    expect(feast.customsMissing).toEqual([]);
    expect(next.varTree.世界.势力声誉?.["无名小村"]).toBeUndefined();
    expect(out.facts || "").not.toContain("风俗种子");
  });
  it("白事席取 funeral 侧名录与禁忌", () => {
    const pack = customsFor("喇嘛庙");
    expect(requiredBanquetOf(pack, FUNERAL_KIND)).toEqual(["喇嘛庙罗汉全席", "酥油茶"]);
    expect(packTaboosOf(pack, FUNERAL_KIND)).toEqual(["荤腥", "酒"]);
    expect(requiredBanquetOf(pack, "shou")).toContain("甜奶茶");
  });
});
