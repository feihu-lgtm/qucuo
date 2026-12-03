// 书坊（WO-26K）：编年史抄本——近期重大世界事件辑录。
// 纯函数：读事件录（与 WO-25M 编年史同源的重大口径），输出抄本条目与读后效果。
// 读后得少量潜能，并把其中一件尚未传到本据点的事标为本据点已知（等于花钱抄了一回书）。

// 重大口径与 engine/ports/recallBlock.js 的 isChronicleMajor 同律（domain 不引 engine，
// 此处按同一口径重写四行，两边任一改动都有测试对锁）。
const CHRONICLE_MAJOR_KINDS = new Set(["编队冲突"]);
export function isMajorChronicleEvent(event) {
  if (!event || typeof event !== "object") return false;
  if (Number.isFinite(event.importance)) return event.importance >= 2;
  return CHRONICLE_MAJOR_KINDS.has(event.kind);
}

export const CHRONICLE_COPY_ID = "chronicle_copy";
export const CHRONICLE_COPY_POT = 10; // 读后潜能
const RECENT_TURNS = 60 * 24; // 只辑近六十天的事

/**
 * 近期重大事件辑：{ known, unknown }（新→旧）。
 * known 已传到本据点、unknown 还没——读后把 unknown 最新一件标为已知。
 */
export function chronicleCopyEntries(state, district) {
  const events = state?.varTree?.世界?.事件录 || [];
  const now = state?.time ?? 0;
  const major = events
    .filter((ev) => isMajorChronicleEvent(ev) && (!Number.isFinite(ev?.turn) || now - ev.turn <= RECENT_TURNS))
    .sort((a, b) => (b.turn || 0) - (a.turn || 0));
  const known = [];
  const unknown = [];
  for (const ev of major) {
    ((ev.knownDistricts || []).includes(district) ? known : unknown).push(ev);
  }
  return { known, unknown };
}

/** 抄本是否上架：有近期重大事件即上架（全都知道也卖——温故也长潜能）。 */
export function chronicleCopyAvailable(state, district) {
  const { known, unknown } = chronicleCopyEntries(state, district);
  return known.length + unknown.length > 0;
}

/** 抄本书目条目（界面渲染用；事件标题是数据不是正文）。 */
export function chronicleCopyBook(state, district) {
  if (!chronicleCopyAvailable(state, district)) return null;
  const { known, unknown } = chronicleCopyEntries(state, district);
  const titles = [...unknown, ...known].slice(0, 3)
    .map((ev) => `第${ev.day ?? Math.floor((ev.turn || 0) / 24)}日·${ev.district || "江湖"}：${ev.text || ev.summary || ""}`.replace(/。\s*$/, ""));
  return {
    id: CHRONICLE_COPY_ID,
    name: "近事抄本",
    topic: "江湖近事",
    desc: `书坊伙计新抄的近事辑录，辑了${titles.length}件近来大事。`,
    titles,
    freshCount: unknown.length,
  };
}
