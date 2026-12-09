// K6：私密浪漫胜景——房间名与设计稿一字不差、两边出口互通、没解锁进不去也不露、闲人永远不进。
import { describe, expect, it } from "vitest";
import { INNER_MAP, getPublicInnerRoomNames, isInnerExitUnlocked, isInnerRoomReachable, visibleInnerExits } from "./innerMap.js";
import { SECLUDED_SPOTS, SECLUDED_UNLOCK } from "../../data/map/secludedSpots.js";

const sweet = { varTree: { 角色: { 元朵朵: { 好感度: 72 } } } };
const cold = { varTree: { 角色: { 元朵朵: { 好感度: 30 } } } };

describe("私密胜景", () => {
  it("14 个据点 32 处全部挂上，名字照表，出口两边互通，坐标不撞", () => {
    expect(new Set(SECLUDED_SPOTS.map((s) => s.district)).size).toBe(14);
    for (const s of SECLUDED_SPOTS) {
      const rooms = INNER_MAP[s.district].rooms;
      const room = rooms[s.room];
      expect(room, `${s.district}·${s.room}`).toBeTruthy();
      expect(room.secludedRomantic).toBe(true);
      const [[back, from]] = Object.entries(room.exits);
      const opp = { n: "s", s: "n", e: "w", w: "e" }[back];
      expect(rooms[from].exits[opp]).toBe(s.room);
      const coords = Object.values(rooms).filter((r) => Number.isInteger(r.x)).map((r) => `${r.x},${r.y}`);
      expect(coords.filter((c) => c === `${room.x},${room.y}`)).toHaveLength(1);
    }
  });

  it("闲人永远不进：不在公开房间名单里", () => {
    for (const s of SECLUDED_SPOTS) expect(getPublicInnerRoomNames(s.district)).not.toContain(s.room);
  });

  it("和谁交了心（任一人好感到 60）才找得着：之前出口不可见、也走不到", () => {
    expect(isInnerExitUnlocked(SECLUDED_UNLOCK, cold)).toBe(false);
    expect(isInnerExitUnlocked(SECLUDED_UNLOCK, sweet)).toBe(true);
    const spot = SECLUDED_SPOTS.find((s) => s.room === "瑶池暖泉");
    const from = Object.values(INNER_MAP[spot.district].rooms[spot.room].exits)[0];
    expect(Object.values(visibleInnerExits(spot.district, from, cold))).not.toContain(spot.room);
    expect(Object.values(visibleInnerExits(spot.district, from, sweet))).toContain(spot.room);
    expect(isInnerRoomReachable(spot.district, spot.room, sweet)).toBe(true);
  });

  it("内容包里的原据点文件没被改动：胜景只在装载时拼进注册表", async () => {
    const { DEFAULT_CONTENT_PACKS } = await import("../../../content/index.js");
    const raw = DEFAULT_CONTENT_PACKS.map((p) => p.district?.["雪山派"]).find(Boolean);
    expect(raw.rooms["瑶池暖泉"]).toBeUndefined();
    expect(INNER_MAP["雪山派"].rooms["瑶池暖泉"]).toBeTruthy();
  });

  it("复审：没解锁时打字往那个方向走，照常落到外层大路；点内层按钮才报此路不通", async () => {
    const { tryInnerMove } = await import("./innerMove.js");
    const spot = SECLUDED_SPOTS.find((s) => s.room === "狼曲白桦林");
    const rooms = INNER_MAP[spot.district].rooms;
    const from = Object.values(rooms[spot.room].exits)[0];
    const dir = Object.entries(rooms[from].exits).find(([, t]) => t === spot.room)[0];
    const base = { isTalk: false, movingDir: dir, room: { name: spot.district, npcs: [] }, innerRoomName: from, flags: [], varTree: cold.varTree, questProgress: {}, inv: [], char: {} };
    expect(tryInnerMove(base)).toBeNull();
    expect(tryInnerMove({ ...base, forceLayer: "inner" })).toMatchObject({ kind: "blocked", summary: "内层此路不通" });
    expect(tryInnerMove({ ...base, varTree: sweet.varTree })).toMatchObject({ kind: "move", innerDest: spot.room });
  });

  it("复审：私密胜景里不出市井恶行", async () => {
    const { maybeStartCrime } = await import("../livingWorld/streetCrime.js");
    const spot = SECLUDED_SPOTS[0];
    for (let t = 0; t < 200; t += 7) {
      expect(maybeStartCrime({ time: t, room: { name: spot.district, npcs: [{ name: "鱼定大娘", gender: "女" }] }, innerRoomName: spot.room, varTree: {} })).toBeNull();
    }
  });
});
