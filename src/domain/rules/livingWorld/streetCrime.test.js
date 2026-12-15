// BATTLE-2 市井恶行：严格坏人池 + 无坏人时现生成过路恶徒；零预制正文；三路抉择都打一架收场并结仇。
import { describe, expect, it } from "vitest";
import {
  activeCrimeOf, closeCrime, crimeGrudgesOf, crimeScene, CRIME_COOLDOWN_HOURS, CRIME_TYPES,
  isVillain, maybeStartCrime, standbyBout, streetCrimeRule,
} from "./streetCrime.js";

const npc = (name, extra = {}) => ({ name, ...extra });
const GOOD = [
  npc("云无月", { title: "锦官城千金", brief: "幽纱法袍的女子", gender: "女", levelCap: 6 }),
  npc("老孙", { archetype: "gentle", gender: "男", brief: "良善居民，爱喝两口" }),
  npc("卓嘎梅朵", { gender: "女" }),
  npc("小牧童阿索", { brief: "放牦牛的小牧童", gender: "男" }),
  npc("夏明珠", { companion: true, gender: "女" }),
];
const VILLAIN = npc("泼皮刘三", { brief: "村里的泼皮无赖", archetype: "greedy", gender: "男", levelCap: 1 });
const roomOf = (npcs, name = "锦官城") => ({ name, npcs });
const mk = (time, room) => ({ time, room, innerRoomName: null, varTree: { 角色: {}, 世界: {} }, dao: { karma: 0 } });
const apply = (state, res) => ({
  ...state,
  varTree: res.changes.varTree(state.varTree),
  ...(res.changes.room ? { room: res.changes.room(state.room) } : {}),
  ...(res.changes.dao ? { dao: res.changes.dao } : {}),
  ...(res.changes.flags ? { flags: res.changes.flags } : {}),
});

function firstCrime(room, from = 0) {
  for (let t = from; t < from + 3000; t += 1) {
    const res = maybeStartCrime(mk(t, room));
    if (res) return { t, res };
  }
  return null;
}

describe("坏人池硬过滤", () => {
  it("良民、千金、侠客不是坏人；泼皮、悬赏在身、暗流中人是", () => {
    for (const n of GOOD) expect(isVillain(n)).toBe(false);
    expect(isVillain(npc("某侠", { archetype: "chivalrous", brief: "曾是贼" }))).toBe(false);
    expect(isVillain(VILLAIN)).toBe(true);
    expect(isVillain(npc("某甲", { bounty: 50 }))).toBe(true);
    expect(isVillain(npc("某乙", { hostile: true }))).toBe(true);
    expect(isVillain(npc("某丙", { hostile: true, spar: true }))).toBe(false);
  });

  it("眼前有坏人：行凶者恒是他，云无月与老孙零误选", () => {
    let from = 0;
    for (let i = 0; i < 30; i += 1) {
      const hit = firstCrime(roomOf([VILLAIN, ...GOOD]), from);
      const active = apply(mk(hit.t, roomOf([VILLAIN, ...GOOD])), hit.res).varTree.世界.市井恶行.active;
      expect(active.perp).toBe("泼皮刘三");
      expect(["云无月", "老孙", "卓嘎梅朵", "小牧童阿索"]).toContain(active.victim);
      if (active.type === "harass") expect(["云无月", "卓嘎梅朵"]).toContain(active.victim);
      from = hit.t + 1;
    }
  });

  it("眼前没有坏人：现生成过路恶徒注入房间，名号是暗流俗称加绰号，良民一个都不行凶", () => {
    let from = 0;
    for (let i = 0; i < 30; i += 1) {
      const room = roomOf(GOOD);
      const hit = firstCrime(room, from);
      expect(hit).not.toBeNull();
      const next = apply(mk(hit.t, room), hit.res);
      const active = next.varTree.世界.市井恶行.active;
      expect(active.transient).toBe(true);
      expect(GOOD.map((n) => n.name)).not.toContain(active.perp);
      expect(active.perp).toMatch(/^(歪签子|歪道士|赖壳宝|骚胚子)·/);
      const outlaw = next.room.npcs.find((n) => n.name === active.perp);
      expect(outlaw).toMatchObject({ transientOutlaw: true, villain: true });
      expect(outlaw.levelCap).toBeGreaterThan(0);
      expect(outlaw.carry.length).toBeGreaterThan(0);
      expect(outlaw.lookId).toMatch(/^V\d{2}$/);
      expect(hit.res.crimeNarration.request.user).toContain(`外貌${outlaw.look}`);
      from = hit.t + 1;
    }
  });
});

describe("现场零预制正文", () => {
  it("开场只落一行系统标头并挂回填槽，正文交说书人", () => {
    const hit = firstCrime(roomOf([VILLAIN, ...GOOD]));
    expect(hit.res.logs).toHaveLength(1);
    expect(hit.res.logs[0].text).toMatch(/⚠ 市井恶行·.+：泼皮刘三　/);
    expect(hit.res.logs[0].fillKey).toBe(hit.res.crimeNarration.key);
    expect(hit.res.crimeNarration.request.user).toContain("泼皮刘三");
    expect(hit.res.crimeNarration.request.sys).toContain("八十到一百四十字");
    for (const c of CRIME_TYPES) {
      expect(c.start).toBeUndefined();
      expect(c.ignored).toBeUndefined();
      expect(typeof c.seedCue("甲", "乙")).toBe("string");
    }
  });
});

describe("压暗流涨声誉、助纣得门路", () => {
  const room = roomOf(GOOD);
  const started = () => { const hit = firstCrime(room); return apply(mk(hit.t, room), hit.res); };
  it("见义勇为打赢过路恶徒：其敌对权威势力声誉上涨", () => {
    const s = started();
    const active = s.varTree.世界.市井恶行.active;
    const after = apply(s, closeCrime(s, active, { outcome: "brave_win" }));
    const reps = after.varTree.世界.势力声誉 || {};
    expect(Object.values(reps).some((v) => v > 0)).toBe(true);
  });
  it("助纣为虐得手：记下门路，锦官城一带暗流给黑市识路旗", () => {
    const s = started();
    const active = s.varTree.世界.市井恶行.active;
    const after = apply(s, closeCrime(s, active, { outcome: "abet_win" }));
    expect(after.varTree.世界.市井恶行.门路).toContain(active.outlaw);
    if (["waiqianzi", "waidaoshi"].includes(active.outlaw)) expect(after.flags).toContain("jinguan_blackmarket_known");
  });
});

describe("三路收场与结仇", () => {
  const room = roomOf([VILLAIN, ...GOOD]);
  const started = () => {
    const hit = firstCrime(room);
    return apply(mk(hit.t, room), hit.res);
  };

  it("见义勇为得胜：受害者好感 +8、善缘 +5，即刻收场并结仇", () => {
    const s = started();
    const active = s.varTree.世界.市井恶行.active;
    const after = apply(s, closeCrime(s, active, { outcome: "brave_win" }));
    expect(after.varTree.世界.市井恶行.active).toBeNull();
    expect(after.varTree.角色[active.victim].好感度).toBe(8);
    expect(after.dao.karma).toBe(5);
    expect(crimeGrudgesOf(after, "泼皮刘三")).toContain(active.victim);
    expect(after.varTree.世界.事件录.at(-1).text).toContain("结了仇");
  });

  it("助纣为虐：受害者好感 −20 且记恨，善缘 −5", () => {
    const s = started();
    const active = s.varTree.世界.市井恶行.active;
    const after = apply(s, closeCrime(s, active, { outcome: "abet_win" }));
    expect(after.varTree.角色[active.victim]).toMatchObject({ 好感度: -20, 记恨: true });
    expect(after.varTree.角色.泼皮刘三.好感度).toBe(6);
    expect(after.dao.karma).toBe(-5);
    expect(after.varTree.世界.市井恶行.active).toBeNull();
  });

  it("袖手旁观：双方自己打，确定性结算；旧 minorVictim 字段不再影响结果", () => {
    const a = { id: "x", perp: "泼皮刘三", victim: "老孙", since: 3 };
    expect(standbyBout(a, { perpNpc: VILLAIN, victimNpc: GOOD[1] })).toEqual(standbyBout(a, { perpNpc: VILLAIN, victimNpc: GOOD[1] }));
    expect(standbyBout({ ...a, minorVictim: true }, { perpNpc: VILLAIN, victimNpc: GOOD[1] }))
      .toEqual(standbyBout(a, { perpNpc: VILLAIN, victimNpc: GOOD[1] }));
    const strong = standbyBout({ ...a, victim: "云无月" }, { perpNpc: VILLAIN, victimNpc: GOOD[0] });
    expect(strong.winner).toBe("victim");
  });

  it("超时未选按袖手旁观收场；过路恶徒事了离场", () => {
    const r = roomOf(GOOD);
    const hit = firstCrime(r);
    const s = apply(mk(hit.t, r), hit.res);
    const active = s.varTree.世界.市井恶行.active;
    const late = { ...s, time: active.until };
    const res = streetCrimeRule.run(late, {});
    const after = apply(late, res);
    expect(after.varTree.世界.市井恶行.active).toBeNull();
    expect(after.room.npcs.some((n) => n.name === active.perp)).toBe(false);
    expect(res.logs[0].text).toContain("你袖手旁观");
  });

  it("玩家离开案发地：按袖手旁观收场，过路恶徒从案发地缓存里清走，不动眼前房间", () => {
    const r = roomOf(GOOD);
    const hit = firstCrime(r);
    const s = apply(mk(hit.t, r), hit.res);
    const active = s.varTree.世界.市井恶行.active;
    const moved = { ...s, room: roomOf([npc("路人")], "天都镇") };
    const res = streetCrimeRule.run(moved, { roomMap: { 锦官城: s.room } });
    expect(res.changes.room).toBeUndefined();
    expect(res.roomMap.锦官城.npcs.some((n) => n.name === active.perp)).toBe(false);
    expect(res.changes.varTree(s.varTree).世界.市井恶行.active).toBeNull();
  });

  it("三路抉择的现场：助纣为虐不再读取 minorVictim 标记", () => {
    const s = started();
    const scene = crimeScene(s);
    expect(scene.perpNpc.name).toBe("泼皮刘三");
    expect(scene.canAbet).toBe(true);
    expect(activeCrimeOf(s, "泼皮刘三")).not.toBeNull();
  });

  it("冷却期内同地不再起；已有恶行未了不再起", () => {
    const s = started();
    expect(maybeStartCrime(s)).toBeNull();
    const t = s.time;
    const closed = apply(s, closeCrime(s, s.varTree.世界.市井恶行.active, {}));
    for (let dt = 0; dt < CRIME_COOLDOWN_HOURS; dt += 1) expect(maybeStartCrime({ ...closed, time: t + dt })).toBeNull();
  });
});

describe("降频与免扰（玩家反馈：太频繁、新手村满是恶人、推支线与回气血时乱入）", () => {
  const room = roomOf([...GOOD, VILLAIN]);
  it("开局两日内不起；全图一日至多一桩；同地两日内不起第二桩", async () => {
    const { CRIME_GRACE_HOURS, CRIME_GLOBAL_COOLDOWN_HOURS } = await import("./streetCrime.js");
    for (let t = 0; t < CRIME_GRACE_HOURS; t += 1) expect(maybeStartCrime(mk(t, room))).toBeNull();
    const hit = firstCrime(room, CRIME_GRACE_HOURS);
    expect(hit).not.toBeNull();
    const s = apply(mk(hit.t, room), hit.res);
    const closed = apply(s, closeCrime(s, s.varTree.世界.市井恶行.active, {}));
    expect(closed.varTree.世界.市井恶行.lastAny).toBe(hit.t);
    const elsewhere = { ...closed, room: roomOf([...GOOD, VILLAIN], "天都镇") };
    for (let dt = 0; dt < CRIME_GLOBAL_COOLDOWN_HOURS; dt += 1) expect(maybeStartCrime({ ...elsewhere, time: hit.t + dt })).toBeNull();
    // 旧档没有 lastAny：按各地 last 的最大值算全图冷却
    const legacy = { ...elsewhere, varTree: { ...elsewhere.varTree, 世界: { 市井恶行: { last: { 锦官城: hit.t } } } } };
    expect(maybeStartCrime({ ...legacy, time: hit.t + 1 })).toBeNull();
  });
  it("鱼定村不起恶行、不生过路恶徒", () => {
    const village = roomOf([...GOOD, VILLAIN], "鱼定村");
    for (let t = 48; t < 3000; t += 1) expect(maybeStartCrime(mk(t, village))).toBeNull();
  });
  it("人在回气血（气血未满）时不起", () => {
    const hit = firstCrime(room, 48);
    const hurt = { ...mk(hit.t, room), char: { hp: [60, 116] } };
    expect(maybeStartCrime(hurt)).toBeNull();
    expect(maybeStartCrime({ ...hurt, char: { hp: [116, 116] } })).not.toBeNull();
  });
  it("进行中支线的当前一步落在此地时不起；支线牵着的人不当行凶者与受害者", async () => {
    const { questBusyHere, questBoundNames } = await import("./streetCrime.js");
    const busy = { questProgress: { sutang_1_xibian: { status: "active", currentStageIndex: 1 } } };
    expect(questBusyHere(busy, "鱼定村", "村口")).toBe(true);
    expect(questBusyHere(busy, "鱼定村", "老孙饭馆")).toBe(false);
    expect(questBusyHere(busy, "锦官城", null)).toBe(false);
    expect(questBusyHere({ questProgress: { sutang_1_xibian: { status: "completed", currentStageIndex: 1 } } }, "鱼定村", "村口")).toBe(false);
    const hit = firstCrime(room, 48);
    const { QUCUO_QUESTS } = await import("../../data/quests/qucuoQuests.js");
    const withGiver = QUCUO_QUESTS.find((q) => q.giver && q.stages?.length);
    const bound = questBoundNames({ questProgress: { [withGiver.id]: { status: "active", currentStageIndex: 0 } } });
    expect(bound.has(withGiver.giver)).toBe(true);
    // 把这一桩里的受害者设成支线发布人，同一时刻就不再挑他
    const victim = hit.res.logs[0].text.split("　")[1].split("（")[0];
    const fakeQuest = { questProgress: { [withGiver.id]: { status: "active", currentStageIndex: 0 } } };
    const renamed = roomOf(room.npcs.map((n) => (n.name === victim ? { ...n, name: withGiver.giver } : n)));
    const again = maybeStartCrime({ ...mk(hit.t, renamed), ...fakeQuest });
    if (again) expect(again.logs[0].text).not.toContain(withGiver.giver);
  });
});

describe("生死战收场按生死簿写（存档实录：三人气绝，收场却写两人逃走、主犯爬起放狠话）", () => {
  it("主犯与同伙都已身亡：不写四散而逃，说书人被告知死人不起身不开口不结仇", () => {
    const active = { id: "c1", type: CRIME_TYPES[0].id, perp: "罗壳宝", victim: "风吹雪", members: ["刘半仙", "王癞子"], district: "锦官城" };
    const s = { time: 100, room: { npcs: [] }, varTree: { 世界: { 市井恶行: { active }, 生死: { 罗壳宝: { status: "dead" }, 刘半仙: { status: "dead" }, 王癞子: { status: "dying" } } } } };
    const res = closeCrime(s, active, { outcome: "brave_win" });
    const head = res.logs[0].text;
    expect(head).not.toContain("四散而逃");
    expect(head).toContain("罗壳宝、刘半仙、王癞子当场毙命");
    expect(head).toContain("已伏诛");
    expect(res.crimeNarration.request.sys).toContain("死人不再起身");
    expect(res.crimeNarration.request.sys).not.toContain("两人从此结下了仇");
  });

  it("只有主犯死了：活着的同伙照写逃走", () => {
    const active = { id: "c2", type: CRIME_TYPES[0].id, perp: "罗壳宝", victim: "风吹雪", members: ["刘半仙"], district: "锦官城" };
    const s = { time: 100, room: { npcs: [] }, varTree: { 世界: { 市井恶行: { active }, 生死: { 罗壳宝: { status: "dead" } } } } };
    const head = closeCrime(s, active, { outcome: "brave_win" }).logs[0].text;
    expect(head).toContain("罗壳宝当场毙命");
    expect(head).toContain("刘半仙四散而逃");
  });
});
