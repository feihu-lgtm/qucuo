// 顶层出错页（ErrorBoundary rescue）的救援工具箱：
//   explainCrash      —— 把常见报错翻成白话原因（没归过类的照实说没归类）；
//   crashReportText   —— 出错页「复制全文」与调试用的完整报错原文；
//   downloadSaveSnapshot —— 把一份整局快照按「设置 → 存档 → 从文件导入存档」认得的格式下载成 .json；
//   resumeFromSnapshot   —— 把选中的快照写成自动存档（另一份留进槽位以便反悔），等落盘后由调用方刷新续玩。
import { autoSave, deleteSlot, exportSave, listSlots, loadAutoSave, saveToSlot, whenSavesFlushed } from "./saves.js";
import { turnMonitor } from "./turnMonitor.js";

export { buildDebugBundle, downloadDebugBundle } from "./debugBundle.js";
export { recordError } from "./errorBuffer.js";

export const RESCUE_SLOT_PREFIX = "出错留存·";

const RULES = [
  {
    test: /Unregistered command: (\S+)/,
    reason: (m) => `游戏要执行一个叫「${m[1]}」的动作，但这个动作没有登记在游戏的动作登记表里，程序拒绝执行并报错。这是程序漏了登记，不是你的操作，也不是存档坏了。`,
  },
  {
    test: /Unregistered handler: (\S+)/,
    reason: (m) => `界面上的一个操作「${m[1]}」没有对应到游戏的动作登记表，程序拒绝执行并报错。这是程序漏了登记，不是你的操作，也不是存档坏了。`,
  },
  {
    test: /Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '([^']+)'\))?/,
    reason: (m) => `程序要读取某样东西${m[2] ? `的「${m[2]}」` : ""}，但那样东西当时是空的。多半是存档里缺了一项数据，或者某个界面在数据还没准备好时就去读了。`,
  },
  {
    test: /(\S+) is not a function/,
    reason: (m) => `程序要调用「${m[1]}」这个功能，但它当时不存在或不是一个功能。多半是新旧版本的部件没对上，或者某项数据的形状和程序预期的不一样。`,
  },
  {
    test: /Loading chunk|dynamically imported module|Importing a module script failed|error loading dynamically/i,
    reason: () => "游戏的某个部件没能从服务器下载下来，多半是网络中断，或者正赶上作者更新版本。刷新一般就能好。",
  },
  {
    test: /QuotaExceeded|exceeded the quota/i,
    reason: () => "浏览器给这个网站的存储空间满了，存档写不进去。可以先把存档导出成文件，再清掉一些旧槽位。",
  },
  {
    test: /Maximum (?:call stack size|update depth) exceeded/,
    reason: () => "程序陷入了自己调用自己的死循环，被浏览器强行叫停。这是程序的错，不是你的操作。",
  },
  {
    test: /Illegal turn transition/,
    reason: () => "一回合的处理步骤乱了顺序（还没走完上一步就被要求进入下一步），程序为了不写坏存档主动停下。",
  },
];

export function explainCrash(error) {
  const text = `${error?.name || ""}: ${error?.message || String(error ?? "")}`;
  for (const rule of RULES) {
    const match = text.match(rule.test);
    if (match) return { known: true, reason: rule.reason(match) };
  }
  return { known: false, reason: "这个报错还没有归过类，给不出白话解释。下面是报错原文，原样发给作者就能定位。" };
}

// 出错时正在处理的那一步：取回合监视器里最近一条前台轨迹
export function currentActivity() {
  try {
    const { current, trees } = turnMonitor.getSnapshot();
    const turn = current || (trees || []).find((t) => !t.background) || null;
    if (!turn) return "";
    const day = Number.isFinite(turn.gameDay) ? `第${turn.gameDay}日` : "";
    return `${turn.raw || turn.cmd || "（未知操作）"}${day ? `（${day}，回合 ${turn.gameTurn}）` : ""}`;
  } catch {
    return "";
  }
}

export function crashReportText({ error, info = null, version = "", label = "程序", when = new Date() } = {}) {
  const { reason } = explainCrash(error);
  const name = error?.name || "Error";
  const message = error?.message || String(error ?? "");
  const activity = currentActivity();
  return [
    `【${label}出错】${when.toLocaleString()}${version ? `　版本：${version}` : ""}`,
    `白话原因：${reason}`,
    activity ? `出错时正在处理：${activity}` : "",
    `报错原文：${name}: ${message}`,
    error?.stack ? `程序调用栈：\n${error.stack}` : "",
    info?.componentStack ? `界面组件栈：${info.componentStack}` : "",
  ].filter(Boolean).join("\n\n");
}

function stamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

// 上一次还好的存档：优先撤销点（最近一次行动之前），没有就退回最后一次落盘的自动存档
export function lastGoodSnapshot(previous) {
  if (previous) return { snapshot: previous, source: "undo" };
  const auto = loadAutoSave();
  if (auto) {
    try { return { snapshot: structuredClone(auto), source: "autosave" }; } catch { return { snapshot: auto, source: "autosave" }; }
  }
  return { snapshot: null, source: null };
}

export function downloadSaveSnapshot(snapshot, kind = "出错前存档") {
  if (!snapshot) return null;
  const now = new Date();
  const filename = `曲措-${kind}-${stamp(now)}.json`;
  const text = exportSave(snapshot, `${RESCUE_SLOT_PREFIX}${kind} ${now.toLocaleString()}`);
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

// 同一类留存只留最新一份，免得每崩一次就多一个槽位
function keepAsRescueSlot(snapshot, kind) {
  if (!snapshot) return null;
  const label = `${RESCUE_SLOT_PREFIX}${kind}`;
  for (const slot of listSlots()) {
    if (typeof slot.label === "string" && slot.label.startsWith(label)) deleteSlot(slot.id);
  }
  return saveToSlot({ ...snapshot, savedAt: Date.now() }, `${label} ${new Date().toLocaleString()}`);
}

// 把 snapshot 写成自动存档（盖上当前时间，保证刷新后读到的是它），另一份 keep 留进槽位以便反悔；
// 等 IDB 写真正落盘后返回，调用方随即刷新页面，游戏从这份自动存档续上。
export async function resumeFromSnapshot(snapshot, { keep = null, keepKind = "" } = {}) {
  if (!snapshot) throw new Error("没有可用的快照");
  if (keep && keepKind) keepAsRescueSlot(keep, keepKind);
  autoSave({ ...snapshot, savedAt: Date.now() });
  await whenSavesFlushed();
  return true;
}
