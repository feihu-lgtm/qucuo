// BATTLE-1 市井恶行：从在场 NPC 里挑行凶者与受害者；未成年人可受害但必然自己脱身、不行凶、不卷入调戏欺辱；同伴不卷入。
import { describe, expect, it } from "vitest";
import { activeCrimeOf, closeCrime, CRIME_COOLDOWN_HOURS, CRIME_TYPES, maybeStartCrime, streetCrimeRule } from "./streetCrime.js";

const npc = (name, extra = {}) => ({ name, ...extra });
const ROOM = {
  name: "鱼定村",
  npcs: [
    npc("泼皮刘三", { brief: "村里的泼皮无赖", archetype: "greedy", gender: "男" }),
    npc("老孙", { archetype: "gentle", gender: "男" }),
    npc("卓嘎梅朵", { gender: "女" }),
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

describe("起恶行", () => {
  it("按种子随机发生；都来自在场者，同伴不卷入，未成年人不行凶、不卷入调戏欺辱", () => {
    const seen = new Set();
    const victims = new Set();
    let from = 0;
    for (let i = 0; i < 40; i += 1) {
      const hit = firstCrime(from);
      expect(hit).not.toBeNull();
      const active = apply(mk(hit.t), hit.res).varTree.世界.市井恶行.active;
      expect(["泼皮刘三", "老孙", "卓嘎梅朵"]).toContain(active.perp);
      expect(["泼皮刘三", "老孙", "卓嘎梅朵", "小牧童阿索"]).toContain(active.victim);
      expect(active.perp).not.toBe(active.victim);
      if (active.type === "harass") expect(active.victim).toBe("卓嘎梅朵");
      expect(!!active.minorVictim).toBe(active.victim === "小牧童阿索");
      victims.add(active.victim);
      seen.add(active.perp);
      expect(hit.res.logs[0].text).toMatch(/^ {2}⚠ 【/);
      expect(hit.res.logs[1].text).toContain("见义勇为");
      from = hit.t + 1;
    }
    expect(seen.has("泼皮刘三")).toBe(true); // 泼皮身份加权，最常行凶
    expect(victims.has("小牧童阿索")).toBe(true);
  });

  it("未成年受害者有惊无险：袖手旁观或出手落败，都是自己脱身", () => {
    let hit = null;
    for (let from = 0; from < 20000 && !hit; ) {
      const h = firstCrime(from);
      if (!h) break;
      if (apply(mk(h.t), h.res).varTree.世界.市井恶行.active.minorVictim) hit = h;
      from = h.t + 1;
    }
    expect(hit).not.toBeNull();
    const st = apply(mk(hit.t), hit.res);
    const active = st.varTree.世界.市井恶行.active;
    for (const outcome of ["ignored", "lose"]) {
      const text = closeCrime(st, active, { outcome }).logs[0].text;
      expect(text).toContain("小牧童阿索");
      expect(text).toMatch(/跑|溜|钻|挣开|没追/);
      expect(text).not.toContain("没能逃过");
    }
  });

  it("同一据点冷却期内不再起；已有恶行未了不再起", () => {
    const hit = firstCrime();
    const st = apply(mk(hit.t), hit.res);
    expect(maybeStartCrime({ ...st, time: hit.t + 1 })).toBeNull();
    const cleared = apply(st, closeCrime(st, st.varTree.世界.市井恶行.active, { outcome: "win" }));
    for (let t = hit.t + 1; t < hit.t + CRIME_COOLDOWN_HOURS; t += 1) expect(maybeStartCrime({ ...cleared, time: t })).toBeNull();
  });

  it("在场不足两人不起", () => {
    expect(firstCrime(0, { room: { name: "鱼定村", npcs: [npc("泼皮刘三")] } })).toBeNull();
  });

  it("六类恶行文案齐全", () => {
    expect(CRIME_TYPES.map((c) => c.label)).toEqual(["泼皮滋事", "拦路抢劫", "欺压良民", "调戏欺辱", "扒窃", "强买强卖"]);
  });
});

describe("收场", () => {
  it("袖手旁观到期：恶行得逞、写进事件录传成风声", () => {
    const hit = firstCrime();
    const st = apply(mk(hit.t), hit.res);
    const active = st.varTree.世界.市井恶行.active;
    expect(streetCrimeRule.run({ ...st, time: active.until - 1 })).toBeNull();
    const done = streetCrimeRule.run({ ...st, time: active.until });
    const after = apply({ ...st, time: active.until }, done);
    expect(after.varTree.世界.市井恶行.active).toBeNull();
    expect(after.varTree.世界.事件录.at(-1)).toMatchObject({ kind: "市井恶行", district: "鱼定村", knownDistricts: ["鱼定村"] });
  });

  it("见义勇为得胜：受害者好感 +8、善缘 +5；落败：行凶者扬长而去", () => {
    const hit = firstCrime();
    const st = apply(mk(hit.t), hit.res);
    const active = st.varTree.世界.市井恶行.active;
    expect(activeCrimeOf(st, active.perp)).toBe(active);
    expect(activeCrimeOf({ ...st, room: { name: "打箭炉" } }, active.perp)).toBeNull();
    const won = apply(st, closeCrime(st, active, { outcome: "win" }));
    expect(won.varTree.角色[active.victim].好感度).toBe(8);
    expect(won.dao.karma).toBe(5);
    const lost = closeCrime(st, active, { outcome: "lose" });
    expect(lost.logs[0].text).toContain("扬长而去");
  });
});
