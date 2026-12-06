// requiresCook 全游戏守卫（调度 03:40 退回修②，bug 变测试）：
// 遍历全部内容包所有 stage.requiresCook，断言——
//   ①{district, inner} 房间真实存在；②其建筑为 KITCHEN（真能下厨）；③从本区入口经 exits 可达。
// 缘起：yuwei-1 初版把下厨闸指向客栈/酒楼（非 KITCHEN 建筑），玩家永远做不了菜、任务死锁。
import { describe, it, expect } from "vitest";
import { DEFAULT_CONTENT_PACKS } from "../content/index.js";
import { INNER_MAP, getDistrictAnchor } from "../domain/rules/map/innerMap.js";
import { getBuildingIdForInnerRoom } from "../domain/rules/map/innerMap.js";
import { BUILDINGS_BY_LOCATION, BUILDING_TYPE } from "../domain/data/buildings/qucuoBuildings.js";

const quests = [];
for (const pack of DEFAULT_CONTENT_PACKS || []) {
  for (const q of Object.values(pack?.quest || {})) quests.push(q);
}

const cookStages = [];
for (const q of quests) {
  for (const s of q.stages || []) {
    if (s.requiresCook) cookStages.push({ quest: q, stage: s });
  }
}

// BFS：从据点锚点（入口）经 exits 单向/双向遍历，判断目标房间可达
function reachable(district, target) {
  const rooms = INNER_MAP[district]?.rooms || {};
  if (!rooms[target]) return false;
  const start = getDistrictAnchor(district);
  if (!start) return false;
  if (start === target) return true;
  // exits 方向表在建图时双向接通还是单向声明，各区不一——保守按「任一方向声明即连通」建无向图
  const adj = {};
  for (const [name, r] of Object.entries(rooms)) {
    for (const to of Object.values(r.exits || {})) {
      if (!rooms[to]) continue;
      (adj[name] ||= new Set()).add(to);
      (adj[to] ||= new Set()).add(name);
    }
  }
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === target) return true;
    for (const nx of adj[cur] || []) {
      if (!seen.has(nx)) { seen.add(nx); queue.push(nx); }
    }
  }
  return false;
}

describe("requiresCook 全游戏守卫：灶位真实、KITCHEN 建筑、入口可达", () => {
  it("全内容包至少有一段 requiresCook（守卫非空转）", () => {
    expect(cookStages.length).toBeGreaterThan(0);
  });
  for (const { quest, stage } of cookStages) {
    it(`${quest.id}/${stage.id}：${stage.requiresCook.district}·${stage.requiresCook.inner || "（区级）"} 真实存在且可下厨`, () => {
      const req = stage.requiresCook;
      const rooms = INNER_MAP[req.district]?.rooms || {};
      expect(Object.keys(rooms).length, `${req.district} 有内层地图`).toBeGreaterThan(0);
      if (req.inner) {
        expect(rooms[req.inner], `${req.district}·${req.inner} 房间存在`).toBeTruthy();
        const bid = getBuildingIdForInnerRoom(req.district, req.inner);
        expect(bid, `${req.inner} 挂建筑`).toBeTruthy();
        const building = (BUILDINGS_BY_LOCATION[req.district] || []).find((b) => b.id === bid);
        expect(building, `${bid} 在建筑注册表`).toBeTruthy();
        expect(building?.type, `${req.district}·${req.inner} 建筑类型须为 KITCHEN 才能下厨`).toBe(BUILDING_TYPE.KITCHEN);
        expect(reachable(req.district, req.inner), `${req.district}·${req.inner} 从入口可达`).toBe(true);
      } else {
        // 区级灶位：区内须至少有一间 KITCHEN 建筑房间
        const kitchens = (BUILDINGS_BY_LOCATION[req.district] || []).filter((b) => b.type === BUILDING_TYPE.KITCHEN);
        expect(kitchens.length, `${req.district} 至少一间 KITCHEN`).toBeGreaterThan(0);
      }
    });
  }
});
