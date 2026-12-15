import { describe, expect, it } from "vitest";
import { hydrateRoomNpcs, poolSourceOf } from "../domain/rules/npc/cacheRef.js";
import { gameActions, gameStore } from "./gameStore.js";
import { buildTierNameIndex } from "./tierNameIndexView.js";

// 12-16 截图实录：重新进游戏后锦官城在场名单名字成了白字、简介没了——房间人物是从缓存搬来的瘦身副本。
const SLIM = [{"id": "pool_resident_songxiaoyi", "name": "宋小乙", "isPoolNpc": true, "neigong": 23, "waigong": 23, "baseAtk": 36}, {"id": "pool_resident_rv_chuan2", "name": "邓铁勺", "isPoolNpc": true, "neigong": 41, "waigong": 41, "baseAtk": 61}];

describe("房间人物补全档案", () => {
  it("瘦身副本补回品阶与简介，本地差异（内外功）保留", () => {
    const room = hydrateRoomNpcs({ name: "锦官城", npcs: SLIM });
    for (const npc of room.npcs) {
      const src = poolSourceOf(npc);
      expect(src).toBeTruthy();
      expect(npc.levelCap).toBe(src.levelCap);
      expect(npc.brief).toBe(src.brief);
    }
    expect(room.npcs[0].neigong).toBe(23);
  });

  it("本就完整的房间不换引用", () => {
    const full = hydrateRoomNpcs({ name: "锦官城", npcs: SLIM });
    expect(hydrateRoomNpcs(full)).toBe(full);
  });

  it("经房间写入口落进 store 后，名字按品阶上色（不再全落白档）", () => {
    gameActions.setRoom({ name: "锦官城", npcs: SLIM, items: [] });
    const npcs = gameStore.getState().room.npcs;
    expect(npcs.every((n) => n.levelCap !== undefined)).toBe(true);
    const idx = buildTierNameIndex(gameStore.getState());
    for (const n of npcs) expect(idx.byName.get(n.name)).toBeTruthy();
  });
});
