// 饰品必须有字段：佩上它总得长点什么，不然佩它何意。
// 图鉴里的饰品都写好了 sixDim/effect；这里兜的是图鉴外的——开局的赌石邀帖、任务奖励里内联的信物、
// 说书人现写进场景的随身物与地上物。没有任何字段的饰品，按名字里的字眼挑一维、按品阶给点数，
// 确定性（同名同档永远同一结果），只补缺不覆盖已有字段。
// 点数按饰品自己的六档（被服薜荔、芰荷为衣、纫兰为佩、吴戈犀甲、长铗陆离、高冠切云）走，
// 取自图鉴饰品各档的实际均值（只带六维、不带特效的那部分）：第一二档 1 点，往上每档加 1，第六档 5 点。
import { tierOfQuality } from "./tierNames.js";

export const ACCESSORY_POINTS_BY_TIER = Object.freeze([1, 1, 2, 3, 4, 5]);

// 个别有来历的物件钦定一维：赌石邀帖是温掌柜请你去料场看开石的帖子，揣着它，赌石场里运道顺些。
const NAMED = Object.freeze({
  赌石邀帖: { 气运: 1 },
});

// 名字里的字眼 → 一维。按顺序取第一个命中的。
const KEYWORD_STATS = [
  [/赌|骰|签|福|运|符|护身|长命|平安|佛|经|念珠|佛珠|转经|嘎乌/, "气运"],
  [/玉|翠|璧|镜|书|卷|册|笔|墨|砚/, "悟性"],
  [/簪|钗|钿|耳坠|铃铛|香囊|胭脂|花|绣|帕|珠/, "魅力"],
  [/骨|牙|爪|角|鳞|筋|兽/, "根骨"],
  [/铃|羽|靴|腰带|绳|索|穗/, "身法"],
  [/帖|信|印|牌|令|路引|文书|契|凭|钥|算|筹/, "智谋"],
  [/石|铁|铜|土|木|藤|皮/, "体魄"],
];
const SIX = ["根骨", "悟性", "体魄", "魅力", "智谋", "身法", "气运"];

function hashOf(text) {
  let h = 0;
  for (const ch of String(text || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}

const nonEmpty = (v) => Boolean(v && typeof v === "object" && Object.keys(v).length);

/** 饰品是否已有能生效的字段（六维或特效） */
export function hasAccessoryFields(item) {
  return nonEmpty(item?.sixDim) || nonEmpty(item?.effect);
}

/** 按名字与品阶给一份兜底六维（确定性） */
export function fallbackAccessorySixDim(name, quality) {
  if (NAMED[name]) return { ...NAMED[name] };
  const points = ACCESSORY_POINTS_BY_TIER[tierOfQuality(quality)] ?? 1;
  const hit = KEYWORD_STATS.find(([re]) => re.test(String(name || "")));
  const stat = hit ? hit[1] : SIX[hashOf(name) % SIX.length];
  return { [stat]: points };
}

/** 饰品缺字段时补上兜底六维；其他物类、已有字段的饰品原样返回 */
export function ensureAccessoryFields(item) {
  if (!item || typeof item !== "object" || item.category !== "accessory") return item;
  if (hasAccessoryFields(item)) return item;
  return { ...item, sixDim: fallbackAccessorySixDim(item.name, item.quality) };
}
