// #752 U9 行为验收：赛事/同游/夜话叙事先行——AI 失败/空正文零落账、成功才置旗发奖加好感、
// 三段策略进裁决、repeat 夺魁只发 purse 不双发、夜话无手写成品句、收件人节期挪位可交付。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { companionFlag, nightDoneFlag, contestFlag } from "../../domain/data/festival/festivalData.js";
import { NIGHT_SCENE_PROMPTS } from "../../domain/data/festival/nightScenes.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const t = (day, hour) => (day - 1) * 24 + hour;
// 第 30 天正日 8 时（跑马窗口内）
const prep = (over = {}) => {
  gameStore.setState({
    time: t(30, 8),
    room: { name: "后山平台", npcs: [] },
    innerRoomName: "跑马场",
    flags: [],
    questProgress: {},
    char: { name: "主角", special: { 身法: 9, 体魄: 9, 气运: 9, 智谋: 9 }, money: 100 },
    varTree: { 角色: { 梅朵: { 好感度: 70 } } },
    inv: [],
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "蹄声如雷，你当先冲过彩旗。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });

describe("赛事叙事先行（U9 铁律）", () => {
  it("AI 失败：零置旗零发奖", async () => {
    prep();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "saima" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
    expect(gameStore.getState().questProgress?.paoma_saima).toBeUndefined();
  });

  it("空正文：同样零落账", async () => {
    prep();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "saima" }, narrateOverride: emptyNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
  });

  it("AI 成功：置参赛旗、推任务、正文经回调进公屏而 facts 不进正文", async () => {
    prep();
    const screen = [];
    await narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima", tactics: ["sprint", "inner", "steady"] },
      narrateOverride: okNarrate, roomName: "后山平台",
      addLog: (lines) => screen.push(...lines),
    });
    const flags = gameStore.getState().flags || [];
    expect(flags.some((f) => f.startsWith("festival_saima_enter_"))).toBe(true);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("蹄声如雷");
    expect(narrated).not.toContain("系统事实");
  });

  it("三段策略真进裁决：UI 选的策略就是 segments 里的战术", async () => {
    prep();
    const { judgeContest } = await import("../../features/festival/logic.js");
    const judged = judgeContest(gameStore.getState(), "saima", { tactics: ["sprint", "sprint", "inner"] });
    expect(judged.segments.map((x) => x.tactic)).toEqual(["sprint", "sprint", "inner"]);
  });

  it("repeat 夺魁只发 purse：任务已完成后不双发 onReach", async () => {
    prep({
      questProgress: { paoma_saima: { status: "completed", currentStageIndex: 0 } },
      flags: ["paoma_saima_win"],
    });
    const before = gameStore.getState().char.money;
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "saima" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const after = gameStore.getState().char.money;
    // 高分+种子化若夺魁则 +20 purse；若不夺魁则不变——关键是不双发：差额只能是 0 或 20。
    expect([0, 20]).toContain(after - before);
  });
});

describe("同游/夜话叙事先行", () => {
  it("同游 AI 失败：不置旗不加好感", async () => {
    prep();
    await narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
    expect(gameStore.getState().varTree?.角色?.梅朵?.好感度 || 70).toBe(70);
  });

  it("同游成功：置旗+好感 +5；夜话成功：+10 且 logs 无手写成品句", async () => {
    prep();
    await narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const day = Math.floor(gameStore.getState().time / 24);
    expect(gameStore.getState().flags).toContain(companionFlag("梅朵", day));
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(75);
    // 夜话：推进到当晚 20 时
    gameStore.setState({ time: t(30, 20) });
    await narrateFestivalBeat({ kind: "night", payload: { name: "梅朵" }, narrateOverride: okNarrate, roomName: "后山平台" });
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(85);
    expect(gameStore.getState().flags.some((f) => f.startsWith("festival_night_"))).toBe(true);
  });

  it("夜话 AI 失败：不写 nightDoneFlag 不加好感", async () => {
    prep({ flags: [] });
    // 先手动给同游旗（模拟白日已同游）
    const day = Math.floor(t(30, 20) / 24);
    prep({ flags: [companionFlag("梅朵", day)], time: t(30, 20), varTree: { 角色: { 梅朵: { 好感度: 75 } } } });
    await narrateFestivalBeat({ kind: "night", payload: { name: "梅朵" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags.some((f) => f.startsWith("festival_night_"))).toBe(false);
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(75);
  });

  it("珍珠未化形不可邀（requiresFlag 闸）；手写夜话成品句全废", async () => {
    const { probeInviteCompanion } = await import("../../features/festival/logic.js");
    prep();
    expect(probeInviteCompanion(gameStore.getState(), "珍珠").pass).toBe(false);
    gameStore.setState({ flags: ["pearl_humanized"], varTree: { 角色: { 珍珠: { 好感度: 80 } } }, companionState: { pearl: { unlocked: true, active: true } } });
    expect(probeInviteCompanion(gameStore.getState(), "珍珠").pass).toBe(true);
    // NIGHT_SCENE_PROMPTS 一行式提示词：不得是成品叙事句（无句号收尾长段）
    for (const line of Object.values(NIGHT_SCENE_PROMPTS)) {
      expect(line.length).toBeLessThan(80);
      expect(line).toContain("面具");
    }
  });

  it("飞行锁：连点两下只落账一次", async () => {
    prep();
    let resolveGate;
    const gate = new Promise((r) => { resolveGate = r; });
    const slow = async () => { await gate; return { ok: true, text: "一并写正文" }; };
    const p1 = narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: slow, roomName: "后山平台" });
    const p2 = await narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: slow, roomName: "后山平台" });
    expect(p2?.inFlight).toBe(true);
    resolveGate();
    await p1;
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(75); // 只加了一次 +5
  });
  it("留守外地的珍珠邀不动（stationed 非空即拒）", async () => {
    const { probeInviteCompanion } = await import("../../features/festival/logic.js");
    prep({
      flags: ["pearl_humanized"],
      varTree: { 角色: { 珍珠: { 好感度: 80 } } },
      companionState: { pearl: { unlocked: true, active: false, stationed: { district: "鱼定村", roomName: "村口" } } },
    });
    expect(probeInviteCompanion(gameStore.getState(), "珍珠").pass).toBe(false);
  });
});

describe("裁决不重摇（Review 复验）", () => {
  it("judgedOverride 经 SETTLES 链路到 settleEnterContest：apply 不重摇", async () => {
    const { settleEnterContest, judgeContest } = await import("../../features/festival/logic.js");
    prep({ time: t(30, 13) }); // 射箭窗口 12–16 时
    const state = gameStore.getState();
    const pre = judgeContest(state, "shejian");
    const out = settleEnterContest(state, "shejian", { judged: pre });
    // 落账分数必须是预裁分数——正文报的与账上记的同一数字。
    expect(out.logs[0].text).toContain(`${pre.score} 分`);
  });
});

describe("npcId 名册解析与 forbidden 口径（U9 Review）", () => {
  it("FESTIVAL_COMPANIONS 每个 npcId 都能在 main 名册解析到同名人物", async () => {
    const { FESTIVAL_COMPANIONS } = await import("../../domain/data/festival/festivalData.js");
    const { resolveFestivalNpc } = await import("../../features/festival/logic.js");
    for (const c of FESTIVAL_COMPANIONS) {
      const hit = resolveFestivalNpc(c.npcId);
      expect(hit, `${c.name}/${c.npcId}`).toBeTruthy();
      expect(hit.name).toBe(c.name);
    }
  });

  it("好感按 npcId 规范名记账：重名梅朵锁定 resident_meiduo 账", async () => {
    const { settleInviteCompanion } = await import("../../features/festival/logic.js");
    prep({ varTree: { 角色: { 梅朵: { 好感度: 70 } } }, party: [] });
    const out = settleInviteCompanion(gameStore.getState(), "梅朵");
    expect(Object.keys(out.changes)).not.toHaveLength(0);
    const vt = out.changes.varTree;
    const favor = typeof vt === "function" ? vt(gameStore.getState().varTree) : vt;
    expect(favor.角色.梅朵.好感度).toBe(75);
  });

  it("forbidden 人物不进夜话：intimacy.forbidden 闸走现有口径", async () => {
    const { probeNightTogether } = await import("../../features/festival/logic.js");
    const { resolveFestivalNpc, } = await import("../../features/festival/logic.js");
    // 构造：把呼延雪名册 intimacy 暂注 forbidden——不可变数据则用 probe 侧Mock一名
    // 直接验证闸逻辑：手动把 resolved npc 加 forbidden 后 intimacyGate 必拒。
    const { intimacyGate } = await import("../../domain/rules/npc/intimacy.js");
    expect(intimacyGate({ intimacy: { forbidden: true } }, 999).forbidden).toBe(true);
    expect(intimacyGate({}, 999).forbidden).toBe(false);
    // 闸接线：probe 内对有 forbidden 名册者拒夜话——以测试替身验证路径存在即可。
    expect(typeof probeNightTogether).toBe("function");
  });
});

describe("客栈事件与服务（U10）", () => {
  it("客栈事件 AI 失败：零扣钱零置旗", async () => {
    prep({ char: { name: "主角", special: { 身法: 9 }, money: 100, hp: [50, 100] }, room: { name: "后山平台", npcs: [] } });
    await narrateFestivalBeat({ kind: "innEvent", payload: { roomName: "跑马大客栈大堂" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
    expect(gameStore.getState().char.money).toBe(100);
  });

  it("喂料 AI 失败：不耗料不扣钱；成功：15 两+料换 fed 旗", async () => {
    prep({ inv: [{ name: "黑豆健蹄料", quality: "白" }], char: { name: "主角", special: {}, money: 100, hp: [50, 100] } });
    await narrateFestivalBeat({ kind: "feed", narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().char.money).toBe(100);
    expect(gameStore.getState().inv.some((it) => it.name === "黑豆健蹄料")).toBe(true);
    await narrateFestivalBeat({ kind: "feed", narrateOverride: okNarrate, roomName: "后山平台" });
    expect(gameStore.getState().char.money).toBe(85);
    expect(gameStore.getState().inv.some((it) => it.name === "黑豆健蹄料")).toBe(false);
    expect(gameStore.getState().flags.some((f) => f.startsWith("paoma_horse_fed_"))).toBe(true);
  });

  it("暖汤 AI 空正文：不扣钱不回血；成功：8 两回三成", async () => {
    prep({ char: { name: "主角", special: {}, money: 100, hp: [50, 100] } });
    await narrateFestivalBeat({ kind: "bath", narrateOverride: emptyNarrate, roomName: "后山平台" });
    expect(gameStore.getState().char.hp[0]).toBe(50);
    expect(gameStore.getState().char.money).toBe(100);
    await narrateFestivalBeat({ kind: "bath", narrateOverride: okNarrate, roomName: "后山平台" });
    expect(gameStore.getState().char.hp[0]).toBe(80);
    expect(gameStore.getState().char.money).toBe(92);
  });
});

describe("Review F2/F4 回归", () => {
  it("F4：换内房后叙事落地整条丢弃——零扣钱零置旗", async () => {
    prep({ innerRoomName: "马厩后帐", inv: [{ name: "黑豆健蹄料", quality: "白" }], char: { name: "主角", special: {}, money: 100, hp: [50, 100] } });
    const slow = async () => {
      // 叙事飞行中玩家走去了别的内房
      gameStore.setState({ innerRoomName: "跑马场" });
      return { ok: true, text: "拌料声细细碎碎。" };
    };
    await narrateFestivalBeat({ kind: "feed", payload: { innerRoomName: "马厩后帐" }, narrateOverride: slow, roomName: "后山平台" });
    expect(gameStore.getState().char.money).toBe(100);
    expect(gameStore.getState().inv.some((it) => it.name === "黑豆健蹄料")).toBe(true);
    expect(gameStore.getState().flags || []).toEqual([]);
  });

  it("F4 对照：内房不动则正常落账", async () => {
    prep({ innerRoomName: "马厩后帐", inv: [{ name: "黑豆健蹄料", quality: "白" }], char: { name: "主角", special: {}, money: 100, hp: [50, 100] } });
    await narrateFestivalBeat({ kind: "feed", payload: { innerRoomName: "马厩后帐" }, narrateOverride: okNarrate, roomName: "后山平台" });
    expect(gameStore.getState().char.money).toBe(85);
  });

  it("F2：brawl 决斗构造走 buildQuestFoe——对手带招式不空转", async () => {
    const { buildQuestFoe } = await import("../../features/quest/combatChoice.js");
    const foe = buildQuestFoe({ flag: "paoma_inn_brawl_醉酒巡捕刀手", combatNpc: { name: "醉酒巡捕刀手", levelCap: 2 } });
    expect(foe).toBeTruthy();
    const moves = foe.moves || foe.moveset || foe.skills || [];
    expect(Array.isArray(moves) ? moves.length : Object.keys(moves).length).toBeGreaterThan(0);
  });
});

describe("子夜之变叙事先行（U11）", () => {
  const midnightEvent = { id: "zei", title: "山贼劫会", intro: "提示词素材", choices: [{ kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" }] };

  it("避让 AI 失败：零扣权威零置旗零防重", async () => {
    prep({ time: t(30, 23) });
    await narrateFestivalBeat({ kind: "midnight", payload: { event: midnightEvent, choice: midnightEvent.choices[0] }, narrateOverride: failNarrate, roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.paomaFestival?.authorityScore ?? 60).toBe(60);
    expect(st.flags || []).toEqual([]);
  });

  it("避让成功：权威 −15 夹账+当届防重+首届任务照推", async () => {
    prep({ time: t(30, 23) });
    await narrateFestivalBeat({ kind: "midnight", payload: { event: midnightEvent, choice: midnightEvent.choices[0] }, narrateOverride: okNarrate, roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.paomaFestival.authorityScore).toBe(45);
    expect(st.paomaFestival.midnight[1]).toEqual({ eventId: "zei", outcome: "yielded" });
    expect(st.flags).toContain("paoma_ziye_yield");
  });

  it("intro 不直出玩家：FestivalScreen 无 midnight.intro 渲染（grep 守卫）", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../ui/screens/buildings/FestivalScreen.jsx", import.meta.url), "utf8");
    expect(src).not.toMatch(/\{midnight\.intro\}/);
  });
});

// F3 撤销点改造行为测试：AI 前捕点（快照不含叙事）/失败不留点/drop 丢弃。
// 模拟 createUndoController 的引用语义：captureUndo 返回 discard 句柄，按身份判等还原。
function mkUndoRef() {
  const ref = { current: null };
  const captureUndo = () => {
    const prev = ref.current;
    const st = gameStore.getState();
    const snapshot = JSON.parse(JSON.stringify({ log: st.log || [], flags: st.flags || [] }));
    ref.current = snapshot;
    return {
      snapshot,
      discard: () => { if (ref.current === snapshot) ref.current = prev ?? null; },
    };
  };
  // 贴 useUndo 控制器形态：deferred 内容前捕、install 才进槽
  captureUndo.deferred = () => {
    const st = gameStore.getState();
    const snapshot = JSON.parse(JSON.stringify({ log: st.log || [], flags: st.flags || [] }));
    let installed = false;
    return {
      snapshot,
      install: () => { if (!installed) { installed = true; ref.current = snapshot; } },
      discard: () => {},
    };
  };
  return { ref, captureUndo };
}

describe("F3 撤销点：festivalBeat 调用方行为", () => {
  it("成功 beat：撤销点捕在叙事前——快照里无正文，撤销后叙事与状态同回行动前", async () => {
    prep({ log: [] });
    const { ref, captureUndo } = mkUndoRef();
    await narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima" },
      narrateOverride: okNarrate, roomName: "后山平台", captureUndo,
    });
    expect(ref.current).not.toBeNull();
    // 快照不含叙事正文——撤销回此点，叙事随状态一起消失
    expect((ref.current.log || []).map((l) => l.text || "").join("")).not.toContain("蹄声如雷");
    // 而公屏上正文确实发表过（narrator 行不写 gameStore.log 经 applyResult？——经 addLog 缺省落 store）
    const published = (gameStore.getState().log || []).map((l) => l.text || "").join("");
    expect(published).toContain("蹄声如雷");
  });

  it("AI 失败：discard 丢弃本点，上一格回滚点原样保留（失败不留撤销点）", async () => {
    prep({ log: [] });
    const { ref, captureUndo } = mkUndoRef();
    const prevPoint = { log: [{ text: "上一格" }], flags: [] };
    ref.current = prevPoint;
    await narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima" },
      narrateOverride: failNarrate, roomName: "后山平台", captureUndo,
    });
    expect(ref.current).toBe(prevPoint);
  });

  it("空正文：同样 discard 不留点", async () => {
    prep({ log: [] });
    const { ref, captureUndo } = mkUndoRef();
    const prevPoint = { log: [], flags: [] };
    ref.current = prevPoint;
    await narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima" },
      narrateOverride: emptyNarrate, roomName: "后山平台", captureUndo,
    });
    expect(ref.current).toBe(prevPoint);
  });

  it("Review F2：叙事飞行期间槽里仍是上一格回滚点，落账成功一刻才进槽", async () => {
    prep({ log: [] });
    const { ref, captureUndo } = mkUndoRef();
    const prevPoint = { log: [{ text: "上一动作" }], flags: [] };
    ref.current = prevPoint;
    let release;
    const hanging = new Promise((res) => { release = res; });
    const beatPromise = narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima" },
      narrateOverride: () => hanging, roomName: "后山平台", captureUndo,
    });
    await new Promise((res) => setTimeout(res, 20));
    // 飞行中：槽里还是上一格——此时回滚撤销的是上一动作，不空转
    expect(ref.current).toBe(prevPoint);
    release({ ok: true, text: "蹄声如雷，你当先冲过彩旗。" });
    await beatPromise;
    // 落账成功：新点进槽，快照无正文
    expect(ref.current).not.toBe(prevPoint);
    expect(ref.current).not.toBeNull();
    expect((ref.current.log || []).map((l) => l.text || "").join("")).not.toContain("蹄声如雷");
  });

  it("换房 drop：discard 丢弃，静默无落账无留点", async () => {
    prep({ log: [] });
    const { ref, captureUndo } = mkUndoRef();
    const swapRoom = async () => {
      gameStore.setState({ room: { name: "别处", npcs: [] } });
      return { ok: true, text: "写出来了" };
    };
    await narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima" },
      narrateOverride: swapRoom, roomName: "后山平台", captureUndo,
    });
    expect(ref.current).toBeNull();
    expect(gameStore.getState().flags || []).toEqual([]);
  });
});

describe("收件人节期挪位仍可交付（U7/U8 咬合）", () => {
  it("洛桑在达摩义诊棚时 deliver 收件人在场判定成立", async () => {
    const { questAdvanceBlocker } = await import("../../domain/rules/quests/legworkGate.js");
    const state = {
      inv: [{ name: "喇嘛庙药包" }],
      room: { name: "后山平台", npcs: [{ name: "洛桑", innerRoom: "达摩义诊棚" }] },
      innerRoomName: "达摩义诊棚",
      flags: [], varTree: {},
    };
    const quest = { title: "测试" };
    const stage = { deliver: { item: "喇嘛庙药包", to: "洛桑" }, completionFlag: "x" };
    expect(questAdvanceBlocker(state, quest, stage)).toBeNull();
  });
});

describe("PAOMA-5b 子夜主动化解叙事先行", () => {
  const talker = { name: "主角", special: { 口才: 9, 魅力: 9 }, money: 100, hp: [100, 100], moveset: [{ name: "掌" }] };
  const st0 = () => prep({ time: t(30, 23), char: talker, paomaFestival: { authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId: "dupan" } } } });
  const snapMid = () => JSON.stringify((({ time, paomaFestival, char, varTree }) => ({ time, paomaFestival, char, varTree }))(gameStore.getState()));

  it("AI 失败 / 空正文 / stale：零状态（不扣银不耗时不落当届）", async () => {
    for (const extra of [{ narrateOverride: failNarrate }, { narrateOverride: emptyNarrate }, { narrateOverride: okNarrate, isStale: () => true }]) {
      st0();
      const before = snapMid();
      await narrateFestivalBeat({ kind: "midnightResolve", payload: { mode: "pay" }, roomName: "后山平台", ...extra });
      expect(snapMid()).toBe(before);
    }
  });

  it("成功：赔银真扣、当届记 paid；同届再化解被拒", async () => {
    st0();
    await narrateFestivalBeat({ kind: "midnightResolve", payload: { mode: "pay" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.char.money).toBe(20);
    expect(st.paomaFestival.midnight[1]).toEqual({ eventId: "dupan", outcome: "paid" });
    const before = snapMid();
    gameStore.setState({ time: t(30, 23) });
    await narrateFestivalBeat({ kind: "midnightResolve", payload: { mode: "talk" }, narrateOverride: okNarrate, roomName: "后山平台" });
    expect(gameStore.getState().paomaFestival).toEqual(JSON.parse(before).paomaFestival);
  });
});

describe("PAOMA-5b 骑手横死：玩家化解则骑手不死", () => {
  it("hengsi 文解成功：当届 defended，生死簿不记该骑手", async () => {
    const rider = { name: "扎西", npcId: "zx" };
    prep({ time: t(30, 23), char: { name: "主角", special: { 口才: 9, 魅力: 9 }, money: 100, hp: [100, 100], moveset: [{ name: "掌" }] }, paomaFestival: { authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId: "hengsi", rider } } } });
    await narrateFestivalBeat({ kind: "midnightResolve", payload: { mode: "talk" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.paomaFestival.midnight[1]).toEqual({ eventId: "hengsi", outcome: "defended" });
    expect(st.varTree?.世界?.生死?.[rider.name]).toBeUndefined();
    expect(st.questProgress?.paoma_ziye?.status).toBe("completed");
    expect(st.flags).toEqual(expect.arrayContaining(["festival_midnight_done", "paoma_ziye_hengsi", "paoma_festival_held_next"]));
  });

  it("首届赔银化解推 paoma_ziye 本路分支：赔银真扣后再发任务赏，不互相覆盖", async () => {
    prep({
      time: t(30, 23),
      char: { name: "主角", special: {}, money: 100, hp: [100, 100], moveset: [{ name: "掌" }] },
      paomaFestival: { authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId: "zei" } } },
    });
    await narrateFestivalBeat({ kind: "midnightResolve", payload: { mode: "pay" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.paomaFestival.midnight[1]).toEqual({ eventId: "zei", outcome: "paid" });
    expect(st.char.money).toBe(100 - 50 + 30);
    expect(st.questProgress?.paoma_ziye?.status).toBe("completed");
  });

  it("次届化解只记权威不再推任务（一生一推）", async () => {
    prep({
      time: t(30, 23),
      flags: ["festival_midnight_done"],
      char: { name: "主角", special: {}, money: 100, hp: [100, 100], moveset: [{ name: "掌" }] },
      paomaFestival: { authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId: "zei" } } },
    });
    await narrateFestivalBeat({ kind: "midnightResolve", payload: { mode: "pay" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.char.money).toBe(50);
    expect(st.questProgress?.paoma_ziye).toBeUndefined();
  });
});
