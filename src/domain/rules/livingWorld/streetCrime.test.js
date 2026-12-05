// BATTLE-1 修正版 · 市井恶行测试：
// 1. 坏人池严格筛选：只选真正的泼皮/匪徒/敌对者/贪婪好色投机之徒，正派侠客与良民（如云无月/老孙）绝不当行凶者；
// 2. 不预制成品叙事正文，改为结构化 seedCue + AI 提示词（色儿美 + 贴人设）；
// 3. A 见义勇为 / B 袖手旁观 / C 助纣为虐（二打一）三路抉择计划与即时收场 + 两人结仇落账。
import { describe, expect, it } from "vitest";
import {
  activeCrimeInRoom,
  activeCrimeOf,
  buildCrimeNarrationPrompt,
  buildCrimeOutcomePrompt,
  closeCrime,
  CRIME_CHOICES,
  CRIME_COOLDOWN_HOURS,
  CRIME_SCENE_SLOT,
  CRIME_TYPES,
  crimeChoicePlan,
  isVillainCandidate,
  maybeStartCrime,
  streetCrimeRule,
} from "./streetCrime.js";

const npc = (name, extra = {}) => ({ name, ...extra });
const ROOM = {
  name: "鱼定村",
  npcs: [
    npc("泼皮刘三", { brief: "村里的泼皮无赖", archetype: "greedy", gender: "男" }),
    npc("云无月", { title: "江湖侠客", brief: "清冷剑客", archetype: "proud", gender: "女" }),
    npc("玉门霜", { brief: "西域商旅", archetype: "gentle", gender: "女" }),
    npc("老孙", { archetype: "gentle", gender: "男" }),
    npc("小牧童阿索", { brief: "放牦牛的小牧童", gender: "男" }),
    npc("夏明珠", { companion: true, gender: "女" }),
  ],
};
const mk = (time, over = {}) => ({ time, room: ROOM, innerRoomName: null, varTree: { 角色: {}, 世界: {} }, dao: { karma: 0 }, ...over });
const apply = (state, res) => ({ ...state, varTree: res.changes.varTree(state.varTree), ...(res.changes.dao ? { dao: res.changes.dao } : {}) });

function firstCrime(from = 0, over = {}) {
  for (let t = from; t < from + 2000; t += 1) {
    const res = maybeStartCrime(mk(t, over));
    if (res) return { t, res };
  }
  return null;
}

describe("坏人池筛选（Bug 1 修复）", () => {
  it("正派、良民、同伴、未成年人一律不入坏人池；在场无坏人时不起事", () => {
    expect(isVillainCandidate(npc("云无月", { title: "江湖侠客", archetype: "proud" }))).toBe(false);
    expect(isVillainCandidate(npc("玉门霜", { archetype: "gentle" }))).toBe(false);
    expect(isVillainCandidate(npc("老孙", { archetype: "gentle" }))).toBe(false);
    expect(isVillainCandidate(npc("书生", { archetype: "scholar" }))).toBe(false);
    expect(isVillainCandidate(npc("豪侠", { archetype: "bold" }))).toBe(false);
    expect(isVillainCandidate(npc("怪客", { archetype: "eccentric" }))).toBe(false);
    expect(isVillainCandidate(npc("小牧童阿索", { brief: "放牦牛的小牧童", archetype: "greedy" }))).toBe(false);
    expect(isVillainCandidate(npc("夏明珠", { companion: true, archetype: "greedy" }))).toBe(false);
    expect(isVillainCandidate(npc("贪心县令", { title: "县令", archetype: "greedy" }))).toBe(false);

    expect(isVillainCandidate(npc("泼皮刘三", { brief: "村里的泼皮无赖" }))).toBe(true);
    expect(isVillainCandidate(npc("黑风山贼", { hostile: true }))).toBe(true);
    expect(isVillainCandidate(npc("市井奸商", { archetype: "greedy" }))).toBe(true);

    // 房间里全是云无月、玉门霜、老孙这类非坏人时，绝不起市井恶行
    const peacefulRoom = {
      name: "鱼定村",
      npcs: [
        npc("云无月", { title: "江湖侠客", archetype: "proud", gender: "女" }),
        npc("玉门霜", { archetype: "gentle", gender: "女" }),
        npc("老孙", { archetype: "gentle", gender: "男" }),
      ],
    };
    expect(firstCrime(0, { room: peacefulRoom })).toBeNull();
  });

  it("在场有坏人时只挑坏人当行凶者；未成年人不卷入调戏欺辱、同伴不卷入", () => {
    const victims = new Set();
    let from = 0;
    for (let i = 0; i < 30; i += 1) {
      const hit = firstCrime(from);
      expect(hit).not.toBeNull();
      const active = apply(mk(hit.t), hit.res).varTree.世界.市井恶行.active;
      expect(active.perp).toBe("泼皮刘三");
      expect(["云无月", "玉门霜", "老孙", "小牧童阿索"]).toContain(active.victim);
      if (active.type === "harass") expect(["云无月", "玉门霜"]).toContain(active.victim);
      expect(!!active.minorVictim).toBe(active.victim === "小牧童阿索");
      victims.add(active.victim);
      expect(hit.res.logs[0].fillSlot).toBe(CRIME_SCENE_SLOT);
      expect(hit.res.logs[0].fillKey).toBe(active.fillKey);
      expect(hit.res.logs[1].text).toContain("A 见义勇为");
      expect(hit.res.logs[1].text).toContain("B 袖手旁观");
      from = hit.t + 1;
    }
    expect(victims.has("小牧童阿索")).toBe(true);
  });

  it("同一据点冷却期内不再起；在场不足两人不起", () => {
    const hit = firstCrime();
    const st = apply(mk(hit.t), hit.res);
    expect(maybeStartCrime({ ...st, time: hit.t + 1 })).toBeNull();
    const cleared = apply(st, closeCrime(st, st.varTree.世界.市井恶行.active, { choice: CRIME_CHOICES.INTERVENE, outcome: "win" }));
    for (let t = hit.t + 1; t < hit.t + CRIME_COOLDOWN_HOURS; t += 1) {
      expect(maybeStartCrime({ ...cleared, time: t })).toBeNull();
    }
    expect(firstCrime(0, { room: { name: "鱼定村", npcs: [npc("泼皮刘三", { brief: "泼皮" })] } })).toBeNull();
  });
});

describe("不预制文案，改走 AI 提示词（Bug 2 修复）", () => {
  it("CRIME_TYPES 只载结构化 seedCue，不预制 start/ignored/escaped 正文", () => {
    expect(CRIME_TYPES.map((c) => c.label)).toEqual(["泼皮滋事", "拦路抢劫", "欺压良民", "调戏欺辱", "扒窃", "强买强卖"]);
    for (const c of CRIME_TYPES) {
      expect(typeof c.seedCue).toBe("string");
      expect(c.seedCue.length).toBeGreaterThan(3);
      expect(c.start).toBeUndefined();
      expect(c.ignored).toBeUndefined();
      expect(c.escaped).toBeUndefined();
    }
  });

  it("开场与收尾提示词注入人物真实档案、色儿美笔法，不替玩家做决定", () => {
    const active = { id: "c1", type: "harass", perp: "泼皮刘三", victim: "玉门霜", district: "鱼定村" };
    const { sys, user } = buildCrimeNarrationPrompt(active, {
      perpNpc: npc("泼皮刘三", { brief: "村里的泼皮无赖", gender: "男" }),
      victimNpc: npc("玉门霜", { brief: "西域商旅", gender: "女" }),
      place: "鱼定村·村口",
      nsfwOn: true,
    });
    expect(sys).toContain("色儿美");
    expect(sys).toContain("不替玩家做决定");
    expect(user).toContain("泼皮刘三");
    expect(user).toContain("玉门霜");
    expect(user).toContain("鱼定村·村口");

    const endPrompt = buildCrimeOutcomePrompt(active, { choice: CRIME_CHOICES.ABET, outcome: "win", place: "鱼定村·村口" });
    expect(endPrompt.user).toContain("助纣为虐");
    expect(endPrompt.user).toContain("二打一");
  });
});

describe("A / B / C 三路抉择、即刻收场与两人结仇", () => {
  it("crimeChoicePlan 正确生成单挑 / 旁观 / 二打一计划，未成年人禁选助纣为虐", () => {
    const active = { id: "c1", type: "ruffian", perp: "泼皮刘三", victim: "玉门霜", district: "鱼定村" };
    expect(crimeChoicePlan({}, active, CRIME_CHOICES.INTERVENE)).toMatchObject({ mode: "duel", lethal: true, targetName: "泼皮刘三" });
    expect(crimeChoicePlan({}, active, CRIME_CHOICES.IGNORE)).toMatchObject({ mode: "settle", choice: "ignore" });
    expect(crimeChoicePlan({}, active, CRIME_CHOICES.ABET)).toMatchObject({
      mode: "teamDuel", lethal: true, targetName: "玉门霜", allyName: "泼皮刘三", enemies: ["玉门霜"], allies: ["泼皮刘三"],
    });
    expect(crimeChoicePlan({}, { ...active, minorVictim: true }, CRIME_CHOICES.ABET).blocked).toBe(true);
  });

  it("A 见义勇为得胜：立刻收场、受害者好感 +8、善缘 +5、行凶者与受害者结仇", () => {
    const hit = firstCrime();
    const st = apply(mk(hit.t), hit.res);
    const active = st.varTree.世界.市井恶行.active;
    expect(activeCrimeInRoom(st)).toBe(active);
    expect(activeCrimeOf(st, active.perp)).toBe(active);
    expect(activeCrimeOf({ ...st, room: { name: "打箭炉" } }, active.perp)).toBeNull();

    const won = apply(st, closeCrime(st, active, { choice: CRIME_CHOICES.INTERVENE, outcome: "win" }));
    expect(won.varTree.世界.市井恶行.active).toBeNull();
    expect(won.varTree.角色[active.victim].好感度).toBe(8);
    expect(won.dao.karma).toBe(5);
    expect(won.varTree.世界.市井恶行.grudges).toContainEqual(expect.objectContaining({ a: active.perp, b: active.victim }));
  });

  it("B 袖手旁观或到期：立刻收场、二人结仇、记入事件录", () => {
    const hit = firstCrime();
    const st = apply(mk(hit.t), hit.res);
    const active = st.varTree.世界.市井恶行.active;
    expect(streetCrimeRule.run({ ...st, time: active.until - 1 })).toBeNull();
    const done = streetCrimeRule.run({ ...st, time: active.until });
    const after = apply({ ...st, time: active.until }, done);
    expect(after.varTree.世界.市井恶行.active).toBeNull();
    expect(after.varTree.世界.市井恶行.grudges).toContainEqual(expect.objectContaining({ a: active.perp, b: active.victim }));
    expect(after.varTree.世界.事件录.at(-1)).toMatchObject({ kind: "市井恶行", district: "鱼定村", knownDistricts: ["鱼定村"] });
  });

  it("C 助纣为虐（二打一）：立刻收场、受害者好感大跌、行凶者好感升、善缘降、双方均与受害者结仇", () => {
    const active = { id: "c_abet", type: "ruffian", perp: "泼皮刘三", victim: "玉门霜", district: "鱼定村" };
    const st = mk(10, { varTree: { 角色: {}, 世界: { 市井恶行: { active } } } });
    const res = closeCrime(st, active, { choice: CRIME_CHOICES.ABET, outcome: "win" });
    const after = apply(st, res);
    expect(after.varTree.世界.市井恶行.active).toBeNull();
    expect(after.varTree.角色["玉门霜"].好感度).toBe(-30);
    expect(after.varTree.角色["泼皮刘三"].好感度).toBe(6);
    expect(after.dao.karma).toBe(-8);
    expect(after.varTree.世界.市井恶行.grudges).toEqual(expect.arrayContaining([
      expect.objectContaining({ a: "泼皮刘三", b: "玉门霜" }),
      expect.objectContaining({ a: "你", b: "玉门霜" }),
    ]));
  });
});
