// 墨团招募闭环行为测试：真地点、真条件（在场人物/背包熊猫笋）、真动作，认可后才入同伴槽。
import { describe, expect, it, vi, beforeEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { gameStore } from "../../store/gameStore.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { getLocalQuestStage } from "../../domain/rules/quests/localStages.js";
import { forceAdvanceQuest, playLocalQuestStage } from "../../features/quest/logic.js";
import { inviteCompanion } from "../../features/npc/inviteCompanion.js";
import { giftNpc } from "../../features/npc/exchange.js";
import { activeCompanionKey, companionInviteBlock, companionKeyByName, companionNpcEntry, MOTUAN_TRUSTED, unlockAsuka, unlockPanda } from "../../domain/rules/companion/companion.js";
import { isResidentJoinedCompanion } from "../../domain/rules/npc/rules.js";
import { hasNoAffectionTrack } from "../../domain/rules/npc/npcTrack.js";
import { migrateLegacySnapshot } from "../../domain/rules/npc/legacyContent.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import NpcActionMenu from "../../ui/components/NpcActionMenu.jsx";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const { execQuestTrigger, runQuestChoice } = await import("./useQuestPanel.js");

const QUEST = QUCUO_QUESTS.find((q) => q.id === "motuan_recruit");
const MOTUAN = getResidentNpcs("雅江").find((n) => n.name === "墨团");
const GUARD = getResidentNpcs("雅江").find((n) => n.name === "护谷弟子");
const resolve = (value, prev) => (typeof value === "function" ? value(prev) : value);
const applyChanges = (state, changes) => {
  const next = { ...state };
  for (const [key, value] of Object.entries(changes || {})) next[key] = resolve(value, state[key]);
  return next;
};
const SHOOT = { name: "熊猫笋", category: "misc", quality: "白" };
const shoots = (inv) => (inv || []).filter((i) => (i?.name || i) === "熊猫笋").length;
const mkState = ({ stage = null, flags = [], district = "雅江", inner = "熊猫谷", npcs, inv = [] } = {}) => ({
  questProgress: stage == null ? {} : { motuan_recruit: { questId: "motuan_recruit", status: "active", currentStageIndex: stage } },
  flags, inv, char: { money: 100 }, time: 10,
  room: { name: district, npcs: npcs ?? [{ ...GUARD, innerRoom: "熊猫谷" }, { ...MOTUAN }] },
  innerRoomName: inner,
  companionState: {},
  varTree: {},
});

describe("墨团实体与纯兽设定", () => {
  it("常驻雅江·熊猫谷，纯兽、不说人话、可招募、紫档，不写年龄", () => {
    expect(MOTUAN).toMatchObject({ innerRoom: "熊猫谷", beast: true, cannotSpeak: true, companionCandidate: true, affectionable: true, levelCap: 3 });
    expect(companionKeyByName("墨团")).toBe("panda");
    expect(JSON.stringify(MOTUAN) + JSON.stringify(QUEST)).not.toMatch(/\d+岁|[一二三四五六七八九十]+岁|年龄|少女/);
  });
});

describe("任务每段的真实条件", () => {
  it("走失：只在雅江·熊猫谷且护谷弟子在场", () => {
    expect(getLocalQuestStage(QUEST, mkState())?.id).toBe("heard");
    expect(getLocalQuestStage(QUEST, mkState({ inner: "后山竹林" }))).toBeNull();
    expect(getLocalQuestStage(QUEST, mkState({ district: "天都镇" }))).toBeNull();
    expect(getLocalQuestStage(QUEST, mkState({ npcs: [MOTUAN] }))).toBeNull();
  });

  it("喂笋：背包里没有熊猫笋、或墨团不在跟前都推不动；有笋且在场才过，扣掉一根", () => {
    const flags = ["quest_motuan_heard"];
    const empty = mkState({ stage: 1, flags });
    expect(playLocalQuestStage(empty, QUEST, "把熊猫笋递给它").changes).toBeUndefined();
    expect(forceAdvanceQuest(empty, QUEST, "quest_motuan_fed").changes).toEqual({});
    const away = mkState({ stage: 1, flags, inv: [SHOOT], npcs: [{ ...GUARD, innerRoom: "熊猫谷" }] });
    expect(forceAdvanceQuest(away, QUEST, "quest_motuan_fed").changes).toEqual({});
    const ok = mkState({ stage: 1, flags, inv: [SHOOT, { ...SHOOT }] });
    const after = applyChanges(ok, playLocalQuestStage(ok, QUEST, "把熊猫笋递给它").changes);
    expect(after.flags).toContain("quest_motuan_fed");
    expect(shoots(after.inv)).toBe(1);
    expect(after.questProgress.motuan_recruit.currentStageIndex).toBe(2);
  });

  it("「强抱它走」不过关：只回系统提示，不置旗、不推进、不扣不发", () => {
    const state = mkState({ stage: 2, flags: ["quest_motuan_heard", "quest_motuan_fed"], inv: [SHOOT] });
    const r = playLocalQuestStage(state, QUEST, "强抱它走");
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].t).toBe("sys");
    expect(r.logs[0].text).toContain("没过这一关");
  });

  it("按钮/送礼/快捷输入不能跳段：提前塞后段旗或强抱旗一律拒收", () => {
    for (const flag of ["quest_motuan_fed", MOTUAN_TRUSTED, "quest_motuan_forced"]) {
      expect(forceAdvanceQuest(mkState({ inv: [SHOOT] }), QUEST, flag).changes).toEqual({});
    }
    const atFed = mkState({ stage: 1, flags: ["quest_motuan_heard"], inv: [SHOOT] });
    expect(forceAdvanceQuest(atFed, QUEST, MOTUAN_TRUSTED).changes).toEqual({});
  });

  it("「蹲下陪它啃笋」过关：立认可旗、任务完结", () => {
    const state = mkState({ stage: 2, flags: ["quest_motuan_heard", "quest_motuan_fed"] });
    expect(getLocalQuestStage(QUEST, { ...state, innerRoomName: "后山竹林" })).toBeNull();
    const after = applyChanges(state, playLocalQuestStage(state, QUEST, "蹲下陪它啃笋").changes);
    expect(after.flags).toContain(MOTUAN_TRUSTED);
    expect(after.questProgress.motuan_recruit.status).toBe("completed");
  });
});

describe("招募闸与入队", () => {
  it("未认可：菜单不出「邀请入队」，邀请也拒收且不动同伴槽", () => {
    const state = mkState();
    expect(companionInviteBlock(state.flags, "墨团")).toContain("墨团还不认你");
    const r = inviteCompanion(state, MOTUAN);
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].t).toBe("sys");
    const html = (props) => renderToStaticMarkup(createElement(NpcActionMenu, {
      npc: MOTUAN, inv: [], onClose: () => {}, onTalk: () => {}, onGift: () => {}, onDuel: () => {},
      onSteal: () => {}, onLook: () => {}, onLearnSkill: () => {}, companionUnlocked: false, ...props,
    }));
    expect(html({ inviteBlocked: true })).not.toContain("邀请入队");
    expect(html({ inviteBlocked: false })).toContain("邀请入队");
  });

  it("认可后邀请：进 panda 槽（纯兽、紫档、互斥出战）、房间移除墨团、钉初始好感", () => {
    const state = { ...mkState({ flags: [MOTUAN_TRUSTED] }), companionState: { snowLeopard: { unlocked: true, active: true, data: { name: "雪豹" } } } };
    const r = inviteCompanion(state, MOTUAN, { getNow: () => 1 });
    const after = applyChanges(state, r.changes);
    expect(after.companionState.panda).toMatchObject({ unlocked: true, active: true, form: "beast", voice: "beast", cannotSpeak: true });
    expect(after.companionState.panda.data).toMatchObject({ name: "墨团", levelCap: 3, beast: true });
    expect(after.companionState.panda.data.moveset.map((m) => m.name)).toContain("山灵一掌");
    expect(after.companionState.snowLeopard.active).toBe(false);
    expect(after.room.npcs.some((n) => n.name === "墨团")).toBe(false);
    expect(after.varTree.角色.墨团.好感度).toBeGreaterThan(0);
    expect(after.companionState.panda.data.humanName).toBeUndefined();
  });

  it("读档：panda 槽保留，驻场物化把墨团滤掉，不再出现在熊猫谷", () => {
    const state = mkState({ flags: [MOTUAN_TRUSTED] });
    const after = applyChanges(state, inviteCompanion(state, MOTUAN, { getNow: () => 1 }).changes);
    const snap = JSON.parse(JSON.stringify({ companionState: after.companionState, flags: after.flags }));
    const loaded = migrateLegacySnapshot(snap);
    expect(loaded.companionState.panda.unlocked).toBe(true);
    expect(isResidentJoinedCompanion(MOTUAN, loaded.companionState)).toBe(true);
    expect(isResidentJoinedCompanion(MOTUAN, {})).toBe(false);
  });
});

describe("叙事先行：AI 失败/空输出零推进、零扣笋", () => {
  const deps = (actImpl) => {
    const logs = []; const cmds = [];
    return {
      logs, cmds,
      ctx: {
        act: async (cmd, _a, opts) => { cmds.push({ cmd, opts }); return actImpl(); },
        apiCfg: {}, addLog: (lines) => logs.push(...lines), captureUndo: () => {},
        forceAdvanceQuest: () => { throw new Error("本地任务不走非本地推进"); },
        setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn(), setActivePersuasion: vi.fn(),
      },
    };
  };
  const fedState = () => mkState({ stage: 1, flags: ["quest_motuan_heard"], inv: [SHOOT] });
  const fedStage = QUEST.stages[1];
  const feed = fedStage.choices.find((c) => c.label === "把熊猫笋递给它");
  const trustStage = QUEST.stages[2];
  const squat = trustStage.choices.find((c) => c.label === "蹲下陪它啃笋");
  const hug = trustStage.choices.find((c) => c.label === "强抱它走");
  beforeEach(() => gameStore.setState(fedState()));

  for (const [label, impl] of [["失败", () => ({ ok: false })], ["空输出", () => ({ ok: true, narrated: false })]]) {
    it(`AI ${label}：喂笋段不推进、不扣笋`, async () => {
      const { ctx, logs } = deps(impl);
      await runQuestChoice(ctx, { quest: QUEST, stage: fedStage }, feed);
      const s = gameStore.getState();
      expect(s.flags).not.toContain("quest_motuan_fed");
      expect(shoots(s.inv)).toBe(1);
      expect(s.questProgress.motuan_recruit.currentStageIndex).toBe(1);
      expect(logs.map((l) => l.text).join("\n")).toContain("天机暂阻");
    });

    it(`AI ${label}：认可段不置旗、邀请仍被拒`, async () => {
      gameStore.setState(mkState({ stage: 2, flags: ["quest_motuan_heard", "quest_motuan_fed"] }));
      const { ctx } = deps(impl);
      await runQuestChoice(ctx, { quest: QUEST, stage: trustStage }, squat);
      const s = gameStore.getState();
      expect(s.flags).not.toContain(MOTUAN_TRUSTED);
      expect(s.questProgress.motuan_recruit.currentStageIndex).toBe(2);
      expect(inviteCompanion(s, MOTUAN).changes).toBeUndefined();
    });
  }

  it("AI 写成：预制要点只进提示词，扣一根笋并推进", async () => {
    const { ctx, cmds, logs } = deps(() => ({ ok: true, narrated: true }));
    await runQuestChoice(ctx, { quest: QUEST, stage: fedStage }, feed);
    const s = gameStore.getState();
    expect(cmds[0].opts.forcedEvent).toContain(feed.narration);
    expect(cmds[0].opts.deliveredItems).toEqual(["熊猫笋"]);
    expect(logs.map((l) => l.text).join("\n")).not.toContain(feed.narration);
    expect(s.flags).toContain("quest_motuan_fed");
    expect(shoots(s.inv)).toBe(0);
  });

  it("❢ 直接点喂笋段（不选分支）不推进、不扣笋", async () => {
    const { ctx, cmds } = deps(() => ({ ok: true, narrated: true }));
    await execQuestTrigger(ctx, { quest: QUEST, stage: fedStage, isNewlyGiven: false });
    const s = gameStore.getState();
    expect(cmds).toHaveLength(0);
    expect(s.flags).not.toContain("quest_motuan_fed");
    expect(shoots(s.inv)).toBe(1);
  });

  it("送礼菜单递熊猫笋绕不过叙事：不推进、不扣笋", () => {
    const state = fedState();
    const r = giftNpc(state, MOTUAN, SHOOT, 1);
    const after = applyChanges(state, r.changes);
    expect(after.flags).not.toContain("quest_motuan_fed");
    expect(shoots(after.inv)).toBe(1);
    expect(after.questProgress.motuan_recruit.currentStageIndex).toBe(1);
  });

  it("强抱它走：不请 AI、不推进、不扣不发", async () => {
    gameStore.setState(mkState({ stage: 2, flags: ["quest_motuan_heard", "quest_motuan_fed"], inv: [SHOOT] }));
    const { ctx, cmds } = deps(() => ({ ok: true, narrated: true }));
    await runQuestChoice(ctx, { quest: QUEST, stage: trustStage }, hug);
    const s = gameStore.getState();
    expect(cmds).toHaveLength(0);
    expect(s.flags).not.toContain("quest_motuan_forced");
    expect(shoots(s.inv)).toBe(1);
  });
});

describe("出战位互斥", () => {
  it("墨团在出战位时明日香入队，接管出战位", () => {
    const withPanda = unlockPanda({});
    const next = unlockAsuka(withPanda);
    expect(next.panda.active).toBe(false);
    expect(activeCompanionKey(next)).toBe("asuka");
  });
});

describe("入队后好感轨道", () => {
  it("入队后的墨团同伴条目仍有好感轨道（送礼能涨好感）", () => {
    const entry = companionNpcEntry(unlockPanda({}), "panda");
    expect(entry.name).toBe("墨团");
    expect(hasNoAffectionTrack(entry)).toBe(false);
  });
});
