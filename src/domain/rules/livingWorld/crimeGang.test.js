// 暗流群战 3+ 敌生产入口回归锁：罪行事件生成时团伙确定性组成并持久化（crimeGang 嵌入主犯、
// members 入事件账），duelLineup 只读既有成员不现生成；1v1/2v2 既有行为逐字不变。
import { describe, expect, it } from "vitest";
import { closeCrime, composeCrimeGang, maybeStartCrime } from "./streetCrime.js";
import { OUTLAW_BY_ID } from "../../data/livingWorld/outlawGroups.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { duelLineup } from "../companion/companion.js";
import { foeCrimeGangUnits, foeFollowerUnits } from "../follower/followerDuel.js";

const npc = (name, extra = {}) => ({ name, ...extra });
const GOOD = [
  npc("老孙", { archetype: "gentle", gender: "男", brief: "良善居民" }),
  npc("卓嘎梅朵", { gender: "女" }),
  npc("云无月", { gender: "女", levelCap: 6 }),
];
const roomOf = (npcs, name = "锦官城") => ({ name, npcs });
const mk = (time, room) => ({ time, room, innerRoomName: null, varTree: { 角色: {}, 世界: {} }, dao: { karma: 0 } });
const apply = (state, res) => ({
  ...state,
  varTree: res.changes.varTree(state.varTree),
  ...(res.changes.room ? { room: res.changes.room(state.room) } : {}),
});

// 全路径扫描：找一桩带团伙的 transient 罪行事件（生成起步，不手工拼 foe）
function gangCrime() {
  for (let t = 1; t < 6000; t += 1) {
    const state = mk(t, roomOf(GOOD));
    const res = maybeStartCrime(state);
    if (!res) continue;
    const next = apply(state, res);
    const active = next.varTree.世界.市井恶行.active;
    const perp = next.room.npcs.find((n) => n.name === active.perp);
    if (active.members?.length >= 2 && perp?.crimeGang?.length >= 2) return { t, state: next, active, perp };
  }
  return null;
}

describe("暗流群战：事件生成即组队持久化", () => {
  it("composeCrimeGang 确定性可复现、同种同号、互斥不重名、id 带序号", () => {
    const group = OUTLAW_BY_ID.waiqianzi;
    const mkGang = () => composeCrimeGang(group, { rng: seededRand(100, "crime:test"), district: "锦官城", time: 100, taken: new Set(["老孙"]) });
    // 固定种子下要么空要么 1-2 名，两次调用逐字一致
    const a = mkGang(); const b = mkGang();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    for (const m of a) {
      expect(m.transientOutlaw).toBe(true);
      expect(m.outlawGroup).toBe("waiqianzi");
      expect(m.id).toMatch(/__g\d+$/);
    }
    expect(new Set(a.map((m) => m.name)).size).toBe(a.length);
  });

  it("生产全路径：事件生成→主犯注入房间→crimeGang 在打斗前已存在于状态", () => {
    const hit = gangCrime();
    expect(hit).toBeTruthy();
    // 开打前状态里已存在：主犯在房间，团伙嵌入主犯对象，成员名入事件账
    expect(hit.state.room.npcs.some((n) => n.name === hit.perp.name)).toBe(true);
    expect(hit.perp.crimeGang.length).toBeGreaterThanOrEqual(2);
    expect(hit.active.members).toEqual(hit.perp.crimeGang.map((m) => m.name));
    for (const m of hit.perp.crimeGang) {
      expect(m.transientOutlaw).toBe(true);
      expect(typeof m.name).toBe("string");
    }
  });

  it("duelLineup 读出 enemies.length≥3 且 team=true，单位含战斗数据", () => {
    const hit = gangCrime();
    const lineup = duelLineup({}, hit.perp);
    expect(lineup.enemies.length).toBeGreaterThanOrEqual(3);
    expect(lineup.team).toBe(true);
    expect(lineup.enemies[0].name).toBe(hit.perp.name);
    for (const u of lineup.enemies.slice(1)) {
      expect(typeof u.levelCap).toBe("number");
      expect(u.combatStats).toBeTruthy();
    }
  });

  it("群战主犯战斗数据齐备：moveset/carriedItems/combatStats 不缺位（TeamDuel 不自行补齐，防卡死选招）", () => {
    const hit = gangCrime();
    const lineup = duelLineup({}, hit.perp);
    const leader = lineup.enemies[0];
    expect(Array.isArray(leader.moveset)).toBe(true);
    expect(leader.combatStats).toBeTruthy();
    expect(Array.isArray(leader.carriedItems)).toBe(true);
    // 补齐不吞 crimeTag 字段：展开复制保留 crimeGang/lethal 等（ensureNpcCombatData 幂等扩散）
    expect(Array.isArray(leader.crimeGang)).toBe(true);
  });

  it("收场：brave_win 事实提及同伙散逃，事件清空，房间无团伙残留", () => {
    const hit = gangCrime();
    const closed = closeCrime(hit.state, hit.active, { outcome: "brave_win" });
    const varTree = closed.changes.varTree(hit.state.varTree);
    expect(varTree.世界.市井恶行.active).toBeNull();
    const room = closed.changes.room(hit.state.room);
    expect(room.npcs.some((n) => n.name === hit.perp.name)).toBe(false);
    for (const name of hit.active.members) {
      expect(room.npcs.some((n) => n.name === name)).toBe(false);
    }
    const head = closed.logs[0]?.text || "";
    expect(head).toContain("四散而逃");
  });
});

describe("1v1/2v2 回归锁：无团伙行为逐字不变", () => {
  it("无随从无团伙：enemies 恰 1 且 team=false", () => {
    const foe = { name: "泼皮刘三", levelCap: 1 };
    const lineup = duelLineup({}, foe);
    expect(lineup.enemies.length).toBe(1);
    expect(lineup.team).toBe(false);
  });

  it("单随从名册对手：enemies 恰 2 与改造前一致", () => {
    const foe = { name: "某甲", levelCap: 3, follower: { type: "兽", name: "黑犬", desc: "护主" } };
    const followers = foeFollowerUnits(foe);
    expect(followers.length).toBe(1);
    const lineup = duelLineup({}, foe);
    expect(lineup.enemies.length).toBe(2);
    expect(lineup.team).toBe(true);
    expect(lineup.enemies[1].name).toBe("黑犬");
  });

  it("1v1 主犯原样出阵不补齐（DuelScreen 自行补齐的既有分工不动）", () => {
    const lineup = duelLineup({}, { name: "泼皮刘三", levelCap: 1 });
    expect(lineup.team).toBe(false);
    expect(lineup.enemies[0].moveset).toBeUndefined();
  });

  it("战斗数据在事件生成时一次补齐持久化：transient 主犯入房间状态即带 moveset（render 零生成）", () => {
    // 扫一桩 transient 事件（有无团伙皆可），主犯在房间状态里已带完整战斗数据
    for (let t = 1; t < 6000; t += 1) {
      const state = mk(t, roomOf(GOOD));
      const res = maybeStartCrime(state);
      if (!res) continue;
      const next = apply(state, res);
      const active = next.varTree.世界.市井恶行.active;
      if (!active.transient) continue;
      const perp = next.room.npcs.find((n) => n.name === active.perp);
      expect(Array.isArray(perp.moveset)).toBe(true);
      expect(perp.combatStats).toBeTruthy();
      expect(Array.isArray(perp.carriedItems)).toBe(true);
      if (perp.crimeGang?.length) {
        for (const m of perp.crimeGang) {
          expect(Array.isArray(m.moveset)).toBe(true);
          expect(m.combatStats).toBeTruthy();
        }
      }
      // 伙伴出战对无团伙主犯：team=true 主犯同一对象出阵、moveset 齐备不卡选招
      if (!active.members?.length) {
        const companionState = { leopard: { unlocked: true, active: true, data: { name: "雪豹" } } };
        const lineup = duelLineup(companionState, perp);
        expect(lineup.team).toBe(true);
        expect(lineup.enemies[0]).toBe(perp);
        expect(Array.isArray(lineup.enemies[0].moveset)).toBe(true);
        return;
      }
    }
    throw new Error("6000 次种子扫描未命中 transient 事件");
  });

  it("duelLineup 纯读零生成：同输入两次调用返回同一主犯引用，不重掷属性", () => {
    const hit = gangCrime();
    const a = duelLineup({}, hit.perp);
    const b = duelLineup({}, hit.perp);
    expect(a.enemies[0]).toBe(b.enemies[0]);
    expect(JSON.stringify(a.enemies.map((u) => u.special))).toBe(JSON.stringify(b.enemies.map((u) => u.special)));
  });

  it("已有战斗数据的名册对手：ensureNpcCombatData 幂等原样返回逐字不变", () => {
    const ready = { name: "老侠客", levelCap: 3, moveset: [{ name: "一拳" }], carriedItems: [{ name: "铁剑" }], special: { root: 5 }, combatStats: { hp: [100, 100], energy: [10, 10] }, follower: { type: "兽", name: "黑犬", desc: "" } };
    const lineup = duelLineup({}, ready);
    expect(lineup.team).toBe(true);
    expect(lineup.enemies[0]).toBe(ready);
  });

  it("foeCrimeGangUnits：无 crimeGang/非数组/同伴身份皆空数组", () => {
    expect(foeCrimeGangUnits({ name: "甲" })).toEqual([]);
    expect(foeCrimeGangUnits({ name: "甲", crimeGang: null })).toEqual([]);
    expect(foeCrimeGangUnits({ name: "甲", companion: true, crimeGang: [{ name: "乙" }] })).toEqual([]);
  });

  it("团伙成员若被收为同伴则被滤出敌阵（既有滤口不变）", () => {
    const hit = gangCrime();
    const memberName = hit.perp.crimeGang[0].name;
    const companionState = { [`imported_${memberName}`]: { unlocked: true, active: true, data: { name: memberName } } };
    const lineup = duelLineup(companionState, hit.perp);
    expect(lineup.enemies.some((u) => u.name === memberName)).toBe(false);
    expect(lineup.enemies.length).toBe(1 + hit.perp.crimeGang.length - 1);
  });
});
