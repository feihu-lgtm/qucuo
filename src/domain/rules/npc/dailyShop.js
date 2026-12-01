// ── 日更杂货摊（设计：机关叮叮车铁伯推摊，垃圾为主偶有宝贝，节气大促）──
// 货架=当日生成的条目落进 NPC carriedItems（带 dailyShop=dayKey 记位），
// 复用随身交易的货架/买入/偷窃/出场固化全链路，不另起交易系统。
// 纯函数无 IO：刷新产出 changes{room,npcState} 由调用方落账。
import { seededRand } from "../../../utils/seededRandom.js";
import { CATALOG_INDEX, catalogBuyPrice, makeNamedItem } from "../../data/items/catalog.js";

// 目前只元朵朵一摊；日后加摊主往这里登记即可。
const DAILY_SHOP_NPCS = new Set(["元朵朵"]);

// WO-27D 游走小贩（油嘴小贩/赶路小行商）纳入同一日更管线——货郎担分明屉+暗格两层。
export const isPeddlerNpc = (npc) => !!(npc && (npc.name === "油嘴小贩" || npc.role === "赶路小行商"));
export const isDailyShopNpc = (npc) => !!(npc && (DAILY_SHOP_NPCS.has(npc.name) || isPeddlerNpc(npc)));

// ── 小贩货郎担「明屉 + 暗格」（设计稿 §6.1，表里同物同效、零平行系统）──
// 三大黑市通行信物名单（isPeddlerSecretOpen 与暗格刷信物共用一份口径）。
export const BLACK_MARKET_TOKENS = ["渡鸦黑羽", "缺角半文钱", "破碗莲花签"];
export function hasAnyBlackMarketToken(inv) {
  return (inv || []).some((entry) => {
    const n = typeof entry === "string" ? entry : entry?.name;
    return n && BLACK_MARKET_TOKENS.some((t) => n === t || n.includes(t));
  });
}

/** 暗格开启判定：熟客旗 / 破碗藏金完成 / 身怀任一黑市信物，三有一即开。 */
export function isPeddlerSecretOpen(state) {
  if ((state?.flags || []).includes("peddler_trusted")) return true;
  if (state?.questProgress?.blackmarket_1_powancangjin?.status === "completed") return true;
  return hasAnyBlackMarketToken(state?.inv);
}

// 明屉平价现货池：青稞饼/松子糖/桂花糖/金疮药/铜钱压襟/薄荷醒神叶（设计稿 §6.1.2 点名六样）。
const PEDDLER_SURFACE_POOL = [
  { name: "青稞饼", desc: "牦牛粪火烤的青稞面饼，揣怀里三天还软和。", price: 2, consumable: { hpRestore: 0.06 } },
  { name: "松子糖", desc: "岷江松子熬的麦芽糖，黏牙但香。", price: 3, consumable: { hpRestore: 0.04 } },
  { name: "桂花糖", desc: "锦官桂花井糖，小贩说是府里流出来的手艺。", price: 4, consumable: { hpRestore: 0.04 } },
  { name: "金疮药", desc: "刀伤剑伤一抹就收口，行路人常备。", price: 8, consumable: { hpRestore: 0.15 } },
  { name: "铜钱压襟", desc: "五枚乾隆通宝串的压襟，压袍角也压邪。", price: 6 },
  { name: "薄荷醒神叶", desc: "嚼一片脑门清凉，赶夜路不犯困。", price: 3, consumable: { hpRestore: 0.03 } },
];
// 暗格流散暗货池：五件皆 catalog 在册（WO-27A/旧暗巷），按 85 折出。
const PEDDLER_DARK_NAMES = ["天竺暖肌膏", "假死药", "铁蒺藜暗器", "鹅梨帐中香饼", "北衙空白路引"];
const DARK_DISCOUNT = 0.85;
// 区域→就近黑市引路信物（设计稿 §6.1.2：曲措/天都/打箭炉→渡鸦黑羽，锦官/雅江→缺角半文钱，
// 广汉或已完成首单→破碗莲花签）。未列名的边僻据点按天都圈就近给渡鸦黑羽。
const PEDDLER_TOKEN_BY_REGION = {
  天都镇: { name: "渡鸦黑羽", price: 12 },
  曲措: { name: "渡鸦黑羽", price: 12 },
  打箭炉: { name: "渡鸦黑羽", price: 12 },
  锦官城: { name: "缺角半文钱", price: 12 },
  雅江: { name: "缺角半文钱", price: 12 },
  广汉: { name: "破碗莲花签", price: 15 },
};
export function peddlerTokenForRegion(region, { firstDone = false } = {}) {
  if (region === "广汉" || firstDone) return { name: "破碗莲花签", price: 15 };
  return PEDDLER_TOKEN_BY_REGION[region] || { name: "渡鸦黑羽", price: 12 };
}

const peddlerDayIdx = (dayKey) => Math.floor(Date.parse(`${dayKey}T00:00:00Z`) / 86400000);

/** 暗格层货品（独立导出：掀夹层当场注入与每日刷新共用同一份种子口径）。
 *  2 件 85 折流散暗货（catalog 实例化，数值同效）+ 1 枚区域信物；背包已有同名信物跳过不刷。 */
export function genPeddlerDarkStock(dayKey, region = "天都镇", { inv = [], firstDone = false } = {}) {
  const rng = seededRand(peddlerDayIdx(dayKey), "小贩暗格");
  const idx = new Set();
  while (idx.size < 2) idx.add(Math.floor(rng() * PEDDLER_DARK_NAMES.length));
  const dark = [...idx].map((i, k) => {
    const name = PEDDLER_DARK_NAMES[i];
    const inst = makeNamedItem(name) || { name, category: "misc", quality: "蓝" };
    const base = catalogBuyPrice(CATALOG_INDEX[name]) || 10;
    const price = Math.max(1, Math.round(base * DARK_DISCOUNT));
    return {
      ...inst,
      id: `peddler_dark_${dayKey}_${k}`,
      slot: "bag", sellable: true, cherish: 0,
      price,
      dailyShop: dayKey,
      peddlerDark: true,
    };
  });
  const token = peddlerTokenForRegion(region, { firstDone });
  const hasToken = (inv || []).some((e) => {
    const n = typeof e === "string" ? e : e?.name;
    return n === token.name || n?.includes(token.name);
  });
  const items = [...dark];
  if (!hasToken) {
    const inst = makeNamedItem(token.name) || { name: token.name, category: "misc", quality: "绿" };
    items.push({
      ...inst,
      id: `peddler_token_${dayKey}_${token.name}`,
      slot: "bag", sellable: true, cherish: 0,
      price: token.price,
      dailyShop: dayKey,
      peddlerDark: true,
    });
  }
  return items;
}

/**
 * 小贩当日货担：明屉 5 件平价现货（必出，无门槛）；secretOpen 时同批挂暗格 2+1。
 * 同日同种子幂等—— seeded 可重放，买空不补（refreshDailyShop 的 dailyShopDay 闸）。
 */
export function genPeddlerDailyStock(dayKey, { region = "天都镇", secretOpen = false, inv = [], firstDone = false } = {}) {
  const rng = seededRand(peddlerDayIdx(dayKey), "小贩明屉");
  const idx = new Set();
  while (idx.size < Math.min(5, PEDDLER_SURFACE_POOL.length)) idx.add(Math.floor(rng() * PEDDLER_SURFACE_POOL.length));
  const surface = [...idx].map((i, k) => {
    const g = PEDDLER_SURFACE_POOL[i];
    return {
      ...g,
      id: `peddler_ds_${dayKey}_${k}`,
      category: "misc", quality: "白",
      slot: "bag", sellable: true, cherish: 0,
      price: g.price,
      sellPrice: Math.max(1, Math.round(g.price / 2)),
      dailyShop: dayKey,
    };
  });
  const dark = secretOpen ? genPeddlerDarkStock(dayKey, region, { inv, firstDone }) : [];
  return { items: [...surface, ...dark] };
}

/**
 * 掀夹层落账（纯函数，叙事先行通道的重裁 adjudicate）：
 * free=春点免钱（智谋/魅力≥6 才准调用方传 true）或 paid=5 两；预裁/重裁同一闸——
 * 银两不够、旗已落、NPC 不在场都返回空 changes，AI 失败后绝不扣钱置旗。
 * 成功：扣 5 两（付费路）+ 置永久旗 peddler_trusted + 当场把今日暗格货注入 npc.carriedItems（去重）。
 */
export const PEDDLER_UNLOCK_PRICE = 5;
// AI 失败兜底文案按路径分流（复核 #762）：春点免钱路根本没花钱，不提「银两还在身上」。
export function peddlerUnlockFailText(free) {
  return free
    ? "  天机暂阻——小贩把扁担一收打起了哈哈，夹层没掀成，权当白聊一场。"
    : "  天机暂阻——小贩把扁担一收打起了哈哈，夹层没掀成，银两还在身上。";
}
export function unlockPeddlerSecret(state, npc, { free = false, now = new Date() } = {}) {
  const none = { changes: {}, logs: [] };
  if (!npc || !isPeddlerNpc(npc)) return none;
  if (isPeddlerSecretOpen(state)) return none; // 已开无需再掀
  const paid = free ? 0 : PEDDLER_UNLOCK_PRICE;
  if ((state?.char?.money || 0) < paid) return none;
  if (!(state?.room?.npcs || []).some((n) => n === npc || n.id === npc.id)) return none;
  const dayKey = dailyShopDayKey(now);
  const dark = genPeddlerDarkStock(dayKey, state.room?.name, {
    inv: state.inv,
    firstDone: state?.questProgress?.blackmarket_1_powancangjin?.status === "completed",
  });
  const existing = new Set((npc.carriedItems || []).map((i) => i.id));
  const inject = dark.filter((d) => !existing.has(d.id));
  const nextNpc = { ...npc, carriedItems: [...(npc.carriedItems || []), ...inject] };
  const room = { ...state.room, npcs: state.room.npcs.map((n) => (n === npc || n.id === npc.id ? nextNpc : n)) };
  return {
    changes: {
      char: { ...(state.char || {}), money: (state.char?.money || 0) - paid },
      flags: [...(state.flags || []), "peddler_trusted"],
      room,
    },
    paid,
    logs: [],
  };
}

/** UTC+8 自然日「YYYY-MM-DD」——换日即换货。 */
export function dailyShopDayKey(now = new Date()) {
  return new Date(now.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
}

// 二十四节气（平年近似公历日，游戏级精度）：节气日货架出特供+全场折扣。
const PROMO_TERMS = {
  "01-06": "小寒", "01-20": "大寒", "02-04": "立春", "02-19": "雨水",
  "03-06": "惊蛰", "03-21": "春分", "04-05": "清明", "04-20": "谷雨",
  "05-06": "立夏", "05-21": "小满", "06-06": "芒种", "06-21": "夏至",
  "07-07": "小暑", "07-23": "大暑", "08-08": "立秋", "08-23": "处暑",
  "09-08": "白露", "09-23": "秋分", "10-08": "寒露", "10-23": "霜降",
  "11-07": "立冬", "11-22": "小雪", "12-07": "大雪", "12-22": "冬至",
};
export const PROMO_DISCOUNT = 0.7;
export function promoForDay(dayKey) {
  const term = PROMO_TERMS[dayKey?.slice(5)];
  return term ? { term, discount: PROMO_DISCOUNT } : null;
}

// 垃圾杂货池：价格即原价（两）。
const JUNK_POOL = [
  { name: "掉漆的木马勺", desc: "舀汤漏一半，朵朵说是西域古董。", price: 3 },
  { name: "半块霉月饼", desc: "去年的，硬得能当暗器。", price: 1 },
  { name: "缺页的黄历", desc: "只剩忌日那几页，摊主说吉利话都被人撕走了。", price: 2 },
  { name: "生锈的铜铃铛", desc: "摇起来像铁伯咳嗽。", price: 4 },
  { name: "裂口粗瓷碗", desc: "沿口豁了三处，喝粥硌嘴。", price: 2 },
  { name: "褪色红头绳", desc: "朵朵戴过三天的，她自己忘了。", price: 5 },
  { name: "钝口小剪刀", desc: "剪不断纸，剪得断耐心。", price: 3 },
  { name: "缺一只的耳环", desc: "另一只兴许掉在锦官哪个当铺。", price: 6 },
  { name: "漏风的油纸伞", desc: "撑开像个筛子，朵朵说透风凉快。", price: 8 },
  { name: "假翡翠扳指", desc: "玻璃底子染绿，灯下还挺唬人。", price: 9 },
  { name: "半瓶跌打酒", desc: "谁喝剩的不知道，药劲倒是真的。", price: 7 },
  { name: "绣歪了的香囊", desc: "鸳鸯绣成了两只水鸭。", price: 5 },
  { name: "卷刃的剔骨小刀", desc: "切豆腐都费劲，胜在便宜。", price: 4 },
  { name: "哑炮仗", desc: "点不着的那种，朵朵进了一整箱。", price: 1 },
  { name: "掉毛的拂尘", desc: "挥两下只剩个杆。", price: 6 },
  { name: "错版当票", desc: "锦官通宝当铺印坏的票根，朵朵说绝版值钱。", price: 10 },
  { name: "半块磨刀石", desc: "磨了十年剩个角，摊上说够用。", price: 3 },
  { name: "虫蛀的竹简书", desc: "字没剩几个，当个摆设倒雅致。", price: 5 },
];

// 真宝贝池：小概率出一件。
const TREASURE_POOL = [
  { name: "墨家小机关匣", desc: "铁伯同门手艺，拧上发条会自己挪步的紫檀小匣。", price: 80, quality: "蓝" },
  { name: "西域琉璃盏", desc: "真货琉璃，灯下一转七彩流光——朵朵这回没看走眼。", price: 120, quality: "蓝" },
  { name: "前朝错金带钩", desc: "错金云纹没磨掉，行里说出自王爷墓。", price: 150, quality: "紫" },
  { name: "半页剑谱残章", desc: "只剩三式，剑意倒是真东西。", price: 200, quality: "紫" },
  { name: "南海珍珠簪", desc: "珠圆有晕彩，不是蚌壳粉搓的。", price: 100, quality: "蓝" },
  { name: "金丝软猬甲残片", desc: "巴掌大一片金丝网，缝在护腕上就是保命符。", price: 180, quality: "紫" },
  { name: "老坑端砚", desc: "下发如油，朵朵拿它压过咸菜。", price: 90, quality: "蓝" },
  { name: "吐蕃雪獒牙坠", desc: "獒王犬齿，藏人说能辟邪。", price: 110, quality: "蓝" },
];

// 节气特供：表里有就上桌，没有就按节气名凑一个福袋。
const PROMO_SPECIALS = {
  清明: { name: "艾草青团", desc: "铁伯肚膛里焐着的青团，艾香软糯。", price: 15 },
  冬至: { name: "桂花冬酿", desc: "锦官桂花糯米酒，一年就开这一坛。", price: 25 },
  立春: { name: "咬春萝卜卷", desc: "脆生生一卷春意，朵朵非说吃了转运。", price: 12 },
  端午: { name: "五丝粽子", desc: "五花绳扎的角粽，咸甜各半。", price: 14 },
  七夕: { name: "乞巧红线", desc: "据说绑在腕上招桃花。", price: 18 },
  中秋: { name: "流心月饼", desc: "今年新烤的，真的会流心。", price: 20 },
  重阳: { name: "茱萸香囊", desc: "登高必备，驱虫辟邪。", price: 16 },
};
const promoSpecialFor = (term) => PROMO_SPECIALS[term]
  || { name: `${term}节气福袋`, desc: `朵朵为${term}攒的特供礼包，里面是什么她自己也忘了。`, price: 22 };

/**
 * 当日货架：seeded 可重放——同一天同一摊主必然同一批货。
 * 垃圾杂货 5-7 件 + 约三成概率一件真宝贝；节气日加特供、全场折扣。
 */
export function genDailyStock(dayKey, ownerId = "duoduo") {
  const dayIdx = Math.floor(Date.parse(`${dayKey}T00:00:00Z`) / 86400000);
  const rng = seededRand(dayIdx, `日更摊_${ownerId}`);
  const promo = promoForDay(dayKey);
  const discount = promo?.discount ?? 1;
  const pickN = (pool, n) => {
    const idx = new Set();
    while (idx.size < Math.min(n, pool.length)) idx.add(Math.floor(rng() * pool.length));
    return [...idx].map((i) => pool[i]);
  };
  const junk = pickN(JUNK_POOL, 5 + Math.floor(rng() * 3));
  const treasure = rng() < 0.35 ? pickN(TREASURE_POOL, 1) : [];
  const items = [...junk, ...treasure].map((g, i) => ({
    ...g,
    id: `${ownerId}_ds_${dayKey}_${i}`,
    category: g.category || "misc",
    quality: g.quality || "白",
    slot: "bag",
    sellable: true,
    cherish: 0,
    price: Math.max(1, Math.round(g.price * discount)),
    // 与 priceForQuality 同口径：转卖价=实付半价——不然买到的货没有
    // sellPrice，交易屏不让卖、quoteSell 也拒收。
    sellPrice: Math.max(1, Math.round(Math.max(1, Math.round(g.price * discount)) / 2)),
    dailyShop: dayKey,
  }));
  if (promo) {
    const sp = promoSpecialFor(promo.term);
    items.unshift({
      ...sp,
      id: `${ownerId}_ds_${dayKey}_promo`,
      category: "misc", quality: "蓝", slot: "bag",
      sellable: true, cherish: 0,
      price: Math.max(1, Math.round(sp.price * discount)),
      sellPrice: Math.max(1, Math.round(Math.max(1, Math.round(sp.price * discount)) / 2)),
      dailyShop: dayKey,
    });
  }
  return { items, promo };
}

/**
 * 每日刷新判定+产出：npcState[key].dailyShopDay 记刷新日，条目带
 * dailyShop=dayKey 记位。同日已刷过→null；否则剔除过日旧货、挂上今日新货，
 * 返回 {npc, room, npcState, promo, logs} 由调用方落 changes。
 * 买走的条目已从 carriedItems 划走，不会因重刷回来——台账与货架同源。
 */
export function refreshDailyShop(state, npc, now = new Date()) {
  if (!isDailyShopNpc(npc)) return null;
  const dayKey = dailyShopDayKey(now);
  const key = npc.id ?? npc.name;
  const rec = state.npcState?.[key];
  const hasToday = (npc.carriedItems || []).some((i) => i.dailyShop === dayKey);
  // WO-27D 小贩货架 reconcile（Review #762 二轮四条同根）：游走池每个据点各生成一份实例，
  // 每次开市都按当日种子重算应然货架并三向对齐——
  //   ① 隔夜日更货一律下架（不然昨天今天两批货同摊卖）；
  //   ② sold 台账/玩家包里 stolen_ 前缀对应件一律下架（不然甲镇买过/偷过的，乙镇缓存实例还能复购）；
  //   ③ 该在而不在且未售未偷的按种子补进（跨镇新实例、暗格后开当日生效）；
  // 同镇买空依旧不补——sold 按确定性 id 记，种子重算的同名同 id 件被台账滤掉。
  if (isPeddlerNpc(npc)) {
    const want = genPeddlerDailyStock(dayKey, {
      region: state.room?.name,
      secretOpen: isPeddlerSecretOpen(state),
      inv: state.inv,
      firstDone: state?.questProgress?.blackmarket_1_powancangjin?.status === "completed",
    }).items;
    const soldMap = rec?.trade?.sold || {};
    const invNow = state.inv || [];
    const wasStolen = (wid) => invNow.some((e) => (
      typeof e === "object" && typeof e?.id === "string" && e.id.startsWith(`stolen_${wid}_`)
    ));
    const offShelf = (i) => !!soldMap[i.id] || wasStolen(i.id);
    const kept = (npc.carriedItems || []).filter((i) => {
      if (!i.dailyShop) return true;                    // 玩家卖给他的杂账货不动
      if (i.dailyShop !== dayKey) return false;         // ① 隔夜下架
      if (offShelf(i)) return false;                    // ② 已售/被偷下架
      return true;
    });
    const presentIds = new Set(kept.map((i) => i.id));
    const missing = want.filter((w) => !presentIds.has(w.id) && !soldMap[w.id] && !wasStolen(w.id));
    const changed = kept.length !== (npc.carriedItems || []).length || missing.length > 0;
    const needLedger = rec?.dailyShopDay !== dayKey;
    if (!changed && !needLedger) return null;
    const carriedItems = [...kept, ...missing];
    const nextNpc = { ...npc, carriedItems };
    const room = state.room
      ? { ...state.room, npcs: (state.room.npcs || []).map((n) => (n === npc || n.id === npc.id ? nextNpc : n)) }
      : null;
    const npcState = {
      ...(state.npcState || {}),
      [key]: { ...(rec || {}), name: npc.name, dailyShopDay: dayKey },
    };
    const logs = needLedger
      ? [{ t: "sys", text: `  ${npc.name}把扁担往肩上一颠，拨浪鼓摇得脆响——今日新货上担。` }]
      : [];
    return { npc: nextNpc, room, npcState, promo: null, logs };
  }
  // 今天已上过摊→null：哪怕货被买空/偷空也不回补——否则买空再开摊就是白嫖补货。
  if (rec?.dailyShopDay === dayKey) return null;
  // 今日货已在摊但台账没记上（老档/丢账）：只补记刷新日，不重复上货——
  // 否则同 seed 同 id 的条目会在 carriedItems 里出双份。
  if (hasToday) {
    return {
      npc,
      room: state.room || null,
      npcState: { ...(state.npcState || {}), [key]: { ...(rec || {}), name: npc.name, dailyShopDay: dayKey } },
      promo: promoForDay(dayKey),
      logs: [],
    };
  }
  const { items, promo } = genDailyStock(dayKey, key);
  const carriedItems = [...(npc.carriedItems || []).filter((i) => !i.dailyShop), ...items];
  const nextNpc = { ...npc, carriedItems };
  const room = state.room
    ? { ...state.room, npcs: (state.room.npcs || []).map((n) => (n === npc || n.id === npc.id ? nextNpc : n)) }
    : null;
  const npcState = {
    ...(state.npcState || {}),
    [key]: { ...(rec || {}), name: npc.name, dailyShopDay: dayKey },
  };
  const logs = [
    isPeddlerNpc(npc)
      ? { t: "sys", text: `  ${npc.name}把扁担往肩上一颠，拨浪鼓摇得脆响——今日新货上担。` }
      : { t: "sys", text: `  铁伯推着叮叮车吱呀停下，${npc.name}掀开布帘吆喝——今日新货上摊。` },
    ...(promo ? [{ t: "sys", text: `  节气大促·${promo.term}：特供上架，摊上货色统统七折！` }] : []),
  ];
  return { npc: nextNpc, room, npcState, promo, logs };
}
