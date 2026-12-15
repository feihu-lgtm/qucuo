import { snowLeopardRule } from "../../features/quest/snowLeopard.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { factionAmbushRule, factionRoomAmbushRule } from "../../domain/rules/map/ambush.js";
import { tomeAmbushRule } from "../../domain/rules/lore/tomeAmbush.js";
import { tomeHolderCarryRule, tomePlayerReconcileRule } from "../../domain/rules/lore/heavenlyTome.js";
import { smithyTrialLetterRule } from "../../domain/rules/letters/smithyTrial.js";
import { streetCrimeRule } from "../../domain/rules/livingWorld/streetCrime.js";
import { terroirResonanceRule } from "../../domain/rules/economy/terroirResonance.js";
import { narrateCrimeInBackground } from "./crimeNarration.js";
import { gearRestockRule } from "../../domain/rules/npc/gearRestock.js";
import { cookwareFoundRule } from "../../domain/rules/economy/cookwareFound.js";
import { questYuweiPinRule, yuweiStarRule } from "../../domain/rules/kitchen/yuweiPin.js";
import { chefDuelLedgerRule } from "../../domain/rules/kitchen/chefDuel.js";
import { masterChefTeachRule } from "../../domain/rules/kitchen/masterChefs.js";
import { copyrightRoyaltyRule } from "../../domain/rules/kitchen/recipeCopyright.js";
import { cellarBrewingRule } from "../../domain/rules/kitchen/cellarBrewing.js";
import { livelihoodAdvanceRule } from "../../domain/rules/life/livelihoodAdvance.js";
import { pouchFreshnessRule } from "../../domain/rules/economy/pouch.js";
import { tomeLedgerRule } from "../../domain/rules/lore/heavenlyTome.js";
import { useEffect, useRef, useState } from "react";
import { createCoalescedCheck, createWorldRules } from "../../engine/worldRules.js";
import { timeAdvanceRule } from "../../domain/rules/time/rules.js";
import { residentNpcRule } from "../../domain/rules/npc/rules.js";
import { npcRoamRule } from "../../domain/rules/npc/roam.js";
import { ocWanderRule } from "../../domain/rules/npc/ocWander.js";
import { stationedFavorDecayRule, followFavorDriftRule } from "../../domain/rules/npc/intimacy.js";
import { lifeFavorDecayRule } from "../../domain/rules/life/lifeRules.js";
import { weddingLifeEventRule, weddingRuleEnabled } from "../../plugins/dungeon/rules/weddingLifeEvent.js";
import { feastVariantLifeEventRule } from "../../plugins/dungeon/rules/feastVariantLifeEvent.js";
import { lifeEventsRule } from "../../plugins/dungeon/rules/lifeEventsRule.js";
import { funeralLifeEventRule } from "../../plugins/dungeon/rules/funeralLifeEvent.js";
import { ceremonySightRule } from "../../domain/rules/festival/ceremonyKnowledge.js";
import { cookoffRule } from "../../plugins/dungeon/rules/cookoffEvents.js";
import { npcLetterRule } from "../../features/pigeon/inbound.js";
import { inPersonGiftRule } from "../../features/npc/inPersonGift.js";
import { questNudgeRule } from "../../domain/rules/letters/questNudge.js";
import { questInviteRule } from "../../domain/rules/letters/questInvite.js";
import { companionTrustRule } from "../../domain/rules/companion/companionTrustGrowth.js";
import { rendezvousRule } from "../../features/pigeon/rendezvous.js";
import { pactWatchRule } from "../../features/pigeon/pactWatch.js";
import { foodNetworkRule } from "../../features/buildings/foodNetwork.js";
import { paomaFairRule } from "../../plugins/dungeon/features/paomaFair.js";
import { paomaAnnualChampionRule } from "../../features/festival/paomaAnnual.js";
import { nemesisDailyRule } from "../../domain/rules/nemesis/nemesisDaily.js";
import { livingWorldPulseRule } from "../../domain/rules/livingWorld/worldPulse.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";
import { huntedNoticeRule } from "../../domain/rules/nemesis/huntedOrders.js";
import { fakeDeadReturnRule } from "../../domain/rules/nemesis/fakeDeadReturn.js";
import {
  alreadySatisfiedCollectRule,
  collectGroundItemsRule,
  estateAnnouncementRule,
  estateProgressRule,
  estateStartRule,
  escortArrivalRule,
  questFlagRule,
} from "../../domain/rules/quests/rules.js";
import { innerGroundItemsRule } from "../../domain/rules/map/rules.js";
import { blackMarketAutoStampRule } from "../../domain/rules/world/blackMarketKnown.js";
import { derivedMovesetRule } from "../../domain/rules/skills/rules.js";
import {
  finishTokyoReturn,
  portalOpenedRule,
  scheduleTokyoReturnRule,
  villaArrivalRule,
  xuannuTriggerRule,
} from "../../domain/rules/narrator/rules.js";
import { applyResult } from "../../features/run.js";
import { recordWorldChronicle } from "../../engine/ports/recallBlock.js";
import * as importedRegistry from "../../domain/rules/cards/importedRegistry.js";
import { gameActions, gameStore, subscribeGameReplaced } from "../../store/gameStore.js";
import { sessionUiStore, setPendingRdvMeets } from "../../store/sessionUiStore.js";
import { npcPairVignetteRule } from "../../domain/rules/livingWorld/npcPairInteraction.js";


// WO-25M：事件录游标——扫到上次见过的 id 为止，之后的都是新事件。
let _chronicleCursor = null;
export function scanChronicleTail() {
  try {
    const st = gameStore.getState();
    const events = st?.varTree?.世界?.事件录;
    if (!Array.isArray(events) || !events.length) return;
    const idx = _chronicleCursor ? events.findIndex((e) => e?.id === _chronicleCursor) : -1;
    const last = events[events.length - 1];
    // 首次进游戏只立游标不补录（历史事件不是本设备发生的，别给云端灌水）；
    // 读档换档后游标在事件录里找不到——同样只重新锚定不补录（旧档历史非本设备新事）。
    if (_chronicleCursor == null || idx === -1) { _chronicleCursor = last?.id || null; return; }
    const fresh = events.slice(idx + 1);
    _chronicleCursor = last?.id || _chronicleCursor;
    if (!fresh.length) return;
    // 谱系 branchId 取 proseLineage 当前分支尾（编年史段无 branchId 会被谱系过滤永不可见）。
    const lineage = Array.isArray(st?.proseLineage) ? st.proseLineage : [];
    const branchId = typeof lineage[lineage.length - 1]?.b === "string" ? lineage[lineage.length - 1].b : "";
    recordWorldChronicle(fresh, { branchId, turn: st?.time || 0 });
  } catch { /* 编年史绝不阻断规则管线 */ }
}
export function useWorldRulesRunner({
  seaReturnRef, setForcedDuelNpc, schedulerRef, dispatchCommand = (_id, fn) => fn(),
}) {
  const replacedRef = useRef(false);
  const [replacedTick, setReplacedTick] = useState(0);
  const worldRulesRunnerRef = useRef(null);
  const tokyoReturnTimerRef = useRef(null);

  useEffect(() => {
    const cancelTokyoReturn = () => {
      if (tokyoReturnTimerRef.current) clearTimeout(tokyoReturnTimerRef.current);
      tokyoReturnTimerRef.current = null;
    };
    const scheduleTokyoReturn = ({ back, label }) => {
      cancelTokyoReturn();
      tokyoReturnTimerRef.current = setTimeout(() => {
        tokyoReturnTimerRef.current = null;
        if (gameStore.getState().room?.name !== "第三新东京市") return;
        const { result, innerRoomName: returnInnerRoomName } = finishTokyoReturn(back, label);
        dispatchCommand("worldRules", () => {
          applyResult(featureCtx(), result);
          if (returnInnerRoomName !== undefined) {
            setTimeout(() => dispatchCommand("worldRules", () => gameActions.setInnerRoomName(returnInnerRoomName)), 0);
          }
        });
      }, 3500);
    };
    if (!worldRulesRunnerRef.current) {
      worldRulesRunnerRef.current = createWorldRules([
        timeAdvanceRule,
        residentNpcRule,
        npcRoamRule,
        blackMarketAutoStampRule,
        npcPairVignetteRule,
        ocWanderRule,
        stationedFavorDecayRule,
        lifeFavorDecayRule,
        // 地宫插件禁用（VITE_QUCUO_DISABLE_DUNGEON=1）时成亲盛事/跑马会期/白事一并停摆（Review 0001）
        ...(weddingRuleEnabled(import.meta.env) ? [weddingLifeEventRule, feastVariantLifeEventRule, paomaFairRule, funeralLifeEventRule, lifeEventsRule, cookoffRule, ceremonySightRule] : []),
        followFavorDriftRule,
        npcLetterRule,
        inPersonGiftRule, // 12-16：交好及以上见面常常当面塞一件心意，与来信附礼同一本人情账
        rendezvousRule,
        pactWatchRule,
        nemesisDailyRule,
        livingWorldPulseRule,
        huntedNoticeRule,
        fakeDeadReturnRule,
        collectGroundItemsRule,
        cellarBrewingRule,
        innerGroundItemsRule,
        derivedMovesetRule,
        alreadySatisfiedCollectRule,
        escortArrivalRule,
        questFlagRule,
        snowLeopardRule,
        factionAmbushRule,
        factionRoomAmbushRule,
        tomeAmbushRule,
        tomeHolderCarryRule,
        tomePlayerReconcileRule, // COOK-13：任务过户给玩家的卷，收走原持卷人身上的实物
        smithyTrialLetterRule, // SMITHY-3：铁匠好感 ≥50 寄试刀兵刃，终身一次
        streetCrimeRule,
        gearRestockRule,
        cookwareFoundRule,
        questYuweiPinRule,
        yuweiStarRule,
        chefDuelLedgerRule,
        masterChefTeachRule,
        foodNetworkRule,
        paomaAnnualChampionRule,
        copyrightRoyaltyRule,
        livelihoodAdvanceRule,
        pouchFreshnessRule,
        terroirResonanceRule,
        estateStartRule,
        tomeLedgerRule,
        questNudgeRule, // MAIL-3：催办停滞账对齐与后果（限时误期 / 支线另请高明 / 随从冷落）
        questInviteRule, // MAIL-4：邀约会面开篇、失约两档、回头再说过期、信物定金守恒
        companionTrustRule, // 随从同行一日信任 +2（经 adjustTrust），随从支线与邀约才解得开
        estateAnnouncementRule,
        estateProgressRule,
        xuannuTriggerRule,
        villaArrivalRule,
        portalOpenedRule,
        scheduleTokyoReturnRule,
      ], {
        getState: () => ({
          ...gameStore.getState(),
          importedVer: importedRegistry.getImportedRevision(),
          dungeonShell: sessionUiStore.getState().dungeonShell ?? null,
        }),
        ctx: {
          importedRegistry,
          livingWorldRegistry: buildDefaultRegistry(),
          get roomMap() { return gameStore.getState().roomCache || {}; },
          get companionState() {
            return gameStore.getState().companionState;
          },
          getSeaReturn: () => seaReturnRef.current,
          cancelTokyoReturn,
          scheduleTokyoReturn,
          getNow: () => Date.now(),
        },
        applyResult: (result) => {
          dispatchCommand("worldRules", () => {
            // WO-25M 编年史索引：规则落账后扫事件录尾部——新增重大 WorldEvent 写编年史段
            // （本地 prose 库+自动云端上行）。按事件 id 记游标防重，离线/未绑定零网络。
            scanChronicleTail();
            // WO-06：房间缓存写走 applyResult 统一写入口（changes.roomCache → setRoomCache）
            if (result.roomMap) result.changes = { ...result.changes, roomCache: result.roomMap };
            // STAGE-1：roam.reaction / life.vignette 两条后台白描调用已裁撤。进出与微互动
            // 只留规则自带的确定性公屏行（零成本账签），事实由主回合 11 号位
            // 【方才人物进出】与【本刻舞台余光】交主说书人一笔带过，经 finalizeTurn 单一出口落账。
            applyResult(featureCtx(), result);
            // BATTLE-2 市井恶行：标头已落日志，正文交说书人后台回填
            if (result.crimeNarration) narrateCrimeInBackground(result.crimeNarration);
            // 书信赴约：见面事实标头已落日志，见面戏挂待办，由持有 act 的钩子发主回合「本步已定情节」
            if (Array.isArray(result.rdvMeetBeats) && result.rdvMeetBeats.length) setPendingRdvMeets((prev) => [...(prev || []), ...result.rdvMeetBeats]);
            if (result.forcedDuelNpc) {
              // 伏击开战先掐断自动寻路，不然打完还会接着往下跑剩下的路段。
              schedulerRef?.current?.clearRouteQueue?.();
              setForcedDuelNpc(result.forcedDuelNpc);
            }
          });
        },
      });
    }
    const scheduler = createCoalescedCheck(() => {
      if (!replacedRef.current) worldRulesRunnerRef.current.check();
    });
    const unsubscribeStore = gameStore.subscribe(scheduler.schedule);
    const unsubscribeSessionUi = sessionUiStore.subscribe((next, prev) => {
      if (next.dungeonShell !== prev.dungeonShell) scheduler.schedule();
    });
    const unsubscribeImported = importedRegistry.subscribeImported(scheduler.schedule);
    const unsubscribeReplaced = subscribeGameReplaced(() => {
      worldRulesRunnerRef.current.reset();
      replacedRef.current = true;
      setReplacedTick((tick) => tick + 1);
    });
    scheduler.schedule();
    return () => {
      unsubscribeStore();
      unsubscribeSessionUi();
      unsubscribeReplaced();
      unsubscribeImported();
      scheduler.dispose();
      cancelTokyoReturn();
    };
  }, []);

  // 整体换局后的首跑等 React 提交完再做：featureCtxRef 已换成新局的闭包（act 不会带旧局对话），
  // 且在 runSilently 里跑，首跑写入不算游玩、不会触发自动存档覆盖旧档。
  useEffect(() => {
    if (!replacedRef.current) return;
    replacedRef.current = false;
    const check = () => worldRulesRunnerRef.current.check();
    const autosave = schedulerRef?.current;
    if (autosave) autosave.runSilently(check);
    else check();
  }, [replacedTick, schedulerRef]);
}
