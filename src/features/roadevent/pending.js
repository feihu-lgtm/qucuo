import { createStore } from "zustand/vanilla";
import { formatRoadOptionLabel } from "../../domain/rules/livingWorld/roadEvents.js";

// WO-25O：挂起的路遇——照面回合由 rollMovementEvents 分流写入，
// 玩家的下一句输入若命中可行之事则由 resolveIntent 拦截结算；
// 不命中即视为时过境迁自动作废（leave 也不补叙）。会话级不落档：
// 读档/重开后挂起自然消散，那一刻的抉择不再追讨。
export const roadEventPendingStore = createStore(() => ({ pending: null }));

// 写入时给每个选项配好按钮文案（带检定属性与成数），底栏按钮直接用，界面不再回头读规则层
function withDisplayLabels(pending) {
  const options = pending?.roll?.options;
  if (!Array.isArray(options)) return pending;
  return { ...pending, roll: { ...pending.roll, options: options.map((o) => (o?.displayLabel ? o : { ...o, displayLabel: formatRoadOptionLabel(o) })) } };
}

export function setRoadEventPending(pending) {
  roadEventPendingStore.setState({ pending: pending ? withDisplayLabels(pending) : null });
}

export function clearRoadEventPending() {
  roadEventPendingStore.setState({ pending: null });
}

// epoch 护栏（读档/回滚换账即作废）：挂起时记的 epoch 与当前回合不一致
// 说明那次照面在新账里从未发生。epoch 缺失（测试/旁路）时放行。
export function isPendingFresh(pending, currentEpoch) {
  if (!pending) return false;
  if (pending.epoch == null || currentEpoch == null) return true;
  return pending.epoch === currentEpoch;
}

export function getRoadEventPending() {
  return roadEventPendingStore.getState().pending;
}

// React hook 不在此出口——features 层禁用非 vanilla zustand；
// UI 侧自行 useStore(roadEventPendingStore, …) 订阅（见 RoadEventBar）。

// B14 生命周期纯函数（I10 证明锚点）：挂起只在「离开本据点」或「epoch 换账」
// 时作废——同据点内任何输入（看人/搭话/翻物）都不吞挂起。
// 返回 "expire-district"（作废+须补白描）/ "expire-epoch"（静默作废）/ null（存续）。
export function pendingExpiry(pending, { currentDistrict, fresh }) {
  if (!pending?.roll) return null;
  if (!fresh) return "expire-epoch";
  if (pending.district && currentDistrict && pending.district !== currentDistrict) return "expire-district";
  return null;
}
