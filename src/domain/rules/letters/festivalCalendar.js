// MAIL-5 节令信日历与礼单（设计稿《鸿雁千里与活世界书信系统合稿终版》§七、§11.3）：
// 完整纳入十四项传统/风土节令（含藏历新年、腊八）+ 玩家生辰 + NPC 生辰提醒 + 忌日祭扫。
// 硬护栏：
//   - 好感 ≥ 40 于节前 1 日至当日来信，好感 ≥ 60 附节礼（走确定性节令礼单或 Canon 特色礼）；
//   - 同节同人每年仅寄一次（reasonKey 含年份），全图每日节礼至多 3 件（MAX_FESTIVAL_GIFTS_PER_DAY = 3）；
//   - 藏历新年与新正同日时，对同时满足两节的熟人自动合并成一封；
//   - 死人（生死簿 dead/dying）、敌对/生气、宿敌一律不寄节令信。
// 纯函数、确定性、零 AI。
import { DAYS_PER_YEAR, HOURS_PER_DAY, calendarOf } from "../time/calendar.js";
import { getPaomaCycleInfo } from "../festival/paomaSchedule.js";

export const MAX_FESTIVAL_GIFTS_PER_DAY = 3;
export const FESTIVAL_MIN_FAVOR = 40;
export const FESTIVAL_GIFT_MIN_FAVOR = 60;
export const NPC_BIRTHDAY_LEAD_DAYS = 3;

// 藏历正月初一对应游戏历 dayOfYear：常规年份与新正（dayOfYear = 0）同日合并，
// 调用方也可显式传入 losarOffset（如 0 或 30）适配不同年份或测试分日情形。
export function losarDayOfYear(year = 1, losarOffset = 0) {
  const base = Number.isFinite(losarOffset) ? losarOffset : 0;
  return ((base % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR;
}

const mkGift = (name, quality = "白", count = 1, extra = {}) => ({
  name, quality, count, category: "misc", tags: ["节礼"], ...extra,
});

// 全部 14 项固定/周期节令表（不含动态的玩家生辰 / NPC 生辰 / 忌日）
export const FESTIVALS = Object.freeze([
  {
    id: "new_year", name: "新正", label: "正月初一", dayOfYear: 0, minFavor: 40,
    audience: "all",
    gifts: [mkGift("腊肉", "白"), mkGift("红封", "绿", 1, { money: 10 }), mkGift("门神剪纸", "白")],
    canon: {
      元朵朵: {
        gifts: [mkGift("核桃糕", "绿", 2)], moneyGift: 15,
        seed: "拜年问你新年打算，顺手塞了核桃糕与碎银十五两——夸她聪明次日还会多塞一块糕",
      },
    },
    seed: "岁首拜年，问你今年江湖有何打算",
  },
  {
    id: "losar", name: "藏历新年", label: "藏历正月初一", dayOfYear: null, isLosar: true, minFavor: 40,
    audience: "tibetan",
    gifts: [mkGift("卡赛", "白"), mkGift("青稞酒", "绿"), mkGift("切玛", "绿")],
    canon: {},
    seed: "煨桑祈福，邀你同饮一碗新酿青稞酒",
  },
  {
    id: "lantern", name: "上元", label: "正月十五", dayOfYear: 14, minFavor: 60,
    audience: "all",
    gifts: [mkGift("醪糟汤圆", "白"), mkGift("花灯", "绿")],
    canon: {
      苏唐: { gifts: [mkGift("桂花酒酿", "绿", 1)], seed: "上元夜邀你溪边赏灯，顺手温了一小坛桂花酒酿" },
    },
    itinerary: { kind: "festival", district: "锦官城", note: "上元赏灯节会" },
    seed: "上元灯节，约你锦官城看灯或溪边放灯",
  },
  {
    id: "flower_day", name: "花朝", label: "二月十五", dayOfYear: 44, minFavor: 40,
    audience: "flower_or_close",
    gifts: [mkGift("花笺", "绿"), mkGift("合欢花酿", "蓝")],
    canon: {},
    seed: "花朝春盛，递来一纸雅集请帖与小诗",
  },
  {
    id: "qingming", name: "清明", label: "清明节气", dayOfYear: 60, minFavor: 40,
    audience: "qingming",
    gifts: [mkGift("青团", "白"), mkGift("纸钱一束", "白")],
    canon: {
      陈狐飞: { gifts: [mkGift("蒙顶春茶", "绿", 1)], seed: "托你顺路祭扫旧交，顺带报了打箭炉雨天路况，捎一包蒙顶春茶" },
    },
    seed: "清明时节雨纷纷，托你顺路祭扫故人",
  },
  {
    id: "dragon_boat", name: "端午", label: "五月初五", dayOfYear: 124, minFavor: 40,
    audience: "all",
    gifts: [mkGift("粽子", "白"), mkGift("雄黄酒", "白"), mkGift("艾草香囊", "绿")],
    canon: {
      龙汐月: {
        gifts: [mkGift("五灵避毒香囊", "蓝", 1)],
        seed: "五仙教端午驱毒趣谈，随信捎来五灵避毒香囊",
        lostCrownSeed: "无落款，信角只盖一枚银鳞暗印，随信附五灵避毒香囊",
      },
    },
    seed: "端午安康，捎来粽子雄黄酒与避毒香囊",
  },
  {
    id: "paoma_eve", name: "跑马会前夕", label: "跑马大会前一日", dayOfYear: null, isPaomaEve: true, minFavor: 40,
    audience: "horse",
    gifts: [mkGift("马料", "白"), mkGift("彩头哈达", "绿")],
    canon: {
      梅朵: { gifts: [mkGift("风干牦牛肉", "绿", 2)], seed: "跑马大会明日开场，邀你下场赌夺彩，捎两袋风干牦牛肉垫肚子" },
    },
    itinerary: { kind: "festival", district: "后山平台", note: "跑马大会赛会" },
    seed: "跑马大会明日开锣，约你同去赛场看彩头",
  },
  {
    id: "qixi", name: "七夕", label: "七月初七", dayOfYear: 186, minFavor: 80,
    audience: "beloved",
    gifts: [mkGift("绣帕", "蓝"), mkGift("同心结", "蓝")],
    canon: {},
    seed: "七夕佳期，只给最亲近之人的私信与定情小物",
  },
  {
    id: "zhongyuan", name: "中元", label: "七月十五", dayOfYear: 194, minFavor: 40,
    audience: "zhongyuan",
    gifts: [mkGift("酥油灯", "绿"), mkGift("超度经卷抄本", "绿")],
    canon: {},
    seed: "中元河灯夜，托你顺手放一盏河灯超度亡灵",
  },
  {
    id: "mid_autumn", name: "中秋", label: "八月十五", dayOfYear: 224, minFavor: 40,
    audience: "all",
    gifts: [mkGift("月饼", "白"), mkGift("桂花酒", "绿")],
    canon: {
      呼延雪: { gifts: [mkGift("山下松子糖", "绿", 1)], seed: "嘴硬说顺路买的山下松子糖，绝不是特意留给你的" },
    },
    seed: "中秋月圆，寄来月饼与桂花酒问候近况",
  },
  {
    id: "double_ninth", name: "重阳", label: "九月初九", dayOfYear: 248, minFavor: 40,
    audience: "elder_or_drink",
    gifts: [mkGift("菊花酒", "绿"), mkGift("茱萸", "白")],
    canon: {
      余味: { gifts: [mkGift("西蜀烧刀子", "蓝", 1)], seed: "重阳饮西蜀烧刀子，顺手在信尾漏了一道私房菜线索" },
    },
    seed: "重阳登高感怀旧艺，邀你共饮菊花酒",
  },
  {
    id: "winter_solstice", name: "冬至", label: "冬至节气", dayOfYear: 315, minFavor: 60,
    audience: "all",
    gifts: [mkGift("羊肉汤料", "白"), mkGift("饺子", "白")],
    canon: {
      白栖雪: {
        gifts: [mkGift("雪线寒露", "蓝", 1)],
        seed: "提醒你冬至添衣、雪山近来封路，托商队捎来一瓶雪线寒露",
        beastFormGifts: [mkGift("雪豹绒毛与野果", "绿", 1)],
        beastFormSeed: "商队捎来一包雪豹绒毛与几颗耐寒野果，没有落款",
      },
    },
    seed: "冬至大如年，嘱你添衣防寒、备好热汤",
  },
  {
    id: "laba", name: "腊八", label: "腊月初八", dayOfYear: 337, minFavor: 60,
    audience: "laba",
    gifts: [mkGift("腊八粥", "白"), mkGift("腊八蒜", "白")],
    canon: {
      福贵: { gifts: [mkGift("百味腊八粥", "绿", 1)], seed: "灶上给你留了一锅热腾腾的百味腊八粥，问你年关回不回小屋" },
    },
    seed: "腊八熬粥，留了一碗热粥问你年关归期",
  },
  {
    id: "new_year_eve", name: "除夕", label: "腊月三十", dayOfYear: 359, minFavor: 40,
    audience: "close_or_companion",
    gifts: [],
    canon: {},
    itinerary: { kind: "festival", district: "鱼定村", inner: "溪边小屋", note: "除夕小屋守岁年夜饭" },
    seed: "除夕夜备好年夜饭，问你今晚回不回溪边小屋守岁",
  },
]);

// 已知角色名录里带固定生辰的熟人（dayOfYear），供行程页提前 3 日提醒
export const NPC_BIRTHDAYS = Object.freeze({
  苏唐: 38,
  元朵朵: 95,
  呼延雪: 142,
  陈狐飞: 175,
  龙汐月: 208,
  梅朵: 236,
  余味: 268,
  福贵: 302,
  白栖雪: 325,
  笑敖: 118,
  燕绾烟: 282,
});

const TIBETAN_RE = /喇嘛|打箭炉|马帮|康巴|草甸|藏|雪山|土司|巴桑|梅朵|卓玛|才旦|格桑|扎西/;
const FLOWER_RE = /百花|欢喜|花|笑敖|燕绾烟|龙汐月/;
const HORSE_RE = /马帮|草甸|骑|梅朵|巴桑|笑敖|驯马/;
const ELDER_DRINK_RE = /师|长老|酒|厨|余味|福贵|老孙|陈狐飞|掌柜/;
const LABA_RE = /饭馆|酒楼|灶|厨|寺|庙|喇嘛|福贵|苏唐|余味|老孙/;
const QINGMING_RE = /官道|商队|镖|陈狐飞|捕|驿|守/;
const ZHONGYUAN_RE = /喇嘛|僧|庙|道|佛|渡/;
const ADULT_ROMANCE_WHITELIST = new Set(["笑敖", "龙汐月", "梅朵", "白栖雪", "苏唐", "燕绾烟", "呼延雪", "陈狐飞", "夏明珠"]);

function isDead(varTree, name) {
  const st = varTree?.世界?.生死?.[name]?.status;
  return st === "dead" || st === "dying";
}

function isNemesis(varTree, name) {
  const book = varTree?.世界?.宿敌谱 || {};
  for (const faction of Object.values(book)) {
    const entries = faction?.entries || {};
    for (const e of Object.values(entries)) {
      if (e?.status === "active" && (e.name === name || e.npcName === name)) return true;
    }
  }
  return false;
}

function isEligibleSender(varTree, name, attrs) {
  if (!name || isDead(varTree, name) || isNemesis(varTree, name)) return false;
  if (attrs?.生气状态 || attrs?.敌对 || (Number(attrs?.好感度) || 0) < 0) return false;
  return true;
}

function daysUntilCircular(fromDayOfYear, targetDayOfYear) {
  return (targetDayOfYear - fromDayOfYear + DAYS_PER_YEAR) % DAYS_PER_YEAR;
}

// 判断某节令是否在当前日的触发窗口内（节前 1 日至当日）
export function activeFestivalsOn(time, { losarOffset = 0 } = {}) {
  const cal = calendarOf(time);
  const paoma = getPaomaCycleInfo(time);
  const active = [];
  for (const fest of FESTIVALS) {
    if (fest.isPaomaEve) {
      if (paoma.daysLeft === 1) active.push({ ...fest, targetDayOfYear: (cal.dayOfYear + 1) % DAYS_PER_YEAR, leadDays: 1 });
      continue;
    }
    const target = fest.isLosar ? losarDayOfYear(cal.year, losarOffset) : fest.dayOfYear;
    const diff = daysUntilCircular(cal.dayOfYear, target);
    if (diff === 0 || diff === 1) active.push({ ...fest, targetDayOfYear: target, leadDays: diff });
  }
  return active;
}

function matchesAudience(fest, name, attrs, state) {
  const aff = Number(attrs?.好感度) || 0;
  if (aff < (fest.minFavor ?? FESTIVAL_MIN_FAVOR)) return false;
  const tag = `${name}${attrs?.身份 || ""}${attrs?.据点 || ""}${attrs?.门派 || ""}`;
  switch (fest.audience) {
    case "all": return true;
    case "tibetan": return TIBETAN_RE.test(tag);
    case "flower_or_close": return FLOWER_RE.test(tag) || aff >= 60;
    case "qingming": return QINGMING_RE.test(tag) || Object.keys(state?.varTree?.世界?.生死 || {}).length > 0;
    case "horse": return HORSE_RE.test(tag);
    case "beloved": return aff >= 80 && ADULT_ROMANCE_WHITELIST.has(name);
    case "zhongyuan": return ZHONGYUAN_RE.test(tag) || Object.keys(state?.varTree?.世界?.生死 || {}).length > 0;
    case "elder_or_drink": return ELDER_DRINK_RE.test(tag);
    case "laba": return LABA_RE.test(tag) || aff >= 60;
    case "close_or_companion": {
      const comps = state?.companionState || {};
      const isComp = Object.values(comps).some((c) => c?.unlocked && (c?.label === name || c?.data?.name === name));
      return isComp || aff >= 70;
    }
    default: return true;
  }
}

function pickFestivalGift(fest, name, attrs, state, year) {
  const aff = Number(attrs?.好感度) || 0;
  if (aff < FESTIVAL_GIFT_MIN_FAVOR) return { gifts: [], moneyGift: 0 };
  const canon = fest.canon?.[name];
  if (canon) {
    if (name === "白栖雪" && canon.beastFormGifts && state?.companionState?.snowLeopard && !state.companionState.snowLeopard.humanForm) {
      return { gifts: canon.beastFormGifts.map((g) => ({ ...g })), moneyGift: 0 };
    }
    return { gifts: (canon.gifts || []).map((g) => ({ ...g })), moneyGift: canon.moneyGift || 0 };
  }
  if (!fest.gifts?.length) return { gifts: [], moneyGift: 0 };
  const idx = (year + name.charCodeAt(0)) % fest.gifts.length;
  const g = { ...fest.gifts[idx] };
  return { gifts: [g], moneyGift: g.money || 0 };
}

function buildSituationSeed(fest, name, state) {
  const canon = fest.canon?.[name];
  const flags = state?.flags || [];
  if (name === "龙汐月" && fest.id === "dragon_boat" && (flags.includes("wuxian_chiwu_crowned") || flags.includes("wuxian_crown_lost"))) {
    return canon.lostCrownSeed;
  }
  if (name === "白栖雪" && fest.id === "winter_solstice" && state?.companionState?.snowLeopard && !state.companionState.snowLeopard.humanForm) {
    return canon.beastFormSeed;
  }
  if (name === "呼延雪" && fest.id === "mid_autumn") {
    const yuweiActive = Object.values(state?.companionState || {}).some((c) => c?.unlocked && c?.active && (c?.label === "余味" || c?.data?.name === "余味"));
    return yuweiActive ? `${canon.seed}（余味在旁听见直乐，打趣雪山大侠也懂挑糖）` : canon.seed;
  }
  return canon?.seed || fest.seed;
}

// 统计当日已发出的节令礼数（在途 + 已入箱），执行「全图每日节礼至多 3 件」铁律
export function festivalGiftsUsedOn(varTree, day) {
  const world = varTree?.世界 || {};
  const list = [...(world.来信待发 || []), ...(world.来信箱 || [])]
    .filter((l) => l?.reason === "festival" && Math.floor((Number(l?.sentAt ?? l?.turn) || 0) / HOURS_PER_DAY) === day);
  return list.reduce((sum, l) => sum + (l?.giftItem || l?.gifts?.length ? 1 : 0), 0);
}

// 扫描节令信候选（供 reasons.js collectLetterReasons 消费）：
// 涵盖 14 项节令 + 玩家生辰 + 忌日；同日新正与藏历新年合并为一封；每日节礼总数 ≤ 3 件。
export function scanFestivalReasons(state, opts = {}) {
  const varTree = state?.varTree || {};
  const time = Number(state?.time) || 0;
  const cal = calendarOf(time);
  const known = Array.isArray(varTree?.世界?.已认识人物) ? varTree.世界.已认识人物 : [];
  const roles = varTree?.角色 || {};
  const memory = varTree?.世界?.信件记忆 || {};
  const activeFests = activeFestivalsOn(time, opts);

  const rawByNpc = new Map();
  const pushForNpc = (npcName, entry) => {
    const list = rawByNpc.get(npcName) || [];
    list.push(entry);
    rawByNpc.set(npcName, list);
  };

  // 1. 14 项节令
  for (const fest of activeFests) {
    for (const name of known) {
      const attrs = roles[name] || {};
      if (!isEligibleSender(varTree, name, attrs)) continue;
      if (!matchesAudience(fest, name, attrs, state)) continue;
      const key = `festival:${fest.id}:${name}:y${cal.year}`;
      if (memory[key] != null) continue;
      const { gifts, moneyGift } = pickFestivalGift(fest, name, attrs, state, cal.year);
      const seed = buildSituationSeed(fest, name, state);
      const itinerary = fest.itinerary
        ? { ...fest.itinerary, startAt: time + (fest.leadDays === 1 ? HOURS_PER_DAY : 6), endAt: time + HOURS_PER_DAY * 2 }
        : null;
      pushForNpc(name, {
        festId: fest.id, festName: fest.name, reasonKey: key, seed, gifts, moneyGift, itinerary,
        aff: Number(attrs?.好感度) || 0,
      });
    }
  }

  // 2. 玩家生辰（越熟寄得越早：好感 ≥ 80 提前 2 日，≥ 60 提前 1 日至当日）
  const playerBday = state?.char?.birthdayDayOfYear ?? varTree?.世界?.主角生辰;
  if (Number.isInteger(playerBday) && playerBday >= 0 && playerBday < DAYS_PER_YEAR) {
    const diff = daysUntilCircular(cal.dayOfYear, playerBday);
    if (diff <= 2) {
      const bdayGifts = [mkGift("长寿面", "绿"), mkGift("自酿酒", "绿"), mkGift("手作小物", "绿")];
      for (const name of known) {
        const attrs = roles[name] || {};
        if (!isEligibleSender(varTree, name, attrs)) continue;
        const aff = Number(attrs?.好感度) || 0;
        if (aff < FESTIVAL_GIFT_MIN_FAVOR) continue;
        if (diff === 2 && aff < 80) continue;
        const key = `festival:player_birthday:${name}:y${cal.year}`;
        if (memory[key] != null) continue;
        const gift = { ...bdayGifts[(cal.year + name.charCodeAt(0)) % bdayGifts.length] };
        pushForNpc(name, {
          festId: "player_birthday", festName: "生辰", reasonKey: key,
          seed: `记着你的生辰，提前备了一件「${gift.name}」贺寿`,
          gifts: [gift], moneyGift: 0, itinerary: null, aff,
        });
      }
    }
  }

  // 3. 忌日（生死簿亡故周年，亡者亲属来信无礼，附吊唁/祭扫行程）
  const deathBook = varTree?.世界?.生死 || {};
  for (const [deceased, rec] of Object.entries(deathBook)) {
    if (!rec || (rec.status !== "dead" && rec.status !== "dying")) continue;
    const deathDay = Math.floor((Number(rec.turn) || 0) / HOURS_PER_DAY);
    if (cal.day <= deathDay) continue;
    const annivDiff = daysUntilCircular(cal.dayOfYear, deathDay % DAYS_PER_YEAR);
    if (annivDiff !== 0 && annivDiff !== 1) continue;
    const kin = known.find((n) => n !== deceased && isEligibleSender(varTree, n, roles[n] || {}) && (Number(roles[n]?.好感度) || 0) >= FESTIVAL_MIN_FAVOR);
    if (!kin) continue;
    const key = `festival:memorial:${deceased}:${kin}:y${cal.year}`;
    if (memory[key] != null) continue;
    pushForNpc(kin, {
      festId: "memorial_day", festName: `${deceased}忌日`, reasonKey: key,
      seed: `又至${deceased}忌日，邀你同往${rec.place || "旧地"}祭扫一炷香`,
      gifts: [], moneyGift: 0,
      itinerary: { kind: "funeral", district: rec.place || "鱼定村", note: `${deceased}忌日祭扫`, startAt: time + 6, endAt: time + HOURS_PER_DAY * 2 },
      aff: Number(roles[kin]?.好感度) || 0,
    });
  }

  // 合并同日同人（重点：藏历新年与新正同日合并成一封），并按好感排序截断全图每日节礼 ≤ 3 件
  let giftBudget = Math.max(0, MAX_FESTIVAL_GIFTS_PER_DAY - festivalGiftsUsedOn(varTree, cal.day));
  const sortedEntries = [...rawByNpc.entries()].sort((a, b) => (b[1][0]?.aff || 0) - (a[1][0]?.aff || 0) || a[0].localeCompare(b[0], "zh-Hans-CN"));
  const out = [];
  for (const [npcName, items] of sortedEntries) {
    const mergedNames = [...new Set(items.map((x) => x.festName))];
    const isMergedNewYearLosar = items.some((x) => x.festId === "new_year") && items.some((x) => x.festId === "losar");
    const reasonKey = isMergedNewYearLosar ? `festival:new_year_losar:${npcName}:y${cal.year}` : items[0].reasonKey;
    if (memory[reasonKey] != null) continue;
    const rawGifts = items.flatMap((x) => x.gifts || []);
    const moneyGift = items.reduce((s, x) => s + (x.moneyGift || 0), 0);
    let gifts = [];
    if (rawGifts.length && giftBudget > 0) {
      gifts = [rawGifts[0]];
      giftBudget -= 1;
    }
    const summary = isMergedNewYearLosar
      ? `新正适逢藏历新年：${items.map((x) => x.seed).join("；")}`
      : `${mergedNames.join("、")}：${items.map((x) => x.seed).join("；")}`;
    const itinerary = items.find((x) => x.itinerary)?.itinerary || null;
    out.push({
      npcName,
      reason: "festival",
      reasonKey,
      facts: {
        festivalIds: items.map((x) => x.festId),
        festivalName: mergedNames.join("·"),
        mergedLosar: isMergedNewYearLosar,
        situationSeed: items[0].seed,
        summary,
      },
      ...(gifts.length ? { gifts, giftItem: gifts[0] } : {}),
      ...(moneyGift > 0 ? { moneyGift } : {}),
      ...(itinerary ? { itinerary } : {}),
    });
  }
  return out;
}

// NPC 生辰提前 3 日提醒（供 itineraryView.js 在行程页签展示，不占来信名额）
export function upcomingNpcBirthdays(state) {
  const varTree = state?.varTree || {};
  const time = Number(state?.time) || 0;
  const cal = calendarOf(time);
  const known = Array.isArray(varTree?.世界?.已认识人物) ? varTree.世界.已认识人物 : [];
  const roles = varTree?.角色 || {};
  const out = [];
  for (const name of known) {
    if (isDead(varTree, name)) continue;
    const bday = roles[name]?.生辰 ?? NPC_BIRTHDAYS[name];
    if (!Number.isInteger(bday)) continue;
    const diff = daysUntilCircular(cal.dayOfYear, bday);
    if (diff > 0 && diff <= NPC_BIRTHDAY_LEAD_DAYS) {
      out.push({
        id: `npc_birthday:${name}:y${cal.year}`,
        npcName: name,
        daysLeft: diff,
        startAt: (cal.day + diff) * HOURS_PER_DAY,
        note: `${name}生辰还有 ${diff} 日，可备礼相贺`,
      });
    }
  }
  return out;
}
