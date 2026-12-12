import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameActions, gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { sessionUiStore, setInputCapsule } from "../../store/sessionUiStore.js";
import { applyResult } from "../../features/run.js";
import { consumeItem, pickGroundItem } from "../../features/items/logic.js";
import { eatDishFromBox, eatPackedDish, isPackedDishItem, isStoredDishItem, takeDishFromBox } from "../../domain/rules/kitchen/dishBag.js";

// 背包食品栏的食盒菜（菜库）送人：先从食盒端出一份交到手上，再走普通送礼；端不出来返回 null
function handOutBoxedDish(item) {
  if (!isStoredDishItem(item)) return item;
  const taken = takeDishFromBox(gameStore.getState(), item.dishSeq);
  if (taken.refuse) {
    applyResult(featureCtx(), { logs: [{ t: "sys", text: `  ${taken.refuse}` }] });
    return null;
  }
  applyResult(featureCtx(), { changes: taken.changes });
  return taken.item;
}
import {
  giftNpc,
  learnNpcSkill as learnNpcSkillLogic,
  lookNpc,
  stealFromNpc,
  talkToNpc,
  tradeWithNpc,
} from "../../features/npc/logic.js";
import { adjudicateTomeCopy } from "../../features/npc/tomeCopy.js";
import { narrateBeat } from "./narrativeBeat.js";
import { inviteCompanion } from "../../features/npc/inviteCompanion.js";
import { recruitOC, applyRecruit, hirePriceFor } from "../../features/npc/ocRecruit.js";
import { recruitNemesis } from "../../features/npc/recruitNemesis.js";
import { gateGoldenEgg } from "../../features/npc/goldenEgg.js";
import { eggPrizePending, markEggPrizeOpen, clearEggPrizeOpen, narrateEggPrize } from "./eggBackfill.js";
import { OC_BY_NAME } from "../../domain/rules/npc/npcCarry.js";
import { stationCompanion, unstationCompanion } from "../../domain/rules/companion/companion.js";
import { chatterLogText, chatterNoteText, companionReunionLine } from "../../features/npc/companionChatter.js";
import { askStoryteller } from "../../engine/ports/storyteller.js";
import { toggleEquip } from "../../domain/rules/economy/equipment.js";
import { startTrace, step as traceStep, endTrace } from "../../infra/actionTrace.js";
import { isNpcAngry, stealSuccessRate } from "../../domain/rules/combat/stealSystem.js";
import { findPresentPerson } from "../../domain/rules/companion/presentPeople.js";
import { narrateGroundPickup } from "./groundPickupNarration.js";

export function useScreenHandlers({
  act, setActiveTarget, setInteractMode, setTalkTarget,
  noteAction, setTradingShop, captureUndo,
}) {
  // Store 直读（路线一）：log 走 gameActions；time/inv 在使用点现取。
  const { setLog } = gameActions;
  const addLog = (lines) => setLog((p) => [...p, ...lines]);
  const handleNpcLook = useCallback((npc) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = lookNpc(gameStore.getState(), npc);
    applyResult(featureCtx(), result);
    setActiveTarget(npc.name);
    const ctx = featureCtx();
    if (ctx?.lookNpcInBackground) { ctx.lookNpcInBackground(npc, result.extraReplies || []); return; }
    act(`看 ${npc.name}`, result.extraReplies || [], { keepUndo: true, inspect: true });
  }, { feature: "npc.lookNpc" }), [act, captureUndo]);

  const handleNpcTalk = useCallback((npc) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = talkToNpc(gameStore.getState(), npc);
    applyResult(featureCtx(), result);
    if (result.completedEscort) return;
    if (npc.cannotSpeak) {
      setActiveTarget(npc.name);
      return;
    }
    // W-INPUT：点「对话」改生成一次性 @胶囊（发完即焚），不再常驻 pinning——
    // 旧 interactMode/talkTarget 常驻会在底栏撤销后变成看不见的排他对象，回不去。
    setInputCapsule({ kind: "target", name: npc.name });
  }, { feature: "npc.talkToNpc" }), [captureUndo]);

  const handleNpcGift = useCallback((npc, item) => applyResult(featureCtx(), () => {
    captureUndo();
    setActiveTarget(npc.name);
    // WO-16F-F4a：判官链激活（与 runTurn 闸门同源 judgePipelineEnabled && extractionEnabled）
    // 时普通送礼走先裁后落——feature 不前置扣物/写好感，settle 回合判官裁定后落账。
    // Review 修：GM/创造回合判官被 turnContext 关掉（extractionEnabled 派生 false），
    // defer 了也无人裁定——GM 不 defer，走 feature 直接落账。
    const cfg = sessionUiStore.getState().apiCfg;
    const deferToJudge = !!(cfg?.judgePipelineEnabled && cfg?.extractionEnabled) && !sessionUiStore.getState().gm;
    const handed = handOutBoxedDish(item);
    if (!handed) return;
    applyResult(featureCtx(), giftNpc(gameStore.getState(), npc, handed, undefined, { deferToJudge }));
  }, { feature: "npc.giftNpc" }), [captureUndo]);

  // 撤销只有一格：被拒绝、什么都没改的操作不能抢先存撤销点，否则会把上一步真改动的
  // 撤销点顶掉，玩家点「回滚一步」只回到原地（判定结果先算，有 changes 才存）。
  const handleInviteCompanion = useCallback((npc) => applyResult(featureCtx(), () => {
    const result = inviteCompanion(gameStore.getState(), npc);
    // 被拒（任务撞车等）只有日志没有 changes：不存撤销点，但拒绝理由照样给玩家看
    if (!result.changes) { if (result.logs?.length) applyResult(featureCtx(), { logs: result.logs }); return; }
    captureUndo();
    setActiveTarget(npc.name);
    applyResult(featureCtx(), result);
  }, { feature: "npc.inviteCompanion" }), [captureUndo]);

  // WO-23C4 宿敌收服：eligibility 系统判定（tier<=2 且心账恩>怨），AI 完全不参与；
  // 被拒无 changes 不存撤销点，成功经 applyResult 单一边界落账。
  const handleRecruitNemesis = useCallback((ref) => applyResult(featureCtx(), () => {
    const result = recruitNemesis(gameStore.getState(), ref);
    if (!result.changes) { if (result.logs?.length) applyResult(featureCtx(), { logs: result.logs }); return; }
    captureUndo();
    applyResult(featureCtx(), result);
  }, { feature: "npc.recruitNemesis" }), [captureUndo]);

  // 元朵朵·金鸟金蛋（U12 叙事先行）：点下只过闸——AI 写开蛋正文，写成按最新状态重裁
  // 才落账（奖品+签到+目击记忆）；AI 失败/空正文/drop/换档零落账、不留撤销点、不耗时。
  const handleGoldenEgg = useCallback((npc, { onEggSettled } = {}) => applyResult(featureCtx(), () => {
    // 连点防重领：签到账在落账帧才写，异步窗口靠内存 pending 闸。
    if (eggPrizePending()) {
      addLog([{ t: "sys", text: "  金鸟还在路上，蛋还没开完——莫急。" }]);
      return;
    }
    const gate = gateGoldenEgg(gameStore.getState(), npc);
    setActiveTarget(npc.name);
    if (!gate.pass) {
      if (gate.alreadyClaimed) {
        addLog([{ t: "sys", text: "  金鸟一日只来一趟——今日已经开过彩了，明儿请早。" }]);
      } else if (gate.refuse) {
        addLog([{ t: "err", text: gate.refuse }]);
      }
      return;
    }
    markEggPrizeOpen();
    narrateEggPrize(npc, { captureUndo, addLog, onSettled: onEggSettled }).finally(clearEggPrizeOpen);
  }, { feature: "npc.goldenEgg" }), [captureUndo]);

  // OC 冒险者四路招募：recruitOC 判门成功则 applyRecruit 落盘，失败只写系统日志
  const handleOcRecruit = useCallback((npc, route) => applyResult(featureCtx(), () => {
    const adv = OC_BY_NAME[npc.name];
    if (!adv) return;
    // hire 路的按钮即全价档价（菜单文案已标出价多少），offer 不传会被当 0 必拒
    const res = recruitOC(gameStore.getState(), adv, route, route === "hire" ? { offer: hirePriceFor(adv) } : {});
    if (!res.ok) { addLog([{ t: "sys", text: `  ${res.reason}` }]); return; }
    captureUndo();
    setActiveTarget(npc.name);
    applyResult(featureCtx(), applyRecruit(gameStore.getState(), adv, res.effect));
  }, { feature: "npc.ocRecruit" }), [captureUndo]);

  // 伙伴留在当前房间（出战位不收留守）；唤回=清 stationed 归队
  // 伙伴可留守到任意房间：spot 缺省留当前房、null=唤回随行、给房间则落位过去
  const handleStationCompanion = useCallback((key, spotOverride) => applyResult(featureCtx(), () => {
    const { companionState, room, innerRoomName, time } = gameStore.getState();
    const spot = spotOverride === null ? null
      : { since: time || 0, ...(spotOverride || { district: room?.name, roomId: innerRoomName || room?.name, roomName: innerRoomName || room?.name }) };
    const next = spot ? stationCompanion(companionState, key, spot) : unstationCompanion(companionState, key);
    // 被拒（出战位上的伙伴不能留守）返回同一引用：不存撤销点，免得顶掉上一步真改动的撤销点
    if (next === companionState) {
      if (spot) addLog([{ t: "sys", text: "  出战位上的伙伴不能留守，先换下出战位。" }]);
      return;
    }
    captureUndo();
    applyResult(featureCtx(), { changes: { companionState: next } });
  }, { feature: "npc.stationCompanion" }), [captureUndo]);

  const handleRecallCompanion = useCallback((npc) => applyResult(featureCtx(), () => {
    captureUndo();
    const { companionState } = gameStore.getState();
    // 唤回用 stationedNpcsFor 折进 npc.id 的真槽位键——写死 imported_ 前缀对内置伙伴（雪豹等）找不着
    const slotKey = npc.id || `imported_${npc.name}`;
    applyResult(featureCtx(), { changes: { companionState: unstationCompanion(companionState, slotKey) } });
    setActiveTarget(npc.name);
    applyResult(featureCtx(), { logs: [{ t: "sys", text: `  ${npc.name}收拾行装，跟上了你的脚步。` }] });
    // 重逢台词：按留守时长+好感现写开口第一句（无 API 走兜底），记日志 + 进记忆
    const epoch = getGameEpoch();
    const cur = gameStore.getState();
    companionReunionLine({
      companionState, slotKey, now: cur.time, state: cur,
      favor: Number(cur.varTree?.角色?.[npc.name]?.好感度 ?? 0), ask: askStoryteller,
    }).then((r) => {
      if (!r || isGameEpochStale(epoch)) return;
      addLog([{ t: "desc", text: `  ${chatterLogText(r.speaker, r.line, r.voice)}` }]);
      featureCtx().io?.jotNote?.({ text: chatterNoteText(r.speaker, r.line, r.voice, "见你回来接她，说道"), owner: [r.speaker] });
    }).catch(() => {});
  }, { feature: "npc.recallCompanion" }), [captureUndo]);

  const handleConsumeItem = useCallback((item) => applyResult(featureCtx(), () => {
    captureUndo();
    // 食品栏的菜：食盒里的从菜库扣一份吃，包袱里的打包菜直接吃
    if (isStoredDishItem(item) || isPackedDishItem(item)) {
      const state = gameStore.getState();
      const eaten = isStoredDishItem(item) ? eatDishFromBox(state, item.dishSeq) : eatPackedDish(state, item);
      applyResult(featureCtx(), eaten.refuse ? { logs: [{ t: "sys", text: `  ${eaten.refuse}` }] } : eaten);
      return;
    }
    applyResult(featureCtx(), consumeItem(gameStore.getState(), item));
  }, { feature: "items.consumeItem" }), [captureUndo]);

  const handleCollectGround = useCallback((item) => applyResult(featureCtx(), () => {
    const result = pickGroundItem(gameStore.getState(), item, { tallyTime: gameStore.getState().time });
    if (!result.changes) return;
    captureUndo();
    applyResult(featureCtx(), result);
    // 拾到兵器、护具、饰物：请说书人补一段怎么拾到的（失败只少正文）
    if (result.picked) narrateGroundPickup(result.picked).catch(() => null);
  }, { feature: "items.pickGroundItem" }), [captureUndo]);

  // WO-16F-F2c：skipCaptureUndo 可选——判官链叙事后接续的交互不覆盖本回合撤销点。
  const handleNpcTrade = useCallback((npc, { skipCaptureUndo = false } = {}) => applyResult(featureCtx(), () => {
    const result = tradeWithNpc(gameStore.getState(), npc);
    // 交易被拒（如追杀令冷遇）没有 shop/changes，只是拒绝日志：不得白烧唯一撤销点。
    if (!skipCaptureUndo && (result.shop || result.changes)) captureUndo();
    if (result.shop) {
      // 日更摊刷新带来的落账（换货 room/npcState + 吆喝日志）与开摊分开应用。
      if (result.changes || result.logs?.length) applyResult(featureCtx(), { changes: result.changes, logs: result.logs });
      setTradingShop(result.shop);
    } else applyResult(featureCtx(), result);
  }, { feature: "npc.tradeWithNpc" }), [captureUndo]);

  const handleNpcLearnSkill = useCallback((npc) => applyResult(featureCtx(), () => {
    // WO-16F-F4b：谓词与 runTurn 闸门同源（judgePipelineEnabled && extractionEnabled）——
    // 错位最多退化 legacy 前置硬结算，绝不双结算。
    const cfg = sessionUiStore.getState().apiCfg;
    const deferToJudge = !!(cfg?.judgePipelineEnabled && cfg?.extractionEnabled) && !sessionUiStore.getState().gm;
    const result = learnNpcSkillLogic(gameStore.getState(), npc, { deferToJudge });
    if (result.changes) {
      captureUndo();
      setActiveTarget(npc.name);
    }
    applyResult(featureCtx(), result);
  }, { feature: "npc.learnNpcSkill" }), [captureUndo]);

  // 借阅抄录（叙事先行）：gate 纯裁在场/持卷/润笔 → AI 写求借誊抄场面 → 重裁落账；
  // AI 失败/空正文/drop 零状态（银两、时辰、抄录账本俱不变），无预制正文。
  const handleNpcCopyTome = useCallback((npc) => applyResult(featureCtx(), () => {
    const gateResult = adjudicateTomeCopy(gameStore.getState(), npc);
    if (!gateResult.changes) {
      if (gateResult.logs?.length) applyResult(featureCtx(), { logs: gateResult.logs });
      return;
    }
    setActiveTarget(npc.name);
    narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => adjudicateTomeCopy(gameStore.getState(), npc),
      narrate: (pre) => act(`借阅抄录 ${npc.name}`, [], {
        forcedEvent: pre.narrationPrompt,
        forcedEventNpc: npc.name,
        keepUndo: true,
      }),
      failText: "  笔砚未齐，心神不定——这一卷没抄成，改日再来。",
      notYetText: "  眼下抄不了这卷——人不在此处，或时机未到。",
    });
  }, { feature: "npc.copyTome" }), [act, captureUndo]);

  const handleNpcSteal = useCallback((npc) => applyResult(featureCtx(), () => {
    captureUndo();
    const state = gameStore.getState();
    if (isNpcAngry(state.varTree, npc?.name)) {
      applyResult(featureCtx(), stealFromNpc(state, npc));
      return;
    }
    const agility = state.char?.special?.身法 ?? 0;
    const _st = startTrace(`偷窃 ${npc?.name || "?"}`, `偷窃 ${npc?.name || "?"}`);
    const poolAll = npc?.carriedItems || [];
    const poolUsable = poolAll.filter(it => !it.stolen);
    traceStep(_st, "随身物池", poolUsable.length ? "info" : "block",
      poolAll.length
        ? `共${poolAll.length}件，可偷${poolUsable.length}件：${poolUsable.map(i => `${i.name}(${i.category || "?"}/${i.quality || "?"})`).join("、") || "无"}`
        : `carriedItems 为空或未固化 —— 这种情况偷不到任何物件，只可能偷到招式。若此人本该有随身物，说明固化/回填没生效。`);
    const favorability = state.varTree?.角色?.[npc?.name]?.好感度 ?? 0;
    const stealBonus = state.skills?.some((skill) => skill?.name === "讨饭手") ? 0.1 : 0;
    traceStep(_st, "身法与好感", "info",
      `身法${agility}，好感${favorability} → 成功率约 ${(stealSuccessRate(favorability, agility, stealBonus) * 100).toFixed(0)}%`);
    const result = stealFromNpc(state, npc);
    const steal = result.steal;
    if (result.kind === "blocked") {
      traceStep(_st, "判定", "block", steal?.reason || "此地没有这位人物。");
      applyResult(featureCtx(), result);
      endTrace(_st, "偷窃未进行");
      return;
    }
    traceStep(_st, "掷骰", steal.success ? "pass" : "block",
      `成功率${(steal.rate * 100).toFixed(0)}% → ${steal.success ? "得手" : "被察觉"}`);
    if (steal.success) {
      traceStep(_st, "产出分流", "info",
        `结局=${steal.outcome === null ? "对方一无所有" : steal.outcome === "move" ? "偷到招式" : "偷到物件"}`
        + (steal.outcome === "item" ? `：${steal.item.name}(${steal.item.category})` : "")
        + (steal.outcome === "move" ? `：${steal.move.name}` : ""));
    }
    if (result.noteAction) noteAction(result.noteAction);
    applyResult(featureCtx(), result);
    if (result.kind === "caught") {
      endTrace(_st, `被${npc.name}察觉，好感-${steal.favorabilityLoss}`);
    } else {
      endTrace(_st, result.kind === "empty"
        ? `得手但${npc.name}身无长物`
        : result.kind === "item" ? `顺走「${steal.item.name}」` : `偷师「${steal.move.name}」`);
    }
  }, { feature: "npc.stealFromNpc" }), [noteAction, captureUndo]);

  // 人物页送礼：物件由 GiftPicker 挑好传进来（不再弹浏览器原生输入框）。
  // 在身边（同一房间的本地人、随行与留守在此的队友）就当面送；不在此地时界面改走书信附礼，不会调到这里；这里仍兜底一句。
  const giftToCharacter = useCallback((charName, item) => applyResult(featureCtx(), () => {
    const state = gameStore.getState();
    if (!item) return;
    const npc = findPresentPerson(state, charName);
    if (!npc) {
      addLog([{ t: "sys", text: `  ${charName}不在此地——到书信里写信附礼，礼会随信送到。` }]);
      return;
    }
    captureUndo();
    setInteractMode("action");
    const handed = handOutBoxedDish(item);
    if (!handed) return;
    applyResult(featureCtx(), giftNpc(gameStore.getState(), npc, handed));
  }, { feature: "npc.giftToCharacter" }), [captureUndo]);

  const handleToggleEquip = useCallback((it) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), { changes: { inv: (v) => toggleEquip(v, it.id) } });
    noteAction("equipToggle");
  }, { feature: "equipment.toggleEquip" }), [captureUndo]);

  const claimMilestone = useCallback((charName, threshold) => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), { changes: { claimedMilestones: (prev) => new Set(prev).add(`${charName}:${threshold}`) } });
  }, { feature: "quest.claimMilestone" }), [captureUndo]);

  return {
    handleNpcLook,
    handleNpcTalk,
    handleNpcGift,
    handleInviteCompanion,
    handleRecruitNemesis,
    handleOcRecruit,
    handleGoldenEgg,
    handleStationCompanion,
    handleRecallCompanion,
    handleConsumeItem,
    handleCollectGround,
    handleNpcTrade,
    handleNpcLearnSkill,
    handleNpcCopyTome,
    handleNpcSteal,
    giftToCharacter,
    handleToggleEquip,
    claimMilestone,
  };
}
