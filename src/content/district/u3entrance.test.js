import { describe, expect, it } from "vitest";
import jgPack from "./锦官城.js";
import tmPack from "./蜀南唐堡.js";
import tdPack from "./天都镇.js";
import hsPack from "./后山平台.js";

// A-7：三座大本入口房坐标不得与 main 及其他稿新房（含 #764 后山平台）相撞；出口双向可达。
const PACKS = { 锦官城: jgPack, 蜀南唐堡: tmPack, 天都镇: tdPack, 后山平台: hsPack };
const ENTRANCES = [
  { district: "锦官城", room: "王府枯井", dungeonId: "jingguan_shuwang_crypt" },
  { district: "蜀南唐堡", room: "千机竹林水车坊", dungeonId: "tangmen_tianji_pavilion" },
  { district: "天都镇", room: "香行后窖", dungeonId: "tiandu_jialuo_jade_mine" },
];

describe("U3 入口房与坐标防撞", () => {
  it("各区房间坐标在各自据点内唯一（防撞锁）", () => {
    for (const [pname, pack] of Object.entries(PACKS)) {
      for (const [dname, d] of Object.entries(pack.district || {})) {
        const seen = new Map();
        for (const [rname, r] of Object.entries(d.rooms || {})) {
          if (r.x == null) continue;
          const key = `${r.x},${r.y}`;
          expect(seen.has(key), `${dname}(${key}) ${rname} 与 ${seen.get(key)} 撞坐标`).toBe(false);
          seen.set(key, rname);
        }
      }
    }
  });

  it.each(ENTRANCES)("$district·$room 存在且挂对 buildingId，出口双向", ({ district, room, dungeonId }) => {
    const d = PACKS[district].district[district];
    const r = d.rooms[room];
    expect(r, room).toBeDefined();
    expect(r.buildingId).toBe(dungeonId);
    for (const [dir, target] of Object.entries(r.exits || {})) {
      const t = d.rooms[target];
      expect(t, `${room}→${target}`).toBeDefined();
      const reverse = { n: "s", s: "n", e: "w", w: "e", nw: "se", se: "nw", ne: "sw", sw: "ne" }[dir];
      expect(t.exits?.[reverse], `${target} 缺回程 ${reverse}`).toBe(room);
    }
  });
});
