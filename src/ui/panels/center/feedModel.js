// 主栏排版规则（纯函数，单测覆盖）：
// 1. 时辰戳只标变化——换日或换时辰写全「第3日·辰正　第57回合」，同一时辰（辰初、辰正同属辰时）
//    的下一回合只写「第58回合」，
//    游戏时间没走（免费搭话、端详、失败回滚）就什么都不写。现实时间只留在悬停提示里。
// 2. 账目聚合——同一回合里连着出现的得物、数值、好感、武学行，合成一行「账」，不再一句一行插在正文之间。
// 3. 报错分两种——带 kind 的是接口/系统故障（一句话 + 次数），不带 kind 的是玩法内拒止（次要色轻提示）。
import { getGameDay, getTimeStr } from "../../../utils/mudHelpers.js";
import { LOG_T } from "../../../domain/data/log/logTypes.js";

export { repeatStack } from "../../../domain/rules/log/repeatLogs.js";

const LEDGER_TYPES = new Set([LOG_T.ITEM, LOG_T.STAT, LOG_T.AFFECTION, LOG_T.SKILL]);
const SETTLE_BANNER_RE = /◈\s*.+?·\s*战斗结算/;

export function isLedgerEntry(entry) {
  if (!entry || !LEDGER_TYPES.has(entry.t)) return false;
  if (entry.action || entry.streaming || entry.fillKey || entry.receipts?.length) return false;
  if (entry.t === LOG_T.AFFECTION && SETTLE_BANNER_RE.test(entry.text || "")) return false;
  return Boolean(String(entry.text || "").trim());
}

// 账目行去掉前导空白与装饰符号（💗 ※ ◈ ✦ ▸ 等），只留内容。
export function ledgerText(entry) {
  return String(entry?.text || "")
    .replace(/^[\s\u3000]+/, "")
    .replace(/^(?:\p{Extended_Pictographic}\uFE0F?|[※◈✦▸•·＋+])+\s*/u, "")
    .trim();
}

// 把一个回合的回复切成渲染单元：连续的账目行合成一个 ledger 单元，其余逐条。
// 战报回填后「正文段 + 紧随其后的同 fillKey 招式账行（folded）」合成一个 swap 单元：
// 同一处点一下在正文与招式账之间变换，不再把招式账作为可收起的小折叠挂在正文下面。
// B17：连续同 settleId 的行合成一个 settle 单元（一场结算一张卡），
// 落组优先于账行合并——卡内各行自带账式排版。
// 记忆账（谁知道了哪件事、谁记下一笔）整条只进卷宗：主栏这一回合的末尾只落一行风闻，写几桩事传进了几人耳朵、
// 谁各记了一笔，点「详见卷宗」看明细。账行本身仍在存档日志里，卷宗的「账」照收。
export const isMemoryLedgerEntry = (entry) => entry?.memory === "know" || entry?.memory === "heart";

const CN_DIGIT = "〇一二三四五六七八九";
export function cnCount(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  if (v < 10) return CN_DIGIT[v];
  if (v < 20) return `十${v % 10 ? CN_DIGIT[v % 10] : ""}`;
  if (v < 100) return `${CN_DIGIT[Math.floor(v / 10)]}十${v % 10 ? CN_DIGIT[v % 10] : ""}`;
  return String(v);
}

/** 一回合记忆账的文言摘要：「〔风闻〕三桩事已入十一人之耳；郭三、赵铁山各记一笔。」 */
export function rumorLine(entries = []) {
  const know = entries.filter((e) => e?.memory === "know");
  const heart = entries.filter((e) => e?.memory === "heart");
  const parts = [];
  if (know.length) {
    const people = new Set(know.flatMap((e) => (Array.isArray(e.knowers) ? e.knowers : [])));
    parts.push(people.size
      ? `${cnCount(know.length)}桩事已入${cnCount(people.size)}人之耳`
      : `${cnCount(know.length)}桩事已然传开`);
  }
  if (heart.length) {
    const who = [...new Set(heart.map((e) => e.who).filter(Boolean))];
    if (!who.length) parts.push(`有人暗记${cnCount(heart.length)}笔`);
    else if (who.length === 1) parts.push(`${who[0]}记下${heart.length > 1 ? `${cnCount(heart.length)}笔` : "一笔"}`);
    else parts.push(`${who.slice(0, 2).join("、")}${who.length > 2 ? "等" : ""}各记一笔`);
  }
  return parts.length ? `〔风闻〕${parts.join("；")}。` : "";
}

// memoryInline：账在主栏（批语钮非「卷」档，默认）时，心账与数值账一起合进这一回合的「账」行；
// 知情账不论档位都只落风闻摘要（玩家不全知）；「卷」档时记忆账全收进卷宗，主栏只落一行风闻摘要。
export function groupReplies(replies, { memoryInline = false } = {}) {
  const units = [];
  const rumors = [];
  for (const entry of replies || []) {
    if (isMemoryLedgerEntry(entry)) {
      // 知情账（某某知道了某事）玩家本不该知道：哪一档都只落一行风闻摘要，明细在卷宗；心账照档位走
      if (!memoryInline || entry.memory === "know") { rumors.push(entry); continue; }
      const last = units[units.length - 1];
      if (last?.kind === "ledger") last.entries.push(entry);
      else units.push({ kind: "ledger", entries: [entry] });
      continue;
    }
    if (entry?.folded && entry.fillKey) {
      const last = units[units.length - 1];
      const prose = last?.kind === "entry" ? last.entry : null;
      if (prose?.fillProse && prose.fillKey === entry.fillKey && !prose.settleId) {
        units[units.length - 1] = { kind: "swap", entries: [prose, entry] };
        continue;
      }
    }
    if (entry?.settleId) {
      const last = units[units.length - 1];
      if (last?.kind === "settle" && last.settleId === entry.settleId) last.entries.push(entry);
      else units.push({ kind: "settle", settleId: entry.settleId, entries: [entry] });
      continue;
    }
    if (isLedgerEntry(entry)) {
      const last = units[units.length - 1];
      if (last?.kind === "ledger") last.entries.push(entry);
      else units.push({ kind: "ledger", entries: [entry] });
    } else {
      units.push({ kind: "entry", entry });
    }
  }
  if (rumors.length) units.push({ kind: "rumor", entries: rumors });
  return units;
}

export function isSystemFailure(entry) {
  return entry?.t === LOG_T.ERR && Boolean(entry.kind);
}

export function isRuleHint(entry) {
  return entry?.t === LOG_T.ERR && !entry.kind;
}

function clockOf(entry) {
  if (typeof entry?.turn !== "number" || !Number.isFinite(entry.turn)) return null;
  const day = typeof entry.day === "number" ? entry.day : getGameDay(entry.turn);
  const shichen = getTimeStr(entry.turn).replace(/^第\d+日·/, "").split("·")[0].trim();
  return { day, turn: entry.turn, shichen, zhi: shichen.slice(0, 1) };
}

// 有状态的时辰戳决定器：按渲染顺序喂条目，返回该处要写的标签（null 表示不写）。
export function createClockMarker() {
  let last = null;
  return function mark(entry) {
    const clock = clockOf(entry);
    if (!clock) return null;
    const prev = last;
    last = clock;
    if (prev && prev.turn === clock.turn) return null;
    // 一个时辰两小时（辰初、辰正同属辰时），同日同时辰只写回合号。
    if (prev && prev.day === clock.day && prev.zhi === clock.zhi) {
      return { full: false, text: `第${clock.turn}回合` };
    }
    return { full: true, text: `第${clock.day}日·${clock.shichen}　第${clock.turn}回合` };
  };
}

// 4. 进房描写去重——同一间房的固定描写、同一据点的「远处」，再次进房时不重印。
//    「你自某处向某方来到此处」和「四周」每次都留（这两行本身就是变化）。
//    旧存档的行没有 mapNote，「远处：」按文字认出来。
function mapNoteOf(entry) {
  if (entry?.mapNote) return entry.mapNote;
  if (entry?.t === LOG_T.SYS && /^[\s\u3000]*远处：/.test(entry.text || "")) return "far";
  return null;
}

export function createMapNoteFilter() {
  let lastFar = null;
  const seenDesc = new Set();
  return function shouldShow(entry) {
    const note = mapNoteOf(entry);
    const text = String(entry?.text || "").trim();
    if (note === "far") {
      if (text === lastFar) return false;
      lastFar = text;
      return true;
    }
    if (note === "roomDesc") {
      if (!text || seenDesc.has(text)) return false;
      seenDesc.add(text);
      return true;
    }
    return true;
  };
}

export function isMapNoise(entry) {
  const note = mapNoteOf(entry);
  return note === "far" || note === "near";
}

// 5. 连续失败的行动折叠——额度用尽时连发几十句，每句都没回音，最后只有一条「×N」报错。
//    把这一串收成一组：显示最后一句行动和那条报错，前面的行动收进「另有 N 句未计入」。
//    只折「一连串没有任何回复的行动 + 最后一组只有系统故障」这种形状，进行中的回合不受影响。
export function foldFailedRuns(groups) {
  const out = [];
  let run = [];
  const flush = () => { out.push(...run); run = []; };
  for (const group of groups) {
    const silent = group.cmd && !group.standalone && group.replies.length === 0;
    const failedOnly = group.cmd && !group.standalone && group.replies.length > 0 && group.replies.every(isSystemFailure);
    if (silent) { run.push(group); continue; }
    if (failedOnly && run.length > 0) {
      out.push({ ...group, foldedCmds: run.map((g) => g.cmd) });
      run = [];
      continue;
    }
    flush();
    out.push(group);
  }
  flush();
  return out;
}

// 6. 进场横幅——走进一个新的外层据点时，在那条地名行处放据点头图（同一据点内的内层走动不放）。
//    有状态的判定器：按渲染顺序喂地名行，据点变了才返回据点名。读档后第一条地名行也算进场。
export function createArrivalMarker(districtOf) {
  let last = null;
  return function arrivalOf(entry) {
    if (entry?.t !== LOG_T.ROOM) return null;
    const district = districtOf(entry.text);
    if (!district) return null;
    const changed = district !== last;
    last = district;
    return changed ? district : null;
  };
}

// 7. 渲染上限——主栏只渲染最近 RENDER_TEXT_BUDGET 字的回合，更早的收在顶上的「展开更早的记录」后面。
//    日志本身一条不删（存档、卷宗照旧是全量），这里只管挂多少 DOM。按整组截，最新一组无论多长都保留。
export const RENDER_TEXT_BUDGET = 30000;

function groupTextLength(group) {
  const entries = group.standalone ? [group.standalone] : [group.cmd, ...(group.replies || [])];
  return entries.reduce((sum, entry) => sum + String(entry?.text || "").length, 0);
}

export function capGroupsByText(groups, budget = RENDER_TEXT_BUDGET) {
  let used = 0;
  let start = groups.length;
  while (start > 0) {
    const size = groupTextLength(groups[start - 1]);
    if (start < groups.length && used + size > budget) break;
    used += size;
    start -= 1;
  }
  return { groups: start === 0 ? groups : groups.slice(start), hiddenCount: start };
}
