// 关系/亲密系统纯工程状态机与存档一致性回归：
// 门槛边界、三态拒止/放行流转、舞台封顶、私密现场落账/清理、凭卡分层、旧档字段兼容。
import { describe, expect, it } from "vitest";
import {
  ARCHETYPE_INTIMACY_TIERS,
  INTIMACY_LEVEL_RANK,
  INTIMATE_STAGES,
  capIntimateStage,
  evaluateIntimacyGate,
  intimacyGate,
  intimacyNoticeLine,
  intimacyPassNoteLeaf,
  intimacyThresholdsOf,
  normalizeIntimateScene,
  readBondTier,
  unlockedIntimateLevel,
} from "./intimacyGateLeaf.js";
import {
  intimacyPassNote,
  intimacyPromptNote,
  resolveIntimateTarget,
  withCanonicalIntimacy,
} from "./intimacy.js";
import { ticketPromptFor, withTicketMark, hasIntimateTicket } from "./intimateTicketPrompt.js";
import { burnIntimateTicket, recordIntimateScene, settleIntimateDecline, stampPrivateScene } from "../../../engine/act/postCommit/intimateTicket.js";
import { isPrivateMoment } from "./npcArtVariant.js";
import { INTIMATE_TICKET_NAME } from "./goldenEgg.js";
import { buildSnapshot, tryRestoreSnapshot } from "../../../infra/saves.js";
import { buildInitialGameState, DEFAULT_PRESETS } from "../../../engine/newGame.js";
import { statsForQuality } from "../economy/equipment.js";

const ARCHETYPES = ["lustful", "opportunist", "eccentric", "gentle", "none", "chivalrous", "proud", "devoted"];
const DUODUO = { name: "元朵朵", archetype: "eccentric", intimacy: { threshold: 40 } };
const TICKET_ITEM = { id: "tk1", name: INTIMATE_TICKET_NAME, category: "misc" };
const SCENE = {
  stage: "foreplay", posture: "并肩坐在案边", attire: "外衣齐整只松了领口", freezeFrame: "手停在茶盏边",
};

describe("分级门槛边界（八类性格 + 显式覆写）", () => {
  it.each(ARCHETYPES)("%s：每一级门槛前一点未解锁、到线即解锁", (arch) => {
    const npc = { name: `测${arch}`, archetype: arch };
    const t = intimacyThresholdsOf(npc);
    expect(unlockedIntimateLevel(npc, t.kiss - 1)).toBe("none");
    expect(unlockedIntimateLevel(npc, t.kiss)).toBe("kiss");
    expect(unlockedIntimateLevel(npc, t.caress - 1)).toBe("kiss");
    expect(unlockedIntimateLevel(npc, t.caress)).toBe("caress");
    expect(unlockedIntimateLevel(npc, t.penetration - 1)).toBe("caress");
    expect(unlockedIntimateLevel(npc, t.penetration)).toBe("penetration");
  });

  it("显式 threshold 覆写按性格折算取整：元朵朵 40 → 15/26/40", () => {
    expect(intimacyThresholdsOf(DUODUO)).toEqual({ kiss: 15, caress: 26, penetration: 40 });
  });

  it("定情 soulmate 低好感也视同全开；forbidden 高好感也永不放行", () => {
    const vt = { 世界: { 定情: { 元朵朵: { tier: "soulmate" } } } };
    expect(readBondTier(DUODUO, vt)).toBe("soulmate");
    expect(unlockedIntimateLevel(DUODUO, 0, { varTree: vt })).toBe("penetration");
    expect(intimacyGate(DUODUO, 0, { varTree: vt })).toMatchObject({ unlocked: true, reason: "soulmate" });

    const forbidden = { name: "铁伯", intimacy: { forbidden: true } };
    expect(intimacyGate(forbidden, 100).unlocked).toBe(false);
    expect(evaluateIntimacyGate(forbidden, 100, "penetration").state).toBe("forbidden");
  });

  it("凭卡只视同本句所请层级已开，不提前解锁更高层级", () => {
    expect(unlockedIntimateLevel(DUODUO, 0, { ticket: true, requestedLevel: "kiss" })).toBe("kiss");
    expect(unlockedIntimateLevel(DUODUO, 0, { ticket: true, requestedLevel: "caress" })).toBe("caress");
    expect(unlockedIntimateLevel(DUODUO, 0, { ticket: true, requestedLevel: "未知级" })).toBe("none");
  });
});

describe("三态拒止 / 放行状态流转", () => {
  it("pass → 零扣分不置怒；near_threshold 仅在 gap<=8 且低一档已过或请求 kiss 时出现", () => {
    const pass = evaluateIntimacyGate(DUODUO, 20, "kiss");
    expect(pass).toMatchObject({ state: "pass", gap: 0, loss: 0, anger: false });

    const near = evaluateIntimacyGate(DUODUO, 10, "kiss");
    expect(near).toMatchObject({ state: "near_threshold", gap: 5, loss: 0, anger: false });

    const none = { archetype: "none" }; // 25/42/60
    expect(evaluateIntimacyGate(none, 54, "penetration")).toMatchObject({ state: "near_threshold", loss: 0 });
    expect(evaluateIntimacyGate(none, 30, "caress").state).toBe("early_decline");
  });

  it("early_decline 按性格烈度扣分：软系 0，其余 1；harassment 按性格区间并仅硬系置怒", () => {
    expect(evaluateIntimacyGate({ archetype: "lustful" }, 1, "kiss")).toMatchObject({ state: "early_decline", loss: 0, anger: false });
    expect(evaluateIntimacyGate({ archetype: "gentle" }, 5, "kiss")).toMatchObject({ state: "early_decline", loss: 1, anger: false });

    for (const arch of ["chivalrous", "proud", "devoted"]) {
      const hi = evaluateIntimacyGate({ archetype: arch }, -5, "kiss", { rng: () => 0.999 });
      const lo = evaluateIntimacyGate({ archetype: arch }, -5, "kiss", { rng: () => 0 });
      expect(hi.state).toBe("harassment");
      expect(hi.anger).toBe(true);
      expect(lo.loss).toBeLessThanOrEqual(hi.loss);
    }
    const softHarass = evaluateIntimacyGate({ archetype: "none" }, -5, "kiss", { rng: () => 0.5 });
    expect(softHarass).toMatchObject({ state: "harassment", anger: false });
    expect(softHarass.loss).toBeGreaterThanOrEqual(3);
    expect(softHarass.loss).toBeLessThanOrEqual(5);
  });

  it("负好感 / 未过下档越级都归 harassment，拒止回执可稳定渲染不抛错", () => {
    const r = evaluateIntimacyGate({ name: "聂秋红", archetype: "chivalrous" }, 3, "caress", { rng: () => 0.5 });
    expect(r.state).toBe("harassment");
    expect(r.threshold).toBe(48);
    const note = intimacyNoticeLine({ name: "聂秋红" }, { ...r, level: "caress" }, 3);
    expect(note).toContain("3 / 48");
    expect(note).toContain("冒犯");
    expect(intimacyPassNoteLeaf({ name: "聂秋红" }, 3, "kiss")).toContain("[亲密放行·亲昵]");
  });
});

describe("缠绵阶段封顶与快照校验", () => {
  it("按最高已解锁层级逐级封顶：none 只能 warmup/afterglow，kiss 不达 foreplay", () => {
    expect(capIntimateStage("foreplay", "none")).toBe("warmup");
    expect(capIntimateStage("early", "none")).toBe("warmup");
    expect(capIntimateStage("afterglow", "none")).toBe("afterglow");
    expect(capIntimateStage("foreplay", "kiss")).toBe("warmup");
    expect(capIntimateStage("climax", "caress")).toBe("foreplay");
    expect(capIntimateStage("warmup", "kiss")).toBe("warmup");
    expect(capIntimateStage("early", "penetration")).toBe("early");
    expect(capIntimateStage("mid_late", "penetration")).toBe("mid_late");
    expect(capIntimateStage("climax", "penetration")).toBe("climax");
    expect(capIntimateStage("不存在", "penetration")).toBeNull();
  });

  it("normalizeIntimateScene：缺字段/超长/非法 stage 整键作废，合法则封顶", () => {
    expect(normalizeIntimateScene(SCENE, { maxLevel: "kiss" })).toMatchObject({ stage: "warmup" });
    expect(normalizeIntimateScene({ ...SCENE, stage: "early" }, { maxLevel: "caress" })).toMatchObject({ stage: "foreplay" });
    expect(normalizeIntimateScene({ ...SCENE, posture: "" }, { maxLevel: "penetration" })).toBeNull();
    expect(normalizeIntimateScene({ ...SCENE, freezeFrame: "长".repeat(31) }, { maxLevel: "penetration" })).toBeNull();
    expect(normalizeIntimateScene({ ...SCENE, stage: "finale" }, { maxLevel: "penetration" })).toBeNull();
    expect(normalizeIntimateScene([], { maxLevel: "penetration" })).toBeNull();
  });

  it("放行注记按实际解锁层级选择：低档只说本级许可，满档才走全开", () => {
    expect(intimacyPassNote(DUODUO, 20, "kiss", {})).toContain("[亲密放行·亲昵]");
    expect(intimacyPassNote(DUODUO, 20, "kiss", {})).not.toContain("[亲密放行·全开]");
    expect(intimacyPassNote(DUODUO, 45, "kiss", {})).toContain("[亲密放行·全开]");
  });
});

describe("私密现场落账 / 退出 / 凭卡分层", () => {
  it("亲密回合写标记；换人换地不继承旧快照；普通回合清空为 null", () => {
    const prevWorld = { 私密现场: { npc: "元朵朵", place: "鱼定村", turn: 41, ...SCENE } };
    const same = stampPrivateScene({
      intimateGateInfo: { npc: "元朵朵" }, confirmed: true, intimateScene: null,
      roomName: "鱼定村", time: 42, prevWorld,
    });
    expect(same.changes.varTree({ 世界: prevWorld }).世界.私密现场).toMatchObject({ ...SCENE, turn: 42 });

    const other = stampPrivateScene({
      intimateGateInfo: { npc: "苏唐" }, confirmed: true, intimateScene: null,
      roomName: "鱼定村", time: 42, prevWorld,
    });
    const marker = other.changes.varTree({ 世界: prevWorld }).世界.私密现场;
    expect(marker.npc).toBe("苏唐");
    expect(marker.stage).toBeUndefined();

    const cleared = stampPrivateScene({
      judgePipelineActive: true, judgeIntimateNpc: null, roomName: "鱼定村", time: 43, prevWorld,
    });
    expect(cleared.changes.varTree({ 世界: prevWorld }).世界.私密现场).toBeNull();
  });

  it("双调用对象不一致不落标记；拒止回合不写心账也不点房间♥", () => {
    expect(stampPrivateScene({
      intimateGateInfo: { npc: "元朵朵" }, judgePipelineActive: true, judgeIntimateNpc: "别人",
      intimateScene: SCENE, roomName: "鱼定村", time: 42, prevWorld: {},
    })).toBeNull();

    expect(recordIntimateScene({
      intimateGateInfo: { npc: "元朵朵", affection: 20, threshold: 15 }, confirmed: false, judgePipelineActive: false,
      time: 42, roomName: "鱼定村",
    })).toBeNull();

    const out = settleIntimateDecline({ outcome: { npc: "元朵朵", loss: 0, anger: false, logs: [{ t: "sys", text: "回执" }] } });
    expect(out.logs).toHaveLength(1);
    expect(out.changes).toBeUndefined();
    expect(settleIntimateDecline({ outcome: null })).toBeNull();
  });

  it("凭卡 kiss 只焚卡，不落已亲密/房间♥；penetration 才同落并保留背包其他物", () => {
    const inv = [TICKET_ITEM, { id: "blade", name: "铁剑", category: "weapon" }];
    const kiss = burnIntimateTicket({ intimateTicket: "元朵朵", level: "kiss" });
    expect(kiss.changes.inv(inv).map((i) => i.name)).toEqual(["铁剑"]);
    expect(kiss.changes.varTree).toBeUndefined();
    expect(kiss.changes.room).toBeUndefined();

    const full = burnIntimateTicket({ intimateTicket: "元朵朵", level: "penetration" });
    expect(full.changes.inv(inv).map((i) => i.name)).toEqual(["铁剑"]);
    expect(full.changes.varTree({ 角色: {} }).角色.元朵朵.已亲密).toBe(true);
    expect(full.changes.room({ npcs: [{ name: "元朵朵" }] }).npcs[0].intimate).toBe(true);
    expect(burnIntimateTicket({ intimateTicket: null, level: "kiss" })).toBeNull();
  });
});

describe("目标解析与弹卡边界不崩溃", () => {
  it("空输入、空名册、别名与导入卡槽位缺字段都安全", () => {
    expect(resolveIntimateTarget({ targetName: "", cmd: "", npcs: [] })).toEqual({ targetName: "", explicitHit: null });
    expect(resolveIntimateTarget({ targetName: "无", cmd: "亲她", npcs: [{ name: "甲" }] })).toMatchObject({ targetName: "甲" });
    const canonical = withCanonicalIntimacy({ name: "元朵朵", id: "imported_元朵朵" });
    expect(intimacyGate(canonical, 40).unlocked).toBe(true);
    expect(withCanonicalIntimacy({ name: "查无此人" })).toEqual({ name: "查无此人" });
  });

  it("ticketPromptFor：缺 varTree/varTree 无角色/空 cmd 均返回 null；弹卡对象字段稳定", () => {
    const base = { nsfwOn: true, inv: [TICKET_ITEM], roomNpcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }] };
    expect(ticketPromptFor({ ...base, cmd: "", varTree: null })).toBeNull();
    expect(ticketPromptFor({ ...base, cmd: "亲吻苏唐", varTree: {} })).toEqual({ npc: "苏唐", affection: 0, threshold: 24 });
    expect(ticketPromptFor({ ...base, cmd: "亲吻苏唐", varTree: { 角色: null } })).toEqual({ npc: "苏唐", affection: 0, threshold: 24 });
    expect(withTicketMark("抱住她")).toBe(`抱住她（亮出「${INTIMATE_TICKET_NAME}」）`);
    expect(hasIntimateTicket([TICKET_ITEM])).toBe(true);
    expect(hasIntimateTicket(null)).toBe(false);
  });

  it("prompt 注记面对残缺/旧字段 NPC 不抛错", () => {
    expect(intimacyPromptNote(null, 0)).toBe("");
    expect(intimacyPromptNote({ name: "旧档角色" }, undefined)).toContain("未亲密");
    expect(intimacyPromptNote({ name: "旧档角色", archetype: "未知" }, 10)).toContain("10/60");
  });
});

describe("关系状态存档/读档一致性与旧档字段兼容", () => {
  const preset = DEFAULT_PRESETS[0];
  const compatibleChar = { ...preset.char, hp: [80, 100], neigong: 5, waigong: 5, special: { 体魄: 5, 气运: 5 } };
  const compatibleRoom = { ...preset.room, desc: "测试屋", exits: ["n"], npcs: [], items: [] };

  function roundtrip(varTree, extra = {}) {
    const snap = buildSnapshot({
      preset, room: compatibleRoom, char: compatibleChar, dao: preset.dao, skills: preset.skills, inv: [],
      log: [], convo: [], exp: 0, pot: 0, flags: [], mapData: {}, time: 48,
      narrator: {}, varTree, claimedMilestones: new Set(), questProgress: {}, deposit: 0,
      depositedAt: null, pledgedItems: [], persuasionProgress: {}, innerRoomName: null,
      companionState: {}, squares: null, roomCache: null, dungeonRun: null, npcState: {}, ...extra,
    });
    const restored = tryRestoreSnapshot([preset], JSON.parse(JSON.stringify(snap)), { statsForQuality });
    expect(restored).toBeTruthy();
    return buildInitialGameState(restored, 1);
  }

  it("好感/已亲密/定情/生气状态/心账/私密现场随档完整往返", () => {
    const varTree = {
      世界: {
        定情: { adv_duoduo: { tier: "soulmate", companionName: "元朵朵" } },
        私密现场: { npc: "元朵朵", place: "鱼定村", turn: 47, ...SCENE },
      },
      角色: {
        元朵朵: {
          好感度: 42,
          已亲密: true,
          生气状态: { active: false, reason: "", until: 0 },
          心账: [{ tag: "恩", summary: "闺房温存", turn: 47, place: "鱼定村" }],
        },
      },
    };
    const state = roundtrip(varTree);
    expect(state.varTree).toEqual(varTree);
    expect(readBondTier(DUODUO, state.varTree)).toBe("soulmate");
    expect(intimacyGate(DUODUO, state.varTree.角色.元朵朵.好感度, { varTree: state.varTree }))
      .toMatchObject({ unlocked: true, bondTier: "soulmate" });
    expect(state.varTree.角色.元朵朵.已亲密).toBe(true);
    expect(isPrivateMoment("元朵朵", { time: 47, room: { name: "鱼定村" }, varTree: state.varTree })).toBe(true);
    // 离开事发据点即退出私密
    expect(isPrivateMoment("元朵朵", { time: 47, room: { name: "打箭炉" }, varTree: state.varTree })).toBe(false);
  });

  it("旧档缺少亲密新字段：好感旧值保留，门槛/拒止/立绘谓词/现场落账均安全不炸", () => {
    const legacyVarTree = { 角色: { 元朵朵: { 好感度: 47.5 } } };
    const state = roundtrip(legacyVarTree);
    expect(state.varTree).toEqual(legacyVarTree);
    expect(readBondTier(DUODUO, state.varTree)).toBeNull();
    expect(intimacyGate(DUODUO, state.varTree.角色.元朵朵.好感度).unlocked).toBe(true);
    expect(evaluateIntimacyGate(DUODUO, state.varTree.角色.元朵朵.好感度, "kiss").state).toBe("pass");
    expect(isPrivateMoment("元朵朵", { time: 48, room: { name: "鱼定村" }, varTree: state.varTree })).toBe(false);
    expect(ticketPromptFor({
      cmd: "亲吻元朵朵", nsfwOn: true, inv: [TICKET_ITEM],
      roomNpcs: [withCanonicalIntimacy({ name: "元朵朵" })], varTree: state.varTree,
    })).toBeNull();
    // 旧档第一次写私密现场：prevWorld 为 undefined 也可正常落账
    const stamped = stampPrivateScene({
      intimateGateInfo: { npc: "元朵朵" }, confirmed: true, intimateScene: SCENE,
      roomName: "鱼定村", time: 48, prevWorld: state.varTree.世界,
    });
    expect(stamped.changes.varTree(state.varTree).世界.私密现场).toMatchObject({ npc: "元朵朵", ...SCENE });
    // 旧档无角色心账数组时，亲密心账能从零建立
    const ledger = recordIntimateScene({
      intimateGateInfo: { npc: "元朵朵", affection: 50, threshold: 15 }, confirmed: true,
      judgePipelineActive: false, time: 48, roomName: "鱼定村",
    });
    expect(ledger.changes.varTree(state.varTree).角色.元朵朵.心账).toHaveLength(1);
  });

  it("残缺旧档 varTree 为 null / 角色非对象时读档回初始形状且不抛错", () => {
    const snapWithoutTree = roundtrip(null);
    expect(snapWithoutTree.varTree).toBeTruthy();
    const weird = roundtrip({ 角色: null, 世界: null });
    expect(() => readBondTier(DUODUO, weird.varTree)).not.toThrow();
    expect(() => intimacyGate(DUODUO, 0, { varTree: weird.varTree })).not.toThrow();
    expect(() => isPrivateMoment("元朵朵", { time: 0, room: { name: "鱼定村" }, varTree: weird.varTree })).not.toThrow();
    expect(() => stampPrivateScene({
      intimateGateInfo: { npc: "元朵朵" }, confirmed: true, intimateScene: SCENE,
      roomName: "鱼定村", time: 1, prevWorld: weird.varTree.世界,
    })).not.toThrow();
  });

  it("状态机常量表闭合：等级秩单调、阶段所需层级都在等级表内", () => {
    expect(INTIMACY_LEVEL_RANK).toEqual({ none: 0, kiss: 1, caress: 2, penetration: 3 });
    for (const stage of Object.values(INTIMATE_STAGES)) {
      expect(Object.hasOwn(INTIMACY_LEVEL_RANK, stage.requiredLevel)).toBe(true);
    }
    expect(Object.keys(ARCHETYPE_INTIMACY_TIERS).sort()).toEqual([...ARCHETYPES].filter((a) => a !== "lively").sort());
  });
});
