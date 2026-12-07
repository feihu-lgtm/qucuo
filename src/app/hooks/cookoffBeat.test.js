// FEAST-6 大赛呈菜叙事先行行为验收：AI 失败/空正文零落账、成功才计成绩、
// facts 不进正文、换房整条丢弃、无合格菜 probe 拒零状态（与 feastBanquetBeat 同口径锁）。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateCookoffBeat } from "./cookoffBeat.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { buildCookoffConfig, contestJudges, contestOpponents } from "../../plugins/dungeon/rules/cookoffContest.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const ID = "cookoff_jinguan_30";
const DISH = {
  seq: 1, name: "麻婆豆腐", district: "锦官城", time: 5, score: 78,
  techniqueId: "chao", flavorId: "mala", materials: ["辣椒"],
  parts: { external: 80, internal: 70, difficulty: 70, synergy: 80, pot: 60 },
};
const mkInst = () => {
  const residents = getResidentNpcs("锦官城") || [];
  const judges = contestJudges("jinguan", { residents });
  const opponents = contestOpponents("jinguan", { residents, judgeNames: judges.map((j) => j.name) });
  const config = buildCookoffConfig("jinguan", { id: ID });
  return {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: {
      kind: "cookoff", cityKey: "jinguan", district: "锦官城",
      judges: judges.map((j) => j.name), opponents: opponents.map((o) => o.name),
      dishSeqMark: 0,
    },
  };
};
const prep = (dishes = [DISH], over = {}) => {
  gameStore.setState({
    time: 5,
    room: { name: "锦官城", npcs: [] },
    char: { name: "主角", money: 100, hp: [80, 100], special: { 体魄: 5 } },
    varTree: {
      世界: {
        盛事: { [ID]: mkInst() }, 灶艺: { dishes, dishSeq: dishes.length },
        人生: { 营生: { stage: "主厨" }, 名号: { 厨名: 0 } },
      },
      角色: {},
    },
    inv: [], skills: [],
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "评委们举箸品尝，台下看客伸长了脖子。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });
const readInst = () => gameStore.getState().varTree?.世界?.盛事?.[ID];

describe("大赛呈菜叙事先行（FEAST-6 铁律）", () => {
  it("AI 失败：零落账——成绩不进、time 不走、rite 不落", async () => {
    prep();
    await narrateCookoffBeat({ payload: { id: ID }, narrateOverride: failNarrate, roomName: "锦官城" });
    expect(readInst().cookoff).toBeUndefined();
    expect(readInst().doneRites).toEqual([]);
    expect(gameStore.getState().time).toBe(5);
  });

  it("空正文：同样零落账", async () => {
    prep();
    await narrateCookoffBeat({ payload: { id: ID }, narrateOverride: emptyNarrate, roomName: "锦官城" });
    expect(readInst().cookoff).toBeUndefined();
  });

  it("AI 成功：成绩落账+time+1，正文进公屏而 facts 不进正文", async () => {
    prep();
    const screen = [];
    await narrateCookoffBeat({
      payload: { id: ID },
      narrateOverride: okNarrate, roomName: "锦官城",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().cookoff.entries.length).toBe(1);
    expect(readInst().doneRites).toContain("初赛呈菜");
    expect(gameStore.getState().time).toBe(6);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("举箸品尝");
    expect(narrated).not.toContain("系统事实");
  });

  it("换房：整条丢弃零落账", async () => {
    prep();
    await narrateCookoffBeat({ payload: { id: ID }, narrateOverride: okNarrate, roomName: "天都镇" });
    expect(readInst().cookoff).toBeUndefined();
  });

  it("无合格菜 probe 拒：零落账零叙事", async () => {
    prep([]);
    const screen = [];
    await narrateCookoffBeat({
      payload: { id: ID }, narrateOverride: okNarrate, roomName: "锦官城",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().cookoff).toBeUndefined();
    expect(screen.filter((l) => l.t === "narrator")).toHaveLength(0);
  });
});
