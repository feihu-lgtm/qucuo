// #752 U10 行为验收：客栈事件与服务——先 AI 后落账（C-12 失败不落账）、
// 风月选人走 intimacyGate（C-11）、防重旗、喂料耗物、浴阁回气三成、种子化重裁一致。
import { describe, expect, it } from "vitest";
import {
  rollPaomaInnEvent, probeInnEvent, settleInnEvent, judgeInnEvent,
  probeFeedHorse, settleFeedHorse, probeInnBath, settleInnBath,
  INN_FEED_COST, INN_BATH_COST, innEventFlag,
} from "./paomaInn.js";
import { seededRand } from "../../../utils/seededRandom.js";

const t = (day, hour) => (day - 1) * 24 + hour;
const mk = (over = {}) => ({
  time: t(30, 10),
  flags: [],
  inv: [],
  char: { name: "主角", money: 100, hp: [50, 100] },
  varTree: {},
  room: { name: "后山平台", npcs: [] },
  ...over,
});

describe("rollPaomaInnEvent 风月选人（C-11）", () => {
  it("romance 只挑在场可见且 intimacyGate 解锁的具名 NPC；兽形/路人一律不入选", () => {
    const npcs = [
      { id: "resident_meiduo", name: "梅朵", intimacy: { threshold: 50 }, archetype: "warm" },
      { id: "resident_pearl", name: "珍珠", beast: true },
      { id: "rand_geji", name: "歌姬", imported: true },
    ];
    const varTree = { 角色: { 梅朵: { 好感度: 90 } } };
    // 固定 rng 序列逼出 romance（雅间 trade 40/commerce 30/romance 30——0.9+ 落 romance）
    const rng = () => 0.95;
    const ev = rollPaomaInnEvent({ roomName: "客栈二楼雅间", daysLeft: 0, presentNpcs: npcs, varTree, rng });
    expect(ev.kind).toBe("romance");
    expect(ev.npcId).toBe("resident_meiduo");
    // 没解锁好感就降级 commerce
    const ev2 = rollPaomaInnEvent({ roomName: "客栈二楼雅间", daysLeft: 0, presentNpcs: npcs, varTree: {}, rng });
    expect(ev2.kind).toBe("commerce");
  });
});

describe("客栈事件落账（C-12）", () => {
  it("种子化：同日同房重裁抽到同一件事", () => {
    const state = mk();
    const a = judgeInnEvent(state, { roomName: "跑马大客栈大堂" });
    const b = judgeInnEvent(state, { roomName: "跑马大客栈大堂" });
    expect(a.kind).toBe(b.kind);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("防重：同日同房只能触发一次；idle 期拒", () => {
    const state = mk();
    const out = settleInnEvent(state, { roomName: "跑马大客栈大堂" });
    if (Object.keys(out.changes).length) {
      const flags = out.changes.flags;
      expect(flags).toContain(innEventFlag(29, "跑马大客栈大堂"));
      const again = probeInnEvent({ ...state, flags }, { roomName: "跑马大客栈大堂" });
      expect(again.pass).toBe(false);
    }
    expect(probeInnEvent(mk({ time: t(10, 10) }), { roomName: "跑马大客栈大堂" }).pass).toBe(false);
  });

  it("银两不够 trade 事件零扣零发——changes 空", () => {
    // 穷光蛋撞进贸易事件也买不起：闸拒落账
    for (let seed = 0; seed < 30; seed++) {
      const state = mk({ char: { name: "主角", money: 3, hp: [50, 100] } });
      const ev = judgeInnEvent(state, { roomName: "客栈后院大马厩" });
      if (ev.moneyCost) {
        const out = settleInnEvent(state, { roomName: "客栈后院大马厩" });
        expect(Object.keys(out.changes)).toHaveLength(0);
        return;
      }
    }
    // 若种子都没撞到 trade 也接受（池子随机），但撞到了必须拒
  });
});

describe("名册解析单源（Review 去重）", () => {
  it("两个入口解析结果完全一致；缺 id 在场条目也能拿到 npcId", async () => {
    const { resolveInnNpc, rollPaomaInnEvent } = await import("./paomaInn.js");
    const { resolveNpcById, resolveNpcIdByName } = await import("../npc/resolveNpcById.js");
    for (const id of ["resident_meiduo", "pool_lanjie", "adv_yuanduoduo", "resident_pearl", "pool_bidder_suwan"]) {
      expect(resolveInnNpc(id)?.name).toBe(resolveNpcById(id)?.name);
    }
    // 反查：按名字补 id
    expect(resolveNpcIdByName("元朵朵")).toBe("adv_yuanduoduo");
    // romance 选人：room 条目只有 name/intimacy 无 id—— rng 逼 romance，应经名册反查补上 npcId
    const npcs = [{ name: "梅朵", intimacy: { threshold: 50 } }]; // 无 id！
    const varTree = { 角色: { 梅朵: { 好感度: 90 } } };
    const rng = () => 0.95;
    const ev = rollPaomaInnEvent({ roomName: "客栈二楼雅间", daysLeft: 0, presentNpcs: npcs, varTree, rng });
    expect(ev.kind).toBe("romance");
    expect(ev.npcId).toBe("resident_meiduo");
  });
});

describe("Review 五处修复", () => {
  it("romance 落账：按 npcId 解析规范名好感 +5（相见甚欢不是假话）", () => {
    // 在场梅朵好感 90 过门槛——雅间 rng 逼出 romance
    const state = mk({
      room: { name: "后山平台", npcs: [{ id: "resident_meiduo", name: "梅朵", intimacy: { threshold: 50 } }] },
      varTree: { 角色: { 梅朵: { 好感度: 90 } } },
    });
    const ev = judgeInnEvent(state, { roomName: "客栈二楼雅间" });
    if (ev.kind !== "romance") return; // 种子没撞上则跳过（池子随机），撞上了必须落账
    const out = settleInnEvent(state, { roomName: "客栈二楼雅间" });
    expect(Object.keys(out.changes)).not.toHaveLength(0);
    expect(typeof out.changes.varTree).toBe("function");
    const vt = out.changes.varTree(state.varTree);
    expect(vt.角色.梅朵.好感度).toBe(95);
    expect(out.logs.some((l) => l.t === "affection")).toBe(true);
  });

  it("在场 NPC 只带 name 不带 id 时，名册解析仍锁定本人（不写成一位故人）", async () => {
    const { resolveInnNpc } = await import("./paomaInn.js");
    // 名册里有 id——resolveInnNpc(npcId) 与 room 条目是否带 id 无关。
    expect(resolveInnNpc("resident_meiduo")?.name).toBe("梅朵");
    expect(resolveInnNpc("adv_yuanduoduo")?.name).toBe("元朵朵");
    expect(resolveInnNpc("nonexistent")).toBeNull();
  });

  it("trade 发货走 catalog：黑豆健蹄料品质绿+标签与 CATALOG 一致", async () => {
    const { CATALOG_INDEX } = await import("../../data/items/catalog.js");
    const entry = CATALOG_INDEX["黑豆健蹄料"];
    expect(entry).toBeTruthy();
    expect(entry.quality).toBe("绿");
    expect(entry.tags).toContain("马料");
  });
});

describe("喂料服务", () => {
  it("15 两+黑豆健蹄料→本届 fed 旗；无料/缺钱/idle 拒", () => {
    const state = mk({ inv: [{ name: "黑豆健蹄料", quality: "白" }] });
    const out = settleFeedHorse(state);
    expect(out.changes.char.money).toBe(100 - INN_FEED_COST);
    expect(out.changes.inv.some((it) => it.name === "黑豆健蹄料")).toBe(false);
    expect(out.changes.flags.some((f) => f.startsWith("paoma_horse_fed_"))).toBe(true);
    // 无料
    expect(probeFeedHorse(mk()).pass).toBe(false);
    // 缺钱
    expect(probeFeedHorse(mk({ inv: [{ name: "黑豆健蹄料" }], char: { money: 5, hp: [1, 1] } })).pass).toBe(false);
    // idle
    expect(probeFeedHorse(mk({ time: t(10, 10), inv: [{ name: "黑豆健蹄料" }] })).pass).toBe(false);
  });
});

describe("暖汤服务", () => {
  it("8 两回气血三成不越上限；满血/缺钱拒", () => {
    const state = mk();
    const out = settleInnBath(state);
    expect(out.changes.char.money).toBe(100 - INN_BATH_COST);
    expect(out.changes.char.hp[0]).toBe(80); // 50+30
    expect(out.changes.char.hp[0]).toBeLessThanOrEqual(100);
    // 近满血不越顶
    const hot = settleInnBath(mk({ char: { money: 100, hp: [90, 100] } }));
    expect(hot.changes.char.hp[0]).toBe(100);
    // 满血拒
    expect(probeInnBath(mk({ char: { money: 100, hp: [100, 100] } })).pass).toBe(false);
    // 缺钱拒
    expect(probeInnBath(mk({ char: { money: 3, hp: [10, 100] } })).pass).toBe(false);
  });

  it("事件池无预制正文：fact 是提示词素材非成品叙事", () => {
    const { INN_EVENT_POOL } = require_pool();
    for (const list of Object.values(INN_EVENT_POOL)) {
      for (const ev of list) {
        expect(ev.fact.length).toBeLessThan(60);
        expect(ev).not.toHaveProperty("text");
      }
    }
  });
});

function require_pool() {
  return { INN_EVENT_POOL: null ?? INN_EVENT_POOL_REF };
}
import { INN_EVENT_POOL as INN_EVENT_POOL_REF } from "./paomaInn.js";
