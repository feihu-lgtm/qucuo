// COOK-9b features：周划钱庄、掌柜急报入来信待发、回信/镇场化解、掌柜驻店钉人、同伴代厨补料。
import { describe, expect, it } from "vitest";
import {
  settleOpenShop, settleFoodNetwork, foodNetworkRule, shopPinId, foodLetterResult, foodLetterFacts,
  probeDelegate, settleDelegate, probeTrain,
} from "./foodNetwork.js";
import { readFoodNetwork, rollIncident, SHOP_SITE_BY_KEY, PANTRY_MAX, weekOfDay } from "../../domain/rules/kitchen/foodNetwork.js";
import { runRendezvous, sendRendezvousLetter, pendingRendezvousWith } from "../pigeon/rendezvous.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { withdraw } from "../bank/logic.js";

const DAY = 24;
const LAOSUN = { id: "resident_laosun", name: "老孙" };
const grad = { npcId: "resident_laosun", name: "老孙", 厨艺: 70, 掌柜: 50, 胆气: 0, trainedDay: null, copied: [] };
const apply = (state, out) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(out.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const base = (extra = {}) => ({
  time: 10 * DAY + 8,
  room: { name: "鱼定村", npcs: [LAOSUN] },
  innerRoomName: "老孙饭馆",
  char: { name: "主角", money: 300, special: {} },
  inv: [{ name: "熊山陶炖罐" }, { name: "黑风寨腌菜坛" }],
  flags: [],
  deposit: 0,
  depositedAt: null,
  varTree: { 角色: { 老孙: { 好感度: 40 } }, 世界: { 食业: { apprentices: { resident_laosun: grad }, shops: {} } } },
  ...extra,
});
const openPayload = { managerId: "resident_laosun", pots: ["熊山陶炖罐", "黑风寨腌菜坛"], dishes: ["牦牛骨汤", "冷锅鱼", "烤乳扇"] };
const opened = () => apply(base(), settleOpenShop(base(), openPayload));
const withShop = (s, patch, netPatch = {}) => {
  const n = readFoodNetwork(s.varTree);
  return {
    ...s,
    varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 食业: { ...n, ...netPatch, shops: { yuding: { ...n.shops.yuding, ...patch } } } } },
  };
};
const away = (s) => ({ ...s, room: { name: "雅江", npcs: [] }, innerRoomName: "东城门" });
const incidentDay = () => {
  for (let d = 14; d < 7 * 300; d += 7) {
    const inc = rollIncident(SHOP_SITE_BY_KEY.yuding, grad, d);
    if (inc?.status === "open") return d;
  }
  throw new Error("no incident");
};

describe("COOK-9b 周划钱庄", () => {
  it("跨周把账房划入 state.deposit，旧存款利息并入本金、账房清零、银两不动；同日重跑零变化", () => {
    const s = withShop({ ...away(opened()), time: 21 * DAY + 2, deposit: 100, depositedAt: 19 * DAY + 2 }, { till: 50, lastSettledDay: 20 }, { lastRemitWeek: 2 });
    const out = settleFoodNetwork(s);
    const next = apply(s, out);
    expect(next.deposit).toBe(100 + 4 + 50);
    expect(next.depositedAt).toBe(s.time);
    expect(readFoodNetwork(next.varTree).shops.yuding.till).toBe(0);
    expect(next.char).toEqual(s.char);
    expect(out.logs.some((l) => l.text.includes("永盛钱庄"))).toBe(true);
    const again = foodNetworkRule.run(next);
    expect(again?.changes?.deposit).toBeUndefined();
  });
  it("Review 回归：周划并本金按取款同口径的局势利率算，划后即取与划前即取再加账房一致", () => {
    const s = withShop({ ...away(opened()), time: 40 * DAY + 2, deposit: 1000, depositedAt: 30 * DAY + 2 }, { till: 50, lastSettledDay: 39 }, { lastRemitWeek: 4 });
    const next = apply(s, settleFoodNetwork(s));
    const before = apply(s, withdraw(s)).char.money;
    expect(apply(next, withdraw(next)).char.money).toBe(before + 50);
  });
  it("首周只立周序不划；账房为 0 时不写存款", () => {
    const s = withShop({ ...away(opened()), time: 21 * DAY + 2 }, { till: 50, lastSettledDay: 20 });
    expect(settleFoodNetwork(s).changes.deposit).toBeUndefined();
    const z = withShop({ ...away(opened()), time: 21 * DAY + 2 }, { till: 0, lastSettledDay: 20 }, { lastRemitWeek: 2 });
    expect(settleFoodNetwork(z).changes.deposit).toBeUndefined();
  });
});

describe("COOK-9b 掌柜急报", () => {
  it("风控起事入 世界.来信待发（带 foodMeta），每店 7 日至多一封，重跑不重复压信", () => {
    const d = incidentDay();
    let s = withShop({ ...away(opened()), time: d * DAY + 1 }, { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d) - 1 });
    s = apply(s, settleFoodNetwork(s));
    const q = s.varTree.世界.来信待发;
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ npcName: "老孙", foodMeta: { shopKey: "yuding", selfResolved: false } });
    expect(readFoodNetwork(s.varTree).shops.yuding.incident.letterId).toBe(q[0].id);
    for (let k = 0; k < 7; k++) {
      const t = { ...s, time: (d + k) * DAY + 5 };
      const out = foodNetworkRule.run(t);
      if (out) s = apply(t, out);
    }
    expect(s.varTree.世界.来信待发).toHaveLength(1);
  });
  it("Review 回归：冷却期内起的风控不丢，冷却一过补报并挂上 letterId，回信可化解", () => {
    const d = incidentDay();
    let s = withShop({ ...away(opened()), time: d * DAY + 1 }, { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d) - 1, lastLetterDay: d - 2 });
    s = apply(s, settleFoodNetwork(s));
    expect(s.varTree.世界.来信待发 || []).toHaveLength(0);
    for (let k = 1; k <= 5; k++) {
      const t = { ...s, time: (d + k) * DAY + 1 };
      const out = foodNetworkRule.run(t);
      if (out) s = apply(t, out);
    }
    const q = s.varTree.世界.来信待发;
    expect(q).toHaveLength(1);
    const inc = readFoodNetwork(s.varTree).shops.yuding.incident;
    expect(q[0].foodMeta).toMatchObject({ kind: inc.kind, selfResolved: false, day: d + 5 });
    expect(inc.letterId).toBe(q[0].id);
  });
  it("Review 回归：东家在店时新起的风控当场平掉，急报按已化解写（不再求回信）", () => {
    const d = incidentDay();
    let s = withShop({ ...opened(), time: d * DAY + 1 }, { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d) - 1 });
    s = apply(s, settleFoodNetwork(s));
    expect(readFoodNetwork(s.varTree).shops.yuding.incident.status).toBe("onsite");
    const letter = s.varTree.世界.来信待发[0];
    expect(letter.foodMeta.selfResolved).toBe(true);
    expect(foodLetterFacts(letter)).not.toContain("请东家回信");
  });
  it("Review 回归：急报路程按东家所在到分号算，异地比同城慢", () => {
    const d = incidentDay();
    const run = (st) => apply(st, settleFoodNetwork(st)).varTree.世界.来信待发[0];
    const far = run(withShop({ ...away(opened()), time: d * DAY + 1 }, { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d) - 1 }));
    const near = run(withShop({ ...opened(), time: d * DAY + 1 }, { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d) - 1 }));
    expect(far.arriveTime - far.sentAt).toBeGreaterThan(near.arriveTime - near.sentAt);
  });
  it("AI 只写信：空正文/失败零状态，信留待发；成功才入来信箱", () => {
    const d = incidentDay();
    let s = withShop({ ...away(opened()), time: d * DAY + 1 }, { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d) - 1 });
    s = apply(s, settleFoodNetwork(s));
    const letter = s.varTree.世界.来信待发[0];
    expect(foodLetterResult(s, letter, "")).toBeNull();
    expect(foodLetterResult(s, letter, "   ")).toBeNull();
    expect(foodLetterFacts(letter)).toContain("老孙");
    const out = foodLetterResult(s, letter, "东家：店里来了挖角的。老孙");
    const next = apply(s, out);
    expect(next.varTree.世界.来信待发).toEqual([]);
    expect(next.varTree.世界.来信箱.at(-1)).toMatchObject({ id: letter.id, foodMeta: letter.foodMeta });
    expect(foodLetterResult(next, letter, "再来一封")).toBeNull();
  });
  it("回信检定确定性：急报落地后给掌柜去信，悟性高则化解、低则只检一次仍未解", () => {
    const d = incidentDay();
    const inc = { kind: "挖角", day: d, week: weekOfDay(d), status: "open", letterId: "L1" };
    const mk = (special) => {
      const s = withShop({ ...away(opened()), time: d * DAY + 10, char: { name: "主角", money: 300, special } },
        { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d), lastLetterDay: d, incident: inc });
      s.varTree.世界.来信箱 = [{ id: "L1", npcName: "老孙", turn: d * DAY + 4 }];
      s.varTree.角色 = { 老孙: { 好感度: 40, 飞鸽: [{ dir: "send", turn: d * DAY + 6 }] } };
      return s;
    };
    const hi = apply(mk({ 悟性: 10 }), settleFoodNetwork(mk({ 悟性: 10 })));
    expect(readFoodNetwork(hi.varTree).shops.yuding.incident.status).toBe("reply");
    const lo = apply(mk({ 悟性: 1 }), settleFoodNetwork(mk({ 悟性: 1 })));
    expect(readFoodNetwork(lo.varTree).shops.yuding.incident).toMatchObject({ status: "open", replyChecked: true });
    const early = mk({ 悟性: 10 });
    early.varTree.角色.老孙.飞鸽 = [{ dir: "send", turn: d * DAY + 1 }];
    expect(readFoodNetwork(apply(early, settleFoodNetwork(early)).varTree).shops.yuding.incident.status).toBe("open");
  });
  it("亲自回店镇场即化解", () => {
    const d = incidentDay();
    const s = withShop({ ...opened(), time: d * DAY + 10 },
      { lastSettledDay: d - 1, lastIncidentWeek: weekOfDay(d), lastLetterDay: d, incident: { kind: "加征", day: d, status: "open" } });
    expect(readFoodNetwork(apply(s, settleFoodNetwork(s)).varTree).shops.yuding.incident.status).toBe("onsite");
  });
});

describe("COOK-9b 掌柜驻店（复用约会落点）", () => {
  it("开分号后补一条约会钉点；runRendezvous 钉到分号内房，与同屋校验一致，不涨好感", () => {
    let s = opened();
    s = apply(s, settleFoodNetwork({ ...s, time: s.time + 1 }));
    const pin = s.varTree.世界.约会.find((r) => r.id === shopPinId("yuding"));
    expect(pin).toMatchObject({ npcName: "老孙", district: "鱼定村", inner: "老孙饭馆", shopKey: "yuding", status: "pending" });
    const out = runRendezvous({ ...s, time: s.time + 1 });
    const next = apply(s, out);
    const laosun = next.room.npcs.find((n) => n.name === "老孙");
    expect(laosun.pursuitInnerRoom).toBe("老孙饭馆");
    expect(isNpcVisibleInInnerRoom("鱼定村", "老孙饭馆", laosun)).toBe(true);
    expect(isNpcVisibleInInnerRoom("鱼定村", "村口", laosun)).toBe(false);
    expect(next.varTree.世界.约会.find((r) => r.id === pin.id).status).toBe("arrived");
    expect(next.varTree.角色.老孙.好感度).toBe(40);
    expect(probeTrain({ ...next, innerRoomName: "村口" }, "resident_laosun", "observe").pass).toBe(false);
    expect(runRendezvous({ ...next, time: next.time + 9999 })).toBeNull();
  });
  it("Review 回归：已钉分号的掌柜仍能被约到别处、如期赴约，散约后回分号同屋可见", () => {
    let s = opened();
    s = apply(s, settleFoodNetwork({ ...s, time: s.time + 1 }));
    s = apply({ ...s, time: s.time + 1 }, runRendezvous({ ...s, time: s.time + 1 }));
    expect(pendingRendezvousWith(s.varTree, "老孙")).toBeNull();
    s = { ...s, char: { ...s.char, pigeons: 2 }, roomCache: { 雅江: { npcs: [] } } };
    const sent = sendRendezvousLetter(s, "老孙", { district: "雅江", inner: "熊猫谷" });
    s = apply(s, sent);
    const date = s.varTree.世界.约会.find((r) => !r.shopKey);
    expect(date).toMatchObject({ npcName: "老孙", district: "雅江", status: "pending" });
    s = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 约会: s.varTree.世界.约会.map((r) => (r.id === date.id ? { ...r, answer: "accept" } : r)) } } };
    const step = (st, t) => {
      const cur = { ...st, time: t };
      const out = runRendezvous(cur, { roomMap: cur.roomCache });
      if (!out) return cur;
      const next = apply(cur, { changes: { ...out.changes, roomMap: undefined } });
      delete next.roomMap;
      return { ...next, roomCache: out.roomMap || cur.roomCache };
    };
    s = step(s, date.arriveAt);
    expect(s.varTree.世界.约会.find((r) => r.id === date.id).status).toBe("arrived");
    expect(s.room.npcs.some((n) => n.name === "老孙")).toBe(false);
    expect((s.roomCache.雅江.npcs || []).find((n) => n.name === "老孙")?.pursuitInnerRoom).toBe("熊猫谷");
    s = step(s, date.arriveAt + 1);
    expect(s.room.npcs.some((n) => n.name === "老孙")).toBe(false);
    s = step(s, date.leaveAt);
    expect(s.varTree.世界.约会.find((r) => r.id === date.id).status).toBe("missed");
    expect(s.varTree.世界.约会.find((r) => r.shopKey).status).toBe("pending");
    s = step(s, date.leaveAt + 1);
    const back = s.room.npcs.find((n) => n.name === "老孙");
    expect(back.pursuitInnerRoom).toBe("老孙饭馆");
    expect(isNpcVisibleInInnerRoom("鱼定村", "老孙饭馆", back)).toBe(true);
    expect(s.varTree.世界.约会.find((r) => r.shopKey).status).toBe("arrived");
  });
  it("据点未载入时钉点留待，不作废", () => {
    let s = opened();
    s = apply(s, settleFoodNetwork({ ...s, time: s.time + 1 }));
    const far = { ...away(s), time: s.time + 1 };
    expect(runRendezvous(far)).toBeNull();
    expect(far.varTree.世界.约会.filter((r) => r.shopKey && r.status === "pending")).toHaveLength(1);
    expect(settleFoodNetwork(far)).toBeNull();
  });
});

describe("COOK-9b 同伴代厨补料", () => {
  const comp = (name = "夏明珠") => ({ xmz: { unlocked: true, active: true, label: name, data: { name } } });
  const ready = (favor = 40, extra = {}) => {
    const s = opened();
    return {
      ...s, companionState: comp(),
      varTree: { ...s.varTree, 角色: { ...s.varTree.角色, 夏明珠: { 好感度: favor } }, 世界: { ...s.varTree.世界, 灶艺: { cooked: 3 } } },
      char: { ...s.char, money: 200 },
      ...extra,
    };
  };
  it("好感 40 可代厨：真扣银两、料仓入账、耗一时辰", () => {
    const s = ready();
    const next = apply(s, settleDelegate(s, 80));
    expect(next.char.money).toBe(120);
    expect(readFoodNetwork(next.varTree).pantry).toBe(80);
    expect(next.time).toBe(s.time + 1);
  });
  it("拒绝路径全部零状态", () => {
    const cases = [
      ready(39),
      ready(40, { companionState: {} }),
      { ...ready(), varTree: { ...ready().varTree, 世界: { ...ready().varTree.世界, 灶艺: {} } } },
      { ...ready(), innerRoomName: "村口" },
    ];
    for (const s of cases) {
      expect(probeDelegate(s, 50).pass).toBe(false);
      expect(settleDelegate(s, 50).changes).toEqual({});
    }
    expect(probeDelegate(ready(), 201).pass).toBe(false);
    expect(probeDelegate(ready(), 0).pass).toBe(false);
    expect(probeDelegate(ready(), -5).pass).toBe(false);
    const full = withShop(ready(), {}, { pantry: PANTRY_MAX - 10 });
    expect(probeDelegate(full, 11).pass).toBe(false);
    expect(probeDelegate(full, 10).pass).toBe(true);
  });
  it("料仓随日结消耗、永不为负", () => {
    let s = apply(ready(), settleDelegate(ready(), 100));
    s = withShop({ ...away(s), time: 30 * DAY + 1 }, {}, {});
    const next = apply(s, settleFoodNetwork(s));
    const p = readFoodNetwork(next.varTree).pantry;
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThanOrEqual(100);
  });
});
