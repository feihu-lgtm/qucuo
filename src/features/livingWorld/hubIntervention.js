// ARC-5 局势枢纽玩家介入（features 层薄包装）：调纯函数 applyHubIntervention（确定性、幂等、过滤死人/离线人），
// 把它的 changes（世界账本、银两、旗标）与人话日志一起交给 applyResult 落账；受阻、重复点击都只落一行说明，不动状态。
import { applyHubIntervention } from "../../domain/rules/livingWorld/corridorHub.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";

let cached = null;
const registryOf = (registry) => registry || (cached ||= buildDefaultRegistry());

const REASON_TEXT = Object.freeze({
  hub_not_found: "这处局势已经不在了",
  option_not_found: "没有这条路可走",
  hub_already_resolved: "这桩局势已经定了局",
  hub_dormant: "局势还没起来，无从插手",
  actor_unavailable: "牵线要找的人不在（身故或不在籍）",
  requirements_unmet: "条件还没齐",
});

export function interveneHub(state, { hubId, optionId, brokerMode = null } = {}, registry = null) {
  const r = applyHubIntervention(state, registryOf(registry), { hubId, optionId, brokerMode });
  if (!r.ok) {
    const who = (r.unavailableActors || []).map((a) => a?.name || a?.npcId).filter(Boolean);
    const unmet = (r.unmetRequirements || []).filter(Boolean);
    const detail = who.length ? `：${who.join("、")}` : unmet.length ? `：${unmet.join("；")}` : "";
    return { ok: false, reason: r.reason, logs: [{ t: "err", text: `  局势介入未成，${REASON_TEXT[r.reason] || "条件不足"}${detail}。` }] };
  }
  if (r.idempotent) return { ok: true, idempotent: true, logs: [{ t: "sys", text: "  这一手已经下过了，局势照旧。" }] };
  const logs = [{ t: "sys", text: `  ⚑ ${r.summary || "走廊局势有变"}` }];
  if (r.silverDelta) logs.push({ t: "sys", text: `  银两 ${r.silverDelta > 0 ? "+" : ""}${r.silverDelta} 两` });
  return { ok: true, changes: r.changes, logs };
}
