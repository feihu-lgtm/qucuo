// #752 U8 会场扩建验收：C-16 连通与原名、坐标防撞、C-17 节期驻场、驻场绑定对齐收件点。
import { describe, expect, it } from "vitest";
import district from "./后山平台.js";
import { PAOMA_FESTIVAL_GUESTS, festivalGuestRoom } from "../../domain/rules/festival/paomaSchedule.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";

const rooms = district.district.后山平台.rooms;
const names = Object.keys(rooms);

describe("C-16 会场连通与原名", () => {
  it("合计 12 间、原 3 间名字与 buildingId 不变", () => {
    expect(names.length).toBe(12);
    expect(rooms.跑马场.buildingId).toBe("festival_paoma");
    expect(rooms.集市外围.buildingId).toBe("market_paoma");
    expect(rooms.平台入口).toBeTruthy();
  });

  it("exits 全部双向", () => {
    for (const [name, room] of Object.entries(rooms)) {
      for (const [dir, target] of Object.entries(room.exits || {})) {
        const back = { n: "s", s: "n", e: "w", w: "e" }[dir];
        expect(rooms[target], `${name}→${target} 不存在`).toBeTruthy();
        expect(rooms[target].exits?.[back], `${target} 缺回程 ${back}→${name}`).toBe(name);
      }
    }
  });

  it("平台入口到每间房都走得到（BFS）", () => {
    const seen = new Set(["平台入口"]);
    const queue = ["平台入口"];
    while (queue.length) {
      const cur = queue.shift();
      for (const target of Object.values(rooms[cur].exits || {})) {
        if (!seen.has(target)) { seen.add(target); queue.push(target); }
      }
    }
    for (const name of names) expect(seen.has(name), `走不到 ${name}`).toBe(true);
  });
});

describe("坐标防撞（不与 main/#751/#752 其他新房相撞）", () => {
  it("后山平台内部坐标两两不撞", () => {
    const seen = new Map();
    for (const [name, room] of Object.entries(rooms)) {
      const key = `${room.x},${room.y}`;
      expect(seen.has(key), `${name} 与 ${seen.get(key)} 撞坐标 ${key}`).toBe(false);
      seen.set(key, name);
    }
  });

  it("9 间新房坐标正好是设计稿点位", () => {
    const expect_xy = {
      高台观礼帐: [0, -2], 马厩后帐: [-1, -1], 达摩义诊棚: [1, -2],
      说书套圈坪: [2, -1], 各派帐篷营盘: [1, 0], 跑马大客栈大堂: [-1, 0],
      客栈二楼雅间: [-2, 0], 客栈暖汤浴阁: [-2, 1], 客栈后院大马厩: [-1, 1],
    };
    for (const [name, [x, y]] of Object.entries(expect_xy)) {
      expect([rooms[name]?.x, rooms[name]?.y], name).toEqual([x, y]);
    }
  });
});

describe("C-17 节期驻场", () => {
  const t = (day, hour) => (day - 1) * 24 + hour;
  it("prep/active 在会场、idle 回原处；桑杰朵杰只限正日", () => {
    expect(festivalGuestRoom("说书人陈七", t(25, 10))).toBe("说书套圈坪");
    expect(festivalGuestRoom("说书人陈七", t(30, 10))).toBe("说书套圈坪");
    expect(festivalGuestRoom("说书人陈七", t(10, 10))).toBeNull();
    expect(festivalGuestRoom("洛桑", t(25, 10))).toBe("达摩义诊棚");
    expect(festivalGuestRoom("桑杰朵杰", t(25, 10))).toBeNull(); // prep 不挪
    expect(festivalGuestRoom("桑杰朵杰", t(30, 10))).toBe("高台观礼帐");
    expect(festivalGuestRoom("才旦", t(30, 10))).toBeNull(); // 非名单不动
  });

  it("名单人名逐字对齐 main resident 档案", () => {
    const flat = Object.values(RESIDENT_NPCS).flat();
    for (const g of PAOMA_FESTIVAL_GUESTS) {
      expect(flat.some((n) => n.name === g.name), `${g.name} 不在 main 名册`).toBe(true);
    }
  });

  it("驻场房间都是本扩建真实房间", () => {
    for (const g of PAOMA_FESTIVAL_GUESTS) {
      expect(rooms[g.festivalRoom], g.festivalRoom).toBeTruthy();
    }
  });
});

describe("驻场人物与任务收件点对齐", () => {
  it("新 3 人 innerRoom 都是真实房间", () => {
    const houshan = RESIDENT_NPCS.后山平台 || [];
    for (const name of ["驯马老汉", "阿依古丽", "澡堂老婆子"]) {
      const npc = houshan.find((n) => n.name === name);
      expect(npc, name).toBeTruthy();
      expect(rooms[npc.innerRoom], `${name}→${npc.innerRoom}`).toBeTruthy();
    }
  });

  it("U7 收件点房间在扩建后仍在（跑马场/集市外围原名）", () => {
    expect(names).toContain("跑马场");
    expect(names).toContain("集市外围");
  });

  it("无年龄字段（不加年龄机制铁律）", () => {
    const houshan = RESIDENT_NPCS.后山平台 || [];
    for (const npc of houshan) {
      expect(npc.age, npc.name).toBeUndefined();
      expect(JSON.stringify(npc)).not.toMatch(/"年龄"\s*:/);
    }
  });
});

describe("C-17 行为级：residentNpcRule 真走——原驻地隐去、会场注入", () => {
  const t = (day, hour) => (day - 1) * 24 + hour;
  const mkState = (districtName, time) => ({
    room: { name: districtName, npcs: [] },
    time, questProgress: {}, flags: [], char: { special: { 气运: 5 } },
    companionState: {}, varTree: { 世界: {} }, innerRoomName: null,
  });
  const runRule = async (state) => {
    const { residentNpcRule } = await import("../../domain/rules/npc/rules.js");
    const res = residentNpcRule.run(state, { importedRegistry: { getImportedForDistrict: () => [], getImportedResidentNames: () => [] } });
    if (!res?.changes?.room) return [];
    const applied = typeof res.changes.room === "function" ? res.changes.room(state.room) : res.changes.room;
    return applied.npcs || [];
  };
  const npcNames = (npcs) => npcs.map((n) => n.name);

  it("prep：陈七不在天都镇驻场名单、在后山平台且 innerRoom=说书套圈坪", async () => {
    const tiandu = await runRule(mkState("天都镇", t(25, 10)));
    expect(npcNames(tiandu)).not.toContain("说书人陈七");

    const houshan = await runRule(mkState("后山平台", t(25, 10)));
    const chenqi = houshan.find((n) => n.name === "说书人陈七");
    expect(chenqi, "陈七应在后山平台").toBeTruthy();
    expect(chenqi.innerRoom).toBe("说书套圈坪");
  });

  it("idle：陈七回天都镇、后山平台不注入", async () => {
    const tiandu = await runRule(mkState("天都镇", t(10, 10)));
    expect(npcNames(tiandu)).toContain("说书人陈七");
    const houshan = await runRule(mkState("后山平台", t(10, 10)));
    expect(npcNames(houshan)).not.toContain("说书人陈七");
  });

  it("prep 桑杰朵杰不挪窝（只限正日）", async () => {
    const houshan = await runRule(mkState("后山平台", t(25, 10)));
    expect(npcNames(houshan)).not.toContain("桑杰朵杰");
    const active = await runRule(mkState("后山平台", t(30, 10)));
    const sjdj = active.find((n) => n.name === "桑杰朵杰");
    expect(sjdj, "正日桑杰朵杰应在高台观礼帐").toBeTruthy();
    expect(sjdj.innerRoom).toBe("高台观礼帐");
  });
});

describe("#764 Review 三条实证", () => {
  const t = (day, hour) => (day - 1) * 24 + hour;
  const mkState = (districtName, time, npcs = []) => ({
    room: { name: districtName, npcs },
    time, questProgress: {}, flags: [], char: { special: { 气运: 5 } },
    companionState: {}, varTree: { 世界: {} }, innerRoomName: null,
  });
  const ctxStub = { importedRegistry: { getImportedForDistrict: () => [], getImportedResidentNames: () => [] } };
  const applyRule = async (state, roomMap = {}) => {
    const { residentNpcRule } = await import("../../domain/rules/npc/rules.js");
    const res = residentNpcRule.run(state, { ...ctxStub, roomMap });
    if (!res?.changes?.room) return [];
    const applied = typeof res.changes.room === "function" ? res.changes.room(state.room) : res.changes.room;
    return applied.npcs || [];
  };

  it("R1 节期过了回原处：会场缓存副本不挡老家重建", async () => {
    // prep 来过会场——陈七副本缓存进 roomMap.后山平台。
    const venueCopy = { name: "说书人陈七", innerRoom: "说书套圈坪", carriedItems: [] };
    const roomMap = { 后山平台: { npcs: [venueCopy] } };
    // idle 回天都镇：老家该重建他。
    const tiandu = await applyRule(mkState("天都镇", t(10, 10)), roomMap);
    expect(tiandu.map((n) => n.name)).toContain("说书人陈七");
  });

  it("R2 在家被偷过——赴会副本继承行窃记录，同一件不二刷", async () => {
    // 玩家在天都行脚楼偷过陈七的醒木：缓存副本 carriedItems 已空。
    const stolenCopy = { name: "说书人陈七", innerRoom: "天都行脚楼", carriedItems: [], special: { 体魄: 5 }, moveset: [], combatStats: {}, brief: "x" };
    const roomMap = { 天都镇: { npcs: [stolenCopy] } };
    const venue = await applyRule(mkState("后山平台", t(25, 10)), roomMap);
    const chenqi = venue.find((n) => n.name === "说书人陈七");
    expect(chenqi).toBeTruthy();
    // 行窃记录继承：副本仍以缓存差异为准——不是满血出厂档。
    expect((chenqi.carriedItems || []).length).toBe(0);
  });

  it("R3 驻场不挪窝：npcRoamRule 不把节期驻场当游走强挪", async () => {
    const { npcRoamRule } = await import("../../domain/rules/npc/roam.js");
    const guest = { name: "说书人陈七", innerRoom: "说书套圈坪" };
    const state = mkState("后山平台", t(25, 10), [guest]);
    const res = npcRoamRule.run(state, { importedRegistry: ctxStub.importedRegistry });
    // 要么不出陈七的移动记录，要么整条不变——驻场必须钉在会场房间。
    const text = JSON.stringify(res || {});
    expect(text.includes("天都行脚楼")).toBe(false);
    const applied = res?.changes?.room ? (typeof res.changes.room === "function" ? res.changes.room(state.room) : res.changes.room) : state.room;
    const after = (applied.npcs || []).find((n) => n.name === "说书人陈七");
    expect(!after || after.innerRoom === "说书套圈坪").toBe(true);
  });

  it("R4 节后重游会场：带行窃痕迹的驻场副本也不赖着——人已回家", async () => {
    // 玩家在会场偷过陈七（副本带 stolen 痕迹），节期过后再进后山平台——
    // 他不该还钉在说书套圈坪（keepsCopy 此前因 loot 痕迹硬留，Review 实证）。
    const venueCopy = { name: "说书人陈七", innerRoom: "说书套圈坪", carriedItems: [{ name: "醒木", stolen: true }] };
    const state = mkState("后山平台", t(10, 10), [venueCopy]); // idle 第 10 天
    const npcs = await applyRule(state, {});
    expect(npcs.map((n) => n.name)).not.toContain("说书人陈七");
  });

  it("R5 约信钉在会场的人不被节后清扫误逐（Review 五轮实证）", async () => {
    // 节期陈七应约来后山平台赴约（rendezvous arrived）——节过了约会还没见面，
    // 人得钉在原地等玩家，不能被 keepsCopy 相位驱逐。
    const venueCopy = { name: "说书人陈七", innerRoom: "说书套圈坪", carriedItems: [{ name: "醒木", stolen: true }] };
    const state = mkState("后山平台", t(10, 10), [venueCopy]);
    state.varTree = { 世界: { 约会: [{ npcName: "说书人陈七", status: "arrived" }] } };
    const npcs = await applyRule(state, {});
    expect(npcs.map((n) => n.name)).toContain("说书人陈七");
  });
});
