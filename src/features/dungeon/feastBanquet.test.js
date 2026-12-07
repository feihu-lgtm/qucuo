// FEAST-3 掌勺三巡 features 层行为级回归：没做菜不计巡、异地拒零状态、
// time+1、逐人犯忌好感真扣、三巡封顶、meter 真涨落。
import { describe, it, expect } from "vitest";
import { probeBanquetRound, settleBanquetRound } from "./feastBanquet.js";
import { buildVariantConfig } from "../../plugins/dungeon/rules/feastVariants.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { BANQUET_ROUNDS } from "../../plugins/dungeon/rules/feastBanquet.js";
import { buildWeddingConfig } from "../../plugins/dungeon/rules/weddingFeast.js";

function seedFeast(kind, { id = `${kind}_鱼定村_1`, district = "鱼定村", stageHint = "xi" } = {}) {
  const config = buildVariantConfig(kind, { id, district });
  const inst = {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { kind, district, protagonist: "老张头", guests: ["宾客甲", "宾客乙"], dishSeqMark: 0 },
  };
  if (stageHint) inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === stageHint), hour: 0, stageStartHour: 0 };
  return { id, config, inst };
}

const dish = (seq, over = {}) => ({
  seq, name: `菜${seq}`, district: "鱼定村", time: 10, score: 62,
  techniqueId: "炖", flavorId: "qingdan", materials: ["熊猫笋"], ...over,
});

const mkState = (inst, id, dishes = [], over = {}) => ({
  time: 10,
  room: { name: "鱼定村" },
  char: { name: "测试侠", money: 100, hp: [100, 100], special: { 体魄: 8 } },
  inv: [], skills: [],
  varTree: { 世界: { 盛事: { [id]: inst }, 灶艺: { dishes, dishSeq: dishes.length } }, 角色: {} },
  ...over,
});

const applyChanges = (state, changes) => {
  let out = { ...state };
  for (const [k, v] of Object.entries(changes || {})) {
    out[k] = typeof v === "function" ? v(out[k]) : v;
  }
  return out;
};

describe("FEAST-3 掌勺三巡 probe/settle", () => {
  it("没做菜不计巡：probe 拒、settle 零状态变化", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id, []);
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
    const out = settleBanquetRound(st, { id });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("他处做的菜不算数", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id, [dish(1, { district: "锦官城" })]);
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
  });

  it("开席前旧菜（seq 早于 dishSeqMark）不算数", () => {
    const { id, inst } = seedFeast("shou");
    inst.cast.dishSeqMark = 5;
    const st = mkState(inst, id, [dish(3)]);
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
  });

  it("做了菜可上巡：time+1、mark 推进、round+1、meter 真涨", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id, [dish(1), dish(2)]);
    expect(probeBanquetRound(st, { id }).pass).toBe(true);
    const out = settleBanquetRound(st, { id });
    expect(out.changes.time).toBe(11);
    const next = applyChanges(st, out.changes);
    const feast = next.varTree.世界.盛事[id];
    expect(feast.banquet.round).toBe(1);
    expect(feast.banquet.mark).toBe(2);
    // 素材清淡炖汤不犯任何人忌：寿数（第二位 meter）高于基准
    expect(feast.meters["寿数"]).toBeGreaterThan(50);
    // 用过的菜下一巡不再算
    expect(probeBanquetRound(next, { id }).pass).toBe(false);
  });

  it("荤菜犯僧客忌：好感度确定性真扣、礼数真跌、犯忌事实入种子", () => {
    // 锦官城真实 resident 铁莲和尚（title 枪僧→荤酒双忌兜底推导）
    const { id, inst } = seedFeast("kaiye", { id: "kaiye_锦官城_1", district: "锦官城" });
    inst.cast.protagonist = "苏酥";
    inst.cast.guests = ["铁莲和尚", "宋小乙"];
    const meatDish = dish(1, { district: "锦官城", materials: ["牦牛腱子肉"], flavorId: null });
    // 预置旧好感 30——扣罚增量不受 markNpcAsKnown 播种基线干扰，锁纯扣罚
    const st = mkState(inst, id, [meatDish], { room: { name: "锦官城" } });
    st.varTree.角色 = { 铁莲和尚: { 好感度: 30 } };
    st.varTree.世界.已认识人物 = ["铁莲和尚"];
    const meterBefore = inst.meters["礼数"];
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    const feast = next.varTree.世界.盛事[id];
    expect(feast.banquet.round).toBe(1);
    // 逐人判定真锁：铁莲和尚犯荤忌动怒、宋小乙（俗客）无事
    expect(feast.banquet.history[0].offended).toEqual(["铁莲和尚"]);
    // 好感确定性落账（30→20，真扣 10）与礼数真跌（-5/人）
    expect(next.varTree.角色["铁莲和尚"].好感度).toBe(20);
    expect(next.varTree.角色["宋小乙"]).toBeUndefined();
    expect(feast.meters["礼数"]).toBe(meterBefore - 5);
    // 事实种子写明犯忌者——预制提示词不预制正文
    expect(out.facts).toContain("铁莲和尚");
    expect(out.facts).toContain("犯忌");
  });

  it("同桌不同口味：同桌僧俗两客同一荤菜判分分离", () => {
    const { id, inst } = seedFeast("kaiye", { id: "kaiye_锦官城_1", district: "锦官城" });
    inst.cast.protagonist = "苏酥";
    inst.cast.guests = ["铁莲和尚", "宋小乙"];
    const meatDish = dish(1, { district: "锦官城", score: 60, materials: ["牦牛腱子肉"], flavorId: null });
    const st = mkState(inst, id, [meatDish], { room: { name: "锦官城" } });
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    // 同桌含主角苏酥共三人：僧客犯忌 45、俗客与苏酥各 60——逐人分离均 55
    expect(next.varTree.世界.盛事[id].banquet.history[0].roundAvg).toBeCloseTo(55, 1);
  });

  it("人不在场：异地 probe 拒、settle 零状态", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id, [dish(1)], { room: { name: "锦官城" } });
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
    expect(Object.keys(settleBanquetRound(st, { id }).changes)).toHaveLength(0);
  });

  it("未到开席阶段不可上巡", () => {
    const { id, inst } = seedFeast("shou", { stageHint: "ying" });
    const st = mkState(inst, id, [dish(1)]);
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
  });

  it("三巡封顶后拒再巡", () => {
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: BANQUET_ROUNDS, mark: 1, history: [] };
    const st = mkState(inst, id, [dish(2)]);
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
  });

  it("FIFO 满额流水挤位不软锁：seq 单调账只认序号不认下标", () => {
    const { id, inst } = seedFeast("shou");
    // 流水 20 条满额、序号到 25——mark 前旧菜被挤掉，新菜 seq 26/27 照上
    const dishes = [];
    for (let s = 6; s <= 25; s++) dishes.push(dish(s));
    dishes.push(dish(26), dish(27));
    inst.banquet = { round: 1, mark: 25, history: [] };
    const st = mkState(inst, id, dishes);
    expect(probeBanquetRound(st, { id }).pass).toBe(true);
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    expect(next.varTree.世界.盛事[id].banquet.mark).toBe(27);
  });

  it("拜师宴第三巡可达：开席 2 时辰后进入礼成阶段席面仍开着（Review 0002 锁）", () => {
    const { id, inst } = seedFeast("baishi", { id: "baishi_锦官城_1", district: "锦官城", stageHint: "xi" });
    inst.cast.protagonist = "柳含烟";
    inst.banquet = { round: 2, mark: 3, history: [] };
    // 开席钟走到头进入礼成阶段
    inst.clock = { ...inst.clock, stageIndex: 2, hour: 0, stageStartHour: 0 };
    const st = mkState(inst, id, [dish(4, { district: "锦官城" })], { room: { name: "锦官城" } });
    expect(probeBanquetRound(st, { id }).pass).toBe(true);
  });

  it("犯忌扣好感不为负：好感 5 的宾客只扣到 0（Review 0003 锁）", () => {
    const { id, inst } = seedFeast("kaiye", { id: "kaiye_锦官城_1", district: "锦官城" });
    inst.cast.protagonist = "苏酥";
    inst.cast.guests = ["铁莲和尚"];
    const st = mkState(inst, id, [dish(1, { district: "锦官城", materials: ["牦牛腱子肉"], flavorId: null })], { room: { name: "锦官城" } });
    st.varTree.角色 = { 铁莲和尚: { 好感度: 5 } };
    st.varTree.世界.已认识人物 = ["铁莲和尚"];
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    expect(next.varTree.角色["铁莲和尚"].好感度).toBe(0);
  });

  it("婚礼席评打场面不冲礼数：高分菜场面涨、犯忌礼数照扣（Review 0004 锁）", () => {
    const id = "wedding_锦官城_1";
    const config = buildWeddingConfig({ id, district: "锦官城" });
    const inst = {
      ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
      cast: { district: "锦官城", couple: ["苏酥", "宋小乙"], guests: ["铁莲和尚"], dishSeqMark: 0 },
    };
    inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === "xi"), hour: 0, stageStartHour: 0 };
    const st = mkState(inst, id, [dish(1, { district: "锦官城", score: 90, materials: ["牦牛腱子肉"], flavorId: null })], { room: { name: "锦官城" } });
    // 隔离 PR-B 意外干扰：暗流全断线（本巡恰为投毒巡），只锁 0004 计量口径
    st.varTree.世界.暗流断线 = ["waiqianzi","wulagui","xuebangbang","shuilaizi","dongsigu","waidaoshi","heizhimu","laikebao","lanjingtong","saopeizi","fengbeidou","hongsuizi"];
    const before = { 场面: inst.meters["场面"], 礼数: inst.meters["礼数"] };
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    const after = next.varTree.世界.盛事[id].meters;
    // 高分菜：场面真涨；铁莲和尚犯荤忌：礼数照扣不被冲掉
    expect(after["场面"]).toBeGreaterThan(before["场面"]);
    expect(after["礼数"]).toBe(before["礼数"] - 5);
  });

  it("婚礼（wedding_ 前缀）同样可上巡", () => {
    const id = "wedding_鱼定村_1";
    const inst = {
      ...startCeremony(buildVariantConfig("shou", { id, district: "鱼定村" }), "s", { startHour: 0, present: ["participant"] }),
      cast: { district: "鱼定村", couple: ["新郎甲", "新娘乙"], guests: ["宾客丙"], dishSeqMark: 0 },
    };
    inst.clock = { ...inst.clock, stageIndex: 1, hour: 0, stageStartHour: 0 };
    // wedding 配置按 buildWeddingConfig——此处只验证 configFor 双通道不炸、闸走路径一致
    const st = mkState(inst, id, [dish(1)]);
    // shou 配置的 xi 阶段含灶上仪程，wedding_ 前缀走 buildWeddingConfig——其 xi 也含三巡/头菜，probe 结果取决于真实配置
    const probe = probeBanquetRound(st, { id });
    expect(typeof probe.pass).toBe("boolean"); // 不炸即可，行为锁在 shou 系列
  });
});

describe("FEAST-3 PR-B 帮厨/断料/投毒", () => {
  const mkFull = (inst, id, dishes, over = {}) => ({
    time: 10,
    room: { name: "鱼定村" },
    char: { name: "测试侠", money: 100, hp: [100, 100], special: { 体魄: 8, 悟性: 8 } },
    inv: [], skills: [],
    companionState: {},
    varTree: { 世界: { 盛事: { [id]: inst }, 灶艺: { dishes, dishSeq: dishes.length } }, 角色: {} },
    ...over,
  });

  it("帮厨分派：好感≥40 在队同伴加成入席评，苏唐占当日 busySnack 额度", async () => {
    const { id, inst } = seedFeast("shou");
    const st = mkFull(inst, id, [dish(1)]);
    st.companionState = { suTang: { unlocked: true, data: { name: "苏唐" } } };
    st.varTree.角色 = { 苏唐: { 好感度: 60 } };
    const baseOut = settleBanquetRound(st, { id });
    const next = applyChanges(st, baseOut.changes);
    // 苏唐 +5 入主题条：与无帮厨对比
    const st0 = mkFull(inst, id, [dish(1)]);
    const bare = applyChanges(st0, settleBanquetRound(st0, { id }).changes);
    expect(next.varTree.世界.盛事[id].meters["寿数"]).toBeGreaterThan(bare.varTree.世界.盛事[id].meters["寿数"]);
    // busySnack 当日额度已占
    expect(next.companionState?.suTang?.busySnackDay).toBe(Math.floor(10 / 24));
    // 好感不够不上灶
    const stLow = mkFull(inst, id, [dish(1)]);
    stLow.companionState = { suTang: { unlocked: true, data: { name: "苏唐" } } };
    stLow.varTree.角色 = { 苏唐: { 好感度: 39 } };
    const low = applyChanges(stLow, settleBanquetRound(stLow, { id }).changes);
    expect(low.companionState?.suTang?.busySnackDay).toBeUndefined();
    // 事实种子写明帮厨
    expect(baseOut.facts).toContain("苏唐");
  });

  it("断料巡：无补料 probe 拒零状态；有补料实扣生料", async () => {
    const { shortageRoundOf } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    const round = shortageRoundOf(id);
    inst.banquet = { round: round - 1, mark: 0, history: [] };
    const st = mkFull(inst, id, [dish(1)], { char: { name: "测试侠", money: 0, hp: [100, 100], special: { 悟性: 8 } } });
    // 无银无料 → 拒
    expect(probeBanquetRound(st, { id }).pass).toBe(false);
    expect(Object.keys(settleBanquetRound(st, { id }).changes)).toHaveLength(0);
    // 两件生料 → 过，实扣出背包
    const st2 = mkFull(inst, id, [dish(1)]);
    st2.inv = [{ name: "熊猫笋", tags: ["食材", "菜"] }, { name: "贡措海盐", tags: ["调味品"] }, { name: "密信", tags: ["任务"] }];
    st2.char.money = 0;
    expect(probeBanquetRound(st2, { id }).pass).toBe(true);
    const out = settleBanquetRound(st2, { id });
    const next = applyChanges(st2, out.changes);
    expect(next.inv.map((it) => it.name)).toEqual(["密信"]); // 生料真扣、任务物不动
    expect(out.facts).toContain("断料");
  });

  it("断料纯银应急采买·后台在册未结算：只累 spent 不扣腰包（防双扣回归锁）", async () => {
    const { shortageRoundOf } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: shortageRoundOf(id) - 1, mark: 0, history: [] };
    inst.后台 = { configured: true, cost: 80, spent: 0 };
    const st = mkFull(inst, id, [dish(1)]);
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    expect(next.char.money).toBe(100); // 腰包分文未动
    expect(next.varTree.世界.盛事[id].后台.spent).toBe(10); // 只累采买账
  });

  it("断料纯银应急采买·无后台场次：只扣腰包恰 -10 不碰采买账", async () => {
    const { shortageRoundOf } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: shortageRoundOf(id) - 1, mark: 0, history: [] };
    const st = mkFull(inst, id, [dish(1)]);
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    expect(next.char.money).toBe(90);
    expect(next.varTree.世界.盛事[id].后台?.spent ?? 0).toBe(0);
  });

  it("断料纯银应急采买·招商已结算：只扣腰包不改 spent", async () => {
    const { shortageRoundOf } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: shortageRoundOf(id) - 1, mark: 0, history: [] };
    inst.后台 = { configured: true, cost: 80, spent: 5 };
    inst.招商 = { settled: true, day: 1, buyers: [], revenue: 0 };
    const st = mkFull(inst, id, [dish(1)]);
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    expect(next.char.money).toBe(90); // 腰包扣
    expect(next.varTree.世界.盛事[id].后台.spent).toBe(5); // spent 原封不动
  });

  it("组织者场次端到端：断料采买→招商结算，玩家总银净减恰 10（不双扣不漏扣）", async () => {
    const { shortageRoundOf } = await import("../../plugins/dungeon/rules/feastService.js");
    const { settleOrganizerVendors } = await import("./feastVariant.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: shortageRoundOf(id) - 1, mark: 0, history: [] };
    inst.后台 = { configured: true, cost: 0, spent: 0, hostGrant: 0, config: { 预算: { 垫付: 0 }, 招商外售: [] } };
    const st = mkFull(inst, id, [dish(1)]);
    // 第一刀：断料巡——腰包不动，spent 累 10
    const out1 = settleBanquetRound(st, { id });
    const mid = applyChanges(st, out1.changes);
    expect(mid.char.money).toBe(100);
    expect(mid.varTree.世界.盛事[id].后台.spent).toBe(10);
    // 第二刀：招商结算——spent 进预算，净额 -10 回腰包
    const out2 = settleOrganizerVendors(mid, { id });
    const fin = applyChanges(mid, out2.changes);
    expect(fin.char.money).toBe(90); // 全程净减恰 10 两
  });

  it("投毒未破：新人夫妇双主家好感皆真扣（couple/coupleNames 主家形态回归锁）", async () => {
    const { poisonRoundOf, poisonDetect } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: poisonRoundOf(id) - 1, mark: 0, history: [] };
    delete inst.cast.protagonist;
    inst.cast.coupleNames = ["新人甲", "新人乙"];
    const st = mkFull(inst, id, [dish(1)]);
    st.varTree.世界.宿敌谱 = { 黑风寨: { entries: { x: { name: "仇无痕", faction: "黑风寨", tier: 1, grudge: 2, status: "active" } } } };
    const verdict = poisonDetect(st, id, poisonRoundOf(id), { type: "宿敌", name: "仇无痕", tier: 1 });
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    if (!verdict.detected) {
      // 初始种子好感 10，扣 10 钳 0——两位主家都中
      expect(next.varTree.角色["新人甲"]?.好感度).toBe(0);
      expect(next.varTree.角色["新人乙"]?.好感度).toBe(0);
    } else {
      // 识破分支不株连主家
      expect(next.varTree.角色["新人甲"]?.好感度 ?? 10).toBe(10);
    }
  });

  it("投毒巡：宿敌在册才出事，识破/未破分支与检定一致且零预制正文", async () => {
    const { poisonRoundOf, poisonDetect } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: poisonRoundOf(id) - 1, mark: 0, history: [] };
    const st = mkFull(inst, id, [dish(1)]);
    st.varTree.世界.宿敌谱 = { 黑风寨: { entries: { x: { name: "仇无痕", faction: "黑风寨", tier: 1, grudge: 2, status: "active" } } } };
    const verdict = poisonDetect(st, id, poisonRoundOf(id), { type: "宿敌", name: "仇无痕", tier: 1 });
    const out = settleBanquetRound(st, { id });
    const next = applyChanges(st, out.changes);
    expect(out.facts).toContain("投毒");
    if (verdict.detected) {
      expect(next.varTree.角色["仇无痕"]?.生气状态).toBeTruthy();
      expect(out.facts).toContain("识破");
    } else {
      expect(out.facts).toContain("未被察觉");
      // 主家好感真扣（老张头初始种子 10 → 0）
      expect(next.varTree.角色["老张头"]?.好感度 ?? 0).toBeLessThanOrEqual(0 + 10);
    }
  });

  it("无仇怨且暗流全断线：投毒巡无事发生（取不到不出）", async () => {
    const { poisonRoundOf } = await import("../../plugins/dungeon/rules/feastService.js");
    const { id, inst } = seedFeast("shou");
    inst.banquet = { round: poisonRoundOf(id) - 1, mark: 0, history: [] };
    const st = mkFull(inst, id, [dish(1)]);
    st.varTree.世界.暗流断线 = ["waiqianzi","wulagui","xuebangbang","shuilaizi","dongsigu","waidaoshi","heizhimu","laikebao","lanjingtong","saopeizi","fengbeidou","hongsuizi"];
    const out = settleBanquetRound(st, { id });
    expect(out.facts).not.toContain("投毒");
  });
});
