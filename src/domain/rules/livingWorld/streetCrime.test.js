// BATTLE-2 市井恶行：行凶者只从坏人池出（没有就现生成一个恶徒）；现场交说书人写；
// 三条路（见义勇为、袖手旁观、助纣为虐）选了什么都打一架、都有结果，事了之后两人结仇。
import { describe, expect, it } from "vitest";
import {
  activeCrimeHere, closeCrime, crimeChoices, CRIME_COOLDOWN_HOURS, CRIME_TYPES, isVillain, maybeStartCrime, resolveWatch, streetCrimeRule,
} from "./streetCrime.js";

const npc = (name, extra = {}) => ({ name, ...extra });
const GOOD = [
  npc("云无月", { title: "锦官城大户千金", archetype: "proud", gender: "女" }),
  npc("老孙", { archetype: "gentle", gender: "男" }),
  npc("玉门霜", { gender: "女" }),
  npc("小牧童阿索", { brief: "放牦牛的小牧童", gender: "男" }),
  npc("夏明珠", { companion: true, gender: "女" }),
];
const ROOM = { name: "鱼定村", npcs: [npc("泼皮刘三", { brief: "村里的泼皮无赖", archetype: "greedy", gender: "男" }), ...GOOD] };
const mk = (time, over = {}) => ({ time, room: ROOM, innerRoomName: null, varTree: { 角色: {}, 世界: {} }, dao: { karma: 0 }, ...over });
const apply = (state, res) => ({
  ...state, varTree: res.changes.varTree(state.varTree), ...(res.changes.room ? { room: res.changes.room } : {}), ...(res.changes.dao ? { dao: res.changes.dao } : {}),
});

function firstCrime(from = 0, over = {}) {
  for (let t = from; t < from + 3000; t += 1) {
    const res = maybeStartCrime(mk(t, over));
    if (res) return { t, res };
  }
  return null;
}

describe("坏人池", () => {
  it("身份上是坏人才算；千金、良民、同伴、孩子都不算", () => {
    expect(isVillain(ROOM.npcs[0])).toBe(true);
    expect(isVillain({ name: "疤脸", hostile: true })).toBe(true);
    for (const n of GOOD) expect(isVillain(n)).toBe(false);
  });

  it("行凶者永远是坏人：在场有泼皮就是他，云无月这类良民绝不行凶", () => {
    let from = 0;
    for (let i = 0; i < 30; i += 1) {
      const hit = firstCrime(from);
      const active = apply(mk(hit.t), hit.res).varTree.世界.市井恶行.active;
      expect(active.perp).toBe("泼皮刘三");
      expect(["云无月", "老孙", "玉门霜", "小牧童阿索"]).toContain(active.victim);
      if (active.type === "harass") expect(["云无月", "玉门霜"]).toContain(active.victim);
      from = hit.t + CRIME_COOLDOWN_HOURS + 1;
    }
  });

  it("眼前没有坏人时现生成一个过路恶徒，进房间名单，带战斗数据", () => {
    const over = { room: { name: "鱼定村", npcs: GOOD } };
    const hit = firstCrime(0, over);
    const st = apply(mk(hit.t, over), hit.res);
    const active = st.varTree.世界.市井恶行.active;
    expect(active.perpTransient).toBe(true);
    const perp = st.room.npcs.find((n) => n.name === active.perp);
    expect(perp).toMatchObject({ hostile: true, crimeTransient: true });
    expect(perp.moveset?.length).toBeGreaterThan(0);
    expect(isVillain(perp)).toBe(true);
  });
});

describe("现场交说书人写，不预制成句", () => {
  it("开场只落一行标头，正文走静默结算的提示词", () => {
    const { res } = firstCrime(0);
    expect(res.logs).toHaveLength(1);
    expect(res.logs[0].text).toMatch(/市井恶行·/);
    expect(res.settleOptions).toEqual({ silentCmd: true });
    expect(res.settle).toContain("张力要足");
    expect(res.settle).toContain("不写结局，不替你做决定");
  });

  it("调戏欺辱的提示守住分寸；类型表不再带成句模板", () => {
    for (const t of CRIME_TYPES) { expect(t.start).toBeUndefined(); expect(t.gist).toBeTruthy(); }
    let hit = null;
    for (let from = 0; !hit && from < 40000;) { const h = firstCrime(from); if (h.res.settle.includes("调戏欺辱")) hit = h; from = h.t + 1; }
    expect(hit.res.settle).toContain("不写任何露骨的性内容");
  });
});

describe("三条路", () => {
  const active = { id: "c1", type: "ruffian", perp: "泼皮刘三", victim: "老孙", district: "鱼定村", inner: null, since: 10, until: 12 };

  it("寻常给三条；调戏欺辱与未成年受害不给助纣为虐", () => {
    expect(crimeChoices(active).map((c) => c.key)).toEqual(["help", "watch", "abet"]);
    expect(crimeChoices({ ...active, type: "harass" }).map((c) => c.key)).toEqual(["help", "watch"]);
    expect(crimeChoices({ ...active, minorVictim: true }).map((c) => c.key)).toEqual(["help", "watch"]);
  });

  it("只认眼前这一桩：换了据点或内层房就看不到", () => {
    const st = mk(11, { varTree: { 世界: { 市井恶行: { active } } } });
    expect(activeCrimeHere(st)?.id).toBe("c1");
    expect(activeCrimeHere({ ...st, innerRoomName: "老孙饭馆" })).toBeNull();
  });

  it("袖手旁观：两人自己打一场，结局可复现；孩子与调戏欺辱一定脱身", () => {
    expect(resolveWatch(mk(11), active)).toBe(resolveWatch(mk(11), active));
    expect(["perpWins", "victimWins"]).toContain(resolveWatch(mk(11), active));
    expect(resolveWatch(mk(11), { ...active, minorVictim: true })).toBe("victimEscapes");
    expect(resolveWatch(mk(11), { ...active, type: "harass" })).toBe("victimEscapes");
  });

  it("不论哪条路，事了即结案、两人结仇、写进事件录", () => {
    for (const outcome of ["win", "lose", "abetWin", "abetLose", "watch"]) {
      const st = mk(11, { varTree: { 角色: {}, 世界: { 市井恶行: { active } } } });
      const res = closeCrime(st, active, { outcome });
      const tree = res.changes.varTree(st.varTree);
      expect(tree.世界.市井恶行.active).toBeNull();
      expect(tree.角色.泼皮刘三.仇人).toContain("老孙");
      expect(tree.角色.老孙.仇人).toContain("泼皮刘三");
      expect(tree.世界.事件录.at(-1).text).toContain("两人从此结仇");
      expect(!!res.settle).toBe(outcome === "watch");
    }
  });

  it("见义勇为得胜加好感与善缘；助纣为虐受害者记恨你", () => {
    const st = mk(11, { varTree: { 角色: { 老孙: { 好感度: 30 } }, 世界: {} } });
    const win = apply(st, closeCrime(st, active, { outcome: "win" }));
    expect(win.varTree.角色.老孙.好感度).toBe(38);
    expect(win.dao.karma).toBe(5);
    const abet = apply(st, closeCrime(st, active, { outcome: "abetWin" }));
    expect(abet.varTree.角色.老孙.好感度).toBe(10);
    expect(abet.varTree.角色.老孙.生气状态.active).toBe(true);
  });

  it("现生成的恶徒事了即走（见义勇为得胜时留给生死簿处理）", () => {
    const tr = { ...active, perpTransient: true };
    const st = mk(11, { room: { name: "鱼定村", npcs: [npc("泼皮刘三"), npc("老孙")] } });
    expect(closeCrime(st, tr, { outcome: "watch" }).changes.room.npcs.map((n) => n.name)).toEqual(["老孙"]);
    expect(closeCrime(st, tr, { outcome: "win" }).changes.room).toBeUndefined();
  });
});

describe("世界规则", () => {
  it("冷却与到期：同据点冷却期内不再起；到期没选按袖手旁观结案", () => {
    const { t, res } = firstCrime(0);
    const st = apply(mk(t), res);
    expect(maybeStartCrime({ ...st, time: t + 1 })).toBeNull();
    const done = streetCrimeRule.run({ ...st, time: t + 2 }, {});
    expect(done.settle).toContain("你袖手旁观");
  });
});
