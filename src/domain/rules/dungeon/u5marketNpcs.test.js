import { describe, expect, it } from "vitest";
import { MARKET_FAIR_CONFIG } from "../../data/dungeon/marketFair.js";
import { genDungeonMap } from "./genMap.js";
import { startMapRun, hydrateGridRoomEvent, moveRoom } from "./mapRun.js";
import { BEAT_ACTIONS, settleBeatAction } from "./actionRouter.js";

const mkRun = (seed = "u5") => {
  const world = { seed, map: genDungeonMap(seed, MARKET_FAIR_CONFIG) };
  return startMapRun("村口大集", seed, { world, char: { hp: [100, 100], money: 300 } });
};
// 与扫描同款：map 用 `u5scan${s}` 生成、world.seed/runState.seed 用数字 s
const mkScanRun = (s) => {
  const world = { seed: s, map: genDungeonMap(`u5scan${s}`, MARKET_FAIR_CONFIG) };
  return startMapRun("村口大集", s, { world, char: { hp: [100, 100], money: 300 } });
};

// 找一间驻指定 mechanic 的 neutral 房（扫 40 个种子直至三型俱全）
const findNeutralRooms = () => {
  for (let s = 1; s < 60; s++) {
    const world = { seed: s, map: genDungeonMap(`u5scan${s}`, MARKET_FAIR_CONFIG) };// map 形态用字符串种子、runState.seed 用 world.seed（数字）——与真实链路 ensureDungeonWorld 一致
    const rs = startMapRun("村口大集", s, { world, char: { hp: [100, 100], money: 300 } });
    const found = {};
    for (const [name, room] of Object.entries(rs.map.rooms)) {
      if (room.roomKind !== "neutral") continue;
      const ev = hydrateGridRoomEvent(rs, name, room, MARKET_FAIR_CONFIG);
      const beat = ev?.options?.find((o) => o.beatAction)?.beatAction;
      if (beat && !found[beat]) found[beat] = { name, ev, seed: s };
    }
    if (found.dajiDivine && found.dajiTricks && found.dajiPeddlerBuy) return { found, rs };
  }
  return null;
};

describe("U5 大集市井三人", () => {
  it("neutral 房按 seeded 驻三人——三型都能水合出对应 beat 选项", () => {
    const scan = findNeutralRooms();
    expect(scan, "40 种子内三型俱全").toBeTruthy();
    expect(scan.found.dajiDivine.ev.options.some((o) => o.beatAction === "dajiDivine")).toBe(true);
    expect(scan.found.dajiTricks.ev.options.some((o) => o.beatAction === "dajiTricks")).toBe(true);
    // 货郎三件货
    expect(scan.found.dajiPeddlerBuy.ev.options.filter((o) => o.beatAction === "dajiPeddlerBuy")).toHaveLength(3);
  });

  it("算命：钱不够拒；落账扣 12 两、潜能+2、热闹度+1、结房", () => {
    const rs = { ...mkRun(), charMoney: 0, loot: { money: 0, items: [], pot: 0 } };
    const g0 = BEAT_ACTIONS.dajiDivine.gate(rs, { npcId: "npc_daji_laohu" }, { config: MARKET_FAIR_CONFIG });
    expect(g0.refuse).toBeTruthy();
    const rs2 = { ...rs, charMoney: 0, loot: { money: 100, items: [], pot: 0 } };
    const g1 = BEAT_ACTIONS.dajiDivine.gate(rs2, { npcId: "npc_daji_laohu" }, { config: MARKET_FAIR_CONFIG });
    expect(g1.refuse).toBeUndefined();
    expect(g1.cost).toBe(12);
    const res = settleBeatAction(rs2, { kind: "dajiDivine", option: { npcId: "npc_daji_laohu" } }, { narratedText: "老胡掐指一算。" });
    expect(res.applied).toBe(true);
    expect(100 - res.runState.loot.money).toBe(12);
    expect(res.runState.loot.pot).toBe(2);
    expect(res.runState.envTags.buzz.level).toBe(1);
    expect(res.runState.clearedRooms).toContain(res.runState.current);
    // 空正文零落账
    const res2 = settleBeatAction(rs2, { kind: "dajiDivine", option: { npcId: "npc_daji_laohu" } }, { narratedText: "" });
    expect(res2.applied).toBe(false);
  });

  it("杂耍：落账扣 10 两、揭示出口或回补 15 两、不涨热闹度", () => {
    const rs = { ...mkRun(), loot: { money: 100, items: [] } };
    const res = settleBeatAction(rs, { kind: "dajiTricks", option: { npcId: "npc_daji_houzi" } }, { narratedText: "猴子翻杠。" });
    expect(res.applied).toBe(true);
    const spent = 100 - res.runState.loot.money;
    expect([10, -5]).toContain(spent); // 揭示出口=10；无出口可揭回补15=净-5
    expect(res.runState.envTags?.buzz?.level ?? 0).toBe(0);
    expect(res.runState.clearedRooms).toContain(res.runState.current);
  });

  it("货郎：按册价扣钱入囊、单件记账、三件卖完结房；伪造价不生效", () => {
    const scan = findNeutralRooms();
    const stall = scan.found.dajiPeddlerBuy.ev.options.find((o) => o.beatAction === "dajiPeddlerBuy");
    let rs = mkScanRun(scan.found.dajiPeddlerBuy.seed);
    rs = { ...rs, current: scan.found.dajiPeddlerBuy.name, loot: { money: 100, items: [] } };
    const st = MARKET_FAIR_CONFIG.specialtyStalls.find((x) => x.region === stall.region);
    const realPrice = st.items.find((x) => x.name === stall.itemName).price;
    // 伪造 price:1
    const res = settleBeatAction(rs, { kind: "dajiPeddlerBuy", option: { ...stall, price: 1 } }, { narratedText: "成交。" });
    expect(res.applied).toBe(true);
    expect(100 - res.runState.loot.money).toBe(realPrice);
    expect(res.runState.peddlerBought[scan.found.dajiPeddlerBuy.name]).toContain(stall.itemName);
    expect(res.runState.loot.items.some((x) => (typeof x === "string" ? x : x?.name) === stall.itemName)).toBe(true);
    // 已售件再点——闸拒
    const g = BEAT_ACTIONS.dajiPeddlerBuy.gate(res.runState, { ...stall }, { config: MARKET_FAIR_CONFIG });
    expect(g.refuse).toBeTruthy();
    // 货不在册拒落账
    const res2 = settleBeatAction(rs, { kind: "dajiPeddlerBuy", option: { region: stall.region, itemName: "不存在的货" } }, { narratedText: "成交。" });
    expect(res2.runState).toBe(rs);
  });

  it("货郎货单闸：伪造非本房抽中货——gate 拒、settle 零扣钱零落账", () => {
    const scan = findNeutralRooms();
    let rs = mkScanRun(scan.found.dajiPeddlerBuy.seed);
    rs = { ...rs, current: scan.found.dajiPeddlerBuy.name, loot: { money: 100, items: [] } };
    const onSaleNames = scan.found.dajiPeddlerBuy.ev.options.filter((o) => o.beatAction === "dajiPeddlerBuy").map((o) => o.itemName);
    // 找一个在特产册但不在本房货单里的货
    const offShelf = MARKET_FAIR_CONFIG.specialtyStalls.flatMap((x) => x.items.map((it) => ({ ...it, region: x.region }))).find((it) => !onSaleNames.includes(it.name));
    expect(offShelf, "册内存在货单外的货").toBeTruthy();
    const g = BEAT_ACTIONS.dajiPeddlerBuy.gate(rs, { region: offShelf.region, itemName: offShelf.name }, { config: MARKET_FAIR_CONFIG });
    expect(g.refuse).toBeTruthy();
    const res = settleBeatAction(rs, { kind: "dajiPeddlerBuy", option: { region: offShelf.region, itemName: offShelf.name } }, { narratedText: "成交。" });
    expect(res.runState).toBe(rs);
    expect(rs.loot.money).toBe(100);
  });

  it("离场类选项不写账不结房", async () => {
    const { routeRoomAction } = await import("./actionRouter.js");
    const scan = findNeutralRooms();
    let rs = mkScanRun(scan.found.dajiDivine.seed);
    rs = { ...rs, current: scan.found.dajiDivine.name };
    const room = rs.map.rooms[rs.current];
    const ev = hydrateGridRoomEvent(rs, rs.current, room, MARKET_FAIR_CONFIG);
    rs = { ...rs, map: { ...rs.map, rooms: { ...rs.map.rooms, [rs.current]: { ...room, roomEvent: ev } } } };
    const leaveOpt = ev.options.find((o) => o.neutralAction === "leave");
    const res = routeRoomAction(rs, leaveOpt.label, { attrs: {}, rng: () => 0.5 });
    expect(res.runState.clearedRooms || []).not.toContain(rs.current);
    expect(res.runState.loot.money).toBe(rs.loot.money);
  });
});
