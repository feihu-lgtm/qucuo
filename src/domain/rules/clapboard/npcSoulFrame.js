// @在场活人切片（WO-07）：为每位在场角色输出独立分块——性情与说话禁忌、
// 当前时辰营生、对主角社交体温、该角色可见的场记板条目。
// 叙事模型写 NPC 时按人取块，不再是千人一腔的笼统「在场人物」。
// 全部纯函数：不掷骰、不读时间，同输入恒同输出。

import { filterEntriesForViewer, renderClapboardSection } from "./clapboard.js";
import { activeHeartEntries, heartEntryText, normalizeLedgerEntries } from "../memory/npcLedgerCore.js";
import { deriveAppearance } from "../npc/npcContext.js";
import { resolveLifeSlice, renderLifeSliceLine } from "../livingWorld/npcGoals.js";
import { getBuildingsForLocation } from "../../data/buildings/qucuoBuildings.js";

// 性情关键词 → 说话禁忌（ deterministic 映射：什么性子的人吃不住什么话）。
const TABOO_RULES = [
  { keys: ["冷", "傲"], taboo: "忌轻佻调笑、忌套近乎攀交情" },
  { keys: ["豪爽", "爽朗", "直率", "粗豪"], taboo: "忌拐弯抹角、忌文绉绉绕弯子" },
  { keys: ["精明", "算计", "商"], taboo: "忌空口白牙、忌赊欠含糊" },
  { keys: ["暴", "烈", "急躁"], taboo: "忌黏缠磨叽、忌当面顶撞" },
  { keys: ["温", "善", "柔", "慈"], taboo: "忌恶语相向、忌喊打喊杀" },
  { keys: ["狡", "猾", "奸"], taboo: "忌交底露财、忌轻信其许诺" },
  { keys: ["僧", "禅", "道"], taboo: "忌荤俗玩笑、忌谈杀伐" },
];

function personaLine(npc) {
  const persona = npc.personality || npc.brief || "";
  if (!persona) return null;
  const hit = TABOO_RULES.find((r) => r.keys.some((k) => persona.includes(k)));
  return `性情：${persona}${hit ? `；说话禁忌：${hit.taboo}` : ""}`;
}

// 时辰 → 常态营生；按角色身份关键词微调（掌柜看铺、猎人喂鹰之类，认不出就用通用句）。
const SHICHEN = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const LIVELIHOOD_RULES = [
  { keys: ["掌柜", "老板", "店"], day: "照看铺面、拨弄算盘", night: "盘账熄灯、准备打烊" },
  { keys: ["猎"], day: "擦磨刀箭、照料猎具", night: "烤火歇脚、整理猎物" },
  { keys: ["僧", "喇嘛"], day: "诵经礼佛、洒扫寺院", night: "打坐入定" },
  { keys: ["兵", "卒", "巡"], day: "巡守当值", night: "轮班守夜" },
  { keys: ["铁匠", "匠"], day: "抡锤打铁、照看炉火", night: "封火收锤" },
];

function livelihoodLine(npc, time) {
  const t = Number.isFinite(Number(time)) ? Number(time) : 0;
  const hour = ((Math.floor(t) % 24) + 24) % 24;
  const shi = SHICHEN[Math.min(11, Math.floor(hour / 2))];
  const isDay = hour >= 6 && hour < 18;
  const identity = `${npc.brief || ""}${npc.title || ""}${npc.personality || ""}`;
  const hit = LIVELIHOOD_RULES.find((r) => r.keys.some((k) => identity.includes(k)));
  const doing = hit ? (isDay ? hit.day : hit.night) : (isDay ? "忙着自己的营生" : "歇着养神");
  return `眼下${shi}时，${npc.name}正${doing}`;
}

// 社交体温：好感档位 + 怒气 + 旧账。全部读 varTree.角色[name]，无记录则按寻常陌路。
function warmthLine(npc, attrs) {
  const parts = [];
  const affection = Number(attrs?.好感度);
  if (Number.isFinite(affection)) {
    const tier = affection >= 80 ? "过命的交情"
      : affection >= 60 ? "颇为亲近"
        : affection >= 40 ? "熟络"
          : affection >= 20 ? "相识有余、亲近不足"
            : affection > 0 ? "不过是点头之交"
              : "心存芥蒂";
    parts.push(`对主角${tier}（好感${affection}）`);
  } else {
    parts.push("与主角素不相识");
  }
  const anger = attrs?.生气状态;
  if (anger?.active) parts.push(`正在气头上（${anger.reason || "心有芥蒂"}）`);
  // WO-25A 修正：账本现行字段是 心账（normalizeLedgerEntries 归一化，兼容 谊/隙/和 旧类目
  // 与字符串条）。按最近 2 条恩怨类高权重渲染。
  // 2026-12-07 bug 修（金蛋嫁妆玩笑失忆）：bookkeep 记账（runBookkeepAfterTurn）一直在写
  // 旧账.lines（每轮每人一句具体事，如「向少侠澄清几车机关货纯为行商本钱，并非远嫁填房的嫁妆」），
  // 此前心账非空时被整段丢弃，在场活人切片只剩「恩——搭话投机」这类无信息量行——
  // NPC 自己记得的具体事永远进不了 prompt。现改为双账并读：心账给恩怨概览，
  // 旧账最新一句给具体事，各层预算不变（单句 ≤40 字）。此为公共链路，作用于所有 NPC。
  // 2026-12 修：每笔写具体内容（detail），四字缘由只作退路；误会已解开的怨不再压在心上，只提一句已解开。
  const allHeart = normalizeLedgerEntries(attrs?.心账);
  const heartEntries = activeHeartEntries(allHeart);
  const grudges = heartEntries.filter((e) => heartEntryText(e) && (e.tag === "恩" || e.tag === "怨"));
  const recent = (grudges.length ? grudges : heartEntries.filter((e) => heartEntryText(e))).slice(-2);
  const legacy = attrs?.旧账?.lines;
  const latestLegacy = Array.isArray(legacy) && legacy.length ? legacy[legacy.length - 1] : "";
  const lastResolved = [...allHeart].reverse().find((e) => e.tag === "怨" && e.resolved);
  if (lastResolved) parts.push(`有过一笔误会已经说开：${heartEntryText(lastResolved)}${lastResolved.resolveWhy ? `（${lastResolved.resolveWhy}）` : ""}，不再记恨`);
  if (recent.length) {
    parts.push(`心里记着账：${recent.map((e) => `${e.tag}——${heartEntryText(e)}`).join("；")}`);
    if (latestLegacy) parts.push(`最近还记着：${latestLegacy}`);
  } else if (latestLegacy) {
    parts.push(`心里记着旧账：${legacy.slice(-2).join("；")}`);
  }
  return parts.join("，");
}

// BATTLE-2：市井恶行结下的仇（账本 varTree.世界.市井恶行.grudges）与对主角的记恨。
function streetFeudLine(name, attrs, varTree) {
  const foes = [...new Set((varTree?.世界?.市井恶行?.grudges || [])
    .filter((g) => g?.a === name || g?.b === name)
    .map((g) => (g.a === name ? g.b : g.a)))].slice(-3);
  const parts = [];
  if (foes.length) parts.push(`因一桩市井恶行与${foes.join("、")}结了仇`);
  if (attrs?.记恨) parts.push("记恨主角曾助纣为虐害过自己");
  return parts.join("，");
}

// 为每位在场角色输出独立分块 { name, text }。
// clapboardEntries 经 filterEntriesForViewer 按该角色视角过滤——raw_memory 条目的
// 他人心理（rawText）在过滤层已被覆写成 publicText，想泄也泄不出去。
export function buildNpcSoulFrames({ visibleNpcs = [], varTree = {}, time = 0, clapboardEntries = [], entriesBudget = 200, totalBudget = Infinity, district = null, buildings = null, anchorBuilding = null } = {}) {
  // WO-25J 此刻生活：在场者同处玩家所在据点，建筑清单纯由据点查表（显式传参优先便于测试）。
  const venueList = Array.isArray(buildings) ? buildings : (district ? getBuildingsForLocation(district) : []);
  const frames = [];
  let used = 0;
  for (const npc of (Array.isArray(visibleNpcs) ? visibleNpcs : [])) {
    if (!npc?.name) continue;
    const attrs = varTree?.角色?.[npc.name] || {};
    const lines = [];
    const persona = personaLine(npc);
    if (persona) lines.push(persona);
    // WO-25J：有生活切片时顶替笼统营生句（模版 A）；无合适场子回退旧通用句。
    // 锚定铁律（Review 修）：玩家不在建筑内（街头/野外）不给切片——在场者的位置
    // 就是玩家眼前这间房/这片场，另指一栋楼等于同一个人两个位置。
    const slice = anchorBuilding ? resolveLifeSlice({ npc, varTree, time, buildings: venueList, anchorBuilding }) : null;
    const sliceLine = slice ? renderLifeSliceLine(slice, time) : null;
    lines.push(sliceLine || livelihoodLine(npc, time));
    lines.push(warmthLine(npc, attrs));
    // BATTLE-2 市井恶行结仇：再次出场时说书人知道他与谁结过仇、是否记恨主角。
    const feud = streetFeudLine(npc.name, attrs, varTree);
    if (feud) lines.push(feud);
    // WO-25A 外观与伤势：显眼装束取 deriveAppearance（随身装备 live 源），
    // 伤势读 varTree.世界.人物动态[name].hpRatio（离线战力记账，无记录即无恙不展开）。
    const { gear } = deriveAppearance(npc);
    if (gear.length) lines.push(`装束：${gear.slice(0, 2).join("、")}`);
    const hpRatio = varTree?.世界?.人物动态?.[npc.name]?.hpRatio;
    if (Number.isFinite(hpRatio) && hpRatio < 0.95) {
      const word = hpRatio >= 0.7 ? "带着点轻伤" : hpRatio >= 0.4 ? "负伤不轻" : "伤势沉重";
      lines.push(`如今${word}`);
    }
    const visible = filterEntriesForViewer(clapboardEntries, npc.name);
    const section = renderClapboardSection(visible, entriesBudget);
    if (section) lines.push(`其所知所见：${section}`);
    const frame = { name: npc.name, text: `【${npc.name}】${lines.join("；")}` };
    // WO-25B 全屋总预算封顶：整块取舍不截半句——人多的房间按在场序装到预算耗尽。
    if (used + frame.text.length > totalBudget) continue;
    frames.push(frame);
    used += frame.text.length;
  }
  return frames;
}

// 生活常态约束（WO-25J 模版 A 配套短指令）：有人带「此刻生活」切片时追加在切片区末尾——
// 字数短不进前缀缓存区，随动态切片同区出现，无人无切片零注入。
const LIFE_CONSTRAINT = "[生活常态约束] 人物此刻各有营生、吃喝、消遣与心境，不是站在原地专等主角搭话的木桩。描写其出场或回应时，须自然接住其「此刻生活」里的动作、器物、菜酒或情绪余波；除非好感甚笃或有急事，不强行中断手里活计凑上来寒暄，主角开口或凑近时再顺势接茬。";

// 渲染成提示词段落（@在场活人切片 引用值）：一人一块，块间换行。
export function renderNpcSoulFrames(input) {
  const body = buildNpcSoulFrames(input).map((f) => f.text).join("\n");
  if (!body) return body;
  return body.includes("此刻生活：") ? `${body}\n${LIFE_CONSTRAINT}` : body;
}
