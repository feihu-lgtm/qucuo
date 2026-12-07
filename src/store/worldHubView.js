// ARC-5：大地图据点局势枢纽徽章纯视图模型选择器（纯函数，不引入 React/JSX，不越界导入 plugins/dungeon）。
// 遵循 src/store/*View.js 分层红线：前端大地图组件只读本模块导出的视图模型，不直连 domain/rules。

import { buildDefaultRegistry } from "../domain/data/livingWorld/index.js";
import { LANGQU_CORRIDOR_HUB_ID } from "../domain/data/livingWorld/langquCorridorPack.js";
import { projectHubState } from "../domain/rules/livingWorld/corridorHub.js";
import { gameStore } from "./gameStore.js";

export { LANGQU_CORRIDOR_HUB_ID };

let cachedRegistry = null;
function resolveRegistry(registry) {
  if (registry) return registry;
  cachedRegistry ||= buildDefaultRegistry();
  return cachedRegistry;
}

const SEVERITY_RANK = Object.freeze({
  critical: 4,
  tense: 3,
  watch: 2,
  settled: 1,
  calm: 0,
});

// 野路子两种斡旋模式（数据声明里的 brokerConfig.modes），给详情弹窗逐个出按钮
// cutEstimate 取后端逐模式精确报价（与 applyHubIntervention 入账同一公式），没有报价时为 null
function brokerModesOf(hubDecl, brokerOption = null) {
  const cfg = (hubDecl?.options || []).find((o) => o.kind === "broker")?.brokerConfig;
  if (!cfg?.modes) return [];
  const def = cfg.defaultMode || "dual_cut";
  return Object.entries(cfg.modes).map(([id, m]) => ({
    id, label: m?.label || id, summary: m?.summary || "", baseCut: Number(m?.baseCutSilver) || 0, isDefault: id === def,
    cutEstimate: Number.isFinite(brokerOption?.modeEstimates?.[id]) ? brokerOption.modeEstimates[id] : null,
  }));
}

function buildBrokerView(brokerOption, hubView, modes = []) {
  if (!brokerOption) {
    return {
      modes: [],
      optionId: "o_player_broker",
      label: "两头搭桥·暗吃走廊抽水",
      available: false,
      done: false,
      blockedReason: "当前枢纽未配置野路子斡旋路线",
      feasibilityLabel: "不可行",
      hint: "当前枢纽未配置居中斡旋路线。",
      cutEstimate: 0,
      activeActors: [],
      unavailableActors: [],
    };
  }

  let feasibilityLabel = "受阻";
  let hint = brokerOption.blockedReason || "条件尚未齐备";
  if (brokerOption.done) {
    feasibilityLabel = "已暗契分利";
    const cut = hubView.brokerCutSilver || brokerOption.cutEstimate || 0;
    hint = cut > 0 ? `已由野路子居中拍板，累计落袋抽水 ${cut} 两。` : "已由野路子居中拍板通商。";
  } else if (brokerOption.available) {
    feasibilityLabel = "可居中吃利";
    hint = `可借野路子两头搭桥（预估抽水 ${brokerOption.cutEstimate} 两）：${brokerOption.summary}`;
  } else if (brokerOption.unavailableActors.length > 0) {
    feasibilityLabel = "缺关键中间人";
    hint = brokerOption.blockedReason || "关键人物已身故或不在籍，无法牵线。";
  }

  return {
    modes,
    optionId: brokerOption.id,
    label: brokerOption.label,
    available: brokerOption.available,
    done: brokerOption.done,
    blockedReason: brokerOption.blockedReason,
    feasibilityLabel,
    hint,
    cutEstimate: brokerOption.cutEstimate,
    activeActors: brokerOption.availableActors,
    unavailableActors: brokerOption.unavailableActors,
  };
}

function buildHubBrief(hubView, broker) {
  if (hubView.isResolved) {
    const res = hubView.resolutionLabel || hubView.resolutionId || "已定局";
    return `${hubView.shortName}·${hubView.stageLabel}（${res}）`;
  }
  const rem = Number.isFinite(hubView.daysRemaining) ? `，余 ${hubView.daysRemaining} 日决断` : "";
  const brokerTag = broker.available ? "｜野路子可居中抽水" : "";
  return `${hubView.shortName}·${hubView.stageLabel}（张力 ${hubView.tensionScore} / 阻滞 ${hubView.blockageScore}${rem}）${brokerTag}`;
}

function toHubViewModel(raw, hubDecl = null) {
  if (!raw) return null;
  const broker = buildBrokerView(raw.brokerOption, raw, brokerModesOf(hubDecl, raw.brokerOption));
  return {
    id: raw.id,
    name: raw.name,
    shortName: raw.shortName,
    anchorDistrict: raw.anchorDistrict,
    corridorDistricts: raw.corridorDistricts,
    badgeDistricts: raw.badgeDistricts,
    factions: raw.factions,
    stage: raw.stage,
    stageLabel: raw.stageLabel,
    severity: raw.severity,
    stageSummary: raw.stageSummary,
    isActive: raw.isActive,
    isResolved: raw.isResolved,
    tensionScore: raw.tensionScore,
    blockageScore: raw.blockageScore,
    daysRemaining: raw.daysRemaining,
    resolutionId: raw.resolutionId,
    resolutionLabel: raw.resolutionLabel,
    brokerCutSilver: raw.brokerCutSilver,
    brokerMode: raw.brokerMode,
    sides: raw.sides,
    options: raw.options,
    broker,
    brief: buildHubBrief(raw, broker),
    activeActors: raw.activeActors,
    unavailableActors: raw.unavailableActors,
  };
}

// 全图所有已注册局势枢纽视图模型（空档/缺字段安全降级，绝不抛错）。
export function selectWorldHubs(state, registry = null) {
  const reg = resolveRegistry(registry);
  return (reg?.situationHubs || [])
    .map((hubDecl) => toHubViewModel(projectHubState(state || {}, hubDecl, reg), hubDecl))
    .filter(Boolean);
}

// 当前活跃（非 dormant 且非 resolved）的局势枢纽列表，按严重度降序排列。
export function selectActiveWorldHubs(state, registry = null) {
  return selectWorldHubs(state, registry)
    .filter((h) => h.isActive)
    .sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0)
      || (b.tensionScore - a.tensionScore));
}

// 大地图单个据点徽章视图模型：若该据点不在任何枢纽覆盖范围内则返回 null。
export function selectDistrictHubBadge(state, district, registry = null) {
  if (!district || typeof district !== "string") return null;
  const matched = selectWorldHubs(state, registry)
    .filter((h) => (h.badgeDistricts || h.corridorDistricts || []).includes(district));
  if (matched.length === 0) return null;

  matched.sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0)
    || ((b.anchorDistrict === district ? 1 : 0) - (a.anchorDistrict === district ? 1 : 0))
    || (b.tensionScore - a.tensionScore));

  const primary = matched[0];
  return {
    hubId: primary.id,
    hubName: primary.name,
    shortName: primary.shortName,
    district,
    isAnchor: primary.anchorDistrict === district,
    stage: primary.stage,
    stageLabel: primary.stageLabel,
    severity: primary.severity,
    stageSummary: primary.stageSummary,
    isActive: primary.isActive,
    isResolved: primary.isResolved,
    tensionScore: primary.tensionScore,
    blockageScore: primary.blockageScore,
    daysRemaining: primary.daysRemaining,
    resolutionId: primary.resolutionId,
    resolutionLabel: primary.resolutionLabel,
    sides: primary.sides,
    options: primary.options,
    broker: primary.broker,
    brokerAvailable: primary.broker.available,
    brokerDone: primary.broker.done,
    brokerHint: primary.broker.hint,
    brief: primary.brief,
    hubCount: matched.length,
  };
}

// 批量生成大地图全部涉事据点的徽章映射：{ [district]: badgeViewModel }。
export function selectAllDistrictHubBadges(state, registry = null) {
  const hubs = selectWorldHubs(state, registry);
  const districts = new Set();
  for (const h of hubs) {
    for (const d of h.badgeDistricts || h.corridorDistricts || []) districts.add(d);
  }
  const out = {};
  for (const d of districts) {
    const badge = selectDistrictHubBadge(state, d, registry);
    if (badge) out[d] = badge;
  }
  return out;
}

// 供 UI 订阅防抖用的稳定序列化键（与 crimeView.selectCrimeChoiceKey 同口径）。
export function selectWorldHubViewKey(state, district = null, registry = null) {
  const view = district
    ? selectDistrictHubBadge(state, district, registry)
    : selectWorldHubs(state, registry);
  return view ? JSON.stringify(view) : "";
}

// 便捷入口：直读当前 gameStore 状态下的单据点徽章。
export function getDistrictHubBadge(district) {
  return selectDistrictHubBadge(gameStore.getState(), district);
}
