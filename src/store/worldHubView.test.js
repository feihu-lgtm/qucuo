// ARC-5：大地图局势枢纽徽章纯视图模型选择器 worldHubView.js 单测。
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry } from "../domain/data/livingWorld/index.js";
import { applyHubIntervention } from "../domain/rules/livingWorld/corridorHub.js";
import {
  LANGQU_CORRIDOR_HUB_ID,
  getDistrictHubBadge,
  selectActiveWorldHubs,
  selectAllDistrictHubBadges,
  selectDistrictHubBadge,
  selectWorldHubViewKey,
  selectWorldHubs,
} from "./worldHubView.js";

const mkState = (overrides = {}) => ({
  time: 48,
  flags: [],
  char: { money: 120, special: { 智谋: 7, 魅力: 6, 体魄: 6 } },
  varTree: {
    世界: {
      势力声誉: { 鱼定土司府: 12, 黑风寨: 5, 玉泉寨: 8 },
      tension: {},
      据点局势: {},
    },
  },
  ...overrides,
});

describe("ARC-5 worldHubView 纯视图模型选择器", () => {
  const registry = buildDefaultRegistry();

  it("大地图据点徽章返回完整结构，锚点与沿线据点正确命中、非走廊据点返回 null", () => {
    const state = mkState();
    const anchorBadge = selectDistrictHubBadge(state, "大草甸", registry);
    expect(anchorBadge).toBeTruthy();
    expect(anchorBadge.hubId).toBe(LANGQU_CORRIDOR_HUB_ID);
    expect(anchorBadge.hubName).toBe("狼曲与熊山口走走廊");
    expect(anchorBadge.isAnchor).toBe(true);
    expect(anchorBadge.stage).toBe("friction");
    expect(anchorBadge.stageLabel).toBe("设卡抽厘");
    expect(anchorBadge.sides).toHaveLength(3);
    expect(anchorBadge.options).toHaveLength(4);
    expect(anchorBadge.brokerAvailable).toBe(true);
    expect(anchorBadge.brokerDone).toBe(false);
    expect(anchorBadge.broker.feasibilityLabel).toBe("可居中吃利");
    expect(anchorBadge.broker.cutEstimate).toBe(75);
    expect(anchorBadge.brief).toContain("狼曲熊山走廊");

    // 沿线非锚点据点也可直读徽章
    const dajianlu = selectDistrictHubBadge(state, "打箭炉", registry);
    expect(dajianlu?.hubId).toBe(LANGQU_CORRIDOR_HUB_ID);
    expect(dajianlu?.isAnchor).toBe(false);

    // 非走廊据点与非法入参返回 null
    expect(selectDistrictHubBadge(state, "锦官城", registry)).toBeNull();
    expect(selectDistrictHubBadge(state, "", registry)).toBeNull();
    expect(selectDistrictHubBadge(state, null, registry)).toBeNull();

    // 批量映射覆盖走廊全部 6 个据点
    const allBadges = selectAllDistrictHubBadges(state, registry);
    expect(Object.keys(allBadges).sort()).toEqual(
      ["大草甸", "打箭炉", "玉泉寨", "鱼定土司", "鱼定村", "黑风寨"].sort(),
    );
  });

  it("o_player_broker 落地后，视图模型同步切换为已定局与暗契分利摘要", () => {
    const s0 = mkState();
    const res = applyHubIntervention(s0, registry, {
      hubId: LANGQU_CORRIDOR_HUB_ID,
      optionId: "o_player_broker",
      brokerMode: "dual_cut",
    });
    const s1 = {
      ...s0,
      varTree: res.changes.varTree(s0.varTree),
      char: res.changes.char(s0.char),
      flags: res.changes.flags(s0.flags),
    };

    const badge = selectDistrictHubBadge(s1, "玉泉寨", registry);
    expect(badge.stage).toBe("resolved");
    expect(badge.isResolved).toBe(true);
    expect(badge.isActive).toBe(false);
    expect(badge.brokerDone).toBe(true);
    expect(badge.brokerAvailable).toBe(false);
    expect(badge.broker.feasibilityLabel).toBe("已暗契分利");
    expect(badge.brokerHint).toContain("75 两");
    expect(selectActiveWorldHubs(s1, registry)).toEqual([]);
  });

  it("关键人物身故时，broker 视图明确标示缺关键中间人并给出原因", () => {
    const sDead = mkState({
      varTree: {
        世界: {
          生死: { 巴桑: { status: "dead", turn: 5, place: "黑风寨" } },
          势力声誉: { 鱼定土司府: 10, 黑风寨: 10 },
        },
      },
    });
    const badge = selectDistrictHubBadge(sDead, "大草甸", registry);
    expect(badge.brokerAvailable).toBe(false);
    expect(badge.broker.feasibilityLabel).toBe("缺关键中间人");
    expect(badge.brokerHint).toContain("巴桑");
  });

  it("空档与缺字段安全兼容，selectWorldHubViewKey 稳定可比", () => {
    expect(() => selectWorldHubs(null, registry)).not.toThrow();
    expect(() => selectDistrictHubBadge({}, "大草甸", registry)).not.toThrow();
    const k1 = selectWorldHubViewKey(mkState(), "大草甸", registry);
    const k2 = selectWorldHubViewKey(mkState(), "大草甸", registry);
    expect(k1).toBe(k2);
    expect(k1.length).toBeGreaterThan(20);
    const live = getDistrictHubBadge("大草甸");
    expect(live?.hubId).toBe(LANGQU_CORRIDOR_HUB_ID);
  });

  it("严格遵守分层红线：不导入 React/JSX、ui 或 plugins/dungeon", () => {
    const src = readFileSync(resolve(process.cwd(), "src/store/worldHubView.js"), "utf8");
    expect(src).not.toMatch(/from\s+["']react["']/);
    expect(src).not.toMatch(/from\s+["'][^"']*plugins\/dungeon/);
    expect(src).not.toMatch(/from\s+["'][^"']*\.\.\/ui\//);
  });
});
