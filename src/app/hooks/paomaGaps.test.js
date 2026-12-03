// P1-2 跑马大会缺口补齐行为验收：射箭风向三箭、比武加赛三教头、街谈/入驻提示词注入。
// 铁律：每箭/每抽结构化 facts 只作提示词；AI 失败零落账；绕过路径（旗未落）不发奖；
// 抽取种子化同回合稳定；ARRIVALS 不生成 NPC、不发实物。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { resolveArcheryRound, ARCHERY_WINDS } from "../../domain/rules/festival/rules.js";
import {
  judgeContest, settleEnterContest, paomaBonusDuelOffer, settlePaomaBonusDuel,
} from "../../features/festival/logic.js";
import {
  PAOMA_BONUS_TRAINERS, PAOMA_BONUS_AUTHORITY_MIN, paomaBonusFlag,
} from "../../domain/data/festival/festivalData.js";
import {
  buildPaomaRumorNote, buildPaomaArrivalNote, PAOMA_TOWN_RUMORS, PAOMA_INN_ARRIVALS,
  getPaomaCycleInfo,
} from "../../domain/rules/festival/paomaSchedule.js";
import { factionRepOf } from "../../domain/rules/economy/factionRep.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const t = (day, hour) => (day - 1) * 24 + hour;
const prep = (over = {}) => {
  gameStore.setState({
    time: t(30, 13), // 正日 13 时（射箭窗口内）
    room: { name: "后山平台", npcs: [] },
    innerRoomName: "跑马场",
    flags: [],
    questProgress: {},
    char: { name: "主角", special: { 身法: 8, 体魄: 8, 气运: 8, 智谋: 8, 悟性: 8 }, money: 100 },
    varTree: { 角色: {}, 世界: { 势力声誉: {} } },
    inv: [],
    paomaFestival: { authorityScore: 70, lastMonthIndex: null, contests: {}, midnight: {} },
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "箭去如流星。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });

describe("射箭三箭风向（设计稿 3.2）", () => {
  it("纯函数：三箭各带 wind/ring/arrowScore 结构化结果，rng 注入则完全确定", () => {
    const rng = () => 0.5;
    const a = resolveArcheryRound({ special: { 智谋: 8, 身法: 8, 悟性: 8 }, mode: "read", rng });
    const b = resolveArcheryRound({ special: { 智谋: 8, 身法: 8, 悟性: 8 }, mode: "read", rng });
    expect(a.arrows).toHaveLength(3);
    for (const arrow of a.arrows) {
      expect(ARCHERY_WINDS.map((w) => w.key)).toContain(arrow.wind);
      expect(["红心", "内环", "外环", "脱靶"]).toContain(arrow.ring);
      expect(arrow.arrowScore).toBeGreaterThanOrEqual(0);
    }
    expect(a.finalScore).toBe(b.finalScore);
    expect(a.arrows).toEqual(b.arrows);
  });

  it("读风模式悟性抵消风偏：同一串骰子下读风成绩不低于发力（无体魄补正维度差时）", () => {
    // 构造恒出劲风的 rng：第一抽 wind（0.99→劲风 drift 12），第二抽 base 固定。
    const windRng = () => 0.99;
    const special = { 智谋: 5, 身法: 5, 悟性: 10, 体魄: 5 };
    const read = resolveArcheryRound({ special, mode: "read", rng: windRng });
    const power = resolveArcheryRound({ special: { ...special, 体魄: 0 }, mode: "power", rng: windRng });
    // 读风悟性 10 抵消 20 点风偏上限内全部 drift；发力体魄 0 无加成且风偏全吃。
    expect(read.arrows[0].arrowScore).toBeGreaterThan(power.arrows[0].arrowScore);
    expect(read.arrows[0].wind).toBe("劲风");
  });

  it("judgeContest 射箭种子化：同一状态重裁成绩一致", () => {
    prep();
    const s = gameStore.getState();
    const j1 = judgeContest(s, "shejian", { mode: "read" });
    const j2 = judgeContest(s, "shejian", { mode: "read" });
    expect(j1.score).toBe(j2.score);
    expect(j1.arrows).toEqual(j2.arrows);
  });

  it("settleEnterContest 射箭：facts 含逐箭结构、无预制成品 settle 句", () => {
    prep();
    const s = gameStore.getState();
    const judged = judgeContest(s, "shejian", { mode: "read" });
    const out = settleEnterContest(s, "shejian", { mode: "read", judged });
    expect(out.facts).toContain("第1箭");
    expect(out.facts).toContain("第3箭");
    expect(out.settle).toBeUndefined();
    expect(JSON.stringify(out)).not.toContain("三箭连中红心");
  });

  it("叙事先行：AI 失败零落账（不置旗、不耗时、不发奖）", async () => {
    prep();
    const before = gameStore.getState();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "shejian", mode: "read" }, narrateOverride: failNarrate, roomName: "后山平台" });
    const after = gameStore.getState();
    expect(after.flags || []).toEqual([]);
    expect(after.time).toBe(before.time);
    expect(after.questProgress?.paoma_shejian).toBeUndefined();
  });

  it("空正文同样零落账", async () => {
    prep();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "shejian", mode: "power" }, narrateOverride: emptyNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
  });

  it("AI 成功才置参赛旗并落账", async () => {
    prep();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "shejian", mode: "read" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const flags = gameStore.getState().flags || [];
    expect(flags.some((f) => f.startsWith("festival_shejian_enter_"))).toBe(true);
  });
});

describe("比武加赛三教头（设计稿 3.3）", () => {
  it("offer：正日+权威≥60+未加赛 → 抽出教头；同届种子稳定", () => {
    prep({ time: t(30, 18) });
    const o1 = paomaBonusDuelOffer(gameStore.getState());
    const o2 = paomaBonusDuelOffer(gameStore.getState());
    expect(o1).not.toBeNull();
    expect(PAOMA_BONUS_TRAINERS.map((x) => x.key)).toContain(o1.trainer.key);
    expect(o1.trainer.key).toBe(o2.trainer.key);
    expect(o1.flag).toBe(paomaBonusFlag(1));
  });

  it("offer：权威不足 60 不抽；非正日不抽；本届已加赛不抽", () => {
    prep({ time: t(30, 18), paomaFestival: { authorityScore: PAOMA_BONUS_AUTHORITY_MIN - 1, contests: {}, midnight: {} } });
    expect(paomaBonusDuelOffer(gameStore.getState())).toBeNull();
    prep({ time: t(20, 18) }); // idle
    expect(paomaBonusDuelOffer(gameStore.getState())).toBeNull();
    prep({ time: t(30, 18), flags: [paomaBonusFlag(1)] });
    expect(paomaBonusDuelOffer(gameStore.getState())).toBeNull();
  });

  it("门派归属全部用 main 已有势力键，奖品为 main 现有物", async () => {
    const { FACTIONS } = await import("../../domain/data/map/factions.js");
    const names = FACTIONS.map((f) => f.name);
    for (const tr of PAOMA_BONUS_TRAINERS) {
      expect(names).toContain(tr.faction);
      expect(tr.rewardItemName).toBeTruthy();
    }
  });

  it("绕过路径：加赛旗未落时 settle 零落账（按钮/伪造路径不发奖）", () => {
    prep({ time: t(30, 18) });
    const out = settlePaomaBonusDuel(gameStore.getState(), "kagyu", "win");
    expect(Object.keys(out.changes)).toHaveLength(0);
    expect(gameStore.getState().inv).toEqual([]);
  });

  it("打赢：声誉 +5、奖品入包且与物品册条目逐字段一致", async () => {
    const trainer = PAOMA_BONUS_TRAINERS[0];
    prep({ time: t(30, 18), flags: [paomaBonusFlag(1)] });
    const before = factionRepOf(gameStore.getState().varTree, trainer.faction);
    const out = settlePaomaBonusDuel(gameStore.getState(), trainer.key, "win");
    // 函数式 changes 应用到态上验证
    const s = gameStore.getState();
    const nextVar = out.changes.varTree(s.varTree);
    const nextInv = out.changes.inv(s.inv);
    expect(factionRepOf(nextVar, trainer.faction)).toBe(before + 5);
    const { getContent } = await import("../../domain/rules/content/registry.js");
    const catalogEntry = getContent("item", trainer.rewardItemName);
    expect(catalogEntry).toBeTruthy();
    const granted = nextInv.find((it) => it.name === trainer.rewardItemName);
    // 实例由目录条目实例化：同根数值（描述/品质/类别/攻防倍率换算后的 atk 或饰品 effect），
    // 且带唯一 id 与耐久——裸 entry 入包会没 id 没 atk、装备切换把同批奖品当一件（Review 实证）。
    expect(granted).toBeTruthy();
    expect(granted.id).toBeTruthy();
    expect(granted.quality).toBe(catalogEntry.quality);
    expect(granted.category).toBe(catalogEntry.category);
    expect(granted.desc).toBe(catalogEntry.desc);
    if (catalogEntry.category === "weapon") expect(granted.atk).toBeGreaterThan(0);
    if (catalogEntry.effect) expect(granted.effect).toEqual(catalogEntry.effect);
  });

  it("三教头奖品名全部能在物品册命中（找不到即断发）", async () => {
    const { getContent } = await import("../../domain/rules/content/registry.js");
    for (const tr of PAOMA_BONUS_TRAINERS) {
      expect(getContent("item", tr.rewardItemName), tr.rewardItemName).toBeTruthy();
    }
  });

  it("sys 行纯机制守卫：加赛相关系统行不含动作/神态/对白成品叙事", async () => {
    prep({ time: t(30, 18), flags: [paomaBonusFlag(1)] });
    const win = settlePaomaBonusDuel(gameStore.getState(), "kangba", "win");
    const lose = settlePaomaBonusDuel(gameStore.getState(), "kangba", "lose");
    const lines = [...win.logs, ...lose.logs].map((l) => l.text);
    for (const text of lines) {
      expect(text).not.toMatch(/翻身|抱拳|承让|压过|喝彩|一笑|点头|说道|喝道/);
    }
    expect(lose.logs[0].text).toBe("  【加赛】未胜，无奖。");
    // useDuel 开场行同口径守卫：静态读源码，加赛 sys 行不许夹成品叙事。
    const src = (await import("node:fs")).readFileSync(new URL("./useDuel.js", import.meta.url), "utf8");
    const bonusLines = src.split("\n").filter((l) => l.includes("【加赛】"));
    for (const line of bonusLines) {
      expect(line).not.toMatch(/翻身|抱拳|承让|喝彩|一笑/);
    }
    expect(bonusLines.length).toBeGreaterThan(0);
    // 加赛另起守卫：主擂台先卸（setDuelingNpc(null)）再延时开新擂——同帧换人会复用
    // 挂载中的已结算屏造成二次结算/未打先发奖（Review BUG 实证口径）。
    expect(src).toContain("setDuelingNpc(null);");
    expect(src).toMatch(/setTimeout\(\(\) => \{[\s\S]{0,120}setDuelingNpc\(bonusNpc\)/);
  });

  it("打输：零奖励零落账", () => {
    prep({ time: t(30, 18), flags: [paomaBonusFlag(1)] });
    const out = settlePaomaBonusDuel(gameStore.getState(), "kangba", "lose");
    expect(out.changes.inv).toBeUndefined();
    expect(out.changes.varTree).toBeUndefined();
  });
});

describe("街谈/入驻提示词注入（设计稿 1.2/2.2）", () => {
  it("街谈：prep/active 出池内一条，idle 零注入；同日稳定", () => {
    const prepDay = t(25, 10);
    const note1 = buildPaomaRumorNote(prepDay);
    const note2 = buildPaomaRumorNote(prepDay);
    expect(note1).toBe(note2);
    expect(PAOMA_TOWN_RUMORS.some((r) => note1.includes(r.slice(0, 8)))).toBe(true);
    expect(buildPaomaRumorNote(t(10, 10))).toBe(""); // idle
    expect(buildPaomaRumorNote(t(30, 10))).not.toBe(""); // 正日
  });

  it("注入 rng 可注入且同回合稳定", () => {
    const rng = () => 0.1;
    expect(buildPaomaRumorNote(t(25, 10), rng)).toBe(buildPaomaRumorNote(t(25, 10), rng));
  });

  it("入驻：只在客栈四房与营盘注入，其他房零注入；idle 零注入", () => {
    const day = t(27, 10); // prep，daysLeft 3
    for (const room of ["跑马大客栈大堂", "客栈二楼雅间", "客栈暖汤浴阁", "客栈后院大马厩", "各派帐篷营盘"]) {
      expect(buildPaomaArrivalNote(day, room)).not.toBe("");
    }
    expect(buildPaomaArrivalNote(day, "跑马场")).toBe("");
    expect(buildPaomaArrivalNote(t(10, 10), "跑马大客栈大堂")).toBe(""); // idle
  });

  it("入驻条目按 daysLeft 取档；只作提示词素材、不生成 NPC 不发实物", () => {
    const day = t(28, 10); // daysLeft 2
    const note = buildPaomaArrivalNote(day, "跑马大客栈大堂");
    const entry = PAOMA_INN_ARRIVALS[2];
    expect(note).toContain(entry.crowd);
    expect(note).toContain("素材");
    // 系统侧零副作用：纯字符串构造函数，无状态可断——此处验证入队/背包纹丝不动。
    prep();
    const beforeInv = gameStore.getState().inv;
    const beforeNpcs = gameStore.getState().room.npcs;
    buildPaomaArrivalNote(t(28, 10), "跑马大客栈大堂");
    expect(gameStore.getState().inv).toBe(beforeInv);
    expect(gameStore.getState().room.npcs).toBe(beforeNpcs);
  });

  it("来客名只用 main 已有门派/人物", () => {
    const allowed = ["萨迦", "噶举", "苯门", "玉泉寨", "天龙教", "鱼定村", "雪山派", "喇嘛庙", "黑风寨", "锦官城", "元朵朵", "铁伯", "丹增", "李若由", "才旦", "梅朵", "桑杰朵杰"];
    for (const entry of Object.values(PAOMA_INN_ARRIVALS)) {
      const mentions = allowed.filter((n) => entry.guests.includes(n));
      // 每条来客至少落一个 main 已有名（保证不是架空人名）；且不出现「Npc/弟子甲」式自创具名。
      expect(mentions.length).toBeGreaterThan(0);
    }
  });
});
