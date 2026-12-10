import { restaurantMenuLike } from "../buildingWorld.js";
import { admireTogether } from "../../features/map/secludedSpot.js";
import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { applyResult } from "../../features/run.js";
import { kitchenDraftResult, kitchenEnterResult, kitchenExitResult, kitchenServeResult } from "../../store/kitchenView.js";
import { dayOfTime } from "../../domain/rules/economy/pouch.js";
import { busySnackEligible, nextBusySnack, recordBusySnack } from "../../domain/rules/companion/suTangKitchen.js";
import {
  buySkill as buySkillFeature,
  buyBook as buyBookFeature,
  cookMeal,
  gamble as gambleFeature,
  healAtHospital,
  listenToRumor,
  orderService,
  pray as prayFeature,
  readBook as readBookFeature,
  readChronicleCopy as readChronicleCopyFeature,
  restAtInn,
  travelByCarriage,
} from "../../features/buildings/logic.js";
import {
  commissionCookware,
  commissionForge,
  craftJade,
  settleGambleStone,
} from "../../features/crafting/logic.js";
import {
  acceptBounty,
  acceptCommission,
  claimCommission,
  acceptEscort,
  acceptDynamicBounty,
  claimDynamicBounty,
  claimBounty,
} from "../../features/quest/logic.js";
import {
  deposit as depositFeature,
  pledge as pledgeFeature,
  redeem as redeemFeature,
  withdraw as withdrawFeature,
} from "../../features/bank/logic.js";
import { appraiseAtPawn, buyBlindBox, giveToDuoduo, keepFromDuoduo } from "../../features/bank/appraisal.js";
import { joinSect, leaveSect } from "../../features/sect/logic.js";
import { auctionWin, auctionExtraWin } from "../../features/auction/logic.js";
import { narrateWeddingBeat } from "../../plugins/dungeon/app/weddingBeat.js";
import { narrateFeastVariantBeat } from "../../plugins/dungeon/app/feastVariantBeat.js";
import { narratePaomaFairBeat } from "../../plugins/dungeon/app/paomaFairBeat.js";
import { narrateFeastBanquetBeat } from "../../plugins/dungeon/app/feastBanquetBeat.js";
import { narrateCookoffBeat } from "../../plugins/dungeon/app/cookoffBeat.js";
import { sendRegards } from "../../plugins/dungeon/features/regards.js";
import { buyFactionShopItem, sellFactionShopItem } from "../../features/buildings/factionShop.js";
import { doClinicService } from "../../features/buildings/factionClinic.js";
import { doChaojing } from "../../features/sect/chaojing.js";
import {
  placeBet as festivalPlaceBet,
  resolveMidnightYield,
  stableAction,
  settleWubiBracket,
} from "../../features/festival/logic.js";
import { FESTIVAL_CONTESTS, MIDNIGHT_FLAG, contestFlag } from "../../domain/data/festival/festivalData.js";
import { isContestOpen } from "../../domain/rules/festival/rules.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { narrateBeat } from "./narrativeBeat.js";
import { settleBrothelService, pickHuanhuaIntelRumor } from "../../features/buildings/brothel.js";
import { soloMeditateOnXueyao, dualCultivateOnXueyao, refineMedicineOnXueyao, xueyaoAnchorFor } from "../../features/buildings/xueyaoBed.js";
import { openMysteryBundle, bribeWashFactionRep, disguiseResetPursuit, washableFactions } from "../../features/buildings/blackMarket.js";
import { venueServiceDefOf } from "../../domain/rules/judge/rules/venueService.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { buildUniversalCompanionDualPrompt } from "../../domain/rules/prompt/companionDualPrompt.js";
import { narrateFestivalBeat, isFestivalKindInFlight } from "./festivalBeat.js";
import { narrateFoodBeat } from "./foodBeat.js";
import { cellarResult, compostAllResult, compostResult, darkCookPayload } from "../../store/kitchenAffairsActions.js";
import { buildQuestFoe } from "../../features/quest/combatChoice.js";
import { interveneHub } from "../../features/livingWorld/hubIntervention.js";
import { smithyServiceAction } from "../../domain/rules/economy/smithyService.js";

// 风月面板 act 的换房/切档守卫（模块级可直测，与 dungeonBeat 同律）：
// act 飞行期间玩家走人或读档——返回 {drop:true} 整条丢弃，零扣钱零发奖不写提示。
export async function venueActWithDropGuard(act, prompt, key) {
  const before = gameStore.getState();
  const epoch = getGameEpoch();
  const roomKey = `${before.room?.name || ""}|${before.innerRoomName ?? ""}`;
  const r = await act(prompt, [], { settle: true, keepUndo: true, venueService: key });
  const after = gameStore.getState();
  if (isGameEpochStale(epoch)) return { drop: true };
  if (`${after.room?.name || ""}|${after.innerRoomName ?? ""}` !== roomKey) return { drop: true };
  return r;
}


// 点击当下抓住读档纪元：之后读档/新开局（纪元推进）即判旧点击作废，叙事与落账一并丢弃。
export function staleSinceClick() {
  const epoch = getGameEpoch();
  return () => isGameEpochStale(epoch);
}

export function useBuildingHandlers({ activeBuilding, setActiveBuilding, captureUndo, setPendingQuestBranch, setDuelingNpc, maybePrep }) {
  const handleBuyTangmenItem = useCallback((name, shopKey = "唐门暗器") => applyResult(featureCtx(), () => {
    const result = buyFactionShopItem(gameStore.getState(), shopKey, name);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "building.buyTangmenItem" }), [captureUndo]);

  const handleSellFactionItem = useCallback((item, shopKey) => applyResult(featureCtx(), () => {
    const result = sellFactionShopItem(gameStore.getState(), shopKey, item);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "building.sellFactionItem" }), [captureUndo]);

  const handleBuildingInn = useCallback((cost, roomType) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = restAtInn(gameStore.getState(), {
      cost,
      roomType,
      buildingName: activeBuilding?.name,
    });
    applyResult(featureCtx(), result);
    if (result?.changes) maybePrep?.("lodging"); // WO-24C：住店成功才备料
  }, { feature: "building.restAtInn" }), [activeBuilding, captureUndo, maybePrep]);

  const handleBuildingHeal = useCallback((cost, healAmt) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), healAtHospital(gameStore.getState(), {
      cost,
      healAmt,
      healPerLiang: activeBuilding?.healPerLiang || 3,
      buildingName: activeBuilding?.name,
      buildingId: activeBuilding?.id,
    }));
  }, { feature: "building.healAtHospital" }), [activeBuilding, captureUndo]);

  const handleClinicService = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), doClinicService(gameStore.getState(), activeBuilding?.id));
  }, { feature: "building.clinicService" }), [activeBuilding, captureUndo]);

  const handleChaojing = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), doChaojing(gameStore.getState()));
  }, { feature: "building.chaojing" }), [captureUndo]);

  const handleBuySkill = useCallback((catalogItem) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), buySkillFeature(gameStore.getState(), catalogItem));
  }, { feature: "building.buySkill" }), [captureUndo]);

  const handleGamble = useCallback(({ mode, bet, luck, dayIdx }) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), gambleFeature(gameStore.getState(), {
      mode,
      bet,
      luck,
      dayIdx,
      maxBet: activeBuilding?.maxBet,
    }));
  }, { feature: "building.gamble" }), [activeBuilding, captureUndo]);

  const handleTravel = useCallback((dest, price) => applyResult(featureCtx(), () => {
    captureUndo();
    const state = gameStore.getState();
    const roomMap = {
      ...(gameStore.getState().roomCache || {}),
      ...(state.room?.name ? {
        [state.room.name]: {
          items: [...(state.room.items || [])],
          npcs: [...(state.room.npcs || [])],
        },
      } : {}),
    };
    const result = travelByCarriage(state, dest, price, { roomMap });
    // WO-06：出发房缓存写走统一写入口
    if (result.changes?.room && state.room?.name) {
      result.changes.roomCache = (cache) => ({ ...(cache || {}), [state.room.name]: roomMap[state.room.name] });
    }
    applyResult(featureCtx(), result);
    if (result.changes) setActiveBuilding(null);
  }, { feature: "building.travel" }), [captureUndo]);

  const handleServiceOrder = useCallback((item, karmaChange = 0) => applyResult(featureCtx(), () => {
    captureUndo();
    // WO-26F：酒楼菜价随粮米平价、戏园看戏传风声——由建筑类型/菜单键判定，结算侧按当下局势重算
    const b = activeBuilding;
    const restaurant = restaurantMenuLike(b);
    const opera = b?.menuKey === "戏楼" || b?.type === "theater"; // 场所级；条目级（看戏才算、茶水不算）由 orderService 单源判定（Review 0004）
    applyResult(featureCtx(), orderService(gameStore.getState(), item, karmaChange, { restaurant, opera }));
  }, { feature: "building.serviceOrder" }), [captureUndo, activeBuilding]);

  // WO-27B 风月服务面板：一律 narrateBeat 先 AI 后落账——AI 失败/空正文/切档零扣零发；
  // 预裁重裁同一道闸（settleBrothelService → domain handleVenueService 纯函数），
  // 成功后剥离 settle/innerSettle——applyResult 只落账不二次派发叙事。
  const handleVenueService = useCallback((key, dualPick = null) => applyResult(featureCtx(), () => {
    const addLog = featureCtx()?.addLog || (() => {});
    const def = venueServiceDefOf(key);
    if (!def) return;
    const nsfwOn = !!sessionUiStore.getState().nsfwOn;
    const act = featureCtx()?.act;
    const opts = {};
    if (def.dual && dualPick) {
      opts.companionName = dualPick.name;
      opts.companionProfile = dualPick.profile;
    }
    if (def.intel) {
      const st0 = gameStore.getState();
      opts.rumorText = pickHuanhuaIntelRumor(st0);
      opts.intelWin = Math.max(st0.char?.special?.["魅力"] ?? 0, st0.char?.special?.["智谋"] ?? 0) >= 6;
    }
    const strip = (r) => {
      if (!r) return r;
      const { settle, innerSettle, ...rest } = r;
      return rest;
    };
    return narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => {
        const st = gameStore.getState();
        const o = { ...opts };
        if (def.intel) { o.rumorText = pickHuanhuaIntelRumor(st); }
        return settleBrothelService(st, key, o);
      },
      narrate: async (pre) => {
        // 双修档提示词走通用拼装器（真实 receipt 硬账头，绝不虚报）
        let prompt;
        if (def.dual) {
          prompt = buildUniversalCompanionDualPrompt(gameStore.getState(),
            { name: dualPick?.name, profile: dualPick?.profile }, def.venue, nsfwOn, pre.receipt || {});
        } else {
          prompt = (nsfwOn && pre.innerSettle) ? pre.innerSettle : pre.settle;
        }
        return venueActWithDropGuard(act, prompt || `在${def.label}消费${pre.price}两`, key);
      },
      failText: "  天机暂阻——这一档没办成，银两还在身上，等天时好转再试。",
      notYetText: "  这会子还办不成这一档。",
      apply: (post) => applyResult(featureCtx(), strip(post), { feature: "building.venueService" }),
    });
  }, { feature: "building.venueServiceClick" }), [captureUndo]);

  // WO-27C 雪瑶寒榻三卡统一入口：与风月同律——narrateBeat 先 AI 后落账，
  // 换房/切档 venueActWithDropGuard 丢弃，失败/空正文零扣次数零发奖。
  const handleXueyaoService = useCallback((kind, payload = null) => applyResult(featureCtx(), () => {
    const addLog = featureCtx()?.addLog || (() => {});
    const nsfwOn = !!sessionUiStore.getState().nsfwOn;
    const act = featureCtx()?.act;
    const adjudicateOf = {
      solo: (st) => soloMeditateOnXueyao(st),
      dual: (st) => dualCultivateOnXueyao(st, { companionName: payload?.name, companionProfile: payload?.profile }),
      refine: (st) => refineMedicineOnXueyao(st, payload?.name || payload),
    }[kind];
    if (!adjudicateOf) return;
    const labelOf = { solo: "独卧寒玉·凝神伐髓", dual: "寒榻同契", refine: "温髓炼药" }[kind];
    const strip = (r) => {
      if (!r) return r;
      const { settle, innerSettle, ...rest } = r;
      return rest;
    };
    return narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => adjudicateOf(gameStore.getState()),
      narrate: async (pre) => {
        let prompt;
        if (kind === "dual") {
          prompt = buildUniversalCompanionDualPrompt(gameStore.getState(),
            { name: payload?.name, profile: payload?.profile }, "xueyao", nsfwOn, pre.receipt || {});
          const anchor = xueyaoAnchorFor(payload?.name, nsfwOn);
          if (anchor) prompt = `${prompt}\n【本场专属锚点（意象约束非正文）】${anchor}`;
        } else {
          prompt = (nsfwOn && pre.innerSettle) ? pre.innerSettle : pre.settle;
        }
        return venueActWithDropGuard(act, prompt || `${labelOf}`, `xueyao_${kind}`);
      },
      failText: "  天机暂阻——这一遭没成，次数与奇物都没动，等天时好转再试。",
      notYetText: "  这会子还办不成这一遭。",
      apply: (post) => applyResult(featureCtx(), strip(post), { feature: "building.xueyaoBed" }),
    });
  }, { feature: "building.xueyaoServiceClick" }), [captureUndo]);

  // WO-27E：黑市盲包/破碗消灾/百衲换皮——narrateBeat 先 AI 后落账，AI 失败零扣零发
  const handleBlackMarketService = useCallback((kind, payload = null) => applyResult(featureCtx(), () => {
    const addLog = featureCtx()?.addLog || (() => {});
    const act = featureCtx()?.act;
    const adjudicateOf = {
      bundle: (st) => openMysteryBundle(st, payload?.shopKey, payload?.idx ?? 0, { useToken: !!payload?.useToken }),
      bribe: (st) => bribeWashFactionRep(st, payload?.faction),
      disguise: (st) => disguiseResetPursuit(st),
    }[kind];
    if (!adjudicateOf) return;
    const labelOf = { bundle: "付银拆封摸骨盲包", bribe: "破碗消灾·买酒平事", disguise: "百衲换皮·改换形容" }[kind];
    const strip = (r) => {
      if (!r) return r;
      const { settle, innerSettle, ...rest } = r;
      return rest;
    };
    return narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => adjudicateOf(gameStore.getState()),
      narrate: async () => venueActWithDropGuard(act, `【黑市服务·${labelOf}】（按真实回执写本场经过，不得虚报战果）`, `blackmarket_${kind}`),
      failText: "  天机暂阻——这一遭没成，银两与铜筹都没动，等天时好转再试。",
      notYetText: "  这会子还办不成这一遭。",
      apply: (post) => applyResult(featureCtx(), strip(post), { feature: "building.blackMarket" }),
    });
  }, { feature: "building.blackMarketServiceClick" }), [captureUndo]);

  const handleCook = useCallback(({ materials, technique, cookware, freestyle, dish, share, techniqueId, cookwareId, flavorId }) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), cookMeal(gameStore.getState(), {
      materials,
      technique,
      cookware,
      freestyle,
      dish,
      techniqueId,
      cookwareId,
      flavorId,
      buildingName: activeBuilding?.name,
      buildingId: activeBuilding?.id,
      share,
    }));
  }, { feature: "building.cook" }), [activeBuilding, captureUndo]);

  const handlePray = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), prayFeature(
      gameStore.getState(),
      activeBuilding?.karmaPerPray || 10,
    ));
  }, { feature: "building.pray" }), [activeBuilding, captureUndo]);

  const handleReadBook = useCallback((book) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = readBookFeature(gameStore.getState(), book);
    applyResult(featureCtx(), result);
    if (result?.settle) maybePrep?.("reading"); // WO-24C：读书成功（hook 内 8 秒空档闸）
  }, { feature: "building.readBook" }), [captureUndo, maybePrep]);

  // WO-26K 近事抄本：读重大事件辑录得潜能，未传到本据点的一件标为已知（features 内重裁防重）。
  const handleReadChronicle = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    const result = readChronicleCopyFeature(gameStore.getState());
    applyResult(featureCtx(), result);
    if (result?.settle) maybePrep?.("reading");
  }, { feature: "building.readChronicle" }), [captureUndo, maybePrep]);

  const handleBuyBook = useCallback((book) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), buyBookFeature(gameStore.getState(), book));
  }, { feature: "building.buyBook" }), [captureUndo]);

  const handleDeposit = useCallback((amount) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), depositFeature(gameStore.getState(), amount));
  }, { feature: "building.deposit" }), [captureUndo]);

  const handleWithdraw = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), withdrawFeature(gameStore.getState()));
  }, { feature: "building.withdraw" }), [captureUndo]);

  const handlePledge = useCallback((item, pledgeValue) => applyResult(featureCtx(), () => {
    // 拒当（任务要件闸）不动账——不得吃掉上一个回滚点（Review 实证）
    const result = pledgeFeature(gameStore.getState(), item.id, pledgeValue);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "building.pledge" }), [captureUndo]);

  const handleRedeem = useCallback((index, redeemCost) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), redeemFeature(gameStore.getState(), index, redeemCost));
  }, { feature: "building.redeem" }), [captureUndo]);

  // K5 当铺鉴宝：买绝当盲盒、请朝奉鉴定（闸没过时只落一行提示，不吃回滚点）
  const handleBuyBlindBox = useCallback((boxId) => applyResult(featureCtx(), () => {
    const st = gameStore.getState();
    const result = buyBlindBox(st, boxId, { district: st.room?.name });
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "building.buyBlindBox" }), [captureUndo]);
  const handleAppraise = useCallback((itemId) => applyResult(featureCtx(), () => {
    const result = appraiseAtPawn(gameStore.getState(), itemId);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "building.appraise" }), [captureUndo]);
  // 元朵朵看上了刚鉴出的那件：give = 笑着让给她，keep = 护住不给
  const handleDuoduoCovet = useCallback((choice) => applyResult(featureCtx(), () => {
    const st = gameStore.getState();
    const result = choice === "give" ? giveToDuoduo(st) : keepFromDuoduo(st);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "building.duoduoCovet" }), [captureUndo]);
  // K6 私密胜景：并肩赏景（歇一个时辰、回气血、同伴好感 +2）
  const handleSecludedAdmire = useCallback(() => applyResult(featureCtx(), () => {
    const result = admireTogether(gameStore.getState());
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "map.secludedAdmire" }), [captureUndo]);

  const handleAcceptEscort = useCallback((quest) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), acceptEscort(gameStore.getState(), quest));
  }, { feature: "building.acceptEscort" }), [captureUndo]);

  const handleAcceptDynamicBounty = useCallback((quest) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), acceptDynamicBounty(gameStore.getState(), quest));
  }, { feature: "building.acceptDynamicBounty" }), [captureUndo]);

  const handleClaimDynamicBounty = useCallback((quest) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), claimDynamicBounty(gameStore.getState(), quest));
  }, { feature: "building.claimDynamicBounty" }), [captureUndo]);

  const handleAcceptCommission = useCallback((c) => applyResult(featureCtx(), () => {
    captureUndo?.();
    applyResult(featureCtx(), acceptCommission(gameStore.getState(), c, { district: c?.boardDistrict }));
  }, { feature: "building.acceptCommission" }), [captureUndo]);

  const handleClaimCommission = useCallback((c) => applyResult(featureCtx(), () => {
    captureUndo?.();
    applyResult(featureCtx(), claimCommission(gameStore.getState(), c));
  }, { feature: "building.claimCommission" }), [captureUndo]);

  const handleAcceptBounty = useCallback((quest) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), acceptBounty(gameStore.getState(), quest));
  }, { feature: "building.acceptBounty" }), [captureUndo]);

  const handleClaimBounty = useCallback((quest) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), claimBounty(gameStore.getState(), quest));
  }, { feature: "building.claimBounty" }), [captureUndo]);

  const handleGambleSettle = useCallback((res) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = settleGambleStone(gameStore.getState(), res);
    applyResult(featureCtx(), result);
    if (res.type !== "buy" && result.changes) setActiveBuilding(null);
  }, { feature: "building.gambleSettle" }), [captureUndo]);

  const handleForgeCommission = useCallback((chosen, luck, currentTime, cost, threeFields) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), commissionForge(gameStore.getState(), {
      chosen, luck, currentTime, cost, threeFields,
    }));
  }, { feature: "building.forgeCommission" }), [captureUndo]);

  // COOK-1：铁铺拿熟铁料定制锅具，当场交货
  const handleCookwareCommission = useCallback((potId) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), commissionCookware(gameStore.getState(), potId));
  }, { feature: "building.cookwareCommission" }), [captureUndo]);

  const handleJadeCraft = useCallback((chosen, jadeItemId, currentTime, threeFields) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), craftJade(gameStore.getState(), {
      chosen, jadeItemId, currentTime, threeFields,
    }));
  }, { feature: "building.jadeCraft" }), [captureUndo]);

  const handleListenRumor = useCallback((rumor, cost) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), listenToRumor(gameStore.getState(), rumor, cost));
  }, { feature: "building.listenRumor" }), [captureUndo]);

  const handleJoinSect = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    const result = joinSect(gameStore.getState());
    if (result.changes) setActiveBuilding(null);
    applyResult(featureCtx(), result);
  }, { feature: "building.joinSect" }), [captureUndo]);

  const handleLeaveSect = useCallback((sectName) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = leaveSect(gameStore.getState(), sectName);
    if (result.changes) setActiveBuilding(null);
    applyResult(featureCtx(), result);
  }, { feature: "building.leaveSect" }), [captureUndo]);

  const handleAuctionWin = useCallback((finalPrice) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), auctionWin(gameStore.getState(), finalPrice));
  }, { feature: "building.auctionWin" }), [captureUndo]);

  const handleAuctionExtraWin = useCallback((price, origin) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), auctionExtraWin(gameStore.getState(), { price, origin }));
  }, { feature: "building.auctionExtraWin" }), [captureUndo]);

  // #752 U9 叙事先行：参赛/同游/夜话全走 narrateFestivalBeat——先 AI 后落账，
  // AI 失败/空正文零扣钱零发奖零置旗；重裁/飞行锁/换房守卫都在公共通道里。
  const handleFestivalEnter = useCallback((contestId, tactics, mode, choices) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "contest",
      payload: { contestId, tactics, mode, choices },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-4b：下注改走叙事先行——预裁赛果，AI 失败/空正文零银两变化。
  const handleFestivalBet = useCallback((contestId, bettorName, bet) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "bet",
      payload: { contestId, bettorName, bet },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-4b 听墙角（暂无界面入口，供后续 UI 接线）。
  const handleFestivalIntel = useCallback((contestId) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "intel",
      payload: { contestId, innerRoomName: gameStore.getState().innerRoomName },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-4c 下料 / 坐庄（暂无界面入口，供后续 UI 接线）。
  const handleFestivalDope = useCallback((npcId, itemName) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "dope",
      payload: { npcId, itemName },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  const handleFestivalBank = useCallback((contestId) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "bank",
      payload: { contestId },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // COOK-9a 食业网：收徒/带徒/盘店/收锅/收账（暂无界面入口，供后续 UI 接线）。kind 见 foodBeat.js。
  const handleFoodNetwork = useCallback((kind, payload = {}) => {
    const epoch = getGameEpoch();
    narrateFoodBeat({
      kind,
      payload: { ...payload, innerRoomName: gameStore.getState().innerRoomName },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-5b 子夜之变主动化解：mode talk/pay/fight，由 handleFestivalMidnight 的 resolve 选项分派。
  // 决斗链（旧三路 combat 选项）在打时拒开，避免同届双落账。
  const handleFestivalMidnightResolve = useCallback((mode) => {
    if (isFestivalKindInFlight("midnight")) {
      applyResult(featureCtx(), { logs: [{ t: "err", text: "  变故正酣，稍待片刻。" }] });
      return;
    }
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "midnightResolve",
      payload: { mode },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-4d 放假风声（暂无界面入口，供后续 UI 接线）。
  const handleFestivalRumor = useCallback((contestId, npcId) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "rumor",
      payload: { contestId, npcId },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  const handleFestivalInvite = useCallback((name) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "invite",
      payload: { name },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // #752 U10 客栈赛事期事件与服务——同走 narrateFestivalBeat 先 AI 后落账。
  const handlePaomaInnEvent = useCallback((roomName) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "innEvent",
      // brawl combatNpc 是内联裸对象（无招式）——走 buildQuestFoe 构造与擂台同源，
      // 否则决斗屏回合全空转、际遇旗还已落（Review F2）。
      payload: { roomName, onDuel: (npc) => setDuelingNpc?.(buildQuestFoe({ flag: `paoma_inn_brawl_${npc.name}`, combatNpc: npc })) },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo, setDuelingNpc]);

  const handlePaomaFeed = useCallback(() => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "feed",
      payload: { innerRoomName: gameStore.getState().innerRoomName },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  const handlePaomaBath = useCallback(() => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "bath",
      payload: { innerRoomName: gameStore.getState().innerRoomName },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-5a 跑马会期：进场/移动/仪程/会场行动（kind: enter/move/rite/act），本人到场叙事先行、AI 失败零状态。
  const handlePaomaFair = useCallback((kind, payload) => {
    const epoch = getGameEpoch();
    narratePaomaFairBeat({
      kind,
      payload,
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // PAOMA-2 马厩：买马/驯野/借马/喂料/歇蹄/换出赛马（kind 见 stableAction），确定性落账不走 AI；
  // 同步无 await，拒绝时 changes 为空不留 undo、零状态。
  // SMITHY 进阶：铁匠铺本地改造与镇店锻造（被拒只落提示不占撤销点）
  const handleSmithyService = useCallback((payload) => applyResult(featureCtx(), () => {
    const result = smithyServiceAction(gameStore.getState(), payload);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "smithy.service" }), [captureUndo]);

  // ARC-5 局势枢纽介入（含第四野路子 o_player_broker 两头搭桥）：落账后世界账本、银两、徽章与日志即时刷新
  const handleWorldHub = useCallback((payload) => applyResult(featureCtx(), () => {
    const result = interveneHub(gameStore.getState(), payload);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "livingWorld.hub" }), [captureUndo]);

  const handlePaomaStable = useCallback((kind, payload) => applyResult(featureCtx(), () => {
    const result = stableAction(gameStore.getState(), kind, payload);
    if (result.changes) captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "festival.stable" }), [captureUndo]);

  // FEAST-2 喜事成亲：仪程/随礼/敬酒玩家主动行动——probe→AI 叙事→settle 落账，
  // AI 失败零状态变化，一次行动只办一件。仪程 settle 落 time+1 真实耗时。
  const handleWeddingRite = useCallback((id, riteId) => {
    const epoch = getGameEpoch();
    narrateWeddingBeat({
      kind: "rite",
      payload: { id, riteId },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // FEAST-2 PR-B 变体四件（仪程/文解/武解/登台）——与成亲同模叙事先行，AI 失败零落账。
  const variantBeat = (kind, id, riteId, epoch, extra = null) => narrateFeastVariantBeat({
    kind,
    payload: { id, ...(riteId ? { riteId } : {}), ...(extra || {}) },
    captureUndo,
    isStale: () => isGameEpochStale(epoch),
    roomName: gameStore.getState().room?.name,
  });
  const handleVariantRite = useCallback((id, riteId) => {
    variantBeat("rite", id, riteId, getGameEpoch());
  }, [captureUndo]);
  const handleClimaxTalk = useCallback((id) => {
    variantBeat("climaxTalk", id, null, getGameEpoch());
  }, [captureUndo]);
  // 三种自动结算的打斗把流程的 promise 交回去：副本外壳据此在说书人落笔到落账之间锁住战备（Devin Review #998）
  const handleClimaxFight = useCallback((id) => variantBeat("climaxFight", id, null, getGameEpoch()), [captureUndo]);
  const handleBiwuChallenge = useCallback((id) => variantBeat("biwu", id, null, getGameEpoch()), [captureUndo]);
  // 合龙自查缺口①②：FEAST-4 礼账台两件与 FEAST-5 白事三件——beat probe/settle 全备而
  // 入口断链，照 handleVariantRite 同模瘦 handler 接线（variantBeat 透传+epoch 防护）。
  const handleOrganizerSetup = useCallback((id, config) => {
    variantBeat("organizerSetup", id, null, getGameEpoch(), { config });
  }, [captureUndo]);
  const handleOrganizerVendors = useCallback((id) => {
    variantBeat("organizerVendors", id, null, getGameEpoch());
  }, [captureUndo]);
  const handleFuneralMourn = useCallback((id) => {
    variantBeat("funeralMourn", id, null, getGameEpoch());
  }, [captureUndo]);
  const handleInheritance = useCallback((id) => {
    variantBeat("inheritance", id, null, getGameEpoch());
  }, [captureUndo]);
  const handleFeudFight = useCallback((id) => variantBeat("feudFight", id, null, getGameEpoch()), [captureUndo]);
  // 合龙自查缺口④：FEAST-6 托人捎信随礼——确定性无 AI，applyResult 直落+epoch 防护；
  // 拒绝（钱不够/已捎过/无此宴）零状态只回事实行。
  const handleSendRegards = useCallback((id) => {
    const epoch = getGameEpoch();
    applyResult(featureCtx(), () => {
      if (isGameEpochStale(epoch)) return;
      const out = sendRegards(gameStore.getState(), id);
      if (!out.ok) {
        applyResult(featureCtx(), { logs: [{ t: "sys", text: `  ${out.refuse}` }], changes: {} }, { feature: "dungeon.sendRegards" });
        return;
      }
      captureUndo();
      applyResult(featureCtx(), { changes: out.changes, logs: out.logs || [], settle: out.settleFact }, { feature: "dungeon.sendRegards" });
    }, { feature: "dungeon.sendRegards" });
  }, [captureUndo]);
  // FEAST-3 掌勺三巡：玩家主动上菜才推进，一巡一事
  // 纪元在点击当下抓（Review 修：原先 isStale 每次重读当前纪元，读档后旧点击照样落账）
  const handleBanquetRound = useCallback((id) => {
    const isStale = staleSinceClick();
    narrateFeastBanquetBeat({
      payload: { id },
      captureUndo,
      isStale,
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);
  // FEAST-6 三城厨艺大赛：玩家主动呈菜才推进，一场一事
  const handleCookoffEntry = useCallback((id) => {
    const isStale = staleSinceClick();
    narrateCookoffBeat({
      payload: { id },
      captureUndo,
      isStale,
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  const handleWeddingGift = useCallback((id, amount) => {
    const epoch = getGameEpoch();
    narrateWeddingBeat({
      kind: "gift",
      payload: { id, amount },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  const handleWeddingToast = useCallback((id, target) => {
    const epoch = getGameEpoch();
    narrateWeddingBeat({
      kind: "toast",
      payload: { id, target },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  const handleFestivalNight = useCallback((name) => {
    const epoch = getGameEpoch();
    narrateFestivalBeat({
      kind: "night",
      payload: { name },
      captureUndo,
      isStale: () => isGameEpochStale(epoch),
      roomName: gameStore.getState().room?.name,
    });
  }, [captureUndo]);

  // 比武擂台（PAOMA-3）：先过八人签（八进四、半决确定性裁、带伤晋级），
  // 进决赛才走任务 pendingQuestBranch + 切磋链路，打赢 settleNpcDuel 自动发奖。
  const handleFestivalWubi = useCallback((stances) => applyResult(featureCtx(), () => {
    const state = gameStore.getState();
    const contest = FESTIVAL_CONTESTS.wubi;
    const out = settleWubiBracket(state, { stances });
    if (!out.changes) {
      applyResult(featureCtx(), { logs: out.logs });
      return;
    }
    captureUndo();
    applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
    if (!out.reachedFinal) return;
    applyResult(featureCtx(), { logs: [{ t: "sys", text: "  【比武】你翻身上了擂台，骑技教头抱拳候着。" }] });
    setPendingQuestBranch({ questId: "paoma_wubi", flag: contest.questFlag, mode: "combat", title: "跑马大会·擂台夺彩", aftermath: contest.aftermath });
    setDuelingNpc(buildQuestFoe({ flag: contest.questFlag, combatNpc: contest.combatNpc }));
  }, { feature: "festival.wubi" }), [captureUndo, setPendingQuestBranch, setDuelingNpc]);

  // 子夜之变：避让直接结算 yield 分支；出手走战斗分支（旗子先落，输赢都只来一回）。
  const handleFestivalMidnight = useCallback((event, choice) => applyResult(featureCtx(), () => {
    const state = gameStore.getState();
    // 月度相位同闸（#752 U6 堵洞）：非正日子夜无变故。
    if (getPaomaCycleInfo(state.time).phase !== "active") {
      applyResult(featureCtx(), { logs: [{ t: "err", text: "  跑马大会还没开场，夜里平平静静。" }] });
      return;
    }
    // U11 届次防重（Review #3 实证修复）：闸门看当届 midnight 记录而非一生一次的任务态——
    // 否则首届之后战斗根本开不了，次届护会胜负权威永不落账。
    const monthIndex = getPaomaCycleInfo(state.time).monthIndex;
    const fest = state.paomaFestival || { midnight: {} };
    if ((fest.midnight || {})[monthIndex]) {
      applyResult(featureCtx(), { logs: [{ t: "err", text: "  变故已经了过。" }] });
      return;
    }
    if (choice.kind === "resolve") {
      handleFestivalMidnightResolve(choice.mode);
      return;
    }
    if (choice.kind === "yield") {
      // U11：避让改走 narrativeBeat 先 AI 后落账——失败零置旗零扣权威。
      const epoch = getGameEpoch();
      narrateFestivalBeat({
        kind: "midnight",
        payload: { event, choice, innerRoomName: state.innerRoomName },
        captureUndo,
        isStale: () => isGameEpochStale(epoch),
        roomName: state.room?.name,
      });
      return;
    }
    // Review F1：避让叙事在飞——此刻开决斗，叙事先落记 yielded，打赢也被当届防重拒掉。
    if (isFestivalKindInFlight("midnight") || isFestivalKindInFlight("midnightResolve")) {
      applyResult(featureCtx(), { logs: [{ t: "err", text: "  变故正酣，稍待片刻再动手。" }] });
      return;
    }
    captureUndo();
    // Review F2：任务一生只推一回（与避让同口径 firstEditionPending）——
    // MIDNIGHT_FLAG 已立或任务已结的届次，战斗只走权威账，questId 置空不再发任务赏。
    const firstEditionPending = !(state.flags || []).includes(MIDNIGHT_FLAG) && state.questProgress?.paoma_ziye?.status !== "completed";
    const flagsNext = (state.flags || []).includes(MIDNIGHT_FLAG) ? (state.flags || []) : [...(state.flags || []), MIDNIGHT_FLAG];
    applyResult(featureCtx(), {
      changes: { flags: flagsNext },
      logs: [{ t: "cmd", text: `> ❢ 跑马大会·${event.title}：${choice.label}` }],
    });
    setPendingQuestBranch({ questId: firstEditionPending ? "paoma_ziye" : null, flag: choice.flag, mode: "combat", title: `跑马大会·${event.title}`, aftermath: choice.aftermath });
    setDuelingNpc(buildQuestFoe({ flag: choice.flag, combatNpc: choice.combatNpc }));
  }, { feature: "festival.midnight" }), [captureUndo, setPendingQuestBranch, setDuelingNpc, handleFestivalMidnightResolve]);

  // ── 切片 1·驻灶营业（KITCHEN-2 底座接线）：开灶迎客 / 熄火出灶 / 呈菜上席 / 点将明日 / 苏唐并行出小吃。
  // 写入构造来自插件门面位 store/kitchenView.js 与苏唐纯函数；这里只经 applyResult 派发，开灶只换中栏视图不换存档。
  const handleKitchenEnter = useCallback(() => applyResult(featureCtx(), () => {
    const result = kitchenEnterResult(gameStore.getState(), { venueId: activeBuilding?.id });
    if (!result) return;
    captureUndo?.();
    applyResult(featureCtx(), result);
  }, { feature: "kitchen.enterClick" }), [activeBuilding, captureUndo]);

  const handleKitchenExit = useCallback(() => applyResult(featureCtx(), () => {
    const result = kitchenExitResult(gameStore.getState());
    if (!result) return;
    captureUndo?.();
    applyResult(featureCtx(), result);
  }, { feature: "kitchen.exitClick" }), [captureUndo]);

  // 上菜前强校验人还在开灶的据点与内室（kitchenServeResult 内判；离场自动收灶不上菜）。
  const handleKitchenServe = useCallback((payload) => applyResult(featureCtx(), () => {
    captureUndo?.();
    applyResult(featureCtx(), kitchenServeResult(gameStore.getState(), payload), { feature: "kitchen.serve" });
  }, { feature: "kitchen.serveClick" }), [captureUndo]);

  const handleKitchenDraft = useCallback((names) => applyResult(featureCtx(), () => {
    applyResult(featureCtx(), kitchenDraftResult(gameStore.getState(), names));
  }, { feature: "kitchen.draftClick" }), []);

  // 苏唐副厨并行通道：一日一道、确定性轮转，只落她自己的账（不动银两、时间与玩家食材）。
  // ── COOK-7/8 灶事簿：溪边酒窖下坛/起坛、馊料沤肥（单件/一键）、馊料下锅炼黑暗料理。
  // 结算全走后端（settleCellarDown/Up、compostSpoiled、cookMeal）；这里只经 applyResult 派发，首行即 applyResult。
  const handleCellar = useCallback((kind, payload = {}) => applyResult(featureCtx(), () => {
    const result = cellarResult(gameStore.getState(), kind, payload);
    if (!result) return;
    if (result.changes && Object.keys(result.changes).length) captureUndo?.();
    applyResult(featureCtx(), result, { feature: `kitchen.cellar.${kind}` });
  }, { feature: "kitchen.cellarClick" }), [captureUndo]);

  // 单件动作收的是点击时捕获的件身份（itemRefOf），执行时对照实时背包解析，排队连点也不会错删
  const handleCompost = useCallback((itemRef = null) => applyResult(featureCtx(), () => {
    const state = gameStore.getState();
    const result = itemRef === null ? compostAllResult(state) : compostResult(state, itemRef);
    if (!result) return;
    if (Object.keys(result.changes || {}).length) captureUndo?.();
    applyResult(featureCtx(), result, { feature: "kitchen.compost" });
  }, { feature: "kitchen.compostClick" }), [captureUndo]);

  // 馊料下锅：走与灶台同一条 cookMeal（馊料主用即判黑暗料理，成品打包入包），技法/锅取默认可用组合。
  const handleDarkCook = useCallback((itemRef) => applyResult(featureCtx(), () => {
    const payload = darkCookPayload(gameStore.getState(), itemRef);
    if (!payload) {
      applyResult(featureCtx(), { logs: [{ t: "sys", text: "  点的那件馊料已经不在原处，或手头没有开得了火的锅与技法，这一下没有下锅。" }] });
      return;
    }
    captureUndo?.();
    applyResult(featureCtx(), cookMeal(gameStore.getState(), { ...payload, buildingName: activeBuilding?.name, buildingId: activeBuilding?.id }), { feature: "kitchen.darkCook" });
  }, { feature: "kitchen.darkCookClick" }), [activeBuilding, captureUndo]);

  const handleSuTangSnack = useCallback(() => applyResult(featureCtx(), () => {
    const state = gameStore.getState();
    const day = dayOfTime(state.time);
    if (!busySnackEligible(state.companionState, day)) return;
    const { index, snack } = nextBusySnack(state.companionState);
    applyResult(featureCtx(), {
      changes: { companionState: recordBusySnack(state.companionState, { day, index }) },
      logs: [{ t: "sys", text: `  副灶上，苏唐并行熬好一碗「${snack.name}」。` }],
      feature: "kitchen.suTangSnack",
    });
  }, { feature: "kitchen.suTangSnackClick" }), []);

  return {
    handleFestivalEnter,
    handleFestivalBet,
    handleFestivalIntel,
    handleFestivalDope,
    handleFestivalBank,
    handleFestivalRumor,
    handleFestivalInvite,
    handleFestivalNight,
    handleFestivalWubi,
    handleFestivalMidnight,
    handleFestivalMidnightResolve,
    handlePaomaInnEvent,
    handlePaomaFeed,
    handlePaomaBath,
    handleBanquetRound,
    handleCookoffEntry,
    handlePaomaFair,
    handlePaomaStable,
    handleVariantRite,
    handleClimaxTalk,
    handleClimaxFight,
    handleBiwuChallenge,
    handleOrganizerSetup,
    handleOrganizerVendors,
    handleFuneralMourn,
    handleInheritance,
    handleFeudFight,
    handleSendRegards,
    handleWeddingRite,
    handleWeddingGift,
    handleWeddingToast,
    handleFoodNetwork,
    handleBuyTangmenItem,
    handleSellFactionItem,
    handleBuildingInn,
    handleBuildingHeal,
    handleClinicService,
    handleChaojing,
    handleBuySkill,
    handleGamble,
    handleTravel,
    handleServiceOrder,
    handleVenueService,
    handleXueyaoService,
    handleBlackMarketService,
    handleCook,
    handlePray,
    handleReadBook,
    handleReadChronicle,
    handleBuyBook,
    handleDeposit,
    handleWithdraw,
    handlePledge,
    handleRedeem,
    handleBuyBlindBox,
    handleAppraise,
    handleDuoduoCovet,
    handleSecludedAdmire,
    handleAcceptEscort,
    handleAcceptBounty,
    handleClaimBounty,
    handleAcceptCommission,
    handleClaimCommission,
    handleAcceptDynamicBounty,
    handleClaimDynamicBounty,
    handleGambleSettle,
    handleForgeCommission,
    handleCookwareCommission,
    handleJadeCraft,
    handleListenRumor,
    handleJoinSect,
    handleLeaveSect,
    handleAuctionWin,
    handleAuctionExtraWin,
    handleKitchenEnter,
    handleKitchenExit,
    handleKitchenServe,
    handleKitchenDraft,
    handleSuTangSnack,
    handleCellar,
    handleCompost,
    handleDarkCook,
    handleWorldHub,
    handleSmithyService,
  };
}
