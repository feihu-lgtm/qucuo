import { seededRand } from "../../../utils/seededRandom.js";
// 跑马大会·月度周期（唯一算法出处——所有调用方都只用 getPaomaCycleInfo 算届数/相位）。
// 设计稿：docs/_archive/跑马大会_完整升级与代码级设计稿.md 1.1/1.2。
// day 的算法与 mapRun.js 的 getGameDayFromTime 一致（time//24+1），子夜不跨 24 点。
export const PAOMA_CYCLE_DAYS = 30;     // 第 30、60、90… 天是正日
export const PAOMA_PREP_LEAD_DAYS = 7;  // 正日前 7 天（第 23–29 天）是筹备周

export function getPaomaCycleInfo(time = 0) {
  const t = Math.max(0, Number(time) || 0);
  const day = Math.floor(t / 24) + 1;
  const hour = t % 24;
  const dayInMonth = ((day - 1) % PAOMA_CYCLE_DAYS) + 1;
  const monthIndex = Math.floor((day - 1) / PAOMA_CYCLE_DAYS) + 1;
  const daysLeft = PAOMA_CYCLE_DAYS - dayInMonth;      // 0 = 正日
  const phase = daysLeft === 0 ? "active" : daysLeft <= PAOMA_PREP_LEAD_DAYS ? "prep" : "idle";
  return { day, hour, monthIndex, dayInMonth, daysLeft, phase };
}

// 预热/正日背景提示：只作提示词交 AI 自然带进闲谈，绝不直接显示给玩家。
// prep → 筹备周提示；active → 正日提示；其余时候空串（零注入不污染形状）。
export function buildPaomaPreHeatNote(time = 0) {
  const info = getPaomaCycleInfo(time);
  if (info.phase === "prep") {
    return `[世界节气·跑马大会筹备周] 距第 ${info.monthIndex} 届跑马大会还有 ${info.daysLeft} 天。`
      + "各地骑手陆续上路，会场在扎彩旗、备摊位、修赛道——闲谈里可以自然带过一两句筹备的光景，"
      + "不要写成已经开始比赛。";
  }
  if (info.phase === "active") {
    return `[世界节气·跑马大会正日] 第 ${info.monthIndex} 届跑马大会就在今天。`
      + "赛马、射箭、比武依次开台，入夜有夜话，子夜或有变故——闲谈可以带出台上台下的热闹，"
      + "但比赛结果以系统裁决为准，不许你替系统编胜负。";
  }
  return "";
}

// 街谈提示词池（同样只作提示词，不直接显示）——筹备周街面上的碎嘴子。
export const PAOMA_TOWN_RUMORS = [
  "有人说土司府今年把摊位钱抬高了三成，商贩们背地里骂娘。",
  "有人说黑风寨的人在山下踩盘子，盯着大会的彩头。",
  "有人说去年夺魁的骑手放话今年还来，压注的庄家早早支起了摊。",
  "有人说赛道的弯口夜里有人撒碎瓦，马失蹄可不是闹着玩的。",
  "有人说欢喜教的舞姬要在大会上献艺，帐篷营盘都香了几分。",
  "有人说土司小姐梅朵今年要亲自下场试马，不让须眉。",
];

// #752 U8 节期驻场（设计稿 2.1）：phase 落在 phases 里时，名单上的人出现在
// 会场房间、并从原驻地隐去；节期一过回原处。名单只收 main 已有的人，人名逐字对齐。
// 洛桑 phases 按稿子「节期驻场」= prep+active；桑杰朵杰只限正日。
export const PAOMA_FESTIVAL_GUESTS = [
  { name: "说书人陈七", homeDistrict: "天都镇", festivalRoom: "说书套圈坪", phases: ["prep", "active"] },
  { name: "洛桑", homeDistrict: "喇嘛庙", festivalRoom: "达摩义诊棚", phases: ["prep", "active"] },
  { name: "桑杰朵杰", homeDistrict: "鱼定土司", festivalRoom: "高台观礼帐", phases: ["active"] },
];

// 此人此刻是否节期驻场在外：返回会场房间名或 null。time 缺省 null 视为不在（保守不挪人）。
export const PAOMA_FESTIVAL_GUEST_NAMES = new Set(PAOMA_FESTIVAL_GUESTS.map((g) => g.name));

export function festivalGuestRoom(npcName, time) {
  if (time == null) return null;
  const guest = PAOMA_FESTIVAL_GUESTS.find((g) => g.name === npcName);
  if (!guest) return null;
  const { phase } = getPaomaCycleInfo(time);
  return guest.phases.includes(phase) ? guest.festivalRoom : null;
}

// —— 街谈/入驻提示词抽取（设计稿 1.2/2.2）——
// 全部只作 AI 提示词：不生成 NPC、不发实物、绝不直接显示给玩家。
// 抽取按天种子化（同回合/同日稳定），rng 可注入便测试。

// 街谈提示词池抽取：筹备/正日每天一条，进 11 号位动态区交 AI 自然带进闲谈。
// idle 零注入不污染形状。
export function buildPaomaRumorNote(time = 0, rng) {
  const info = getPaomaCycleInfo(time);
  if (info.phase === "idle") return "";
  const roll = rng || seededRand(0, `paomaRumor|${info.day}`);
  const line = PAOMA_TOWN_RUMORS[Math.floor(roll() * PAOMA_TOWN_RUMORS.length)];
  return `[街谈·提示词素材] ${line}（可用可不用，不得照抄成旁白正文）`;
}

// 逐日入驻（daysLeft 7→0）：人潮标签/来客/事件种子。来客只用 main 已有门派与人物名，
// 且不可写成可交互的具名 NPC（驻场名单见 PAOMA_FESTIVAL_GUESTS，不在这里）。
export const PAOMA_INN_ARRIVALS = {
  7: { crowd: "稀稀落落", guests: "玉泉寨的驮队先到了，丹增在槽头验马", seed: "驮队缺喂马的短工，价开得不低" },
  6: { crowd: "渐密", guests: "雪山派的先遣弟子包了两顶帐篷，言语淡淡的", seed: "有人高价求购上好的马蹄铁" },
  5: { crowd: "热闹起来", guests: "天龙教和锦官城的行商前后脚进店，谁也不搭理谁", seed: "楼道里有人压着嗓子谈赛道的盘口" },
  4: { crowd: "满了一半", guests: "元朵朵与铁伯的货摊支在营盘边上，头一天就出了几单", seed: "喇嘛庙要在会上设义诊棚的消息传开了" },
  3: { crowd: "近满", guests: "噶举的白衣刀客与萨迦世家的人隔桌而坐，井水不犯河水", seed: "有人出双倍价钱求一间上房，没求到" },
  2: { crowd: "爆满", guests: "苯门的转山人到了，黑风寨方向也来了几个生面孔", seed: "夜里马厩有动静，早起少了半袋料" },
  1: { crowd: "爆棚", guests: "鱼定村的乡亲连夜上山，才旦在人群里清点彩旗", seed: "压注的摊子排到坪外，盘口翻了又翻" },
  0: { crowd: "爆棚", guests: "正日——李若由歇业赶会，梅朵一早去了马厩，桑杰朵杰午后登台", seed: "全场的眼睛都盯着台上，铜彩声一阵压过一阵" },
};

// 入驻提示词只注入这五间房：客栈四房 + 各派帐篷营盘。
export const PAOMA_ARRIVAL_ROOMS = new Set(["跑马大客栈大堂", "客栈二楼雅间", "客栈暖汤浴阁", "客栈后院大马厩", "各派帐篷营盘"]);

// 客栈/营盘房的入驻背景提示：idle 或不在场房零注入。
export function buildPaomaArrivalNote(time = 0, roomName) {
  const info = getPaomaCycleInfo(time);
  if (info.phase === "idle") return "";
  if (!PAOMA_ARRIVAL_ROOMS.has(roomName)) return "";
  const entry = PAOMA_INN_ARRIVALS[Math.max(0, Math.min(7, info.daysLeft))] || PAOMA_INN_ARRIVALS[0];
  return `[会场入驻·提示词素材] 客房${entry.crowd}。${entry.guests}。风闻：${entry.seed}。`
    + "（只作背景素材可化用，来客不是可交互人物，不得让他们与玩家直接搭话办事）";
}
