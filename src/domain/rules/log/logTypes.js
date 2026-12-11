// 日志条目类型清单 LOG_T 在 domain/data/log/logTypes.js（各层都能读）；这里只留由它派生的
// 集合与盖时间戳的规则。
import { LOG_T } from "../../data/log/logTypes.js";
import { redactSecrets } from "../../../utils/apiErrors.js";
import { PROSE_LOG_TYPES, tidyProse } from "./tidyProse.js";

export const LOG_TYPES = new Set(Object.values(LOG_T));

// 不走颜色表、由组件整条接管渲染的类型
export const CARD_RENDERED_LOG_TYPES = new Set([LOG_T.LOOT]);

export function stampLogEntries(entries, gameTime, realTs = Date.now()) {
  if (!Array.isArray(entries) || entries.length === 0) return entries;
  const validTime = typeof gameTime === "number" && Number.isFinite(gameTime);
  if (!validTime && realTs == null) return entries;
  const day = validTime ? Math.floor(gameTime / 24) + 1 : undefined;
  return entries.map((entry) => {
    if (!entry || typeof entry !== "object") return entry;
    const next = { ...entry };
    // 8.33 描写与书信正文统一过一遍排版清洗（缩进前缀保留）
    if (PROSE_LOG_TYPES.has(next.t) && typeof next.text === "string") next.text = tidyProse(next.text);
    if (validTime) {
      if (typeof next.turn !== "number") next.turn = gameTime;
      if (typeof next.day !== "number") next.day = day;
    }
    if (realTs != null && next.realTs == null) next.realTs = realTs;
    return next;
  });
}

// 读档清洗：旧版本会把上游报错原文（可能带密钥别名或残片）写进主栏日志并存进存档，
// 也会留下首字超时垫的预制过渡句。读档时剔掉后者、把每条日志文字过一遍脱敏，
// 之后自动存档写回去的就是干净的了。没有可疑内容时原样返回同一个数组。
export function scrubLogEntries(log) {
  if (!Array.isArray(log)) return log;
  let changed = false;
  // 旧版首字超时会垫一句预制过渡叙事（「某某抬眼看你，似在等你把话说完」），模型迟迟不来时
  // 留成了正文、还常念出此地不在的人。现已改为只垫骨架占位；读档时把存档里残留的这类行剔掉。
  const kept = log.filter((entry) => !(entry && typeof entry === "object" && entry.timeoutFallback));
  if (kept.length !== log.length) { changed = true; log = kept; }
  const next = log.map((entry) => {
    if (!entry || typeof entry !== "object" || typeof entry.text !== "string") return entry;
    const text = redactSecrets(entry.text);
    if (text === entry.text) return entry;
    changed = true;
    return { ...entry, text };
  });
  return changed ? next : log;
}
