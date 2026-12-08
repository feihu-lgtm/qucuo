// COOK-13：36 个八域厨艺任务——编号与名称、奖励引用真实可解析、前置图无环零死锁、零任务物进可偷表、
// 灶台评分检定与车轮战段、末段奖励真实兑现（亲授菜谱、厨艺功法、银两、名号、好感、尊号）
import { describe, expect, it } from "vitest";
import pack from "../content/quest/culinaryQuests.js";
import { RECIPES } from "../domain/rules/economy/cooking.js";
import { CULINARY_MANUAL_BY_ID } from "../content/teachableSkill/culinaryArts.js";
import { QUCUO_MAP } from "../domain/data/map/qucuoMap.js";
import { LIVELIHOOD_STAGES } from "../domain/rules/life/livelihood.js";
import { RENOWN_KINDS } from "../domain/rules/life/renown.js";
import { QUCUO_QUESTS } from "../domain/data/quests/qucuoQuests.js";
import { questGateReqs } from "../domain/rules/quests/questEngine.js";
import { resolveStageRewards, stageRewardPatches } from "../domain/rules/quests/questRewards.js";
import { applyPatches } from "../domain/rules/state/applyPatches.js";
import { dishesMeetCookReq } from "../domain/rules/quests/questCookGate.js";
import { readManuals } from "../domain/rules/kitchen/culinaryManuals.js";
import { isQuestExclusiveItem } from "./questItemGuard.js";
import { dishRenownOf } from "../domain/rules/life/livelihoodAdvance.js";
import { tomeLedgerOf, tomePlayerReconcileRule, SCROLL_ITEM_NAMES } from "../domain/rules/lore/heavenlyTome.js";
import { BUILDINGS_BY_LOCATION, BUILDING_TYPE } from "../domain/data/buildings/qucuoBuildings.js";
import { readdirSync } from "node:fs";

const QUESTS = Object.values(pack.quest);
const byId = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
const finalStage = (q) => q.stages[q.stages.length - 1];
const reward = (q) => finalStage(q).onReach;
const GATE_KEYS = new Set(["requiresQuestCompleted", "requiresRenown", "requiresLivelihood", "requiresFavor", "requiresFlags", "requiresAllScrolls"]);

describe("数据完整性", () => {
  it("36 个任务，编号 QST-001..QST-036 连续，编号与名称零重复，进了全局任务表", () => {
    expect(QUESTS).toHaveLength(36);
    expect(QUESTS.map((q) => q.id)).toEqual(Array.from({ length: 36 }, (_, i) => `QST-${String(i + 1).padStart(3, "0")}`));
    expect(new Set(QUESTS.map((q) => q.title)).size).toBe(36);
    const all = new Set(QUCUO_QUESTS.map((q) => q.id));
    for (const q of QUESTS) expect(all.has(q.id), q.id).toBe(true);
  });

  it("六大篇章分布 6/6/6/7/5/6", () => {
    const count = {};
    for (const q of QUESTS) count[q.chapter] = (count[q.chapter] || 0) + 1;
    expect(Object.values(count)).toEqual([6, 6, 6, 7, 5, 6]);
  });

  it("每段地点都是真实据点；每个任务一段灶台评分检定（cookScoreCheck 与引擎 requiresCook 同值）", () => {
    for (const q of QUESTS) {
      for (const st of q.stages) expect(QUCUO_MAP[st.requireLocation?.district], `${q.id}/${st.id}`).toBeTruthy();
      const cook = q.stages.find((st) => st.cookScoreCheck);
      expect(cook, q.id).toBeTruthy();
      expect(cook.requiresCook).toEqual(cook.cookScoreCheck);
      expect(cook.cookScoreCheck.minScore).toBeGreaterThanOrEqual(70);
    }
  });

  it("车轮战段：2v2 一律带同伙（combatNpc.follower），胜负旗都能推进", () => {
    const fights = QUESTS.flatMap((q) => q.stages.filter((st) => st.gauntletTrigger).map((st) => ({ q, st })));
    expect(fights.length).toBeGreaterThanOrEqual(18);
    for (const { q, st } of fights) {
      const choice = st.choices[0];
      expect(choice.resolve, q.id).toBe("combat");
      expect(st.completionFlag).toEqual([choice.flag, choice.loseFlag]);
      if (st.gauntletTrigger.mode === "2v2") expect(choice.combatNpc.follower?.name, q.id).toBeTruthy();
    }
  });
});

describe("奖励引用与前置图", () => {
  it("奖励里的菜谱 RCP 与功法 ART 都在仓库里真实存在", () => {
    const recipeIds = new Set(RECIPES.map((r) => r.id));
    for (const q of QUESTS) {
      for (const id of reward(q).recipes || []) expect(recipeIds.has(id), `${q.id} → ${id}`).toBe(true);
      for (const id of reward(q).arts || []) expect(CULINARY_MANUAL_BY_ID[id], `${q.id} → ${id}`).toBeTruthy();
      for (const kind of Object.keys(reward(q).renown || {})) expect(RENOWN_KINDS).toContain(kind);
    }
  });

  it("菜谱表里写明「完成任务 QST-xxx」才解锁的亲授菜，正好由那个任务奖励", () => {
    for (const r of RECIPES.filter((x) => /完成任务 QST-\d{3}/.test(x.unlockCond || ""))) {
      const qid = r.unlockCond.match(/QST-\d{3}/)[0];
      const target = byId[qid] || QUCUO_QUESTS.find((q) => q.id === qid || q.questCode === qid);
      expect(target, `${r.id} ← ${qid}`).toBeTruthy();
      expect(reward(target).recipes || [], `${r.id} ← ${qid}`).toContain(r.id);
    }
  });

  it("前置图：引用的任务都存在，且无环（拓扑排序走得完）；门槛字段只用引擎能判的键", () => {
    const allIds = new Set(QUCUO_QUESTS.map((q) => q.id));
    const deps = {};
    for (const q of QUESTS) {
      for (const key of Object.keys(q).filter((k) => k.startsWith("requires"))) expect(GATE_KEYS.has(key), `${q.id}.${key}`).toBe(true);
      deps[q.id] = [].concat(q.requiresQuestCompleted || []);
      for (const d of deps[q.id]) expect(allIds.has(d), `${q.id} 前置 ${d}`).toBe(true);
      if (q.requiresLivelihood) expect(LIVELIHOOD_STAGES.map((s) => s.label)).toContain(q.requiresLivelihood);
    }
    const done = new Set(["sutang_1_xibian"]);
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const q of QUESTS) if (!done.has(q.id) && deps[q.id].every((d) => done.has(d))) { done.add(q.id); progressed = true; }
    }
    expect(QUESTS.filter((q) => !done.has(q.id)).map((q) => q.id)).toEqual([]);
    expect(deps["QST-036"]).toEqual(["QST-029", "QST-033", "QST-034"]);
    expect(deps["QST-032"]).toEqual(["QST-007"]);
  });

  it("门槛真能判、真能过：营生与名号达标后放行，不达标拦下", () => {
    const q = byId["QST-002"];
    const low = { 世界: { 人生: { 营生: { stage: "掌勺" }, 名号: { 厨名: 50 } } } };
    const high = { 世界: { 人生: { 营生: { stage: "掌勺" }, 名号: { 厨名: 120 } } } };
    expect(questGateReqs(q, low, []).every((r) => r.ok)).toBe(false);
    expect(questGateReqs(q, high, []).every((r) => r.ok)).toBe(true);
  });

  it("零任务物进可偷表：任务不发放任务物，任务文本提到的名录物品都不是任务专属物", () => {
    for (const q of QUESTS) for (const st of q.stages) expect(st.onReach?.items, `${q.id}/${st.id}`).toBeUndefined();
    expect(isQuestExclusiveItem("见手青")).toBe(false); // 五仙百蛊房有售
  });
});

describe("灶台检定与奖励兑现", () => {
  it("评分检定：本段激活后在该据点做出够分的菜才过", () => {
    const cook = byId["QST-006"].stages.find((st) => st.cookScoreCheck).requiresCook;
    expect(dishesMeetCookReq([{ seq: 5, district: "锦官城", score: 81 }], cook, 0)).toBe(false);
    expect(dishesMeetCookReq([{ seq: 5, district: "锦官城", score: 82 }], cook, 0)).toBe(true);
    expect(dishesMeetCookReq([{ seq: 5, district: "雅江", score: 99 }], cook, 0)).toBe(false);
  });

  const settle = (q) => applyPatches(
    { varTree: { 世界: { 威望: 0, 灶艺: { unlockedRecipes: [] } } }, flags: [], inv: [], char: { money: 10 }, exp: 0 },
    stageRewardPatches(resolveStageRewards(finalStage(q))),
  ).state;

  it("QST-002 末段：亲授菜谱写进 unlockedRecipes（菜名）、功法写进 manuals、银两入账", () => {
    const s = settle(byId["QST-002"]);
    expect(s.varTree.世界.灶艺.unlockedRecipes).toContain("诺邓火腿松露炖鸡");
    expect(readManuals(s.varTree)).toEqual(["ART-08"]);
    expect(s.char.money).toBe(45);
    expect(s.flags).toContain("qst002_done");
  });

  it("QST-030 名号三项各 +30；QST-036 记尊号「天烹宗师」并学会天烹归元诀", () => {
    expect(settle(byId["QST-030"]).varTree.世界.人生.名号).toMatchObject({ 侠名: 30, 厨名: 30, 商名: 30 });
    const fin = settle(byId["QST-036"]);
    expect(fin.varTree.世界.人生.尊号).toEqual(["天烹宗师"]);
    expect(readManuals(fin.varTree)).toContain("ART-50");
    expect(fin.varTree.世界.灶艺.unlockedRecipes).toContain("西域丝路胡商驼铃全宴");
  });

  it("重复兑现幂等：已会的菜谱与功法不重复记", () => {
    const q = byId["QST-029"];
    const once = settle(q);
    const twice = applyPatches(once, stageRewardPatches(resolveStageRewards(finalStage(q)))).state;
    expect(twice.varTree.世界.灶艺.unlockedRecipes).toEqual(once.varTree.世界.灶艺.unlockedRecipes);
    expect(readManuals(twice.varTree)).toEqual(["ART-35", "ART-47"]);
  });
});

describe("可达性（Review 回归）", () => {
  it("名号门槛不超过全图确定可达的量：厨名有做菜出名这条无上限来源，商名只算任务奖励里拿得到的总和（不含依赖本任务的后续）", () => {
    expect(dishRenownOf(95)).toBeGreaterThan(0); // 厨名：每道好菜都涨，没有上限来源
    const dependsOn = (id, target, seen = new Set()) => [].concat(byId[id]?.requiresQuestCompleted || []).some((d) => d === target || (!seen.has(d) && (seen.add(d), dependsOn(d, target, seen))));
    for (const q of QUESTS) {
      for (const [kind, min] of Object.entries(q.requiresRenown || {})) {
        if (kind === "厨名") continue;
        const pool = QUESTS.filter((o) => o.id !== q.id && !dependsOn(o.id, q.id)).reduce((sum, o) => sum + (reward(o).renown?.[kind] || 0), 0);
        expect(min, `${q.id} ${kind}门槛 ${min} vs 可达 ${pool}`).toBeLessThanOrEqual(pool);
      }
    }
    expect(byId["QST-027"].requiresRenown).toEqual({ 商名: 60 });
  });

  it("唐门分支不软锁：唐堡试毒灶房要唐门线旗标才进得去，QST-005/012/032 的评分检定都改在常开灶房", () => {
    expect(byId["QST-005"].stages.find((st) => st.cookScoreCheck).cookScoreCheck.district).toBe("锦官城");
    expect(byId["QST-012"].stages.find((st) => st.cookScoreCheck).cookScoreCheck.district).toBe("天都镇");
    expect(byId["QST-032"].stages.find((st) => st.cookScoreCheck).cookScoreCheck.district).toBe("锦官城");
  });

  it("每个评分检定据点至少有一间不设进入门槛的灶房（本房与一个相邻房都无 unlockCondition）", async () => {
    const files = readdirSync("src/content/district").filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"));
    const rooms = {};
    for (const f of files) {
      const mod = (await import(`../content/district/${f}`)).default;
      for (const [d, def] of Object.entries(mod.district || {})) rooms[d] = { ...(rooms[d] || {}), ...(def.rooms || {}) };
    }
    for (const q of QUESTS) {
      const d = q.stages.find((st) => st.cookScoreCheck).cookScoreCheck.district;
      const kitchenIds = new Set((BUILDINGS_BY_LOCATION[d] || []).filter((b) => b.type === BUILDING_TYPE.KITCHEN).map((b) => b.id));
      const open = Object.entries(rooms[d] || {}).some(([, r]) => kitchenIds.has(r.buildingId) && !r.unlockCondition
        && Object.values(r.exits || {}).some((n) => rooms[d][n] && !rooms[d][n].unlockCondition));
      expect(open, `${q.id} 在 ${d} 检定`).toBe(true);
    }
  });

  it("三卷过户闭环：QST-029/033/034 末段把蜀/滇/藏卷过户给玩家（账本+背包实物），原持卷人身上的实物由世界规则收走；三卷齐了 QST-036 才放行", () => {
    let state = { varTree: { 世界: { 威望: 0, 灶艺: {}, 人生: { 营生: { stage: "宗师" } } } }, flags: [], inv: [], char: { money: 0 }, exp: 0 };
    const fin = byId["QST-036"];
    const gate = () => questGateReqs(fin, state.varTree, state.flags).find((r) => r.key === "tome").ok;
    expect(gate()).toBe(false);
    for (const [qid, scroll] of [["QST-029", "shu"], ["QST-033", "dian"], ["QST-034", "zang"]]) {
      expect(reward(byId[qid]).scrolls).toEqual([scroll]);
      state = applyPatches(state, stageRewardPatches(resolveStageRewards(finalStage(byId[qid])))).state;
      expect(tomeLedgerOf(state.varTree)[scroll]).toEqual({ holderKind: "player", holderId: "player" });
      expect(state.inv.filter((it) => it.scrollId === scroll)).toHaveLength(1);
    }
    expect(gate()).toBe(true);
    // 重复兑现不复制卷册
    state = applyPatches(state, stageRewardPatches(resolveStageRewards(finalStage(byId["QST-029"])))).state;
    expect(state.inv.filter((it) => it.scrollId === "shu")).toHaveLength(1);
    // 原持卷人苏酥身上还挂着蜀卷实物 → 世界规则收走（标记离身），全图卷册不多出一件
    const room = { name: "锦官城", npcs: [{ name: "苏酥", carriedItems: [{ name: SCROLL_ITEM_NAMES.shu, scrollId: "shu" }] }] };
    const r = tomePlayerReconcileRule.run({ ...state, room, roomCache: {} });
    const after = r.changes.room(room);
    expect(after.npcs[0].carriedItems[0].dropped).toBe(true);
    expect(tomePlayerReconcileRule.run({ ...state, room: after, roomCache: {} })).toBeNull();
  });
});
