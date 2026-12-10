// 起灶统一 W3-4（QZ-7.4）野炊的江湖文案：起灶、生火出菜、闻香来客、收灶四个时刻。
// 铁律：代码只出短的事实行与说书人提示词，不预制段落正文；场面由说书人照事实现写。
// 事实行一句一事，写人、写地、写锅、写菜，不用「系统」「落账」「判定」一类账房腔，也不用 ✦ 记号。
import { calendarOf } from "../time/calendar.js";
import { loadCopy } from "../../../copy/loadCopy.js";

const SHICHEN = "子丑寅卯辰巳午未申酉戌亥";

/** 时辰格口径与灶台顶条一致：一格半个时辰，偶数格为初、奇数格为正 */
export function campClockLabel(time) {
  const hour = ((Math.floor(Number(time) || 0) % 24) + 24) % 24;
  return `${SHICHEN[Math.floor(hour / 2)]}${hour % 2 === 0 ? "初" : "正"}`;
}

/** 野炊地点：据点加内层房名，缺了就叫荒野 */
export function campPlaceLabel(district, innerRoom) {
  return [district, innerRoom].filter(Boolean).join("·") || "荒野";
}

const list = (names) => names.filter(Boolean).join("、");

// ── 事实行（主日志 sys 行，前缀两格与驻灶线同口径）──────────────────────────────

export function campLightLine({ place, potName }) {
  return `  野炊起灶：在${place}背风处拢了一堆柴，火苗舔上${potName}的锅底，篝火边眼下只你一个。`;
}

export function campCookLine({ potName, dishName, portions = 1, bonus = 0, packed = [] }) {
  const head = `  ${potName}上的「${dishName}」出锅，${portions} 份收进菜库`;
  const knack = bonus > 0 ? `；野地里掌火手熟，这道多得 ${bonus} 分` : "";
  const spill = packed.length ? `；菜库放不下，${list(packed)}先包好塞进行囊` : "";
  return `${head}${knack}${spill}。`;
}

export function campCookOutLine({ potName, dishName, use }) {
  const where = use === "pack" ? "包好塞进行囊" : use === "gift" ? "端给了人" : "当场吃了";
  return `  ${potName}上的「${dishName}」出锅，${where}。`;
}

export function campGuestLine({ guest }) {
  return `  闻香来客：${guest}顺着锅香寻到火边，挨着篝火坐下了。`;
}

export function campExtinguishLine({ potName, packed = [], guests = [] }) {
  const parts = [`  收灶：篝火拿土掩灭，${potName}擦净收回行囊`];
  if (packed.length) parts.push(`菜库里剩的${list(packed)}按份包好带走`);
  if (guests.length) parts.push(`${list(guests)}起身作别`);
  return `${parts.join("，")}。`;
}

export function campAwayLine({ place, packed = [] }) {
  const tail = packed.length ? `，菜库里的${list(packed)}包好随身带着` : "";
  return `  人离了${place}，那堆篝火没人照看，自己熄了${tail}。`;
}

// ── 拒绝提示（灰按钮的原因与 err 行同一句，写成江湖口吻的大白话）────────────────
export const CAMP_REFUSE = Object.freeze({
  noPot: "行囊里没有能架上篝火的锅",
  notWild: "这里不是生野火的地方，有灶就去借灶",
  inDungeon: "身陷局中，腾不出手生火",
  atStove: "灶前已经有一摊火了",
  serviceOpen: "铺子那头还挂着幌子，先回去收了牌再出来野炊",
  notCamping: "眼下没在野炊",
  away: "人已经离了篝火",
  guestFull: "篝火边只坐得下一位来客",
  guestDup: "这位已经在火边坐着了",
  noGuest: "没看清来的是谁",
  noService: "野炊不挂牌，篝火边只招呼闻香来的过路人",
});

export const campPotRefuse = (name) => `${name || "这口锅"}架不上篝火`;
export const campPotMissing = (name) => `行囊里没有${name || "这口锅"}`;

// ── 说书人提示词（系统提示词住 src/copy/campCooking.sys.txt，这里只拼事实）───────

const PHASE_FOCUS = Object.freeze({
  light: { title: "野炊起灶", focus: "写拾柴、引火、架锅的这一刻，火刚起来，锅还没热透。" },
  cook: { title: "篝火出菜", focus: "写这道菜在篝火上成形、出锅的这一刻，落笔在火候和气味上。" },
  guest: { title: "闻香来客", focus: "写过路人循着锅香走到火边、落座的这一刻。" },
  extinguish: { title: "熄火收灶", focus: "写掩火、收锅、包菜的这一刻，火光暗下去为止。" },
});

export const CAMP_PROMPT_PHASES = Object.freeze(Object.keys(PHASE_FOCUS));

let systemPromptCache = null;
const campSystemPrompt = () => (systemPromptCache ??= loadCopy("campCooking.sys.txt"));

/**
 * 野炊叙事提示词：phase 为 light / cook / guest / extinguish。
 * 事实只收确定性结算已经发生的东西；没给的字段不写进事实，免得说书人照空槽编。
 */
export function buildCampNarrationPrompt({
  phase = "light", time = 0, district = null, innerRoom = null, potName = null,
  dish = null, guest = null, guests = [], packed = [], playerName = "你",
} = {}) {
  const spec = PHASE_FOCUS[phase] || PHASE_FOCUS.light;
  const cal = calendarOf(time);
  const place = campPlaceLabel(district, innerRoom);
  const seated = [...new Set([guest, ...guests].filter(Boolean))];
  const facts = [
    `地点：${place}，野外篝火`,
    `时令：${cal.season}季${cal.termName}，${campClockLabel(time)}`,
    potName ? `锅具：${potName}` : null,
    dish?.name ? `这道菜：「${dish.name}」，用料${list(dish.materials || []) || "随手拣的"}，${[dish.techniqueId, dish.flavorId].filter(Boolean).join("、") || "家常火候"}，${dish.portions || 1} 份` : null,
    seated.length ? `火边来客：${list(seated)}` : "火边来客：无",
    packed.length ? `包好带走的菜：${list(packed)}` : null,
    `主角：${playerName}`,
  ].filter(Boolean).join("\n");
  return {
    kind: `camp.${PHASE_FOCUS[phase] ? phase : "light"}`,
    title: `${spec.title} · ${place}`,
    systemPrompt: campSystemPrompt(),
    userPrompt: `${spec.focus}\n照下面的事实写：\n${facts}`,
    facts,
  };
}
