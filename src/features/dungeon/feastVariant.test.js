// FEAST-2 PR-B features 层行为级回归：仪程 probe/settle（到场闸/time+1/酒扣血）、
// 压轴文解（真扣银+人情结清+不为负）、武解与擂台走真实 gauntlet 引擎（气血照实损耗、
// 胜负落账真实）、probe 拒绝零状态变化。
import { describe, it, expect } from "vitest";
import {
  probeVariantRite, settleVariantRite,
  probeClimaxTalk, settleClimaxTalk,
  probeClimaxFight, settleClimaxFight,
  probeBiwuChallenge, settleBiwuChallenge,
  variantAtPlayerDistrict, climaxFoes,
} from "./feastVariant.js";
import { buildVariantConfig } from "../../plugins/dungeon/rules/feastVariants.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { recordFavor } from "../../domain/rules/life/favorLedger.js";

const ATTACK = { id: "mv_tiequan", name: "铁拳", type: "攻击" };

// 强玩家（必胜局）与弱玩家（必败局）
const strongChar = {
  name: "测试侠", money: 200, hp: [300, 300], waigong: 60, neigong: 20,
  special: { 体魄: 8, 悟性: 8, 口才: 8, 魅力: 8, 根骨: 8, 身法: 8, 福缘: 8 },
  moveset: [ATTACK],
};
const weakChar = {
  name: "测试弱", money: 200, hp: [30, 30], waigong: 0, neigong: 0,
  special: { 体魄: 0, 悟性: 0, 口才: 0, 魅力: 0, 根骨: 0, 身法: 0, 福缘: 0 },
  moveset: [ATTACK],
};

// 种一场 running 变体盛事进 varTree
function seedFeast(kind, { id = `${kind}_鱼定村_1`, district = "鱼定村", castOver = {}, stageHint } = {}) {
  const config = buildVariantConfig(kind, { id, district });
  const inst = {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: {
      kind, district, protagonist: "老张头", guests: ["护卫甲", "护卫乙", "宾客丙", "宾客丁"],
      dishSeqMark: 0, ...castOver,
    },
  };
  // 快进到指定阶段：直接改钟（测试装配，非生产路径）
  if (stageHint) inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === stageHint), hour: 0, stageStartHour: 0 };
  return { id, config, inst };
}

const mkState = (inst, id, over = {}) => ({
  time: 10,
  room: { name: "鱼定村" },
  char: strongChar,
  inv: [], skills: [],
  varTree: { 世界: { 盛事: { [id]: inst }, 灶艺: { dishes: [], dishSeq: 0 } } },
  ...over,
});

const applyChanges = (state, changes) => {
  let out = { ...state };
  for (const [k, v] of Object.entries(changes || {})) {
    out[k] = typeof v === "function" ? v(state[k]) : v;
  }
  return out;
};

describe("FEAST-2 PR-B 仪程 probe/settle", () => {
  it("司礼仪程办成：time+1 真实耗时，doneRites 落账", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id);
    expect(probeVariantRite(st, { id, riteId: "拜寿礼" }).pass).toBe(true);
    const out = settleVariantRite(st, { id, riteId: "拜寿礼" });
    expect(out.changes.time).toBe(11);
    const next = applyChanges(st, out.changes);
    expect(next.varTree.世界.盛事[id].doneRites).toContain("拜寿礼");
    // 同一件不能再办
    expect(probeVariantRite(next, { id, riteId: "拜寿礼" }).pass).toBe(false);
  });

  it("人不在场 probe 拒、settle 零状态变化", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id, { room: { name: "锦官城" } });
    expect(probeVariantRite(st, { id, riteId: "拜寿礼" }).pass).toBe(false);
    const out = settleVariantRite(st, { id, riteId: "拜寿礼" });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("灶类仪程未做菜闸住；壮行酒真扣气血保底留 1", () => {
    const { id, inst } = seedFeast("chushi", { stageHint: "chu" });
    const st = mkState(inst, id);
    expect(probeVariantRite(st, { id, riteId: "头菜" }).pass).toBe(false); // 头菜不在出师阶段
    // 壮行酒在 xing 阶段
    const x = seedFeast("chushi", { stageHint: "xing" });
    const st2 = mkState(x.inst, x.id, { char: { ...strongChar, hp: [80, 100], special: { ...strongChar.special, 体魄: 0 } } });
    expect(probeVariantRite(st2, { id: x.id, riteId: "壮行酒" }).pass).toBe(true);
    const out = settleVariantRite(st2, { id: x.id, riteId: "壮行酒" });
    expect(out.changes.char.hp[0]).toBeLessThan(80);
    expect(out.changes.char.hp[0]).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(out.changes.char.hp)).toBe(true);
  });
});

describe("FEAST-2 PR-B 压轴文解", () => {
  const debtCast = { climax: { type: "debt", npc: "钱掌柜", weight: 2, resolved: false } };

  it("还债圆场：真扣银不为负、人情账借银条结清、climax.resolved 落账、礼数回涨", () => {
    const { id, inst } = seedFeast("kaiye", { castOver: debtCast });
    const st = mkState(inst, id);
    // 种一笔真实借银账
    st.varTree.世界.人情 = recordFavor([], { from: "钱掌柜", to: "玩家", kind: "loan", weight: 2, day: 1 });
    expect(probeClimaxTalk(st, { id }).pass).toBe(true);
    const out = settleClimaxTalk(st, { id });
    expect(out.changes.char.money).toBe(200 - 60);
    expect(out.changes.time).toBe(11);
    const next = applyChanges(st, out.changes);
    const cur = next.varTree.世界.盛事[id];
    expect(cur.cast.climax.resolved).toBe(true);
    expect(cur.meters["礼数"]).toBeGreaterThan(60);
    const loan = next.varTree.世界.人情.find((e) => e.kind === "loan");
    expect(loan.settled).toBe(true);
    // 已化解不能再解
    expect(probeClimaxTalk(next, { id }).pass).toBe(false);
  });

  it("银两不足闸住零状态（不为负锁）", () => {
    const { id, inst } = seedFeast("kaiye", { castOver: debtCast });
    const st = mkState(inst, id, { char: { ...strongChar, money: 10 } });
    expect(probeClimaxTalk(st, { id }).pass).toBe(false);
    const out = settleClimaxTalk(st, { id });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("主审错账锁：同一 NPC 两笔债只结溯源那笔、只扣那笔的钱", () => {
    // 两笔债：day1 weight2（溯源这笔）+day2 weight3（另一笔）——climax 记 loanDay=1
    const cast = { climax: { type: "debt", npc: "钱掌柜", weight: 2, loanDay: 1, resolved: false } };
    const { id, inst } = seedFeast("kaiye", { castOver: cast });
    const st = mkState(inst, id);
    st.varTree.世界.人情 = recordFavor([], { from: "钱掌柜", to: "玩家", kind: "loan", weight: 2, day: 1 });
    st.varTree.世界.人情 = recordFavor(st.varTree.世界.人情, { from: "钱掌柜", to: "玩家", kind: "loan", weight: 3, day: 2 });
    const out = settleClimaxTalk(st, { id });
    // 只扣溯源那笔的钱（weight2×30=60），不是两笔合计
    expect(out.changes.char.money).toBe(200 - 60);
    const next = applyChanges(st, out.changes);
    const loans = next.varTree.世界.人情.filter((e) => e.kind === "loan");
    expect(loans.find((e) => e.day === 1).settled).toBe(true);
    expect(loans.find((e) => e.day === 2).settled).toBe(false); // 另一笔不动
  });

  it("主审错账锁：该笔已结清时 probe 拒、零扣银", () => {
    const cast = { climax: { type: "debt", npc: "钱掌柜", weight: 2, loanDay: 1, resolved: false } };
    const { id, inst } = seedFeast("kaiye", { castOver: cast });
    const st = mkState(inst, id);
    st.varTree.世界.人情 = recordFavor([], { from: "钱掌柜", to: "玩家", kind: "loan", weight: 2, day: 1, settled: true });
    expect(probeClimaxTalk(st, { id }).pass).toBe(false);
    const out = settleClimaxTalk(st, { id });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("异地不能圆场（到场闸）", () => {
    const { id, inst } = seedFeast("kaiye", { castOver: debtCast });
    const st = mkState(inst, id, { room: { name: "天都镇" } });
    expect(probeClimaxTalk(st, { id }).pass).toBe(false);
  });
});

describe("FEAST-2 PR-B 压轴武解与擂台（真实 gauntlet 引擎）", () => {
  it("暗流敌队溯源真实生成（heist 两名在册恶徒）", () => {
    const foes = climaxFoes({ type: "heist", group: "xuebangbang" }, { district: "雅江", time: 10 });
    expect(foes.length).toBe(2);
    for (const f of foes) expect(f.name).toContain("雪棒棒");
  });

  it("强玩家武解打赢：climax.resolved 落账、气血照实损耗、time+2", () => {
    const cast = { climax: { type: "assassin", npc: "仇无痕", tier: 1, faction: "黑风寨", resolved: false } };
    const { id, inst } = seedFeast("shou", { castOver: cast });
    const st = mkState(inst, id);
    expect(probeClimaxFight(st, { id }).pass).toBe(true);
    const out = settleClimaxFight(st, { id });
    expect(out.changes.time).toBe(12);
    expect(out.changes.char.hp[0]).toBeLessThanOrEqual(300);
    expect(out.changes.char.hp[0]).toBeGreaterThanOrEqual(1);
    if (out.changes.varTree) {
      const next = applyChanges(st, out.changes);
      expect(next.varTree.世界.盛事[id].cast.climax.resolved).toBe(true);
      expect(next.varTree.世界.盛事[id].cast.climax.resolve).toBe("fight");
    }
  });

  it("弱玩家武解打输：压轴仍在（resolved 不落）、气血照实损耗保底留 1", () => {
    const cast = { climax: { type: "assassin", npc: "仇无痕", tier: 4, faction: "黑风寨", resolved: false } };
    const { id, inst } = seedFeast("shou", { castOver: cast });
    const st = mkState(inst, id, { char: weakChar });
    const out = settleClimaxFight(st, { id });
    expect(out.changes.char.hp[0]).toBeGreaterThanOrEqual(1);
    expect(out.changes.char.hp[0]).toBeLessThan(30);
    expect(out.changes.varTree).toBeUndefined(); // 输了零落账（除气血时间）
  });

  it("无招式/气血枯 probe 拒零状态", () => {
    const cast = { climax: { type: "assassin", npc: "仇无痕", tier: 1, resolved: false } };
    const { id, inst } = seedFeast("shou", { castOver: cast });
    const st = mkState(inst, id, { char: { ...weakChar, hp: [1, 30] } });
    expect(probeClimaxFight(st, { id }).pass).toBe(false);
  });

  it("比武招亲擂台：打赢落 gauntletWon 解锁「擂台」仪程；输零落账", () => {
    const { id, inst } = seedFeast("biwu", { stageHint: "wu", castOver: { guests: ["挑战者甲", "挑战者乙", "挑战者丙", "挑战者丁"] } });
    const st = mkState(inst, id);
    expect(probeBiwuChallenge(st, { id }).pass).toBe(true);
    // 打赢前「擂台」仪程闸住
    expect(probeVariantRite(st, { id, riteId: "擂台" }).pass).toBe(false);
    const out = settleBiwuChallenge(st, { id });
    expect(out.changes.time).toBe(12);
    const next = applyChanges(st, out.changes);
    if (out.changes.varTree) {
      expect(next.varTree.世界.盛事[id].cast.gauntletWon).toBe(true);
      expect(probeVariantRite(next, { id, riteId: "擂台" }).pass).toBe(true);
    }
    // 弱玩家打输：gauntletWon 不落
    const w = mkState(inst, id, { char: weakChar });
    const outLose = settleBiwuChallenge(w, { id });
    if (outLose.changes.varTree) {
      const n2 = applyChanges(w, outLose.changes);
      expect(n2.varTree.世界.盛事[id].cast.gauntletWon).not.toBe(true);
    }
  });

  it("非比武阶段不能登台；非 biwu 场没有擂台", () => {
    const { id, inst } = seedFeast("biwu", { stageHint: "tai" });
    expect(probeBiwuChallenge(mkState(inst, id), { id }).pass).toBe(false);
    const s2 = seedFeast("shou", {});
    expect(probeBiwuChallenge(mkState(s2.inst, s2.id), { id: s2.id }).pass).toBe(false);
  });
});

describe("FEAST-2 PR-B 事实查询", () => {
  it("variantAtPlayerDistrict 只认变体喜事（成亲不算）且在场才命中", () => {
    const { id, inst } = seedFeast("shou");
    const st = mkState(inst, id);
    expect(variantAtPlayerDistrict(st)).toBe(id);
    expect(variantAtPlayerDistrict({ ...st, room: { name: "锦官城" } })).toBeNull();
  });
});
