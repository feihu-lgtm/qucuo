// 触发锚点：在捕获阶段记下最近一次指针按下 / 回车空格时的触发元素矩形，
// 供弹窗从触发处展开（模式 f）。只读 DOM，不写任何样式。
const TRIGGER_SELECTOR = "button, [role=\"button\"], a, [tabindex], .npc-action-card, .mobile-action-choice";

let lastAnchor = null;
let installedOn = null;

export function anchorFromEvent(event, now = Date.now()) {
  const target = event?.target;
  if (!target || typeof target.closest !== "function") return null;
  const el = target.closest(TRIGGER_SELECTOR) || target;
  if (typeof el.getBoundingClientRect !== "function") return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, at: now };
}

export function recordAnchor(event, now = Date.now()) {
  const anchor = anchorFromEvent(event, now);
  if (anchor) lastAnchor = anchor;
  return anchor;
}

export function consumeAnchor(ttl = 600, now = Date.now()) {
  const anchor = lastAnchor;
  lastAnchor = null;
  if (!anchor || now - anchor.at > ttl) return null;
  return anchor;
}

const onPointerDown = (event) => { recordAnchor(event); };
const onKeyDown = (event) => {
  if (event.key === "Enter" || event.key === " ") recordAnchor(event);
};

export function installAnchorTracking(target = typeof document === "undefined" ? undefined : document) {
  if (!target || installedOn === target) return () => {};
  target.addEventListener("pointerdown", onPointerDown, true);
  target.addEventListener("keydown", onKeyDown, true);
  installedOn = target;
  return () => {
    target.removeEventListener("pointerdown", onPointerDown, true);
    target.removeEventListener("keydown", onKeyDown, true);
    if (installedOn === target) installedOn = null;
  };
}

export function resetAnchorForTest() {
  lastAnchor = null;
}
