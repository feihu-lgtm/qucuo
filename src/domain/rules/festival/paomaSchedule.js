// 跑马大会·月度周期（唯一算法出处——所有调用方都只用 getPaomaCycleInfo 算届数/相位）。
// 设计稿：docs/跑马大会_完整升级与代码级设计稿.md 1.1/1.2。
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
