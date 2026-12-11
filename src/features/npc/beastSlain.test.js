// 禽畜被打死：不发丧讯、老档清掉禽畜白事与吊唁约定；教训畜生的委托只认打服，打死即作废。
import { describe, expect, it } from "vitest";
import { settleNpcDuel } from "./settleDuel.js";
import { scanWorldNewsReasons } from "../../domain/rules/letters/worldNews.js";
import { migrateLegacySnapshot } from "../../domain/rules/npc/legacyContent.js";
import { BEAST_NAMES, isBeast } from "../../domain/data/npc/beastNames.js";

const T = (day, hour = 10) => day * 24 + hour;
const rooster = { id: "resident_dagongji", name: "大公鸡", beast: true, cannotSpeak: true, levelCap: 1, carriedItems: [] };

const baseState = (extra = {}) => ({
  time: T(12),
  char: { name: "陈狐", hp: [100, 100], money: 10, special: { 气运: 5 } },
  room: { name: "鱼定村", npcs: [rooster] },
  inv: [],
  flags: [],
  pot: 0,
  questProgress: {},
  varTree: { 世界: { 威望: 10, 生死: {}, 已认识人物: ["苏唐", "老孙"] }, 角色: { 苏唐: { 好感度: 60 }, 老孙: { 好感度: 60 } } },
  ...extra,
});

const punishRooster = {
  rq_beast_bully_老孙_大公鸡: {
    active: true, count: 0,
    snapshot: { radiant: true, quirk: true, variant: "beast_bully", kind: "punish", title: "替老孙出口恶气", giver: "老孙", target: { name: "大公鸡", district: "鱼定村" } },
  },
};

describe("禽畜名册", () => {
  it("村口大公鸡在册，人不在册", () => {
    expect(BEAST_NAMES.has("大公鸡")).toBe(true);
    expect(isBeast("大公鸡")).toBe(true);
    expect(isBeast("老孙")).toBe(false);
    expect(isBeast({ name: "无名野狼", beast: true })).toBe(true);
  });
});

describe("禽畜横死不发丧讯", () => {
  it("生死战打死大公鸡：生死簿带 beast，江湖大事里没有它的丧讯", () => {
    const state = baseState();
    const res = settleNpcDuel(state, rooster, { outcome: "win", lethal: true, spare: false, rng: () => 0.2 });
    const tree = res.changes.varTree(state.varTree);
    expect(tree.世界.生死.大公鸡.beast).toBe(true);
    const obits = scanWorldNewsReasons({ ...state, varTree: tree }).filter((c) => c.reason === "obituary");
    expect(obits).toEqual([]);
  });

  it("名册里没有的临时兽类，凭档案上的 beast 标记同样入簿带标记", () => {
    const wolf = { id: "tmp_wolf", name: "瘸腿老狼", beast: true, levelCap: 1, carriedItems: [] };
    const state = baseState({ room: { name: "大草甸", npcs: [wolf] } });
    const res = settleNpcDuel(state, wolf, { outcome: "win", lethal: true, spare: false, rng: () => 0.2 });
    const tree = res.changes.varTree(state.varTree);
    expect(tree.世界.生死.瘸腿老狼.beast).toBe(true);
  });
});

describe("教训畜生的委托只认打服", () => {
  it("切磋打赢大公鸡：委托办妥", () => {
    const state = baseState({ questProgress: punishRooster });
    const res = settleNpcDuel(state, rooster, { outcome: "win", lethal: false, rng: () => 0.2 });
    const qp = res.changes.questProgress(state.questProgress);
    expect(qp.rq_beast_bully_老孙_大公鸡.count).toBe(1);
    expect(qp.rq_beast_bully_老孙_大公鸡.active).toBe(true);
  });

  it("生死战打死大公鸡：委托作废，不算办妥", () => {
    const state = baseState({ questProgress: punishRooster });
    const res = settleNpcDuel(state, rooster, { outcome: "win", lethal: true, spare: false, rng: () => 0.2 });
    const qp = res.changes.questProgress(state.questProgress);
    expect(qp.rq_beast_bully_老孙_大公鸡.active).toBe(false);
    expect(qp.rq_beast_bully_老孙_大公鸡.failed).toBe("slain");
    expect(qp.rq_beast_bully_老孙_大公鸡.count || 0).toBe(0);
    expect(res.logs.some((l) => /作废/.test(l.text))).toBe(true);
  });

  it("生死战赢了但手下留情：仍算打服", () => {
    const state = baseState({ questProgress: punishRooster });
    const res = settleNpcDuel(state, rooster, { outcome: "win", lethal: true, spare: true, rng: () => 0.2 });
    const qp = res.changes.questProgress(state.questProgress);
    expect(qp.rq_beast_bully_老孙_大公鸡.count).toBe(1);
  });
});

describe("老档清洗禽畜白事", () => {
  it("在办的大公鸡白事收口，它的吊唁约定作废，别人的白事与约会不动", () => {
    const legacy = {
      inv: [],
      varTree: {
        世界: {
          生死: { 大公鸡: { status: "dying", turn: 300, killer: "玩家", violent: true }, 才旦: { status: "dead", turn: 290 } },
          盛事: {
            funeral_大公鸡: { status: "running", cast: { kind: "funeral", deceased: "大公鸡" } },
            funeral_才旦: { status: "running", cast: { kind: "funeral", deceased: "才旦" } },
          },
          约会: [
            { id: "itinerary_letter_in_老孙_301", npcName: "老孙", kind: "funeral", origin: "obituary", note: "大公鸡吊唁", status: "open" },
            { id: "itinerary_letter_in_老孙_291", npcName: "老孙", kind: "funeral", origin: "obituary", note: "才旦吊唁", status: "open" },
          ],
        },
      },
    };
    const out = migrateLegacySnapshot(legacy);
    expect(out.varTree.世界.盛事.funeral_大公鸡.status).toBe("ended");
    expect(out.varTree.世界.盛事.funeral_才旦.status).toBe("running");
    expect(out.varTree.世界.约会[0].status).toBe("declined");
    expect(out.varTree.世界.约会[1].status).toBe("open");
  });
});
