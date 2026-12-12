// A2 武学取艺（设计稿第二章）：武学 → 十八功取艺路数与出招熟练度 P。
// 映射以武学一级登记（martialMappingTable.js），招式继承所属武学；厨艺功法 ART-01~60 直读条目自带 links。
// 未登记按类型兜底：外功（招式）→ 拳法、内功 → 内功、轻功 → 轻功。纯数据与纯函数。
import { MARTIAL_MAPPING_TABLE } from "./martialMappingTable.js";
import { CULINARY_MANUAL_BY_ID } from "../../../content/teachableSkill/culinaryArts.js";
import zhongyuanManuals from "../../../content/teachableSkill/culinaryArtsZhongyuan.js";

export const GONG18 = Object.freeze([
  "内功", "眼功", "耳功", "硬功", "软功", "轻功",
  "拳法", "掌法", "指爪", "腿法", "剑法", "刀法", "枪法", "棍法", "斧法", "奇门", "暗器投掷", "毒术药理",
]);
export const TWELVE_ARTS = Object.freeze(GONG18.slice(6));
const BASIC = new Set(GONG18.slice(0, 6));

// 名称关键词 → 十二路（初填脚本与运行时兜底共用）
export const NAME_RULES = Object.freeze([
  [/剑/, "剑法"], [/刀|斩/, "刀法"], [/枪|矛|戟/, "枪法"], [/棍|杖|棒/, "棍法"], [/斧|钺|劈骨/, "斧法"],
  [/拳|捶/, "拳法"], [/掌/, "掌法"], [/指|爪|擒|拿|缚|拂穴|点穴|手/, "指爪"], [/腿|脚|踢|蹬/, "腿法"],
  [/镖|针|箭|射|弹|石子|飞蝗|袖箭|投/, "暗器投掷"], [/毒|药|蛊|百草/, "毒术药理"],
  [/鞭|索|绳|锤|环|扇|琴|笛|钩|轮|伞|笔/, "奇门"],
]);

function manualOf(id) {
  return CULINARY_MANUAL_BY_ID[id] || zhongyuanManuals.culinaryManual?.[id] || null;
}

// 武学 → { arts, mode, registered }：arts 为十八功键（至多两路），mode 为 "peak" 时取十二路最大值
export function artsOfSkill(skill) {
  const id = typeof skill === "string" ? skill : skill?.id;
  const hit = id ? MARTIAL_MAPPING_TABLE[id] : null;
  if (hit) return { arts: [...hit.arts], mode: hit.mode || null, registered: true };
  const manual = id ? manualOf(id) : null;
  if (manual) {
    const ext = (manual.links?.ext || []).filter((k) => TWELVE_ARTS.includes(k));
    const basic = (manual.links?.basic || []).filter((k) => BASIC.has(k));
    const arts = (ext.length ? ext : basic).slice(0, 2);
    if (arts.length) return { arts, mode: null, registered: true };
  }
  const type = typeof skill === "object" ? skill?.type : null;
  // 未登记（AI 涌现武学等）：外功先按名称关键词猜路数，猜不出再按类型兜底
  const name = typeof skill === "object" ? String(skill?.name || "") : "";
  if (type !== "内功" && type !== "轻功") {
    const guess = NAME_RULES.filter(([re]) => re.test(name)).map(([, k]) => k).slice(0, 2);
    if (guess.length) return { arts: guess, mode: null, registered: false };
  }
  const fallback = type === "内功" ? "内功" : type === "轻功" ? "轻功" : "拳法";
  return { arts: [fallback], mode: null, registered: false };
}

const valOf = (md, key) => {
  const v = BASIC.has(key) ? md?.dims?.[key] : md?.arts?.[key];
  return Number.isFinite(Number(v)) ? Number(v) : 0;
};

// 出招熟练度 P：1 路取自身；≥2 路取前两名 0.7/0.3；peak 取十二路最大值
export function proficiencyOf(md, skill) {
  const { arts, mode } = artsOfSkill(skill);
  if (mode === "peak") return Math.max(0, ...TWELVE_ARTS.map((k) => valOf(md, k)));
  const vals = arts.map((k) => valOf(md, k)).sort((a, b) => b - a);
  if (vals.length <= 1) return vals[0] ?? 0;
  return Math.round(0.7 * vals[0] + 0.3 * vals[1]);
}

// 招式继承所属武学：派生招式带 sourceSkill（武学名），天烹录招式带自身 id；白色基础招按招名兜底
const BY_NAME = new Map(Object.entries(MARTIAL_MAPPING_TABLE).map(([id, e]) => [e.name, id]));
export function skillOfMove(move) {
  if (!move || typeof move !== "object") return null;
  if (move.id && MARTIAL_MAPPING_TABLE[move.id]) return { id: move.id, name: move.name };
  const name = move.sourceSkill || null;
  if (name && BY_NAME.has(name)) return { id: BY_NAME.get(name), name };
  if (name) return { id: null, name, type: move.skillType };
  return { id: null, name: String(move.name || ""), type: move.skillType };
}
export function proficiencyOfMove(md, move) {
  return proficiencyOf(md, skillOfMove(move) || {});
}
// 招式对口的十二路（战斗收尾练功按它统计「最常用外功」）；纯内功/轻功类招式不计
export function artOfMove(move) {
  const { arts, mode } = artsOfSkill(skillOfMove(move) || {});
  if (mode === "peak") return null;
  return arts.find((k) => TWELVE_ARTS.includes(k)) || null;
}
