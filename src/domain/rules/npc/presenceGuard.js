// 在场核验：说书人只能让此刻真在这里的人露面。
// ---------------------------------------------------------------------------
// 实证（存档 2026-11-30）：李逍遥按游走册在锦官城·锦华戏楼、驻足锁还把他按在那里，
// 玩家人在雅江·熊猫谷，到达白描末段却写出「李逍遥正抱臂斜倚在溪边的一块青石上」。
// 他在提示词里分量很重——未读来信点名他、最新日总结整段写和他切磋、往事库三十多段他的戏——
// 说书人便拿这位最显眼的熟人给一段平淡的到达收尾。尾章只核验新人物，已认识的人在不在场
// 无人检查，于是他成了一个点不了、聊不了的幽灵。
//
// 两道防线，都只认系统账上确定在别处的人（游走册 at 不是此地），不猜：
//   1. salientAbsentPeople → 提示词里点名「这几位不在此地」（只点近来常被提起的，省篇幅）；
//   2. stripAbsentPresence → 正文落盘前，把写成「此人正在眼前」的段落剥掉并留痕。
// 全部纯函数。

const RECENT_TURNS = 48; // 两日内同框过算「近来」
const MAX_SALIENT = 6;

// 写成在场的动作：名字后紧跟这些字，多半是此人正在眼前做事说话
const PRESENT_ACTION = /^(?:正|便|就|已|早|也|还|却|忽|竟|仍|此刻|这时|站|坐|倚|靠|蹲|躺|走|迎|抬|低|笑|冷笑|道|说|开口|抱|拱|朝|冲|向|对|望|看|瞥|盯|一|手|嘴|眉|眼|脸|身|斜|背|立|跃|拦|挡)/;
// 名字前出现这些字，说的是回想、转述或信里的事，不算在场
const ABSENT_CONTEXT = /(?:想起|记起|念及|念着|惦着|惦记|忆起|听说|听闻|提起|提到|说起|聊起|信中|信里|信上|来信|据说|传闻|传言|梦见|梦里|若是|要是|倘若|不知|没见|不见|不在)[^，。！？；]{0,8}$/;

function wanderEntry(varTree, name) {
  const entry = varTree?.世界?.游走册?.[name];
  return entry && typeof entry.at === "string" && entry.at ? entry : null;
}

// 系统确定此刻不在 here（据点名）的熟人：游走册登记在别处。
export function absentKnownPeople({ varTree, here, presentNames = [] }) {
  const present = new Set(presentNames.filter(Boolean));
  const book = varTree?.世界?.游走册 || {};
  const out = [];
  for (const name of Object.keys(book)) {
    if (!name || present.has(name)) continue;
    const entry = wanderEntry(varTree, name);
    if (!entry || !here || entry.at === here) continue;
    out.push({ name, at: entry.inner ? `${entry.at}·${entry.inner}` : entry.at });
  }
  return out;
}

// 不在此地、又在近来的材料里被频繁提起的熟人：未读来信、最近两条日总结、两日内同框过、驻足锁。
export function salientAbsentPeople({ varTree, here, presentNames = [], time = 0 }) {
  const world = varTree?.世界 || {};
  const letters = (world.来信箱 || []).filter((l) => l && !l.read);
  const letterText = letters.map((l) => `${l.npcName || ""}${l.content || ""}`).join("\n");
  const summaries = (world.日总结 || []).slice(-2).map((d) => (typeof d === "string" ? d : d?.text || "")).join("\n");
  const lastSeen = world.上次同框回合 || {};
  const locks = world.驻足锁 || {};
  const scored = absentKnownPeople({ varTree, here, presentNames }).map((p) => {
    let score = 0;
    if (letterText.includes(p.name)) score += 2;
    if (summaries.includes(p.name)) score += 2;
    if (Number.isFinite(lastSeen[p.name]) && time - lastSeen[p.name] <= RECENT_TURNS) score += 1;
    if (Number.isFinite(locks[p.name]) && locks[p.name] > time) score += 1;
    return { ...p, score };
  });
  return scored
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, MAX_SALIENT)
    .map(({ name, at }) => ({ name, at }));
}

// 这一段是否把 name 写成此刻在场：名字后紧跟在场动作，且名字前不是回想、转述或信里的语境。
function depictsPresent(line, name) {
  let from = 0;
  for (;;) {
    const at = line.indexOf(name, from);
    if (at < 0) return false;
    const before = line.slice(Math.max(0, at - 12), at);
    const after = line.slice(at + name.length);
    if (PRESENT_ACTION.test(after) && !ABSENT_CONTEXT.test(before)) return true;
    from = at + name.length;
  }
}

// 正文落盘前的在场核验：剥掉把不在此地的熟人写成在场的段落。
// 返回 { lines, stripped: [{ name, at, text }] }；一段都不剥时 lines 原样返回。
export function stripAbsentPresence(lines, { varTree, here, presentNames = [] } = {}) {
  if (!Array.isArray(lines) || !lines.length) return { lines, stripped: [] };
  const absent = absentKnownPeople({ varTree, here, presentNames });
  if (!absent.length) return { lines, stripped: [] };
  const stripped = [];
  const kept = lines.filter((line) => {
    const text = String(line || "");
    const hit = absent.find((p) => depictsPresent(text, p.name));
    if (!hit) return true;
    stripped.push({ name: hit.name, at: hit.at, text });
    return false;
  });
  // 整段正文都被剥光就宁可不剥：说明这轮本就是在写这个人，交给追踪记录人工看
  if (!kept.length) return { lines, stripped: [] };
  return { lines: kept, stripped };
}
