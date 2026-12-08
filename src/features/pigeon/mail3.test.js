// MAIL-3 端到端：到期的催办事由先于寒暄入队，信带 questId / 段 / 封次；落箱后任务栏角标可见；同 reasonKey 不再寄。
import { describe, expect, it } from "vitest";
import { applyInboundLetter, queueInboundLetter } from "./inbound.js";
import { questNudgeBadgesOf } from "../../store/letterView.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";

const DAY = 24;
const SIDE = QUCUO_QUESTS.find((q) => !q.chapter && q.giver && q.stages?.length >= 2);
const st = (world = {}) => ({
  time: 7 * DAY + 2, room: { name: "鱼定村", npcs: [] }, char: { name: "主角" }, inv: [], companionState: {},
  questProgress: { [SIDE.id]: { status: "active", currentStageIndex: 0 } },
  varTree: { 世界: { 已认识人物: [SIDE.giver], 催办: { [SIDE.id]: { stage: 0, since: 0 } }, ...world }, 角色: { [SIDE.giver]: { 好感度: 30 } } },
});

describe("催办信入队到落箱", () => {
  it("事由先于寒暄：带 side_nudge 与任务信息，记信件记忆；落箱后任务卡出角标", () => {
    const s = st();
    const out = queueInboundLetter(s, () => 0.99);
    const vt = out.changes.varTree(s.varTree);
    const letter = vt.世界.来信待发[0];
    expect(letter).toMatchObject({ npcName: SIDE.giver, channel: "quest_nudge", reason: "side_nudge", reasonKey: `nudge:${SIDE.id}:0:1`, meta: { questId: SIDE.id, stage: 0, level: 1 } });
    expect(vt.世界.信件记忆[`nudge:${SIDE.id}:0:1`]).toBe(7);
    const s2 = { ...s, varTree: vt };
    const landed = applyInboundLetter(s2, { ...letter, arriveTime: s.time + 4 }, "托你的事可别忘了。", { note: false }).changes.varTree(vt);
    expect(questNudgeBadgesOf(landed, s.questProgress)[SIDE.id]).toMatchObject({ level: 1, npcName: SIDE.giver });
    // 同一封次已寄过：不再寄
    const again = { ...s2, varTree: { ...landed, 世界: { ...landed.世界, 来信待发: [] } }, time: s.time + DAY };
    const out2 = queueInboundLetter(again, () => 0.99);
    expect(out2).toBeNull();
  });
});
