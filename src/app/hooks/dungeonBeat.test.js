// 地宫事件「叙事先行」行为测试（设计稿 B 验收 4/5/6）：
// B-4 AI 失败/空正文——银两、好感、热闹度、clearedRooms 都不变，日志只有一行系统提示；
//     AI 成功——四项按预期变化，AI 正文进 run.log。
// B-5 重裁——AI 返回之前银两被花到不够，回来后不扣钱不加好感（闸按最新状态重算）。
// B-6 陈旧——AI 返回之前换了房，结果丢弃不落账。
import { describe, expect, it } from "vitest";
import { routeRoomAction, settleBeatAction } from "../../domain/rules/dungeon/actionRouter.js";
import { DUNGEON_DISTRICTS_ALL } from "../../domain/data/dungeon/districts.js";
import { narrateDungeonBeat } from "./dungeonBeat.js";

// 名册是冻结对象——测试借用真实据点「白塔地宫」（envMeter 铜铃警戒 max 3），
// wifeEncounters 未配时 treatCost 走选项自带价（10 两），行为口径一致。
const TEST_KEY = "白塔地宫";
void DUNGEON_DISTRICTS_ALL;

function makeRun({ silver = 50, room = "套圈坪" } = {}) {
  return {
    status: "exploring",
    districtKey: TEST_KEY,
    displayName: "村口大集",
    seed: "seed_t1",
    current: room,
    step: 3,
    charMoney: silver,
    spentMoney: 0,
    hp: [80, 100],
    loot: { money: 0, exp: 0, pot: 0, items: [] },
    log: [],
    envTags: { baita: { alarm: 1 } },
    clearedRooms: [],
    map: {
      gridSize: 13,
      rooms: {
        [room]: {
          roomEvent: {
            kind: "wife_stall",
            resolved: false,
            options: [
              { label: "请梅朵吃点心（10两）", beatAction: "wifeTreat", npcId: "w_test", npcName: "梅朵", treatCost: 10 },
              { label: "上前搭话", beatAction: "wifeChat", npcId: "w_test", npcName: "梅朵" },
            ],
          },
        },
        另一间房: {},
      },
    },
  };
}

// 测试内联 runState 容器——模拟 DungeonScreen 的 getMapRun/applyMapRun
function harness(run) {
  const box = { current: run };
  return {
    box,
    getMapRun: () => box.current,
    applyMapRun: (next) => { box.current = next; },
  };
}

describe("地宫 beat 路由：过闸出描述，不改账", () => {
  it("闸过——routeRoomAction 只出 beat，runState 原样（引用不变）", () => {
    const run = makeRun();
    const res = routeRoomAction(run, "请梅朵吃点心（10两）");
    expect(res.beat).toBeTruthy();
    expect(res.beat.kind).toBe("wifeTreat");
    expect(res.beat.npcName).toBe("梅朵");
    expect(res.beat.prompt).toContain("10 两");
    expect(res.runState).toBeUndefined();
    expect(run.spentMoney).toBe(0); // 原对象未被碰
  });

  it("闸不过（银两不够）——直接系统提示，不出 beat 不调 AI", () => {
    const run = makeRun({ silver: 3 });
    const res = routeRoomAction(run, "请梅朵吃点心（10两）");
    expect(res.beat).toBeUndefined();
    expect(res.runState.log.at(-1)).toContain("银两不够");
  });
});

describe("B-4 叙事先行：失败零落账，成功才落账", () => {
  it("mock AI 失败——银两/好感/热闹度/clearedRooms 全不变，日志只一行系统提示", async () => {
    const h = harness(makeRun());
    const beat = routeRoomAction(h.box.current, "请梅朵吃点心（10两）").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      narrateOverride: async () => ({ ok: false }),
    });
    const rs = h.box.current;
    expect(rs.spentMoney).toBe(0);
    expect(rs.favorDeltas?.梅朵 || 0).toBe(0);
    expect(rs.envTags.baita.alarm).toBe(1);
    expect(rs.clearedRooms).toHaveLength(0);
    expect(rs.log.filter((l) => l.includes("天机暂阻"))).toHaveLength(1);
  });

  it("mock AI 空正文——同样零落账", async () => {
    const h = harness(makeRun());
    const beat = routeRoomAction(h.box.current, "请梅朵吃点心（10两）").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      narrateOverride: async () => ({ ok: true, text: "   " }),
    });
    expect(h.box.current.spentMoney).toBe(0);
    expect(h.box.current.clearedRooms).toHaveLength(0);
  });

  it("mock AI 成功——扣钱、加好感 4、热闹度 +1、房间清账，AI 正文进 run.log", async () => {
    const h = harness(makeRun());
    const beat = routeRoomAction(h.box.current, "请梅朵吃点心（10两）").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      narrateOverride: async () => ({ ok: true, text: "梅朵捏着糖葫芦咬了一口，眼尾弯成月牙。" }),
    });
    const rs = h.box.current;
    expect(rs.spentMoney).toBe(10);
    expect(rs.favorDeltas.梅朵).toBe(4);
    expect(rs.envTags.baita.alarm).toBe(2);
    expect(rs.clearedRooms).toContain("套圈坪");
    expect(rs.log.some((l) => l.includes("糖葫芦咬了一口"))).toBe(true);
    expect(rs.log.some((l) => l.includes("天机暂阻"))).toBe(false);
  });

  it("搭话（wifeChat）——不扣钱，好感 +2，热闹度 +1", async () => {
    const h = harness(makeRun());
    const beat = routeRoomAction(h.box.current, "上前搭话").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      narrateOverride: async () => ({ ok: true, text: "两人就着灯火说了一会子话。" }),
    });
    const rs = h.box.current;
    expect(rs.spentMoney).toBe(0);
    expect(rs.favorDeltas.梅朵).toBe(2);
    expect(rs.envTags.baita.alarm).toBe(2);
  });
});

describe("B-5 重裁：飞行期间银两被花到不够——回来不扣不加", () => {
  it("AI 返回前银两耗尽，重裁闸不过，零落账", async () => {
    const h = harness(makeRun({ silver: 12 }));
    const beat = routeRoomAction(h.box.current, "请梅朵吃点心（10两）").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      narrateOverride: async () => {
        // 飞行期间：玩家在别处把银子花到只剩 2 两
        h.box.current = { ...h.box.current, charMoney: 2 };
        return { ok: true, text: "梅朵笑了。" };
      },
    });
    const rs = h.box.current;
    expect(rs.spentMoney).toBe(0);
    expect(rs.favorDeltas?.梅朵 || 0).toBe(0);
    expect(rs.clearedRooms).toHaveLength(0);
    expect(rs.log.some((l) => l.includes("没成"))).toBe(true);
    expect(rs.log.some((l) => l.includes("梅朵笑了"))).toBe(false);
  });
});

describe("B-6 陈旧：飞行期间换了房——整条丢弃不落账", () => {
  it("AI 返回前 current 变了，结果丢弃，连系统提示都不写", async () => {
    const h = harness(makeRun());
    const beat = routeRoomAction(h.box.current, "请梅朵吃点心（10两）").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      narrateOverride: async () => {
        h.box.current = { ...h.box.current, current: "另一间房", step: 4 };
        return { ok: true, text: "梅朵笑了。" };
      },
    });
    const rs = h.box.current;
    expect(rs.spentMoney).toBe(0);
    expect(rs.favorDeltas?.梅朵 || 0).toBe(0);
    expect(rs.clearedRooms).toHaveLength(0);
    expect(rs.log).toHaveLength(0); // 换房后的 run.log 一行都不添
  });

  it("切档（isStale）——同样整条丢弃", async () => {
    const h = harness(makeRun());
    const beat = routeRoomAction(h.box.current, "请梅朵吃点心（10两）").beat;
    await narrateDungeonBeat({
      beat, getMapRun: h.getMapRun, applyMapRun: h.applyMapRun,
      isStale: () => true,
      narrateOverride: async () => ({ ok: true, text: "梅朵笑了。" }),
    });
    expect(h.box.current.spentMoney).toBe(0);
    expect(h.box.current.log).toHaveLength(0);
  });
});

describe("settleBeatAction 直测：闸随最新状态", () => {
  it("银两不足时重裁 applied=false 且不动账", () => {
    const run = makeRun({ silver: 2 });
    const beat = { kind: "wifeTreat", option: { npcId: "w_test", npcName: "梅朵", treatCost: 10 } };
    const res = settleBeatAction(run, beat, { narratedText: "x" });
    expect(res.applied).toBe(false);
    expect(res.runState.spentMoney).toBe(0);
  });
});
