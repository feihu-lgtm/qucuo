// 主栏折叠与展开（Top 10 第 3 项，模式 h）的纯计算部分。
// 目标：展开时不重播旧回合的叙事层入场动画；兄弟组从原坐标让位到新坐标；流式中一律不做位移。

// 恢复显示的条目（对象身份）。只增不删：属性一旦挂上就不再摘，避免改动 animation-name 触发重播。
export const RESTORED_ENTRIES = new WeakSet();

export const MAX_SIBLING_FLIP = 12;

export function isStreamingNow(log, loading) {
  if (loading) return true;
  const tail = Array.isArray(log) && log.length ? log[log.length - 1] : null;
  return Boolean(tail?.streaming);
}

// 把此刻未挂载、且不在流式中的条目登记为“恢复”。返回本次登记数。
export function markRestored(entries, mounted, restored = RESTORED_ENTRIES) {
  let count = 0;
  for (const entry of entries || []) {
    if (!entry || typeof entry !== "object") continue;
    if (entry.streaming) continue;
    if (mounted && mounted.has(entry)) continue;
    if (restored.has(entry)) continue;
    restored.add(entry);
    count += 1;
  }
  return count;
}

export function isRestored(entry, restored = RESTORED_ENTRIES) {
  return Boolean(entry && typeof entry === "object" && restored.has(entry));
}

// 被点击组之后、与可视区相交的兄弟组，最多 max 个。groups 为 { key, rect } 数组，按文档顺序。
export function pickSiblingsAfter(groups, clickedKey, viewport, max = MAX_SIBLING_FLIP) {
  const index = groups.findIndex((g) => g.key === clickedKey);
  if (index < 0 || !viewport) return [];
  const out = [];
  for (const g of groups.slice(index + 1)) {
    const r = g.rect;
    if (!r) continue;
    if (r.top > viewport.top + viewport.height) break;
    if (r.top + r.height < viewport.top) continue;
    out.push(g.key);
    if (out.length >= max) break;
  }
  return out;
}
