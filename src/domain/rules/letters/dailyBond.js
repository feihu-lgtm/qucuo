// MAIL-6b 羁绊信与江湖趣味菜单（设计稿《鸿雁千里与活世界书信系统合稿终版》§8.2、§九）：
//   一、羁绊信：
//     1. 留守想念（miss_you）：随从 stationed 超过 7 日来信诉近况并附心意小物；连续 21 日不理情绪转低
//     2. 双人联名（joint）：两位随从在 companionBonds.js 达熟络/默契/过命新阶同署一封（每阶一次）
//     3. 长期失联预警（missingContactAlerts）：高好感熟人或离队随从长期断信 → 行程页 kind: "missing"
//   二、江湖趣味来信「活菜单」（全部走常规每日名额与 reasonKey 终身/周期锁）：
//     1. 铁匠铺试刀寄兵（复用 SMITHY_TRIALS 与 trialMemoryKey，终身每铺 1 次）
//     2. 至交秘传武学 / 孤本菜谱（好感 ≥ 75，每人每本孤本终身仅 1 次，附「研读」按钮）
//     3. 私密情人的诱惑私物与夜约（仅限成年可攻略角色，好感 ≥ 80，同人 15 日冷却，支持设置开关，零年龄词）
//     4. 酒肆试新酿 / 药铺试新丸（好感 ≥ 45，附烈/醇/太冲三选评语，20 日冷却）
//     5. 当铺 / 黑市奇货留件单（好感 ≥ 55，保留 2 日 7 折，附 urgent 行程，20 日冷却）
//     6. 匿名江湖挑战书 / 秘密赌约（威望 ≥ 40 或刚赢盛事，附应战/撕信按钮，15 日冷却）
// 纯函数、确定性、零 AI。
import { HOURS_PER_DAY } from "../time/calendar.js";
import { stationedCompanions } from "../companion/companion.js";
import { SMITHY_TRIALS } from "../../data/shops/smithyTrials.js";
import { SMITHY_TRIAL_FAVOR, trialMemoryKey } from "./smithyTrial.js";

export const STATIONED_MISS_DAYS = 7;
export const STATIONED_LOW_MOOD_DAYS = 21;
export const MISSING_CONTACT_DAYS = 30;
export const INTIMATE_MIN_FAVOR = 80;
export const INTIMATE_COOL_DAYS = 15;
export const MENTOR_MIN_FAVOR = 75;
export const MENTOR_MIN_TRUST = 60;
export const TASTING_MIN_FAVOR = 45;
export const PAWN_HOLD_MIN_FAVOR = 55;
export const CHALLENGE_MIN_PRESTIGE = 40;

const dayOf = (t) => Math.floor((Number(t) || 0) / HOURS_PER_DAY);

const BOND_MILESTONE_TIERS = new Set(["熟络", "默契", "过命"]);

// 至交秘传武学 / 孤本菜谱白名单（每人每本终身仅寄 1 次；食谱类绑定真实 RECIPES 菜名与 recipeForScrollItem 认可卷轴）
export const SECRET_MANUAL_OFFERS = Object.freeze([
  { npcName: "余味", key: "secret_yuwei_crab", title: "《水煮牦牛肉配方》", kind: "recipe", recipeName: "水煮牦牛肉", itemName: "水煮牦牛肉配方", quality: "蓝", summary: "整理旧灶笔记翻出珍稀食谱《水煮牦牛肉配方》，托鸽寄你拆封研读" },
  { npcName: "福贵", key: "secret_fugui_broth", title: "《雕梅扣肉配方》", kind: "recipe", recipeName: "雕梅扣肉", itemName: "雕梅扣肉配方", quality: "紫", summary: "将压箱底的《雕梅扣肉配方》抄成一册寄你，拆封研读即可学会这道名肴" },
  { npcName: "苏唐", key: "secret_sutang_brew", title: "《椒麻雪鸡配方》", kind: "recipe", recipeName: "椒麻雪鸡", itemName: "椒麻雪鸡配方", quality: "蓝", summary: "把溪边灶房试成的《椒麻雪鸡配方》抄好寄你，拆封研读便可在灶台烹制" },
  { npcName: "呼延雪", key: "secret_huyan_sword", title: "《雪山寒梅剑意残页》", kind: "martial", itemName: "雪山寒梅剑意残页", quality: "紫", summary: "练剑偶有所得，手抄一页《雪山寒梅剑意残页》寄你参详" },
  { npcName: "陈狐飞", key: "secret_chen_blade", title: "《官道快刀心得》", kind: "martial", itemName: "官道快刀心得残页", quality: "蓝", summary: "行路整理出几招《官道快刀心得》，拆封研读可添武学体会" },
]);

// 私密情人专属贴身私物与夜约白名单（仅限成年可攻略角色，零年龄词）
export const INTIMATE_WHITELIST = Object.freeze({
  笑敖: { item: "银蝠缎带与欢喜露", quality: "紫", district: "锦官城", place: "客栈上房", summary: "信笺蘸着欢喜露暗香，附了一条银蝠缎带，直勾勾约你亥时独赴客栈上房「讨回落在我身上的东西」" },
  龙汐月: { item: "贴身百花香囊", quality: "紫", district: "雾隐寨", place: "无人后院", summary: "随信封着一只留有余温的贴身百花香囊，约你子时独赴无人后院细谈私语" },
  梅朵: { item: "缠腕红穗绳", quality: "蓝", district: "大草甸", place: "溪边小屋", summary: "褪下贴身缠腕红穗绳装进信封，约你亥时来溪边小屋「看看我新裁的衣裳」" },
  白栖雪: { item: "冷香松石坠", quality: "紫", district: "鱼定村", place: "溪边小屋", summary: "信中藏着一枚带着清冷松香的松石坠，约你子时独赴溪边小屋夜谈" },
  苏唐: { item: "亲缝贴身荷包", quality: "蓝", district: "鱼定村", place: "溪边小屋", summary: "随信塞了亲手缝制的贴身荷包，约你亥时回溪边小屋灯下独处" },
  燕绾烟: { item: "蘸脂胭脂红笺", quality: "紫", district: "天都镇", place: "客栈上房", summary: "一纸蘸着唇脂的胭脂红笺，约你亥时独赴客栈上房「把欠我的账一笔笔算清」" },
});

const TASTING_OFFERS = Object.freeze([
  { npcName: "余味", key: "tasting_yuwei", tastingKind: "wine", item: "未上市头锅新酒", quality: "绿", summary: "灶房新酿出一小葫芦头锅新酒，请你尝后回信评一评烈、醇还是太冲" },
  { npcName: "龙汐月", key: "tasting_longxiyue", tastingKind: "medicine", item: "试配五灵解毒散", quality: "蓝", summary: "刚配好一剂新方解毒散，托你试后回信写评语，次月便按你口径定方" },
]);

const PAWN_HOLD_OFFERS = Object.freeze([
  { npcName: "笑敖", key: "pawn_hold_xiaoao", district: "锦官城", item: "暗货留件单", quality: "紫", summary: "黑市收到一件来路神秘的紫品奇珍，替你压两日，凭留件单七折优先买走" },
  { npcName: "燕绾烟", key: "pawn_hold_yanwanyan", district: "天都镇", item: "当铺暗货留件单", quality: "紫", summary: "当铺暗柜压下一卷古籍奇珍，替你留足两日，凭信七折先挑" },
]);

function isDead(varTree, name) {
  const st = varTree?.世界?.生死?.[name]?.status;
  return st === "dead" || st === "dying";
}

function isFresh(memory, key, day, coolDays = Infinity) {
  const last = memory?.[key];
  if (last === undefined || last === null) return true;
  return Number.isFinite(coolDays) && day - Number(last) >= coolDays;
}

// 留守情绪判定：留守 7 日起寄想念信，连续 21 日无回信/探望情绪转低，回信后恢复
export function stationedMoodOf(daysStationed, daysSinceReply = daysStationed) {
  if (daysStationed >= STATIONED_LOW_MOOD_DAYS && daysSinceReply >= STATIONED_LOW_MOOD_DAYS) return "low";
  if (daysStationed >= STATIONED_MISS_DAYS) return "missing";
  return "steady";
}

// 长期失联预警：高好感熟人（≥ 60）或离队随从超过 30 日无音讯，供 itineraryView 渲染 kind: "missing"
export function missingContactAlerts(state) {
  const varTree = state?.varTree || {};
  const time = Number(state?.time) || 0;
  const day = dayOf(time);
  const known = Array.isArray(varTree?.世界?.已认识人物) ? varTree.世界.已认识人物 : [];
  const roles = varTree?.角色 || {};
  const out = [];
  for (const name of known) {
    if (isDead(varTree, name)) continue;
    const attrs = roles[name] || {};
    const aff = Number(attrs.好感度) || 0;
    if (aff < 60) continue;
    const thread = Array.isArray(attrs.飞鸽) ? attrs.飞鸽 : [];
    const lastTurn = thread.length ? Math.max(...thread.map((m) => Number(m?.turn) || 0)) : null;
    if (lastTurn === null) continue;
    const silentDays = day - dayOf(lastTurn);
    if (silentDays >= MISSING_CONTACT_DAYS) {
      out.push({
        id: `missing:${name}`,
        npcName: name,
        district: attrs.所在地 || attrs.据点 || "鱼定村",
        silentDays,
        startAt: time,
        note: `${name}已经 ${silentDays} 日没来信了，不妨登门探看`,
      });
    }
  }
  return out;
}

// 羁绊信 + 江湖趣味菜单统一扫描入口（供 reasons.js collectLetterReasons 消费）
export function scanDailyBondReasons(state) {
  const varTree = state?.varTree || {};
  const world = varTree.世界 || {};
  const roles = varTree.角色 || {};
  const memory = world.信件记忆 || {};
  const known = Array.isArray(world.已认识人物) ? world.已认识人物 : [];
  const time = Number(state?.time) || 0;
  const day = dayOf(time);
  const out = [];

  // ── 1. 留守想念（miss_you）：随从 stationed ≥ 7 日 ──
  for (const comp of stationedCompanions(state?.companionState)) {
    const name = comp.label;
    if (!name || isDead(varTree, name)) continue;
    const sinceTurn = comp.stationed?.since;
    if (sinceTurn == null) continue;
    const daysStationed = day - dayOf(sinceTurn);
    if (daysStationed < STATIONED_MISS_DAYS) continue;
    const thread = Array.isArray(roles[name]?.飞鸽) ? roles[name].飞鸽 : [];
    const lastSend = thread.filter((m) => m?.dir === "send").reduce((mx, m) => Math.max(mx, Number(m.turn) || 0), -1);
    const daysSinceReply = lastSend >= 0 ? day - dayOf(lastSend) : daysStationed;
    const mood = stationedMoodOf(daysStationed, daysSinceReply);
    const key = `daily_bond:miss_you:${name}`;
    if (!isFresh(memory, key, day, STATIONED_MISS_DAYS)) continue;
    const spot = comp.stationed?.roomName || comp.stationed?.district || "留守处";
    const summary = mood === "low"
      ? `已在${spot}独守 ${daysStationed} 日未见你回音，心里难免失落，托鸽捎一件心意小物盼你得空来瞧瞧`
      : `在${spot}留守已满 ${daysStationed} 日，一切安好只是惦记着你，顺手捎来一件心意小物`;
    out.push({
      npcName: name,
      reason: "miss_you",
      reasonKey: key,
      coolDays: STATIONED_MISS_DAYS,
      facts: { eventType: "stationed_miss", daysStationed, mood, spot, summary },
      giftItem: { name: `${name}的留守心意包`, quality: "绿", category: "misc", tags: ["心意"] },
    });
  }

  // ── 2. 双人联名（joint）：companionBonds.js 达 熟络 / 默契 / 过命 新阶，每阶一次 ──
  const bonds = state?.companionState?.bonds || {};
  for (const [pKey, bond] of Object.entries(bonds)) {
    if (!bond || !BOND_MILESTONE_TIERS.has(bond.tier)) continue;
    const parts = pKey.split("|").filter(Boolean);
    if (parts.length !== 2) continue;
    const [a, b] = parts;
    if (isDead(varTree, a) || isDead(varTree, b)) continue;
    const key = `daily_bond:joint:${pKey}:${bond.tier}`;
    if (!isFresh(memory, key, day, Infinity)) continue;
    const canonDuo = (a === "元朵朵" && b === "余味") || (a === "余味" && b === "元朵朵");
    const summary = canonDuo
      ? `元朵朵与余味联名来信（关系升至「${bond.tier}」）：朵朵在正文里大吹特吹，余味在旁批里逐句拆台，合做了一盒点心捎给你`
      : `${a}与${b}联名来信（关系升至「${bond.tier}」）：两人一唱一和互揭短处，合做了一份小礼寄你同乐`;
    out.push({
      npcName: a,
      coSenders: [a, b],
      reason: "joint",
      reasonKey: key,
      facts: { eventType: "companion_joint", pairKey: pKey, tier: bond.tier, coSenders: [a, b], summary },
      giftItem: { name: `${a}与${b}的合做小物`, quality: "绿", category: "misc", tags: ["心意"] },
    });
  }

  // ── 3. 趣味菜单①：铁匠铺试刀寄兵（共享 smithyTrial.js 的 SMITHY_TRIALS 与 trialMemoryKey） ──
  const smithyHit = SMITHY_TRIALS.find((t) =>
    !isDead(varTree, t.smith)
    && memory[trialMemoryKey(t.key)] == null
    && (Number(roles[t.smith]?.好感度) || 0) >= SMITHY_TRIAL_FAVOR);
  if (smithyHit) {
    out.push({
      npcName: smithyHit.smith,
      reason: "menu",
      reasonKey: trialMemoryKey(smithyHit.key),
      smithyTrial: { key: smithyHit.key, item: smithyHit.item },
      facts: {
        menuKind: "smithy_trial",
        shopKey: smithyHit.key,
        item: smithyHit.item,
        summary: `${smithyHit.smith}在${smithyHit.key}新打了一把试手兵刃「${smithyHit.item}」，随信寄你实战试刀三场，回头来信评手感免费重淬刻字`,
      },
      actions: [{ id: "accept_trial", label: "收刃试刀" }],
    });
  }

  // ── 4. 趣味菜单②：至交秘传武学 / 孤本菜谱（好感 ≥ 75，每人每本终身 1 次） ──
  for (const offer of SECRET_MANUAL_OFFERS) {
    if (!known.includes(offer.npcName) || isDead(varTree, offer.npcName)) continue;
    const attrs = roles[offer.npcName] || {};
    const aff = Number(attrs.好感度) || 0;
    const trust = attrs.信任度 != null ? Number(attrs.信任度) : aff;
    if (aff < MENTOR_MIN_FAVOR || trust < MENTOR_MIN_TRUST || attrs.生气状态) continue;
    const key = `daily_bond:${offer.key}`;
    if (!isFresh(memory, key, day, Infinity)) continue;
    const isRecipe = offer.kind === "recipe";
    out.push({
      npcName: offer.npcName,
      reason: "menu",
      reasonKey: key,
      ...(isRecipe ? { recipeName: offer.recipeName } : {}),
      facts: { menuKind: "secret_manual", manualKind: offer.kind, ...(isRecipe ? { recipeName: offer.recipeName } : {}), title: offer.title, summary: offer.summary },
      giftItem: {
        name: offer.itemName,
        quality: offer.quality,
        category: "misc",
        tags: isRecipe ? ["食谱", "孤本"] : ["孤本", "武学"],
        ...(isRecipe ? { recipeName: offer.recipeName } : {}),
      },
      actions: [{ id: isRecipe ? "study_recipe" : "study_manual", label: isRecipe ? "研读食谱" : "研读武学" }],
    });
  }

  // ── 5. 趣味菜单③：私密情人的诱惑私物与夜约（成年白名单 + 好感 ≥ 80 + 15 日冷却 + 设置可关） ──
  const intimateEnabled = state?.settings?.intimateLetters !== false && world.书信设置?.私密情信 !== false;
  if (intimateEnabled) {
    for (const [name, cfg] of Object.entries(INTIMATE_WHITELIST)) {
      if (!known.includes(name) || isDead(varTree, name)) continue;
      const attrs = roles[name] || {};
      const aff = Number(attrs.好感度) || 0;
      if (aff < INTIMATE_MIN_FAVOR || attrs.生气状态 || attrs.敌对) continue;
      const key = `daily_bond:intimate:${name}`;
      if (!isFresh(memory, key, day, INTIMATE_COOL_DAYS)) continue;
      out.push({
        npcName: name,
        reason: "date_confirm",
        reasonKey: key,
        coolDays: INTIMATE_COOL_DAYS,
        facts: { menuKind: "intimate_night_date", district: cfg.district, place: cfg.place, summary: cfg.summary },
        giftItem: { name: cfg.item, quality: cfg.quality, category: "misc", tags: ["心意·私藏"] },
        actions: [{ id: "accept_night_date", label: "今夜赴约" }],
        itinerary: { kind: "date", district: cfg.district, inner: cfg.place, note: `${name}亥时夜约`, startAt: time + 6, endAt: time + 16, requireAccept: true },
      });
    }
  }

  // ── 6. 趣味菜单④：酒肆试新酿 / 药铺试新丸（好感 ≥ 45，20 日冷却） ──
  for (const offer of TASTING_OFFERS) {
    if (!known.includes(offer.npcName) || isDead(varTree, offer.npcName)) continue;
    const attrs = roles[offer.npcName] || {};
    if ((Number(attrs.好感度) || 0) < TASTING_MIN_FAVOR || attrs.生气状态) continue;
    const key = `daily_bond:${offer.key}`;
    if (!isFresh(memory, key, day, 20)) continue;
    out.push({
      npcName: offer.npcName,
      reason: "menu",
      reasonKey: key,
      coolDays: 20,
      tastingKind: offer.tastingKind,
      facts: { menuKind: "tasting", tastingKind: offer.tastingKind, item: offer.item, summary: offer.summary },
      giftItem: { name: offer.item, quality: offer.quality, category: "misc", tags: ["试品"] },
      actions: [
        { id: "rate_strong", label: "评：烈" },
        { id: "rate_mellow", label: "评：醇" },
        { id: "rate_sharp", label: "评：太冲" },
      ],
    });
  }

  // ── 7. 趣味菜单⑤：当铺 / 黑市奇货留件单（好感 ≥ 55，保留 2 日 7 折，20 日冷却） ──
  for (const offer of PAWN_HOLD_OFFERS) {
    if (!known.includes(offer.npcName) || isDead(varTree, offer.npcName)) continue;
    const attrs = roles[offer.npcName] || {};
    if ((Number(attrs.好感度) || 0) < PAWN_HOLD_MIN_FAVOR || attrs.生气状态) continue;
    const key = `daily_bond:${offer.key}`;
    if (!isFresh(memory, key, day, 20)) continue;
    out.push({
      npcName: offer.npcName,
      reason: "menu",
      reasonKey: key,
      coolDays: 20,
      facts: { menuKind: "pawn_hold", discount: 0.7, holdDays: 2, district: offer.district, summary: offer.summary },
      giftItem: { name: offer.item, quality: offer.quality, category: "misc", tags: ["留件单"] },
      itinerary: { kind: "urgent", district: offer.district, note: `${offer.npcName}奇货留件单（7折保留2日）`, startAt: time + 2, endAt: time + HOURS_PER_DAY * 2 },
    });
  }

  // ── 8. 趣味菜单⑥：匿名江湖挑战书 / 秘密赌约（威望 ≥ 40 或刚赢盛事，15 日冷却） ──
  const prestige = Number(world.威望) || 0;
  const wonEvent = Object.values(world.跑马赛绩?.总魁 || {}).some((c) => c?.isPlayer || c?.winner === state?.char?.name || c?.winner === "主角")
    || (state?.flags || []).includes("feast_grand_win");
  if (prestige >= CHALLENGE_MIN_PRESTIGE || wonEvent) {
    const key = "daily_bond:anonymous_challenge";
    if (isFresh(memory, key, day, 15)) {
      out.push({
        npcName: "来访武者",
        reason: "menu",
        reasonKey: key,
        coolDays: 15,
        facts: {
          menuKind: "anonymous_challenge",
          district: "锦官城",
          inner: "城西破庙",
          summary: "一封黑纸挑战书（来访武者所留）：三更锦官城·城西破庙一决高下，赌你接不住我三招",
        },
        itinerary: {
          kind: "urgent",
          district: "锦官城",
          inner: "城西破庙",
          note: "锦官城·城西破庙应战来访武者",
          startAt: time + 6,
          endAt: time + 24,
          requireAccept: true,
        },
        actions: [
          { id: "accept_duel", label: "应战记入行程" },
          { id: "tear_letter", label: "撕信不理" },
        ],
      });
    }
  }

  return out;
}
