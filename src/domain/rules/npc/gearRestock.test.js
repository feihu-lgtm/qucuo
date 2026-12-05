import { describe, expect, it } from "vitest";
import { npcWealth, restockGear } from "./gearRestock.js";

const SWORD = { id: "c1", name: "市集杀猪刀", category: "weapon", quality: "绿" };
const mk = (npc, { time = 0, npcState = {} } = {}) => ({ time, room: { name: "鱼定村", npcs: [npc] }, npcState });
const apply = (st, res) => ({ ...st, npcState: res.npcState, room: res.room || st.room });

describe("随身装备按财力补回", () => {
  it("财力：品阶高或掌柜土司类是富户，其余按品阶分寻常与穷苦", () => {
    expect(npcWealth({ title: "饭馆掌柜", levelCap: 1 })).toBe("rich");
    expect(npcWealth({ levelCap: 4 })).toBe("rich");
    expect(npcWealth({ levelCap: 2 })).toBe("middle");
    expect(npcWealth({ levelCap: 1, brief: "流民" })).toBe("poor");
  });

  it("富户被偷了刀：当日排上，次日换上同类降一档的新兵器，之后不再重复补", () => {
    const npc = { id: "laosun", name: "老孙", title: "饭馆掌柜", levelCap: 1, carriedItems: [{ ...SWORD, stolen: true }] };
    let st = mk(npc, { time: 24 * 3 });
    const queued = restockGear(st);
    expect(queued.npcState.laosun.restock).toHaveLength(1);
    expect(queued.logs).toEqual([]);
    st = { ...apply(st, queued), time: 24 * 4 };
    const done = restockGear(st);
    const fresh = done.npcState.laosun.trade.bought.at(-1);
    expect(fresh).toMatchObject({ category: "weapon", quality: "白", slot: "equipment", equipped: true });
    expect(done.room.npcs[0].carriedItems.at(-1).name).toBe(fresh.name);
    expect(done.logs[0].text).toContain("老孙换上了新行头");
    expect(restockGear({ ...apply(st, done), time: 24 * 6 })).toBeNull();
  });

  it("穷苦人慢：7 日后才补，降两档", () => {
    const npc = { id: "p1", name: "流民甲", levelCap: 1, brief: "流民", carriedItems: [{ id: "a1", name: "破布衫", category: "armor", quality: "蓝", dropped: true }] };
    let st = apply(mk(npc, { time: 24 }), restockGear(mk(npc, { time: 24 })));
    expect(restockGear({ ...st, time: 24 * 7 })).toBeNull();
    const done = restockGear({ ...st, time: 24 * 8 });
    expect(done.npcState.p1.trade.bought.at(-1).quality).toBe("白");
  });

  it("被你买走的装备（台账 sold）同样排补；杂物不补", () => {
    const npc = { id: "m1", name: "货郎", levelCap: 2 };
    const npcState = { m1: { name: "货郎", trade: { sold: { x1: { name: "铜护腕", category: "accessory", quality: "绿" }, x2: { name: "糌粑", category: "misc" } }, bought: [] } } };
    const res = restockGear(mk(npc, { time: 0, npcState }));
    expect(res.npcState.m1.restock.map((r) => r.lostKey)).toEqual(["x1"]);
  });
});
