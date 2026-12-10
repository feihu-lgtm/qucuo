// 副本统一只读视图：外壳三栏只认这一份契约（C3）。地宫与村口大集都用真实开局生成的进度来测。
import { describe, expect, it } from "vitest";
import { dungeonViewOf } from "./dungeonView.js";
import { startMapRun } from "../../rules/mapRun.js";

const CHAR = { hp: [100, 100], money: 50, special: {} };
const stateOf = (run, extra = {}) => ({ dungeonRun: { active: run, worlds: {} }, room: { name: "打箭炉" }, ...extra });

describe("dungeonViewOf", () => {
  it("没有进行中的内层进度时为 null，外壳不接管", () => {
    expect(dungeonViewOf({})).toBeNull();
    expect(dungeonViewOf({ dungeonRun: { active: null, worlds: {} } })).toBeNull();
  });

  it("封闭探险：迷雾格地图、四向出口、撤退结算三行后果；在入口才能撤", () => {
    const run = startMapRun("白塔地宫", "t1", { char: CHAR });
    const view = dungeonViewOf(stateOf(run));
    expect(view.meta).toMatchObject({ id: "白塔地宫", kind: "closed", district: "打箭炉" });
    expect(view.map.kind).toBe("grid");
    expect(view.map.here).toBe(run.current);
    expect(Object.keys(view.map.moves)).toEqual(["n", "s", "e", "w"]);
    expect(view.exitPolicy.mode).toBe("retreat");
    expect(view.exitPolicy.consequences.map((l) => l.k)).toEqual(["战利品", "这一趟", "出口"]);
    expect(view.exitPolicy.canLeaveHere).toBe(run.current === run.map.anchor);
    expect(view.exitPolicy.inCombat).toBe(false);
  });

  it("开放会场（村口大集）：退出等于暂离，后果写会场、时辰、所得", () => {
    const run = startMapRun("村口大集", "t2", { char: CHAR });
    const view = dungeonViewOf(stateOf(run));
    expect(view.meta.kind).toBe("venue");
    expect(view.exitPolicy.mode).toBe("pause");
    expect(view.exitPolicy.canLeaveHere).toBe(true);
    expect(view.exitPolicy.consequences.map((l) => l.k)).toEqual(["会场", "时辰", "所得"]);
  });

  it("交手中：退出锁住，事件段换成对手与自己的气血，对手列进当前同处", () => {
    const run = startMapRun("白塔地宫", "t3", { char: CHAR });
    const fighting = { ...run, status: "combat", activeBattle: { npc: { name: "守塔首座·罗布桑", hp: [60, 80] }, isBoss: true } };
    const view = dungeonViewOf(stateOf(fighting));
    expect(view.exitPolicy.inCombat).toBe(true);
    expect(view.events.title).toBe("交手");
    expect(view.events.gauges[0]).toMatchObject({ n: "守塔首座·罗布桑", v: "60 / 80" });
    expect(view.people.here).toContainEqual({ name: "守塔首座·罗布桑", tag: "首领", hostile: true, checkedIn: false });
  });

  it("随行同伴只列没留守的人；留守的另写一行；就地签入按占用表打标", () => {
    const run = startMapRun("白塔地宫", "t4", { char: CHAR });
    const room = run.map.rooms[run.current];
    const withNpc = { ...run, map: { ...run.map, rooms: { ...run.map.rooms, [run.current]: { ...room, residentNpcName: "游方客" } } } };
    const view = dungeonViewOf(stateOf(withNpc, {
      companionState: {
        a: { unlocked: true, active: true, label: "荆棘" },
        b: { unlocked: true, reserve: true, label: "雪豹" },
        c: { unlocked: true, label: "珍珠", stationed: { district: "鱼定村", roomName: "鱼定村" } },
        d: { unlocked: false, label: "没解锁的" },
      },
      occupancy: { 游方客: { dungeonId: "白塔地宫", since: 0 } },
    }));
    expect(view.people.party).toEqual([{ name: "荆棘", tag: "出战" }, { name: "雪豹", tag: "替补" }]);
    expect(view.people.left).toEqual([{ name: "珍珠", where: "鱼定村" }]);
    expect(view.people.here.find((p) => p.name === "游方客")).toMatchObject({ checkedIn: true });
  });
});
