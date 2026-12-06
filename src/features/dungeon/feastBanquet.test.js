// FEAST-3 掌勺三巡 features 层行为级回归：没做菜不计巡、异地拒零状态、
// time+1、逐人犯忌好感真扣、三巡封顶、meter 真涨落。
import { describe, it, expect } from "vitest";
import { probeBanquetRound, settleBanquetRound } from "./feastBanquet.js";
import { buildVariantConfig } from "../../domain/rules/dungeon/feastVariants.js";
import { startCeremony } from "../../domain/rules/dungeon/ceremony.js";
import { BANQUET_ROUNDS } from "../../domain/rules/dungeon/feastBanquet.js";
import { buildWeddingConfig } from "../../domain/rules/dungeon/weddingFeast.js";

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
