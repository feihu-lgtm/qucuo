// 场所消费：点单上菜 / 下厨做饭 / 佛前祈祷。
// 从 logic.js 按动作分组拆出——这组是"在建筑里消费一项服务"。
import { random } from "../../utils/rng.js";
import { effectiveMaxHp } from "../../domain/data/kungfu/qucuoKungfu.js";
import { makeBuffFlag } from "../../utils/buffSystem.js";
import {
  COOKWARE_BY_ID, DEFAULT_COOKWARE_ID, FLAVOR_BY_ID, INGREDIENT_LORE, TECHNIQUES,
  canUseTechnique, computeDish, genericDishEffect, matchRecipe,
} from "../../domain/rules/economy/cooking.js";
import {
  cookLedgerOf, cookScore, judgeFlavor, knownTechniques, potGainFor, recordCook, scoreTier, withCookLedger, recordDishEntry,
} from "../../domain/rules/economy/cookArt.js";
import {
  addPrivateRecipe, canRegisterPrivateRecipe, judgeFreestyleCook, matchPrivateRecipe, patinaEffectOf, recordPatinaCook,
} from "../../domain/rules/economy/cookAlchemy.js";
import { tomeCookSynergyBonus, tomeMealHpMul } from "../../domain/rules/lore/tomeArts.js";
import { tomeUnityScoreFloor } from "../../domain/rules/lore/tomeUnity.js";
import { dayOfTime } from "../../domain/rules/economy/pouch.js";
import { invalidAmountResult, noOpResult, isPositiveAmount } from "./helpers.js";
import { worldLensForState } from "./worldLens.js";
import { templeBlessing, prayGain } from "../../domain/rules/livingWorld/buildingRules/temple.js";
import { restaurantPriceMod, operaSpreadEvent, isOperaItem } from "../../domain/rules/livingWorld/buildingRules/venue.js";
import { grantFactionRep } from "../../domain/rules/economy/factionRep.js";
import { add, applyWrite, set } from "../../domain/rules/state/applyWrite.js";
import { INITIAL_FAVORABILITY } from "../../domain/rules/npc/npcAwareness.js";
import { seedCulinaryArts, trainArtsByDish } from "../../domain/rules/kitchen/culinaryArts.js";
import { busySnackEligible, nextBusySnack, recordBusySnack } from "../../domain/rules/companion/suTangKitchen.js";
import { makeNamedItem } from "../../domain/data/items/catalog.js";
import { terroirSynergyBonus } from "../../domain/rules/economy/terroirResonance.js";
import { learnedRecipesOf } from "../../domain/rules/economy/recipeBook.js";

// 烹饪分赠（合稿「丐帮·七、7.1」加分行为 4）：在破庙大灶亲手烹饪分赠流民、
// 请严九斤品鉴，丐帮三星分舵 +4，严九斤/白婶好感微增。菜不分出去自己吃就无此收益。
export const SHARE_KITCHENS = {
  kitchen_gaibang_zhoupeng: {
    faction: "丐帮三星分舵", rep: 4,
    favors: { 严九斤: 2, 白婶: 2 },
    log: "你把出锅的菜分去粥棚外的流民堆里，又盛了一碗请严九斤尝，老头子难得笑了声。",
  },
};

export function shareKitchenOf(buildingId) { return SHARE_KITCHENS[buildingId] || null; }

export function orderService(state, item, karmaChange = 0, { restaurant = false, opera = false } = {}) {
  if (!item || !isPositiveAmount(item.price) || !Number.isFinite(karmaChange)) {
    return item ? invalidAmountResult() : noOpResult();
  }
  // WO-26F：酒楼菜价按当下局势重算（粮米平价下调），不信界面传入的旧价；与显示同调 restaurantPriceMod
  let price = item.price;
  const lens = worldLensForState(state);
  if (restaurant) price = Math.max(1, Math.round(item.price * restaurantPriceMod(lens)));
  if ((state.char.money || 0) < price) return noOpResult();

  const changes = {
    char: { ...state.char, money: (state.char.money || 0) - price },
    flags: [...(state.flags || []), makeBuffFlag(item.buff, item.val, state.time, item.duration)],
  };
  // WO-26F：看戏即听了一回风声——把当日戏目所本的事件扩散标记加到本据点
  if (opera && isOperaItem(item)) {
    const district = state.room?.name;
    const ev = operaSpreadEvent(lens);
    if (ev && district && !(ev.knownDistricts || []).includes(district)) {
      changes.varTree = (prev) => {
        const w = prev?.世界 || {};
        const events = (w.事件录 || []).map((e) => (e.id === ev.id ? { ...e, knownDistricts: [...(e.knownDistricts || []), district] } : e));
        return { ...(prev || {}), 世界: { ...w, 事件录: events } };
      };
    }
  }
  if (karmaChange !== 0) {
    changes.dao = { ...(state.dao || {}), karma: ((state.dao || {}).karma || 0) + karmaChange };
  }
  return {
    changes,
    settle: `点了${item.name}，花费${price}两`,
  };
}

// COOK-3：灶上的数值一律由系统按灶艺重算（界面传来的 dish 只取自由组合的菜名），
// 并记灶艺账：技法与味型各记一次、练功树解锁、厨武合一给潜能（日上限 15），出一个五项加权评分。
// 灶上评分的唯一构建处（cookMeal 结算与驻灶「预估分」共用，切片 1 Review 修：两边口径一致）：
// 锅具解析 → 料从背包按名取出 → 命中菜谱 → 有效味型（judgeFlavor，缺调料/未会的味型作废）→
// COOK-4 锅具包浆 + LORE-1 奇书配合加成 → cookScore → LORE-1c 合一保底后的实际总分。纯函数，不写状态。
// invIndices（可选，与 materials 一一对应）：精准选件——按背包槽位取那一件（槽里名字须与 materials 相符），
// 用于同名料新鲜/馊坏并存时指定下锅的那一件（PR #915 Review 修）；不传则照旧按名取第一件，既有调用方不变。
export function cookScoreBasis(state, { materials = [], techniqueId, cookwareId, cookwareName, flavorId: flavorIdArg = null, invIndices = null } = {}) {
  const pot = COOKWARE_BY_ID[cookwareId] || Object.values(COOKWARE_BY_ID).find((c) => c.name === cookwareName) || COOKWARE_BY_ID[DEFAULT_COOKWARE_ID];
  const ledger = cookLedgerOf(state);
  const inv = [...(state.inv || [])];
  const nameAt = (item) => (typeof item === "object" ? item?.name : item);
  const picked = new Set();
  const usedItems = [];
  (materials || []).forEach((material, k) => {
    const pin = Array.isArray(invIndices) ? invIndices[k] : null;
    let index = Number.isInteger(pin) && !picked.has(pin) && nameAt(inv[pin]) === material ? pin : -1;
    if (index < 0) index = inv.findIndex((item, i) => !picked.has(i) && nameAt(item) === material);
    if (index >= 0) { picked.add(index); usedItems.push(inv[index]); }
  });
  const nextInventory = inv.filter((_, i) => !picked.has(i));
  const day = dayOfTime(state.time);
  // PR-4：已学会的可学菜谱（菜谱簿）一并参与配方匹配
  const recipe = matchRecipe(materials || [], techniqueId, learnedRecipesOf(state.varTree));
  const flavorId = judgeFlavor(flavorIdArg, materials || [], ledger);
  // COOK-4：包浆配合度作为 cookScore 可选输入参与 total 加权（真生效）；四档判定与私房复刻
  const patina = patinaEffectOf(ledger, pot.name);
  const scoreInput = {
    special: state.char?.special, ledger, techniqueId, cookware: pot, items: usedItems, recipe, flavorId, day,
    synergyBonus: (patina?.synergyBonus || 0) + tomeCookSynergyBonus(state) + terroirSynergyBonus(state.varTree, usedItems),
  };
  const score = cookScore(scoreInput);
  // LORE-1c 合一保底：普通食材保底上品——总分地板只升不降，珍品料不稀罕保底；
  // 地板后总分贯穿全链（战绩/菜账/包浆/立谱/任务闸同读一数，Review 修：不得只升 verdict 不落账）
  const unityFloor = tomeUnityScoreFloor(state, usedItems);
  const effectiveTotal = unityFloor && score.total < unityFloor ? unityFloor : score.total;
  return { pot, ledger, nextInventory, usedItems, day, recipe, flavorId, patina, scoreInput, score, effectiveTotal };
}

export function cookMeal(state, {
  materials, technique, cookware, freestyle, dish, buildingName, buildingId, share,
  techniqueId: techniqueIdArg, cookwareId: cookwareIdArg, flavorId: flavorIdArg, invIndices = null,
} = {}) {
  if (!dish || !Array.isArray(materials) || materials.length === 0) return noOpResult();
  const shareRule = share ? shareKitchenOf(buildingId) : null;
  // 旧调用（不带技法）按炖算，菜名与是否自由组合照调用方给的
  const legacyCall = !techniqueIdArg && !technique?.id;
  const techniqueId = techniqueIdArg || technique?.id || "炖";
  const basis = cookScoreBasis(state, { materials, techniqueId, cookwareId: cookwareIdArg, cookwareName: cookware?.name, flavorId: flavorIdArg, invIndices });
  const { pot, ledger } = basis;
  if (!TECHNIQUES[techniqueId] || !knownTechniques(ledger).includes(techniqueId)) {
    return { logs: [{ t: "err", text: `  「${techniqueId || "？"}」这门技法还没练成。` }] };
  }
  if (!canUseTechnique(techniqueId, pot)) return { logs: [{ t: "err", text: `  ${pot.name}开不了「${techniqueId}」的火。` }] };

  const { nextInventory, usedItems, day, recipe, flavorId, patina, scoreInput, score, effectiveTotal } = basis;
  const maxHp = effectiveMaxHp(state.char?.hp?.[1] ?? 100, state.skills);
  const computed = recipe ? computeDish(recipe, techniqueId, pot, maxHp) : { ...genericDishEffect(techniqueId, pot, maxHp), name: dish.name || null };
  // LORE-1 藏卷·雪鼎锁元：炖/烤/焖回血翻倍（须真实持卷/抄录，tomeMealHpMul 纯函数闸门）
  const hpMul = tomeMealHpMul(state, techniqueId);
  if (hpMul !== 1 && computed.hpRatio) {
    computed.hpRatio = Math.min(1, computed.hpRatio * hpMul);
    computed.hpDelta = Math.round(maxHp * computed.hpRatio);
  }
  dish = { ...computed, name: computed.name || dish.name || null };
  freestyle = recipe ? false : (legacyCall ? !!freestyle : true);
  const privateHit = !recipe ? matchPrivateRecipe(ledger, { items: usedItems, techniqueId, flavorId }) : null;
  // 裁判恒算：成谱菜也可能馊料烂作——串味 foul 按真实腐坏/毒性判，不因命中菜谱免账（Review 修）
  const verdict = judgeFreestyleCook({ ...scoreInput, recipe: recipe || privateHit || null });
  if (verdict?.score && typeof verdict.score.total === "number" && verdict.score.total < effectiveTotal) {
    verdict.score = { ...verdict.score, total: effectiveTotal };
    if (verdict.tier === "寻常口味") verdict.tier = "即兴佳肴";
  }
  const tier = recipe || verdict.tier === "名菜成谱" ? "名菜成谱" : verdict.tier;
  const potGain = potGainFor(techniqueId, ledger, day, random);
  const { ledger: nextLedger0, unlocked } = recordCook(ledger, { techniqueId, flavorId, day, potGain });
  // KITCHEN-1 最小接线：做菜练对口厨中艺（内功每道必练），整档反哺清单 FIFO 上限 20 入账。
  // 账与 COOK-3 同棵 世界.灶艺——arts/待反哺 为新增键，旧档无键不炸（readCulinaryArts 兜底底子）。
  // 评分断崖修：首次落账（旧档/新档无 arts）按七维播种，与七维回落评分逐分对齐，此后单调增长。
  const priorArts = ledger.arts || seedCulinaryArts(state.char?.special);
  const trained = trainArtsByDish(priorArts, techniqueId);
  const nextLedger = {
    ...nextLedger0,
    arts: trained.arts,
    待反哺: [...(ledger.待反哺 || []), ...trained.feedthrough].slice(-20),
  };
  // COOK-4 包浆记账+私房立谱接在 KITCHEN-1 账（arts/待反哺）之上——纯函数自守串味/断连/上限，不丢营生记账
  const ledgerWithPatina = recordPatinaCook(nextLedger, {
    cookwareName: pot.name, techniqueId, flavorId,
    score: effectiveTotal, dark: verdict.tier === "黑暗料理", toxic: (verdict.toxicLoad || 0) > 0 && verdict.tier === "黑暗料理",
  });
  let finalLedger = ledgerWithPatina;
  let registeredRecipe = null;
  if (!recipe && canRegisterPrivateRecipe({ tier, score })) {
    const reg = addPrivateRecipe(ledgerWithPatina, {
      // 无名菜兜底带谱位序号：AI 旁白后赋名菜不在这里（叙事不改账），先保指纹与名各有归属不撞谱（Review 修）
      name: dish.name || `无名${techniqueId}第${(ledgerWithPatina.privateRecipes || []).length + 1}味`, items: usedItems, techniqueId, flavorId, score: effectiveTotal,
    });
    if (reg.added) { finalLedger = reg.ledger; registeredRecipe = reg.entry; }
  }
  // 复刻私房菜打出更高分：另记 bestScore（图鉴「最好一回」读它），登记分 score 一字不动——
  // 版权立约按登记分定日薪档（recipeCopyright.signContract），复刻高分不得把日薪抬档（Review 修）
  const bestOf = (r) => Number(r?.bestScore ?? r?.score) || 0;
  if (!recipe && privateHit && effectiveTotal > bestOf(privateHit)) {
    finalLedger = { ...finalLedger, privateRecipes: (finalLedger.privateRecipes || []).map((r) => (r.fingerprint === privateHit.fingerprint ? { ...r, bestScore: Math.max(bestOf(r), effectiveTotal) } : r)) };
  }
  // 出菜流水入账（Review 0001 修·段级 requiresCook 闸判据）：叠在 COOK-4 账末段——
  // 在哪间灶、什么时候、多少分，账上没有就是没做，任务「去某地做某事」的「做」凭这笔说话。
  finalLedger = recordDishEntry(finalLedger, {
    name: dish.name || null,
    district: state.room?.name || null,
    inner: state.innerRoomName || null,
    time: Number.isFinite(state.time) ? state.time : null,
    score: effectiveTotal,
    // FEAST-3 口味事实：同桌逐人判定凭这三项（旧流水无字段只吃基础分，不猜）。
    techniqueId,
    flavorId: flavorId || null,
    materials: [...materials],
    // FEAST-6 大赛评委打分凭五维 parts（纯增字段，旧流水无 parts 只吃 total 基础分）。
    parts: verdict?.score?.parts ? { ...verdict.score.parts } : null,
  });

  // 营生计数单一事实源（Review 必修）：此处不再 recordDish 直写——
  // dishes/helped/均分只由 livelihoodAdvanceRule 按出菜流水 seq 折叠产出，
  // 直写+折叠双通道会让每道菜计两遍（学徒在师傅灶还会 dishes/helped 双记）。
  const changes = {
    inv: nextInventory,
    varTree: (prev) => withCookLedger(finalLedger)(prev),
  };
  if (potGain > 0) changes.pot = (state.pot || 0) + potGain;

  // 副厨双通道（设计稿 §10.2）：主厨掌勺时苏唐在队即并行备一道小吃，
  // 不进主厨的锅、不动玩家食材账——料头出她自己围裙兜，一日一道按轮转。
  // 确定性落账，叙事由 settle 提示词带给 AI；AI 写不写得出来，小吃都已在篮里。
  // day 复用上方 KITCHEN-1 的 dayOfTime 同一日序，账与练艺/评分同口径。
  let busySnack = null;
  if (busySnackEligible(state.companionState, day)) {
    const pick = nextBusySnack(state.companionState);
    busySnack = { ...pick.snack, index: pick.index };
    // 名录实例化（Review 必修）：四道小吃在册带 consumable/食品标签，玩家拿到真能服食；
    // 不用散字面量——无名录的物件 consumableOfItem 与 FoodPouch 一概不认。
    nextInventory.push(makeNamedItem(busySnack.name) || { name: busySnack.name, category: "misc", quality: busySnack.quality, desc: busySnack.desc });
    changes.companionState = recordBusySnack(state.companionState, { day, index: pick.index });
  }
  // 馊/毒驱动的黑暗料理：盛出打包入包、不回血不入腹（下方分支）；日志与给 AI 的事实据此不再写「气血回复 / 趁热吃了」。
  const darkPacked = !shareRule && verdict?.tier === "黑暗料理" && Boolean(verdict.deliberateDark || (verdict.toxicLoad || 0) > 0);
  if (shareRule) {
    const writeLedger = changes.varTree;
    changes.varTree = (prev) => {
      let next = grantFactionRep(writeLedger(prev), { [shareRule.faction]: shareRule.rep }).varTree;
      for (const [npcName, favor] of Object.entries(shareRule.favors || {})) {
        // 没照过面的人先按初始好感起底再加，免得 2 点顶掉见面时的 10 点底分；
        // 已有分（认识过或上次分赠已写）就往上累加。
        const existing = next.角色?.[npcName]?.好感度;
        const write = typeof existing === "number"
          ? add(["角色", npcName, "好感度"], favor)
          : set(["角色", npcName, "好感度"], INITIAL_FAVORABILITY + favor);
        next = applyWrite({ varTree: next }, write).state.varTree;
      }
      return next;
    };
  } else if (darkPacked) {
    // COOK-8 断点补：馊料/毒料的黑暗料理没人吃得下——盛出打包入包（darkDish 印记），
    // 接既有暗器（battleItems darkDishPayload）与怪人知音（exchange darkGiftHook）管线；
    // 不回血不入腹。无此印记则成品永远进不了背包，两条管线对自制黑暗料理全断（Review 0006）。
    // 只限馊/毒驱动的黑暗——单纯火候差（低分）的烂菜照原口径趁热吃，不改 COOK-4 既有行为。
    nextInventory.push({
      name: dish.name || "无名黑暗料理", category: "food", quality: "白",
      darkDish: true, ...(verdict.toxicLoad > 0 ? { toxic: verdict.toxicLoad } : {}),
      tags: ["食品", "菜肴"], desc: `馊坏失手的${techniqueId}菜，闻着就劝退——或许有别处用场。`,
    });
  } else if (dish.hpDelta > 0) {
    changes.char = {
      ...state.char,
      hp: [Math.min(state.char.hp[0] + dish.hpDelta, effectiveMaxHp(state.char.hp[1], state.skills)), state.char.hp[1]],
    };
  }
  const buffs = dish.buffs || [];
  if (buffs.length && !shareRule) {
    changes.flags = [
      ...(state.flags || []),
      ...buffs.map((buff) => makeBuffFlag(buff.attr, buff.val, state.time, buff.turns)),
    ];
  }

  const buffText = buffs.map((buff) => `${buff.attr}+${buff.val}（${buff.turns}回合）`).join("、");
  const artLogs = [
    { t: "stat", text: `  灶上评分 ${score.total} · ${scoreTier(score.total).label}${flavorId ? ` · 调出「${FLAVOR_BY_ID[flavorId].name}」味` : ""} · ${tier}` },
    ...(verdict?.tropes?.length ? [{ t: "sys", text: `  ✦ 邪道词条：${verdict.tropes.join("、")}` }] : []),
    ...(privateHit ? [{ t: "sys", text: `  ✦ 私房复刻「${privateHit.name}」，名菜成谱` }] : []),
    ...(registeredRecipe ? [{ t: "sys", text: `  ✦ 此菜可立私房谱，记入「${registeredRecipe.name}」（谱中 ${finalLedger.privateRecipes.length} 道）` }] : []),
    ...(patina ? [{ t: "sys", text: `  ✦ ${pot.name}包浆养出来了，配合见长` }] : []),
    ...unlocked.tech.map((id) => ({ t: "sys", text: `  ✦ 「${TECHNIQUES[id].from}」用得熟了，练成新技法「${id}」` })),
    ...unlocked.flavor.map((id) => ({ t: "sys", text: `  ✦ 悟出新味型「${FLAVOR_BY_ID[id].name}」` })),
    ...(potGain > 0 ? [{ t: "stat", text: `  厨武合一：${TECHNIQUES[techniqueId].train}的手上功夫跟着长进，潜能 +${potGain}` }] : []),
  ];
  const logs = shareRule
    ? [
      { t: "stat", text: `  ${freestyle ? "妙手偶得" : `「${dish.name}」出锅`} · 没舍得吃，分了出去` },
      { t: "affection", text: `  ✦ ${shareRule.log}（${shareRule.faction}声誉 +${shareRule.rep}）` },
    ]
    : [{
      t: "stat",
      // 日志对齐实账（PR #915 顺修）：只有真写了 char 回血才报「气血回复」；黑暗料理打包入包另说
      text: darkPacked
        ? `  「${dish.name || "无名黑暗料理"}」出锅 · 馊坏难咽，盛出打包入包（不回血）`
        : `  ${freestyle ? "妙手偶得" : `「${dish.name}」出锅`}${changes.char ? ` · 气血回复 ${dish.hpDelta} 点` : ""}${buffText ? ` · ${buffText}` : ""}`,
    }];
  logs.push(...artLogs);
  if (busySnack) logs.push({ t: "stat", text: `  苏唐在旁边小灶并行备了一碟「${busySnack.name}」，用青花布盖好搁进篮里` });
  const ingredients = materials.map((name) => (INGREDIENT_LORE[name] ? `${name}（${INGREDIENT_LORE[name]}）` : name)).join("、");
  const techDesc = TECHNIQUES[techniqueId]?.desc;
  const flavorClause = flavorId ? `，调的是${FLAVOR_BY_ID[flavorId].name}味` : "";
  const techniqueClause = `用「${techniqueId}」法${techDesc ? `（${techDesc}）` : ""}${flavorClause}`;
  const cookwareClause = `使${pot.name}${pot.desc ? `（${pot.desc}）` : ""}`;
  const place = buildingName || "灶房";
  const ending = shareRule ? "玩家把菜分给了灶外流民，又盛一碗请严九斤尝。" : darkPacked ? "这锅馊坏的黑暗料理没人吃得下，玩家盛出打包收了起来。" : "玩家随即趁热吃了。";
  const settle = freestyle
    ? `在${place}生火下厨。手边的料是：${ingredients}；${techniqueClause}，${cookwareClause}。这几样本无成法，全凭灶上灵机——请你给这道菜起个贴切的名字（不超过七字，要见料性、见手法），并就其色香味与来由写一两句说书人风味的白话古文小总结，收在具体动作或滋味上，禁冒号破折号。${ending}`
    : `在${place}生火下厨。手边的料是：${ingredients}；${techniqueClause}，${cookwareClause}。这一番炮制，做出一道「${dish.name}」。请就这道菜的色香味与来由写一两句说书人风味的白话古文小总结，收在具体动作或滋味上，禁冒号破折号。${ending}`;
  const settleFact = `在${place}用${materials.join("、")}下厨，${freestyle ? "妙手偶得一道菜" : `做出一道「${dish.name}」`}，${shareRule ? "分赠给了流民与严九斤" : darkPacked ? "馊坏难咽，盛出打包入包" : "趁热吃了"}${busySnack ? `；苏唐在旁并行备了一碟「${busySnack.name}」` : ""}`;
  const settle2 = busySnack
    ? `${settle}与此同时，苏唐在旁边的自用小灶上并行备出一碟「${busySnack.name}」（${busySnack.desc}），不叨扰主厨——请就这双灶并行的烟火气再补一两句，收在她盖碟搁篮的小动作上。`
    : settle;
  // cook 带出灶上实际评分（KITCHEN-2 呈菜定价同源用，纯增字段不改现有调用方）
  return { changes, logs, settle: settle2, settleOptions: { settleFact }, cook: { score: effectiveTotal, tier: scoreTier(effectiveTotal).label } };
}

const SEVEN_DIMS = ["根骨", "悟性", "体魄", "魅力", "智谋", "身法", "气运"];

export function pray(state, karmaPerPray = 10) {
  if (!isPositiveAmount(karmaPerPray)) return invalidAmountResult();
  if ((state.dao?.karma || 0) < karmaPerPray) return noOpResult();
  const available = SEVEN_DIMS.filter((dimension) => (state.char.special?.[dimension] ?? 0) < 10);
  if (!available.length) return noOpResult();

  const attr = available[Math.floor(random() * available.length)];
  // WO-26D：香客盈门时祈福更灵，一次涨的点数按倍率取整（结算侧以当下局势重算）
  const gain = prayGain(templeBlessing(worldLensForState(state)).effectMult);
  const applied = Math.min(10, (state.char.special?.[attr] ?? 0) + gain) - (state.char.special?.[attr] ?? 0);
  return {
    changes: {
      dao: { ...state.dao, karma: state.dao.karma - karmaPerPray },
      char: {
        ...state.char,
        special: {
          ...state.char.special,
          [attr]: Math.min(10, (state.char.special?.[attr] ?? 0) + gain),
        },
      },
    },
    settle: `在佛前虔诚跪拜，消耗${karmaPerPray}功德，${attr}提升了${applied}点`,
  };
}
