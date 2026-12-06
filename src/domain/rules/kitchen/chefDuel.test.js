// KITCHEN-3 PR-B 踢馆账行为级回归：每条规则锁边界与幂等。
import { describe, expect, it } from "vitest";
import { duelLedgerChanges, readDuelLedger, duelWonCount, chefDuelLedgerRule } from "./chefDuel.js";
import duelContent from "../../../content/quest/chef-duels-1.js";
import rduelContent, { ROVING_CHEFS } from "../../../content/quest/chef-duels-2.js";
import { DEFAULT_CONTENT_PACKS } from "../../../content/index.js";
import { INNER_MAP } from "../map/innerMap.js";
import { CHEF_ROSTER } from "./chefRoster.js";

const completedDuel = (key, score) => ({
  questProgress: {
    [`duel_${key}`]: { status: "completed", cookHits: { s2_duel: { seq: 3, score } } },
  },
  varTree: { 世界: { 灶艺: {} }, 角色: {} },
  time: 7 * 24 + 3,
});
const apply = (prev, fn) => fn(prev);

describe("chefDuel 踢馆账", () => {
  it("完成任务→誊账：won/实分/日落账", () => {
    const state = completedDuel("lao_sun", 61);
    const c = duelLedgerChanges(state);
    expect(c).not.toBeNull();
    const next = apply(state.varTree, c.varTree);
    const e = next.世界.灶艺.踢馆.lao_sun;
    expect(e).toEqual({ won: true, score: 61, day: 7 });
  });

  it("幂等：已誊账不再重写（返回 null）", () => {
    const state = completedDuel("lao_sun", 61);
    state.varTree.世界.灶艺.踢馆 = { lao_sun: { won: true, score: 61, day: 7 } };
    expect(duelLedgerChanges(state)).toBeNull();
  });

  it("未完成任务不誊账；非踢馆任务不誊账", () => {
    const active = completedDuel("lao_sun", 61);
    active.questProgress.duel_lao_sun.status = "active";
    expect(duelLedgerChanges(active)).toBeNull();
    const other = { questProgress: { yuwei_1_pingjian: { status: "completed" } }, varTree: { 世界: { 灶艺: {} } }, time: {} };
    expect(duelLedgerChanges(other)).toBeNull();
  });

  it("cookHits 缺分时仍誊账（score null）不虚构分数", () => {
    const state = completedDuel("lao_sun", 61);
    delete state.questProgress.duel_lao_sun.cookHits;
    const c = duelLedgerChanges(state);
    const next = apply(state.varTree, c.varTree);
    expect(next.世界.灶艺.踢馆.lao_sun.score).toBeNull();
  });

  it("多任务一次誊多笔；已誊的跳过、新完成的补誊", () => {
    const state = completedDuel("lao_sun", 61);
    state.questProgress.duel_meng_sanniang = { status: "completed", cookHits: { s2_duel: { score: 80 } } };
    state.varTree.世界.灶艺.踢馆 = { lao_sun: { won: true, score: 61, day: 7 } };
    const next = apply(state.varTree, duelLedgerChanges(state).varTree);
    expect(next.世界.灶艺.踢馆.meng_sanniang.score).toBe(80);
    expect(next.世界.灶艺.踢馆.lao_sun.score).toBe(61);
  });

  it("旧档无灶艺/踢馆键不炸（零迁移）", () => {
    expect(readDuelLedger({})).toEqual({});
    expect(readDuelLedger(null)).toEqual({});
    expect(duelWonCount({})).toBe(0);
  });

  it("duelWonCount 只数 won", () => {
    expect(duelWonCount({ 世界: { 灶艺: { 踢馆: { a: { won: true }, b: { won: false }, c: { won: true } } } } })).toBe(2);
  });

  it("规则包装：deps 对齐、返回 logs 为纯事实行（不预制正文）且不带内部 key", () => {
    const state = completedDuel("lao_sun", 61);
    const out = chefDuelLedgerRule.run(state);
    expect(out.changes.varTree).toBeTypeOf("function");
    expect(out.logs[0]).toEqual(expect.objectContaining({ t: "sys" }));
    expect(out.logs[0].text).toContain("老孙");
    expect(out.logs[0].text).not.toContain("lao_sun");
    expect(out.logs[0].text).toContain("61");
    // 账已誊→run 返 null 零写入
    state.varTree.世界.灶艺.踢馆 = { lao_sun: { won: true, score: 61, day: 7 } };
    expect(chefDuelLedgerRule.run(state)).toBeNull();
  });
});

describe("chefDuel 规则链契约守卫（Review 退回回归）", () => {
  it("每条规则 deps 为函数（worldRules 构造不 throw）", async () => {
    const { createWorldRules } = await import("../../../engine/worldRules.js");
    const { chefDuelLedgerRule } = await import("./chefDuel.js");
    const { questYuweiPinRule, yuweiStarRule } = await import("./yuweiPin.js");
    expect(typeof chefDuelLedgerRule.deps).toBe("function");
    // 同源构造：三条厨房线规则一并塞进 createWorldRules 不 throw
    expect(() => createWorldRules([chefDuelLedgerRule, questYuweiPinRule, yuweiStarRule], {
      getState: () => ({}), applyResult: () => {},
    })).not.toThrow();
  });

  it("日口径：time 为数字时辰格，24 格一天（day= floor(time/24)）", () => {
    const state = completedDuel("lao_sun", 61);
    state.time = 0; // 第 0 天
    const c0 = duelLedgerChanges(state);
    expect(apply(state.varTree, c0.varTree).世界.灶艺.踢馆.lao_sun.day).toBe(0);
    state.time = 7 * 24 + 23; // 第 7 天最后一格
    const c7 = duelLedgerChanges({ ...state, varTree: { 世界: { 灶艺: {} } } });
    expect(apply({ 世界: { 灶艺: {} } }, c7.varTree).世界.灶艺.踢馆.lao_sun.day).toBe(7);
  });
});

describe("chefDuel 名册同步守卫（数据对真实内容核验）", () => {
  const duels = duelContent.quest;
  it("16 条踢馆链，全部两段式", () => {
    const keys = Object.keys(duels);
    expect(keys.length).toBe(16);
    for (const q of Object.values(duels)) {
      expect(q.stages.length).toBe(2);
      expect(q.stages[1].requiresCook.minScore).toBeGreaterThan(0);
      expect(q.stages[1].completionFlag).toMatch(/^duel_\w+_won$/);
      expect(q.title).not.toMatch(/duel_|s1_|s2_/); // 标题不露内部 ID
    }
  });

  it("名册与 CHEF_ROSTER 同步：除余味/古玄衣外全覆盖", () => {
    const duelKeys = new Set(Object.keys(duels).map((id) => id.replace(/^duel_/, "")));
    for (const chef of CHEF_ROSTER) {
      if (chef.key === "yu_wei" || chef.key === "gu_xuanyi") continue;
      expect(duelKeys.has(chef.key), `${chef.name} 缺踢馆链`).toBe(true);
    }
    expect(duelKeys.has("yu_wei")).toBe(false);
  });

  it("档位与 residentGroup levelCap 同步：守擂线口径不漂移", () => {
    const rg = {};
    for (const p of DEFAULT_CONTENT_PACKS || []) {
      if (p?.residentGroup) for (const [k, v] of Object.entries(p.residentGroup)) rg[k] = [...(rg[k] || []), ...v];
    }
    const CAP_MIN = { 1: 45, 2: 55, 3: 65, 4: 75, 5: 88 };
    const TABLE = { 老孙: 1, 阿姆曲珍: 3, 巴特尔: 4, 鲁大碗: 3, 江半渡: 3, 孟三娘: 4, 白砚舟: 3, 谢竹溪: 4, 扎西铁肩: 4, 格桑旺姆: 4, 贡布桑: 3, 冷霜华: 4, 柳含烟: 2, 阿卜杜: 3, 唐无味: 4, 醉半城: 5 };
    for (const q of Object.values(duels)) {
      const npc = Object.values(rg).flat().find((r) => r.name === q.giver);
      expect(npc, `${q.giver} 常驻`).toBeTruthy();
      expect(npc.levelCap, `${q.giver} levelCap 同步`).toBe(TABLE[q.giver]);
      expect(q.stages[1].requiresCook.minScore).toBe(CAP_MIN[npc.levelCap]);
    }
  });

  it("厨侠在场+灶房可达：复命房即厨侠驻场房，灶房经 exits 可达（含柳含烟跨楼）", () => {
    const rg = {};
    for (const p of DEFAULT_CONTENT_PACKS || []) {
      if (p?.residentGroup) for (const [k, v] of Object.entries(p.residentGroup)) rg[k] = [...(rg[k] || []), ...v];
    }
    for (const q of Object.values(duels)) {
      const s1 = q.stages[0], s2 = q.stages[1];
      const { district, inner: room } = s1.requireLocation;
      // 厨侠本人驻场房恰为接战/复命房（两段同一处）
      const npc = Object.values(rg).flat().find((r) => r.name === q.giver);
      expect(npc, `${q.giver} 常驻`).toBeTruthy();
      expect(npc.innerRoom, `${q.giver} 驻场房`).toBe(room);
      expect(s2.requireLocation.inner, `${q.giver} 复命房与接战房一致`).toBe(room);
      // 灶房从复命房经 exits 无向 BFS 可达
      const rooms = INNER_MAP[district]?.rooms || {};
      const kitchen = s2.requiresCook.inner;
      expect(rooms[kitchen], `${district}·${kitchen} 存在`).toBeTruthy();
      const adj = {};
      for (const [name, r] of Object.entries(rooms)) {
        for (const to of Object.values(r.exits || {})) {
          if (!rooms[to]) continue;
          (adj[name] ||= new Set()).add(to);
          (adj[to] ||= new Set()).add(name);
        }
      }
      const seen = new Set([room]);
      const queue = [room];
      let ok = room === kitchen;
      while (queue.length && !ok) {
        for (const nx of adj[queue.shift()] || []) {
          if (seen.has(nx)) continue;
          if (nx === kitchen) { ok = true; break; }
          seen.add(nx); queue.push(nx);
        }
      }
      expect(ok, `${q.giver}：${district}·${room} → ${kitchen} 可达`).toBe(true);
    }
  });

  it("不预制正文：duel_* 任务无叙事型 rewardText 直出（叙事归 AI）", () => {
    for (const q of Object.values(duels)) {
      expect(q.rewardText, `${q.id} rewardText 应为空`).toBeUndefined();
    }
  });

  it("守擂线随档单调：cap 越高 minScore 越高", () => {
    const pairs = Object.values(duels).map((q) => q.stages[1].requiresCook.minScore);
    expect(Math.min(...pairs)).toBeGreaterThanOrEqual(45);
    expect(Math.max(...pairs)).toBeLessThanOrEqual(88);
  });
});


describe("chefDuel 游方名厨守卫（PR-C：驻场与灶房可达照 PR-B 扩到 40 人）", () => {
  const rduels = rduelContent.quest;

  it("40 条游方踢馆链，全部两段式+requiresCook 守擂线", () => {
    expect(Object.keys(rduels)).toHaveLength(40);
    for (const q of Object.values(rduels)) {
      expect(q.id.startsWith("rduel_")).toBe(true);
      expect(q.stages).toHaveLength(2);
      expect(q.rewardText, `${q.id} 不预制正文`).toBeUndefined();
      expect(q.stages[1].requiresCook?.minScore).toBeGreaterThanOrEqual(45);
      expect(q.stages[1].requiresCook?.minScore).toBeLessThanOrEqual(88);
    }
  });

  it("守擂线随档单调：cap 越高 minScore 越高", () => {
    const byCap = {};
    for (const c of ROVING_CHEFS) (byCap[c.cap] ||= []).push(rduels[`rduel_${c.key}`].stages[1].requiresCook.minScore);
    for (let cap = 1; cap < 5; cap++) {
      expect(Math.max(...byCap[cap])).toBeLessThanOrEqual(Math.min(...byCap[cap + 1]));
    }
  });

  it("游方名厨在场+灶房可达：复命房即驻场房，灶房经 exits 可达", () => {
    const rg = {};
    for (const p of DEFAULT_CONTENT_PACKS || []) {
      if (p?.residentGroup) for (const [k, v] of Object.entries(p.residentGroup)) rg[k] = [...(rg[k] || []), ...v];
    }
    const allResidents = Object.values(rg).flat();
    for (const q of Object.values(rduels)) {
      const s1 = q.stages[0], s2 = q.stages[1];
      const { district, inner: room } = s1.requireLocation;
      const npc = allResidents.find((r) => r.name === q.giver);
      expect(npc, `${q.giver} 常驻`).toBeTruthy();
      expect(npc.innerRoom, `${q.giver} 驻场房`).toBe(room);
      expect(s2.requireLocation.inner, `${q.giver} 复命房与接战房一致`).toBe(room);
      const rooms = INNER_MAP[district]?.rooms || {};
      const kitchen = s2.requiresCook.inner;
      expect(rooms[kitchen], `${district}·${kitchen} 存在`).toBeTruthy();
      const adj = {};
      for (const [name, r] of Object.entries(rooms)) {
        for (const to of Object.values(r.exits || {})) {
          if (!rooms[to]) continue;
          (adj[name] ||= new Set()).add(to);
          (adj[to] ||= new Set()).add(name);
        }
      }
      const seen = new Set([room]);
      const queue = [room];
      let ok = room === kitchen;
      while (queue.length && !ok) {
        for (const nx of adj[queue.shift()] || []) {
          if (seen.has(nx)) continue;
          if (nx === kitchen) { ok = true; break; }
          seen.add(nx); queue.push(nx);
        }
      }
      expect(ok, `${q.giver}：${district}·${room} → ${kitchen} 可达`).toBe(true);
    }
  });

  it("踢馆账覆盖 rduel_ 前缀：完成后誊账且带游方名厨实分", async () => {
    const { duelLedgerChanges } = await import("./chefDuel.js");
    const state = {
      time: 48,
      questProgress: {
        rduel_chuan1: { status: "completed", cookHits: { s2_duel: { score: 52 } } },
      },
      varTree: { 世界: { 灶艺: {} } },
    };
    const changes = duelLedgerChanges(state);
    expect(changes).toBeTruthy();
    const next = changes.varTree(state.varTree);
    expect(next.世界.灶艺.踢馆.chuan1).toEqual({ won: true, score: 52, day: 2 });
  });
});
