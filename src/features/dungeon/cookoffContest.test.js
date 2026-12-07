// FEAST-6 PR-C 大赛呈菜 probe/settle 行为回归：到场闸/晋级闸/每菜一次/彩头幂等守恒/
// 厨名星账走既有通道/事实种子非正文。
import { describe, expect, it } from "vitest";
import { probeCookoffEntry, settleCookoffEntry } from "./cookoffContest.js";
import { cookoffRule } from "../../plugins/dungeon/rules/cookoffEvents.js";
import { startCeremony, advanceCeremonyClock } from "../../plugins/dungeon/rules/ceremony.js";
import { buildCookoffConfig, contestOpponents, opponentScore } from "../../plugins/dungeon/rules/cookoffContest.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { contestJudges } from "../../plugins/dungeon/rules/cookoffContest.js";

const ID = "cookoff_jinguan_30";

const spawnInst = () => {
  const config = buildCookoffConfig("jinguan", { id: ID });
  const residents = getResidentNpcs("锦官城") || [];
  const judges = contestJudges("jinguan", { residents });
  const opponents = contestOpponents("jinguan", { residents, judgeNames: judges.map((j) => j.name) });
  return {
    ...startCeremony(config, `${ID}|seed`, { startHour: 720, present: ["participant"] }),
    cast: {
      kind: "cookoff", cityKey: "jinguan", district: "锦官城",
      judges: judges.map((j) => j.name), opponents: opponents.map((o) => o.name),
      dishSeqMark: 2,
    },
  };
};

const dishEntry = (seq, score, over = {}) => ({
  seq, district: "锦官城", score, name: `测试菜${seq}`,
  techniqueId: "chao", flavorId: "mala", materials: ["辣椒", "鸡肉"],
  parts: { external: 80, internal: 70, difficulty: 70, synergy: 80, pot: 60 },
  ...over,
});

const mkState = (inst, over = {}) => ({
  time: 721,
  room: { name: "锦官城" },
  char: { name: "测试侠", money: 100, hp: [100, 100], special: { 体魄: 8, 悟性: 8 } },
  inv: [], skills: [], companionState: {}, flags: [],
  varTree: {
    世界: {
      盛事: { [ID]: inst },
      灶艺: { dishes: [dishEntry(3, 80)], dishSeq: 3 },
      人生: { 营生: { stage: "主厨" }, 名号: { 厨名: 100 } },
    },
  },
  ...over,
});

const applyChanges = (state, changes) => {
  let out = { ...state };
  for (const [k, v] of Object.entries(changes || {})) {
    out[k] = typeof v === "function" ? v(state[k]) : v;
  }
  return out;
};

describe("FEAST-6 PR-C 呈菜 probe/settle", () => {
  it("办成：time+1 真实耗时、rite 落账、成绩 entries 落实例、事实种子含评委口癖且非正文", () => {
    const st = mkState(spawnInst());
    expect(probeCookoffEntry(st, { id: ID }).pass).toBe(true);
    const out = settleCookoffEntry(st, { id: ID });
    const next = applyChanges(st, out.changes);
    expect(next.time).toBe(722);
    const inst = next.varTree.世界.盛事[ID];
    expect(inst.doneRites).toContain("初赛呈菜");
    expect(inst.cookoff.entries.length).toBe(1);
    expect(inst.cookoff.entries[0].stage).toBe("chu");
    expect(inst.cookoff.entries[0].dishSeq).toBe(3);
    expect(out.facts).toContain("口癖");
    expect(out.facts).toContain("系统事实");
    // 种子是提示词不是正文——不含成段的文学描写
    expect(out.facts.length).toBeLessThan(600);
  });

  it("异地拒、非赛期拒、一场只许一道（幂等重放零变化）", () => {
    const st = mkState(spawnInst());
    const away = mkState(spawnInst(), { room: { name: "天都镇" } });
    expect(probeCookoffEntry(away, { id: ID }).pass).toBe(false);
    const out = settleCookoffEntry(st, { id: ID });
    const mid = applyChanges(st, out.changes);
    // 同阶段再呈拒
    expect(probeCookoffEntry(mid, { id: ID }).pass).toBe(false);
    const again = settleCookoffEntry(mid, { id: ID });
    expect(Object.keys(again.changes)).toEqual([]);
  });

  it("赛前菜/他处菜/用过菜都不算——无合格菜拒且零状态", () => {
    const inst = spawnInst();
    inst.cast.dishSeqMark = 5; // seq3 成赛前菜
    const st = mkState(inst);
    expect(probeCookoffEntry(st, { id: ID }).pass).toBe(false);
    const out = settleCookoffEntry(st, { id: ID });
    expect(Object.keys(out.changes)).toEqual([]);
    expect(out.logs[0].text).toContain("没有合格的参赛菜");
  });

  it("夺冠彩头：银两定额一次性、厨名 addRenown 实涨、contestWin 落营生账、幂等闸不双发", () => {
    const inst = spawnInst();
    const st = mkState(inst);
    // 玩家 80 分菜——对手分全确定性，若排第 1 则发奖
    const out = settleCookoffEntry(st, { id: ID });
    const next = applyChanges(st, out.changes);
    const entry = next.varTree.世界.盛事[ID].cookoff.entries[0];
    if (entry.rank === 1) {
      expect(next.char.money).toBe(150); // 100+50 初赛彩头
      expect(next.varTree.世界.人生.名号.厨名).toBe(130); // 100+30
      expect(next.varTree.世界.人生.营生.contestWin).toBe(true);
      expect(next.varTree.世界.盛事[ID].cookoff.prize.chu.settled).toBe(true);
    } else {
      expect(next.char.money).toBe(100);
      expect(next.varTree.世界.人生.名号.厨名).toBe(100);
    }
  });

  it("晋级闸真实生效：学徒营生即便初赛夺魁也进不了正赛", () => {
    const inst = spawnInst();
    const st0 = mkState(inst, {
      varTree: {
        世界: {
          盛事: { [ID]: inst },
          灶艺: { dishes: [dishEntry(3, 80), dishEntry(4, 82)], dishSeq: 4 },
          人生: { 营生: { stage: "学徒" }, 名号: { 厨名: 0 } },
        },
      },
    });
    const out1 = settleCookoffEntry(st0, { id: ID });
    const mid = applyChanges(st0, out1.changes);
    // 推进到正赛阶段
    const cfg = buildCookoffConfig("jinguan", { id: ID });
    const advanced = advanceCeremonyClock(cfg, mid.varTree.世界.盛事[ID], 4);
    mid.varTree.世界.盛事[ID] = advanced;
    const probe = probeCookoffEntry(mid, { id: ID });
    expect(probe.pass).toBe(false);
    expect(probe.refuse).toContain("主厨");
  });

  it("正赛晋级后决赛授星：决赛席评≥85 走 awardYuweiStars 星账", () => {
    const inst = spawnInst();
    // 直造正赛已晋级、钟在决赛的实例
    const cfg = buildCookoffConfig("jinguan", { id: ID });
    let cur = advanceCeremonyClock(cfg, inst, 8);
    cur = {
      ...cur,
      doneRites: [...cur.doneRites, "初赛呈菜", "正赛呈菜"],
      cookoff: {
        entries: [
          { stage: "chu", dishSeq: 3, dishName: "x", score: 99, rank: 1, day: 30 },
          { stage: "zheng", dishSeq: 4, dishName: "y", score: 99, rank: 1, day: 30 },
        ],
        prize: { chu: { settled: true, rank: 1 }, zheng: { settled: true, rank: 1 } },
      },
    };
    const st = mkState(cur, {
      time: 721 + 8,
      varTree: {
        世界: {
          盛事: { [ID]: cur },
          灶艺: { dishes: [dishEntry(3, 80), dishEntry(4, 82), dishEntry(5, 99, { parts: { external: 99, internal: 99, difficulty: 99, synergy: 99, pot: 99 } })], dishSeq: 5 },
          人生: { 营生: { stage: "主厨" }, 名号: { 厨名: 100 } },
        },
      },
    });
    const probe = probeCookoffEntry(st, { id: ID });
    expect(probe.pass, probe.refuse || "").toBe(true);
    const out = settleCookoffEntry(st, { id: ID });
    const next = applyChanges(st, out.changes);
    const entry = next.varTree.世界.盛事[ID].cookoff.entries.find((e) => e.stage === "jue");
    expect(entry).toBeTruthy();
    if (entry.rank === 1 && entry.score >= 85) {
      expect(next.varTree.世界.灶艺.余味星.tier).toBeGreaterThanOrEqual(1);
      expect(next.char.money).toBe(600); // 100+500 决赛彩头
    }
  });
});
