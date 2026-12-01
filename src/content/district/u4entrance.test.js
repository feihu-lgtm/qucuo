import { describe, expect, it } from "vitest";
import ydPack from "./鱼定村.js";

// U4：大集入口房坐标防撞 + 出口双向可达（含 #765 浣花舫/花池新房所在的其他区不覆盖——各区独立锁）。
describe("U4 大集入口房与坐标防撞", () => {
  it("鱼定村房间坐标唯一（防撞锁）", () => {
    for (const [dname, d] of Object.entries(ydPack.district || {})) {
      const seen = new Map();
      for (const [rname, r] of Object.entries(d.rooms || {})) {
        if (r.x == null) continue;
        const key = `${r.x},${r.y}`;
        expect(seen.has(key), `${dname}(${key}) ${rname} 与 ${seen.get(key)} 撞坐标`).toBe(false);
        seen.set(key, rname);
      }
    }
  });

  it("大集彩旗牌坊存在且挂 yuding_market_fair，出口双向", () => {
    const d = ydPack.district["鱼定村"];
    const r = d.rooms["大集彩旗牌坊"];
    expect(r).toBeDefined();
    expect(r.buildingId).toBe("yuding_market_fair");
    for (const [dir, target] of Object.entries(r.exits || {})) {
      const t = d.rooms[target];
      expect(t, `大集彩旗牌坊→${target}`).toBeDefined();
      const reverse = { n: "s", s: "n", e: "w", w: "e" }[dir];
      expect(t.exits?.[reverse], `${target} 缺回程 ${reverse}`).toBe("大集彩旗牌坊");
    }
  });
});
