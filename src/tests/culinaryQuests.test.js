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

const QUESTS = Object.values(pack.quest);
const byId = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
const finalStage = (q) => q.stages[q.stages.length - 1];
const reward = (q) => finalStage(q).onReach;
const GATE_KEYS = new Set(["requiresQuestCompleted", "requiresRenown", "requiresLivelihood", "requiresFavor", "requiresFlags"]);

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
      expect(reward(byId[qid]).recipes || [], `${r.id} ← ${qid}`).toContain(r.id);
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
