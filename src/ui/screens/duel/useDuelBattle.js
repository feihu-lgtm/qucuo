// 切磋战斗的全部回合状态与结算处理（从 DuelScreen.jsx 原样下沉成 hook，
// 主组件只剩"组 props → 取状态 → 渲染区块"）。行为与原实现逐行等价。

import { useState, useRef } from "react";
import { computeEquippedStats, effectiveSpecial, mergeItemEffects } from "../../../domain/rules/economy/equipment.js";
import { MOVE_TYPE } from "../../../domain/rules/combat/moveTypes.js";
import { resolveTurn, applyEndOfTurnStatus } from "../../../domain/rules/combat/resolveTurn.js";
import { finalizeDuelRound } from "../../../domain/rules/combat/finalizeDuelRound.js";
import { decideNpcMove } from "../../../domain/rules/combat/aiDecision.js";
import { getDefaultProfile } from "../../../domain/rules/combat/personalityProfile.js";
import { createEmptyStatusSlots, applyStatus, applyMark, dispelControlDrain } from "../../../domain/rules/combat/statusEffects.js";
import { rollBattleLoot, atkFromWaigong } from "../../../domain/rules/npc/npcGeneration.js";
import { duelSpoilsAllowed } from "../../../app/combatWorld.js";
import { gameStore } from "../../../store/gameStore.js";
import { seenMoveNamesOf } from "../../../domain/rules/combat/seenMoves.js";
import { scarKindsOfNemesis } from "../../../domain/rules/nemesis/nemesisScarVuln.js";
import { nemesisFactionOf } from "../../../domain/rules/nemesis/nemesisEngine.js";
import { mergeMoveWithEquip, tickCostPenalty } from "../../../domain/rules/combat/teamBattleEngine.js";
import { playerCombatDims, npcCombatDimsIfOn } from "../../../domain/rules/combat/martialCombat.js";
import { resolveCombatBuff } from "../../../utils/buffSystem.js";
import { effectiveMaxHp } from "../../../domain/data/kungfu/qucuoKungfu.js";
import { listBattleItems, consumablePseudoMove } from "./battleItems.js";
import { addDodgeStealNote, excludeDodgeStolenItems, useDuelDodgeSteal } from "../useDuelDodgeSteal.js";
import {
  battleGatesView, idleMove, takeItemPlan, withdrawPlan, BACK_EXPOSED_MUL,
  FORMS, STILL_WATER_MAX_STACKS, absorbDamage, addHeartFire, eligibleForms, enterForm, formMove, formStats, heartFireFull,
  heartFireGain, jingHong, npcBreakStep, npcForm, startingHeartFire,
} from "../../../store/battleGatesView.js";

// 对手会不会破境：生死相搏、宿敌、首领与高手才会，寻常路人不破
const npcCanBreak = (npc) => Boolean(npc?.lethal || npc?.nemesis || npc?.isNemesis || (Number(npc?.levelCap) || 0) >= 4
  || /掌门|首领|寨主|长老|高手|宗师/.test(`${npc?.title || ""}${npc?.brief || ""}`));

// 把装备特效叠进本回合招式。原则：招式自带的标志位优先（玩家主动选的招 >
// 被动装备增益），装备只补招式尚未拥有的字段——不覆盖、不叠加数值，避免
// "神兵+强招"双倍暴力。这样一件带"内伤印"的武器，配一个本身不叠印的攻击招时，
// 攻击招也能挂上内伤印；但配一个已经自带更高层内伤印的招时，以招式的为准。
// mergeMoveWithEquip / tickCostPenalty 与 teamBattleEngine.js 共用一份实现。

export function useDuelBattle({ npc, playerChar, pendingCombatBuff, playerInv, playerMoveset, playerSkills = [], onFinish, kind = "spar" }) {
  // 战前餐 buff（消耗品系统第3步）：进场一次性应用。resolveCombatBuff 把 pendingCombatBuff
  // 规整成 { waigong, moveMul, energyBonus, hpBonusRatio }。起手血/气在这里落到初始 state 上，
  // waigong/moveMul 在每回合结算时叠进玩家攻击（见 handleSelectMove）。
  const combatBuff = resolveCombatBuff(pendingCombatBuff);
  const [playerHp, setPlayerHp] = useState(() => {
    // 内功被动叠进这一场的血量上限（此前 passiveBonus 完全没接线）。
    const baseMax = effectiveMaxHp(playerChar.hp[1], playerSkills);
    // 战前餐"开战即多一截血"：把这一场的气血上限整体抬高 hpBonusRatio 一截。
    // 起手用当前气血（不是满血）——打了多少血回主界面就是多少血。
    const boosted = Math.round(baseMax * (1 + (combatBuff.hpBonusRatio || 0) + (playerChar.manualMods?.hpMax || 0))); // COOK-12 功法气血上限
    return [Math.min(Math.round(playerChar.hp[0] * (1 + (playerChar.manualMods?.hpMax || 0))), boosted), boosted]; // 功法抬上限时当前血同比抬，满血仍满血
  });
  const [playerEnergy, setPlayerEnergy] = useState(() => {
    const start = Math.min(10, 10 + (combatBuff.energyBonus || 0));
    return [start, 10];
  });
  const [playerStatus, setPlayerStatus] = useState(createEmptyStatusSlots());
  const [playerHistory, setPlayerHistory] = useState([]);

  const npcCombat = npc.combatStats || { hp: [100, 100], energy: [10, 10], statusSlots: createEmptyStatusSlots() };
  const [npcHp, setNpcHp] = useState(npcCombat.hp);
  const [npcEnergy, setNpcEnergy] = useState(npcCombat.energy);
  const [npcStatus, setNpcStatus] = useState(npcCombat.statusSlots);
  const [npcHistory, setNpcHistory] = useState([]);

  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState("select");
  const [lastResult, setLastResult] = useState(null);
  const [outcome, setOutcome] = useState(null);
  // 复活（涅槃引 rebirthOnce）本场是否已用过，一场限一次
  const playerRebirthUsedRef = useRef(false);
  const npcRebirthUsedRef = useRef(false);
  // ── 跨回合战斗状态（本轮新增，供 resolveTurn 的读牌/蓄势/封穴/冻气特效使用）──
  // 上回合是否应对成功（afterCounterBonus 乘胜追击要读）
  const [playerLastCounter, setPlayerLastCounter] = useState(false);
  const [npcLastCounter, setNpcLastCounter] = useState(false);
  // 蓄势留给下回合的威力加成（nextAttackBonus 兑现）
  const [playerPendingAtk, setPlayerPendingAtk] = useState(0);
  const [npcPendingAtk, setNpcPendingAtk] = useState(0);
  // 封穴造成的临时耗气惩罚 {value, turns}
  const [playerCostPenalty, setPlayerCostPenalty] = useState(null);
  const [npcCostPenalty, setNpcCostPenalty] = useState(null);
  // 冻气：本回合是否被封住回气（回气招/自然回气无效）
  const [playerFrozen, setPlayerFrozen] = useState(false);
  const [npcFrozen, setNpcFrozen] = useState(false);
  // 防御被状态克穿 / 或刚用过防御 → 本回合防御失效（防御不能连用两回合）
  const [playerDefenseBroken, setPlayerDefenseBroken] = useState(false);
  const [npcDefenseBroken, setNpcDefenseBroken] = useState(false);
  // 上回合是否成功施加状态/印记（afterStatusBonus 趁中招追击要读）
  const [playerLastStatusApplied, setPlayerLastStatusApplied] = useState(false);
  const [npcLastStatusApplied, setNpcLastStatusApplied] = useState(false);
  // 连续应对成功的层数（counterStacksGrowth 越守越狠要读；一旦某回合没应对成功即清零）
  const [playerCounterStacks, setPlayerCounterStacks] = useState(0);
  const [npcCounterStacks, setNpcCounterStacks] = useState(0);
  // 敌招迷雾：对方的招式一开始全是"？"，只有被使用过才揭示、之后可详细察看
  // 以前交手见识过的招（识招账）开场就揭开
  const [revealedNpcMoves, setRevealedNpcMoves] = useState(() => {
    const known = seenMoveNamesOf(gameStore.getState().varTree, npc.name);
    return new Set((npc.moveset || []).filter((m) => known.has(m.name)).map((m) => m.id));
  });
  const [inspectMove, setInspectMove] = useState(null); // 当前正在详细察看的招式（弹层）
  // 完整的回合战报，结束时整个发给AI生成总结——不只是招式类型（那个只给AI对手做决策用），
  // 而是具体招式名+双方伤害，这样AI才能写出"谁在第几回合用什么招打赢了"这种有细节的总结。
  const [battleLog, setBattleLog] = useState([]), { dodgeStolenItems, tryStealOnDodge } = useDuelDodgeSteal();
  // ── 战斗内道具栏（消耗品系统第1步）──
  // 战斗中嗑掉的消耗品名列表，战斗结束时通过 onFinish 第五参回传父组件，从背包扣除。
  // 战斗内只支持"即时救命"类效果（A档）：回血 hpRestore、回气 energyRestore、
  // 解异常 dispel、假死保命 rebirthOnce。临时六维/战前餐这类作用于时间线的 buff
  // 在战斗外吃更合理，战斗内不列出（见下方 isBattleUsableConsumable 过滤）。
  const [usedItems, setUsedItems] = useState([]);
  const [showItemPanel, setShowItemPanel] = useState(false);
  // BATTLE-3 四门：锦囊的腹余与丹毒、抽身已试几次、收场是拱手还是抽身
  const [bellyUsed, setBellyUsed] = useState(0);
  const [pillDose, setPillDose] = useState({});
  const [withdrawAttempts, setWithdrawAttempts] = useState(0);
  const [endNote, setEndNote] = useState(null);
  // BATTLE-3 第二期 破境：双方心火、入相（含护体罡气余量、止水余下回合）、一场一次、对手示兆、惊鸿一式、过场
  const [heartFire, setHeartFire] = useState(() => [startingHeartFire(npc), startingHeartFire(npc)]);
  const [pForm, setPForm] = useState(null);
  const [nForm, setNForm] = useState(null);
  const [breakUsed, setBreakUsed] = useState(false);
  const [npcBreakUsed, setNpcBreakUsed] = useState(false);
  const [npcOmen, setNpcOmen] = useState(false);
  const [jingHongPending, setJingHongPending] = useState(false);
  const [cutIn, setCutIn] = useState(null);
  const forms = eligibleForms(playerChar);
  // 假死保命（消耗品版 rebirthOnce）：本场是否已备好续命、是否已触发
  const consumableRebirthArmedRef = useRef(false);
  const consumableRebirthUsedRef = useRef(false);

  const npcProfile = npc.personalityProfile || getDefaultProfile();
  // 本地moveset拷贝——永久成长型招式（permanentGrowthOnUse，见总纲v3
  // 第十二章）需要在战斗过程中实时累积威力，不能直接改props（React单向
  //数据流），战斗结束时把最终版本通过onFinish回传给父组件持久化。
  // 未使用博弈层招式的角色，这份拷贝跟原始moveset内容完全一致，不影响。
  const [playerMovesetLocal, setPlayerMovesetLocal] = useState(() => (playerMoveset || []).map(m => ({ ...m })));
  const [npcMovesetLocal, setNpcMovesetLocal] = useState(() => (npc.moveset || []).map(m => ({ ...m })));
  const moveset = jingHongPending ? playerMovesetLocal.map((m) => (m && !m.fromItem ? jingHong(m) : m)) : playerMovesetLocal;

  const battleItems = listBattleItems(playerInv, usedItems);
  const gates = battleGatesView({
    npc, playerChar, kind, playerInv, usedItems, bellyUsed, pillDose,
    playerHp, playerStatus, withdrawAttempts,
  });

  const [error, setError] = useState(null);

  // consumedItem：本回合玩家不是出招而是服用消耗品（战斗内道具栏）。传入时，
  // playerMove 是由该消耗品即时效果构造出的临时"疗伤型"状态招（见 handleUseItem），
  // 走完全相同的结算主体——玩家服药这回合 NPC 照常出招攻击，净值决定续航（复用项目
  // 既有"疗伤"家族的博弈设计，不新增特殊分支）。结算成功后记录进 usedItems 供扣背包。
  // opts.pre：锦囊先于招式生效（先回血再挨打）；opts.backExposed：抽身未成，对方攻招打在背后空门；
  // opts.shielded：策马未成，坐骑替你挨了这一招。
  const handleSelectMove = (playerMove, consumedItem = null, opts = {}) => {
    if (phase !== "select") return;
    setError(null);
    setPhase("resolving");
    setShowItemPanel(false);

    try {
      const npcMove = decideNpcMove(npcProfile, npcMovesetLocal, { npcHistory, npcEnergy: npcEnergy[0], forbidDefense: npcDefenseBroken });
      // 最后一道保险：decideNpcMove 已保证正常情况返回实招，但若这个NPC连moveset
      // 都是空的（数据严重残缺），它会返回null。此时不能把 undefined 送进 resolveTurn
      // （会读 move.type 崩 → 黑屏），显式抛一句能被下方catch接住的错，退回select。
      if (!npcMove) throw new Error("这个对手没有可用的招式（NPC数据残缺），已中止本回合");
      const pre = opts.pre || null;
      let hpNow = playerHp;
      let energyNow = playerEnergy;
      let statusNow = playerStatus;
      if (pre) {
        hpNow = [Math.min(playerHp[1], playerHp[0] + Math.round(playerHp[1] * (pre.hpRestore || 0))), playerHp[1]];
        energyNow = [Math.min(10, playerEnergy[0] + (playerFrozen ? 0 : (pre.energyRestore || 0))), playerEnergy[1]];
        if (pre.dispel) statusNow = dispelControlDrain(statusNow);
        if (pre.dispelMarks) statusNow = { ...statusNow, mark: null };
        if (pre.qiluan) statusNow = applyStatus(statusNow, "气乱");
      }

      // 攻击输出 = (基础攻击力+装备攻击力) × 招式倍率 × 体魄系数；
      // 防御力 = (基础防御力+装备防御力) × 防御系数(招式) × 根骨系数，从攻击输出里
      // 扣除得到最终伤害（见 resolveTurn.js 顶部注释）。基础攻击力/防御力分别由
      // 外功/内功决定（atkFromWaigong/defFromNeigong），装备攻击力/防御力则来自
      // 玩家已装备的武器/护甲；NPC 按品质档位（白绿蓝紫橙红）走 getTierPower 生成
      // baseAtk，不需要装备。
      // 装备聚合：攻防加数 + 特效标志位(equipEffects) + 六维加成
      const pStats = computeEquippedStats(playerInv || []);
      const { totalAtk: playerEquipAtk, totalDef: playerEquipDef, equipEffects: playerEquipEffects } = pStats;
      // 玩家 baseAtk 现在也上"外功梯子"（跟 NPC 同一个 atkFromWaigong 公式），
      // 不再恒为 20——这是"玩家和 NPC 战力统一"的落地。
      // 战前餐 waigong：当作临时外功点数直接叠加（进 atkFromWaigong 抬高本场基础攻击）。
      const buffedWaigong = (playerChar.waigong ?? 0) + (combatBuff.waigong || 0);
      const playerBaseAtk = Math.round(atkFromWaigong(buffedWaigong) * formStats(pForm?.form).atkMul);
      // 有效七维 = 基础(已含探索态临时buff) + 装备 sixDim + 武学被动 speedBonus
      const playerEffSpecial = effectiveSpecial(playerChar.special, playerInv || [], playerSkills);
      // 装备特效叠进本回合招式：招式自带的标志位优先（主动招 > 被动装备增益），
      // 装备只补招式没有的那些字段——mergeMoveWithEquip 见下方 helper。
      let playerMoveEquipped = mergeMoveWithEquip(playerMove, playerEquipEffects);
      // 破境：当回合第一招化惊鸿一式；入相后招式冠相字
      if (jingHongPending && !playerMove.fromItem && !playerMoveEquipped.jingHong) playerMoveEquipped = jingHong(playerMoveEquipped);
      playerMoveEquipped = formMove(playerMoveEquipped, pForm?.form);
      // 战前餐 moveMul：给攻击类招式的倍率加一截"武功发挥更强"（服药构造的疗伤型
      // 状态招不是攻击、不受影响）。
      if (combatBuff.moveMul && playerMoveEquipped.type === MOVE_TYPE.ATTACK) {
        playerMoveEquipped.baseDamageMultiplier = (playerMoveEquipped.baseDamageMultiplier ?? 1) + combatBuff.moveMul;
      }
      const sideA = {
        move: playerMoveEquipped, special: playerEffSpecial, waigong: playerChar.waigong, neigong: playerChar.neigong,
        baseAtk: playerBaseAtk, equipAtk: playerEquipAtk, equipDef: playerEquipDef, hp: hpNow, energy: energyNow, statusSlots: statusNow,
        lastCounterSuccess: playerLastCounter, pendingAtkBonus: playerPendingAtk, costPenalty: playerCostPenalty?.value ?? 0,
        lastStatusApplied: playerLastStatusApplied, counterStacks: playerCounterStacks, manualMods: playerChar.manualMods || null, shield: pForm?.shield || 0,
        martialDims: playerCombatDims(playerChar), waigongBuff: combatBuff.waigong || 0, // PR B 十七功（开关关时 undefined）
      };
      // NPC 侧：如果 NPC 带了已装备的具名 carriedItems（有 effect 的），同样叠进它的招式
      const npcEquipEffects = mergeItemEffects((npc.carriedItems || []).filter(i => i.equipped && i.effect));
      const npcMoveEquipped = formMove(mergeMoveWithEquip(npcMove, npcEquipEffects), nForm?.form);
      const sideB = {
        move: npcMoveEquipped, special: npc.special, waigong: npc.waigong, neigong: npc.neigong,
        baseAtk: Math.round((npc.baseAtk || 0) * formStats(nForm?.form).atkMul), equipAtk: npc.equipAtk, equipDef: npc.equipDef, hp: npcHp, energy: npcEnergy, statusSlots: npcStatus,
        lastCounterSuccess: npcLastCounter, pendingAtkBonus: npcPendingAtk, costPenalty: npcCostPenalty?.value ?? 0,
        lastStatusApplied: npcLastStatusApplied, counterStacks: npcCounterStacks, shield: nForm?.shield || 0,
        // WO-23C5：宿敌谱 active entry 旧伤属性（谱只读，战斗中不变，逐回合照账查）
        scarKinds: scarKindsOfNemesis(gameStore.getState().varTree?.世界?.宿敌谱, nemesisFactionOf(npc), npc.name),
        martialDims: npcCombatDimsIfOn(npc), // PR B：NPC 十七功战斗装配时临时派生
      };

      const result = resolveTurn(sideA, sideB);
      if (opts.backExposed && result.damageToA > 0) result.damageToA = Math.round(result.damageToA * BACK_EXPOSED_MUL);
      if (opts.shielded) result.damageToA = 0;
      if (pre?.note) result.notes.unshift(pre.note);
      if (opts.note) result.notes.unshift(opts.note);
      // 护体罡气先吃伤害；金刚怒目在守招回合多吃一成五
      const pAbs = absorbDamage(result.damageToA, { form: pForm?.form, shield: pForm?.shield || 0, myMoveType: playerMoveEquipped.type });
      const nAbs = absorbDamage(result.damageToB, { form: nForm?.form, shield: nForm?.shield || 0, myMoveType: npcMoveEquipped.type });
      result.damageToA = pAbs.damage;
      result.damageToB = nAbs.damage;
      if (pAbs.absorbed) result.notes.push(`护体罡气替你挡下${pAbs.absorbed}点`);
      if (nAbs.absorbed) result.notes.push(`${npc.name}周身罡气挡下${nAbs.absorbed}点`);
      addDodgeStealNote(result, playerMoveEquipped, npc.carriedItems, tryStealOnDodge);
      // 博弈层的生命消耗（selfSacrifice）跟对方伤害是两件独立的事，一起扣；疗伤回血（hpRestore）
      // 同回合一并结算——净值决定生死（一边疗伤一边挨打，回血抵掉多少算多少），并夹在 0~上限之间
      const newPlayerHp = Math.max(0, Math.min(hpNow[1], hpNow[0] - result.damageToA - result.selfHpCostA + (result.hpRestoreA || 0)));
      const newNpcHp = Math.max(0, Math.min(npcHp[1], npcHp[0] - result.damageToB - result.selfHpCostB + (result.hpRestoreB || 0)));
      // 冻气：本回合被封住回气的一方，正向能量增量（回气/应对回气）作废，只保留消耗
      let deltaA = result.energyDeltaA, deltaB = result.energyDeltaB;
      // 菩萨低眉：每回合多回一点真气、真气上限加三
      const pCap = formStats(pForm?.form).energyCap;
      const nCap = formStats(nForm?.form).energyCap;
      if (pForm?.form === "低眉") deltaA += 1;
      if (nForm?.form === "低眉") deltaB += 1;
      if (playerFrozen && deltaA > 0) deltaA = 0;
      if (npcFrozen && deltaB > 0) deltaB = 0;
      const newPlayerEnergy = Math.max(0, Math.min(pCap, energyNow[0] + deltaA));
      const newNpcEnergy = Math.max(0, Math.min(nCap, npcEnergy[0] + deltaB));

      let newPlayerStatus = statusNow;
      let newNpcStatus = npcStatus;
      // 免控（不动明王杵 immuneControl）：装备此特效者，控制/掉血/印记类状态施加全部无效
      // 学会的免控武学（冰心掌、药息）出手这一回合同样免控。
      const playerImmune = !!(playerEquipEffects?.immuneControl || playerMoveEquipped.immuneControl);
      const npcImmune = !!(npcEquipEffects?.immuneControl || npcMoveEquipped.immuneControl);
      if (result.statusAppliedToA && !playerImmune) newPlayerStatus = applyStatus(statusNow, result.statusAppliedToA);
      if (result.statusAppliedToB && !npcImmune) newNpcStatus = applyStatus(npcStatus, result.statusAppliedToB);
      // ── 印记（第三批）：叠印 / 被引爆清空 / 运功自解 ──
      // 叠印：对方状态招在我方身上积内伤印（免控者不吃印）
      if (result.markAppliedToA && !playerImmune) newPlayerStatus = applyMark(newPlayerStatus, result.markAppliedToA.name, result.markAppliedToA.stacks, result.markAppliedToA.max);
      if (result.markAppliedToB && !npcImmune) newNpcStatus = applyMark(newNpcStatus, result.markAppliedToB.name, result.markAppliedToB.stacks, result.markAppliedToB.max);
      // 被引爆清空：引爆的额外伤害已在 result.damageTo* 里结算过，这里只负责把被引爆方的印记槽清零
      if (result.markDetonatedOnA > 0) newPlayerStatus = { ...newPlayerStatus, mark: null };
      if (result.markDetonatedOnB > 0) newNpcStatus = { ...newNpcStatus, mark: null };
      // 运功自解：dispelSelf 清掉自身控制/掉血状态（不动印记）
      if (result.dispelSelfA) newPlayerStatus = dispelControlDrain(newPlayerStatus);
      if (result.dispelSelfB) newNpcStatus = dispelControlDrain(newNpcStatus);
      if (result.dispelMarksA) newPlayerStatus = { ...newPlayerStatus, mark: null };
      if (result.dispelMarksB) newNpcStatus = { ...newNpcStatus, mark: null };

      // 关键修复：applyEndOfTurnStatus 内部要用 hp[1]（最大血量）计算状态掉血比例
      // （比如"损失1/8最大气血"），之前这里只传了 statusSlots，完全没传 hp，
      // 导致 resolveTurn.js 里访问 sideA.hp[1] 直接抛 TypeError——
      // 这正是"点了武学之后就卡死"的真正根因，不是兼容性或字段名问题。
      // 止水：入菩萨低眉的一方，三回合内每回合末给对手积一层沉疴（带「破」字的攻招打中即化开）
      if (pForm?.stillWater > 0 && !npcImmune) newNpcStatus = applyMark(newNpcStatus, "沉疴", 1, STILL_WATER_MAX_STACKS);
      if (nForm?.stillWater > 0 && !playerImmune) newPlayerStatus = applyMark(newPlayerStatus, "沉疴", 1, STILL_WATER_MAX_STACKS);
      const endTick = applyEndOfTurnStatus(
        { statusSlots: newPlayerStatus, hp: [newPlayerHp, playerHp[1]] },
        { statusSlots: newNpcStatus, hp: [newNpcHp, npcHp[1]] },
      );
      let finalPlayerHp = endTick.hpAfterA;
      let finalNpcHp = endTick.hpAfterB;

      // 复活（涅槃引 rebirthOnce）：气血归零时，若装备带此特效且本场未用过，
      // 回复50%气血续命一次。用 ref 记录本场是否已触发，保证一场只复活一次。
      if (finalPlayerHp <= 0 && playerEquipEffects?.rebirthOnce && !playerRebirthUsedRef.current) {
        finalPlayerHp = Math.round(playerHp[1] * 0.5);
        playerRebirthUsedRef.current = true;
        result.notes.push("气血将尽，涅槃引骤然一热——“香未尽”，一线生机竟被这缕檀香勾了回来");
      }
      if (finalNpcHp <= 0 && npcEquipEffects?.rebirthOnce && !npcRebirthUsedRef.current) {
        finalNpcHp = Math.round(npcHp[1] * 0.5);
        npcRebirthUsedRef.current = true;
        result.notes.push("对方气血将尽，却凭一缕异香生生续住了性命");
      }

      // 心火：挨打、守住、命中都涨；荤膳与酒另添；已破境的一方不再涨
      const pGain = heartFireGain({ hpBefore: hpNow[0], hpAfter: finalPlayerHp, hpMax: playerHp[1], myMoveType: playerMoveEquipped.type,
        counterSuccess: result.counterSuccessA, statusSuccess: result.statusSuccessA, dealtDamage: result.damageToB }) + (consumedItem?.heartFire || 0);
      const nGain = heartFireGain({ hpBefore: npcHp[0], hpAfter: finalNpcHp, hpMax: npcHp[1], myMoveType: npcMoveEquipped.type,
        counterSuccess: result.counterSuccessB, statusSuccess: result.statusSuccessB, dealtDamage: result.damageToA });
      const nextPHeart = breakUsed ? 0 : addHeartFire(heartFire[0], pGain);
      const nextNHeart = npcBreakUsed ? 0 : addHeartFire(heartFire[1], nGain);
      let nextNForm = nForm ? { ...nForm, shield: nAbs.shield, stillWater: Math.max(0, (nForm.stillWater || 0) - 1) } : null;
      // 对手破境：心火满、气血过半掉下，先示兆一回合再破
      const step = npcCanBreak(npc) && finalNpcHp > 0 ? npcBreakStep({ heartFire: nextNHeart, hpRatio: finalNpcHp / npcHp[1], omen: npcOmen, used: npcBreakUsed }) : "none";
      if (step === "omen") {
        setNpcOmen(true);
        result.notes.push(`${npc.name}示兆：心火已满，下一回合将破境`);
      } else if (step === "break") {
        const f = npcForm(npc);
        nextNForm = enterForm(f, { hpMax: npcHp[1] });
        setNpcBreakUsed(true);
        setNpcOmen(false);
        setCutIn({ side: "npc", name: FORMS[f].name });
        result.notes.push(`${npc.name}破境，入${FORMS[f].name}`);
      }
      setNForm(nextNForm);
      setPForm(pForm ? { ...pForm, shield: pAbs.shield, stillWater: Math.max(0, (pForm.stillWater || 0) - 1) } : null);
      setHeartFire([nextPHeart, step === "break" ? 0 : nextNHeart]);
      if (jingHongPending && !playerMove.fromItem) setJingHongPending(false);

      setPlayerHp([finalPlayerHp, playerHp[1]]);
      setNpcHp([finalNpcHp, npcHp[1]]);
      setPlayerEnergy([newPlayerEnergy, pCap]);
      setNpcEnergy([newNpcEnergy, nCap]);
      setPlayerStatus(endTick.statusSlotsA);
      setNpcStatus(endTick.statusSlotsB);
      setPlayerHistory(h => [...h, playerMove.type]);
      setNpcHistory(h => [...h, npcMove.type]);
      // 永久成长型招式（permanentGrowthOnUse）在本地moveset拷贝里累加威力，
      // 不用等战斗结束——万一这场没打完就撤退，已经涨过的威力这场内依然
      // 保留生效（只是不会持久化出这场战斗，见onFinish那边的说明）。
      if (result.moveGrowthA) {
        setPlayerMovesetLocal(prev => prev.map(m =>
          m.id === result.moveGrowthA.moveId
            ? { ...m, baseDamageMultiplier: (m.baseDamageMultiplier ?? 1) + result.moveGrowthA.delta }
            : m
        ));
      }
      if (result.moveGrowthB) {
        setNpcMovesetLocal(prev => prev.map(m =>
          m.id === result.moveGrowthB.moveId
            ? { ...m, baseDamageMultiplier: (m.baseDamageMultiplier ?? 1) + result.moveGrowthB.delta }
            : m
        ));
      }
      // permanentCostReductionOnUse：越用越便宜，在本地moveset拷贝里累减能耗（最低1）
      if (result.moveCostReductionA) {
        setPlayerMovesetLocal(prev => prev.map(m =>
          m.id === result.moveCostReductionA.moveId
            ? { ...m, energyCost: Math.max(1, (m.energyCost ?? 2) - result.moveCostReductionA.delta) } : m));
      }
      if (result.moveCostReductionB) {
        setNpcMovesetLocal(prev => prev.map(m =>
          m.id === result.moveCostReductionB.moveId
            ? { ...m, energyCost: Math.max(1, (m.energyCost ?? 2) - result.moveCostReductionB.delta) } : m));
      }

      // ── 跨回合状态推进 ──
      // 应对成功记忆（供下回合乘胜追击）
      setPlayerLastCounter(result.counterSuccessA);
      setNpcLastCounter(result.counterSuccessB);
      // 施加成功记忆（供下回合 afterStatusBonus 趁中招追击）
      // 对方免控时没真中招，不给趁中招追击。
      setPlayerLastStatusApplied(result.statusSuccessA && !npcImmune);
      setNpcLastStatusApplied(result.statusSuccessB && !playerImmune);
      // 连续应对层数（counterStacksGrowth）：本回合成功则累加，中断则清零
      setPlayerCounterStacks(result.counterSuccessA ? playerCounterStacks + 1 : 0);
      setNpcCounterStacks(result.counterSuccessB ? npcCounterStacks + 1 : 0);
      // 蓄势：本回合消耗掉旧的，再存入这回合新蓄的
      setPlayerPendingAtk(result.pendingAtkBonusToA);
      setNpcPendingAtk(result.pendingAtkBonusToB);
      // 冻气：本回合的冻结已在上面结算完，清掉；再存入对方这回合施加的冻结（作用于下回合）
      setPlayerFrozen(result.freezeEnergyToA);
      setNpcFrozen(result.freezeEnergyToB);
      // 封穴耗气惩罚：已有的减一回合、到期清除；再叠加对方这回合施加的新惩罚
      setPlayerCostPenalty(tickCostPenalty(playerCostPenalty, result.costPenaltyToA));
      setNpcCostPenalty(tickCostPenalty(npcCostPenalty, result.costPenaltyToB));
      // 防御不能连用：这回合用了防御 → 下回合防御失效；被状态克穿门户大开同理
      setPlayerDefenseBroken(playerMove.type === MOVE_TYPE.DEFENSE || result.defenseBrokenA);
      setNpcDefenseBroken(npcMove.type === MOVE_TYPE.DEFENSE || result.defenseBrokenB);

      const roundResult = finalizeDuelRound(result, endTick, {
        hpAfterA: [finalPlayerHp, playerHp[1]], hpAfterB: [finalNpcHp, npcHp[1]], nameA: playerChar.name || "你", nameB: npc.name,
      });
      setLastResult({ ...roundResult, playerMove, npcMove });
      // 对方这一招被使用了 → 揭示，之后玩家可详细察看
      setRevealedNpcMoves(prev => { const n = new Set(prev); n.add(npcMove.id); return n; });
      setBattleLog(log => [...log, {
        round,
        playerMove: playerMoveEquipped,
        npcMove,
        result: roundResult,
        playerEnergyLeft: newPlayerEnergy, npcEnergyLeft: newNpcEnergy,
      }]);
      // 注：每回合的 AI 说书已移除——反代限流（1分钟5次），一场切磋六七回合会打爆额度。
      // 改为只在战斗结束打包发一次「整场战报」（见 MudRPG onFinish 的 act 调用），
      // 逐回合仍有系统结算文字（notes）保底可读，不依赖 AI。

      // 服药回合结算成功 → 登记这件消耗品，战斗结束时从背包扣除。假死保命类
      // （_armRebirth）不产生即时数值，只是把本场"续命一次"的开关备好，真正生效
      // 在下方 finalPlayerHp<=0 的判定里。
      // 出过一招，抽身累计清零（宝可梦口径）
      if (!playerMove.fromItem && playerMove.type === MOVE_TYPE.ATTACK) setWithdrawAttempts(0);
      if (consumedItem) {
        setUsedItems(prev => [...prev, consumedItem.name]);
        if (consumedItem.kind === "丹药") setPillDose(d => ({ ...d, [consumedItem.name]: (d[consumedItem.name] || 0) + 1 }));
        else if (consumedItem.bellyCost) setBellyUsed(b => b + consumedItem.bellyCost);
        if (consumedItem._armRebirth) consumableRebirthArmedRef.current = true;
      }

      // 假死保命（消耗品 rebirthOnce）：血将尽时，若本场服过假死药且尚未触发，
      // 保留 1 点气血续命一次。与装备版涅槃引各自独立计数，可叠一次保险。
      if (finalPlayerHp <= 0 && consumableRebirthArmedRef.current && !consumableRebirthUsedRef.current) {
        finalPlayerHp = 1;
        consumableRebirthUsedRef.current = true;
        setPlayerHp([1, playerHp[1]]);
        result.notes.push("气息将绝，怀中那枚灰丸药力发作——心跳慢得摸不出，却硬是吊住了这条命");
      }

      setPhase("result");

      if (finalPlayerHp <= 0 || finalNpcHp <= 0) {
        setOutcome(finalNpcHp <= 0 ? "win" : "lose");
      }
    } catch (e) {
      // 结算过程中任何一步出错，之前会导致 phase 卡在 "resolving"——
      // 而 resolving 这个状态本身没有对应的UI渲染，表现就是"技能栏消失、
      // 界面无反应、也不结算"。现在把错误显式抛给玩家看，并退回 select
      // 阶段让玩家能重新选择，而不是死在一个没有任何按钮的空白状态。
      console.error("切磋回合结算出错", e);
      setError(e?.message || "回合结算时发生未知错误");
      setPhase("select");
    }
  };

  // 战斗内服用一件消耗品：把它的即时效果翻译成一个临时的"疗伤型"状态招，
  // 交给 handleSelectMove 走正常回合结算——服药这回合玩家不攻击，NPC 照常出招，
  // 净值决定续航（跟项目既有"疗伤"招式一个模型）。只处理 A 档即时效果：
  //   hpRestore（比例回血）/ energyRestore（回气）/ 解异常（dispelSelf）/ 假死保命（armRebirth）。
  // BATTLE-3 锦囊：丹药照丹药自带、膳食照菜谱自带的数值，先于招式生效；占腹余、计丹毒。
  // 这一回合你只顾着吃，出的是一个空招，对方照常出手。
  const handleUseItem = (invItem) => {
    if (phase !== "select") return;
    const plan = takeItemPlan(invItem, { bellyUsed, pillDose, round, takenSoFar: usedItems.length, frozen: playerFrozen });
    if (!plan.ok) return;
    handleSelectMove(idleMove(`服「${invItem.name}」`), { name: invItem.name, _armRebirth: plan.armRebirth, kind: plan.kind, bellyCost: plan.bellyCost, heartFire: plan.heartFire }, { pre: plan.pre });
  };
  void consumablePseudoMove; // 旧的服药构造保留给 2v2 团战与既有测试，单挑改走锦囊

  // BATTLE-3 第二期 破境：心火满、本场未破、能入这一路，即入相（不占回合），当回合第一招化惊鸿一式
  const canBreak = phase === "select" && !breakUsed && heartFireFull(heartFire[0]) && forms.length > 0;
  const handleBreakthrough = (form) => {
    if (!canBreak || !forms.includes(form)) return;
    setPForm(enterForm(form, { hpMax: playerHp[1] }));
    if (form === "低眉") setPlayerEnergy(([cur]) => [cur, formStats(form).energyCap]);
    setBreakUsed(true);
    setHeartFire(([, n]) => [0, n]);
    setJingHongPending(true);
    setCutIn({ side: "player", name: FORMS[form].name });
  };

  // BATTLE-3 抽身与拱手：切磋拱手当场认输；抽身按成算掷一次，退成即收场，退不成白费一回合
  const handleWithdraw = (methodId) => {
    if (phase !== "select" || !gates.withdraw.allowed) return;
    const plan = withdrawPlan(gates.withdraw, methodId, { npcName: npc.name, round, attempts: withdrawAttempts + 1 });
    if (!plan) return;
    if (plan.itemName) setUsedItems(prev => [...prev, plan.itemName]);
    if (plan.yield || plan.success) {
      setEndNote(plan.yield ? "yield" : "withdraw");
      setOutcome(plan.yield ? "lose" : "withdraw");
      setLastResult(null);
      setPhase("result");
      return;
    }
    setWithdrawAttempts(withdrawAttempts + 1);
    handleSelectMove(idleMove(plan.label), null, { backExposed: !plan.shielded, shielded: plan.shielded, note: plan.note });
  };

  const handleContinue = () => {
    if (outcome) {
      setPhase("over");
      return;
    }
    setRound(r => r + 1);
    setPhase("select");
    setLastResult(null);
  };

  const handleClose = () => {
    // 赢了才有掉落——参照参考实现里"战斗结束把结果摘要抛给外层容器"的思路，
    // 这里不在DuelScreen内部直接改玩家的钱/背包（DuelScreen不该知道MudRPG的
    // 完整状态结构），只计算掉落内容，交给外层的onFinish去真正应用状态变更。
    // B16：普通切磋点到为止不掉东西——只给生死战/宿敌/敌对局预掷战利品。
    const loot = outcome === "win" && duelSpoilsAllowed(gameStore.getState(), npc, { lethal: !!npc.lethal })
      ? rollBattleLoot(excludeDodgeStolenItems(npc, dodgeStolenItems))
      : null;

    // 完整战报交给外层——MudRPG.jsx 有 apiCfg/callModel，由它异步请求AI写总结
    // （谁在第几回合用了什么招、最后怎么分出胜负），不在这里裁决文字内容。
    // 第四个参数：永久成长型招式（permanentGrowthOnUse）这场战斗里累积
    // 的威力增长，父组件据此把玩家的 char.moveset 更新成这份最终版本，
    // 不这样做的话，玩家这场打出来的成长下场战斗就会消失，跟"永久"这个
    // 名字自相矛盾。NPC那边的成长不做持久化——大概率不会再遇到同一个
    // NPC第二次，持久化的收益远小于额外维护一套NPC存档结构的成本。
    // 第五参 usedItems：战斗内嗑掉的消耗品名列表，交给父组件从背包扣除。
    // 无论胜负/中途撤退都要扣——药已经吃进肚子了，不会因为输了而吐出来。
    onFinish?.(outcome, loot, battleLog, playerMovesetLocal, usedItems, playerHp, dodgeStolenItems);
  };

  return {
    // 区块组件要读的状态
    playerHp, playerEnergy, npcHp, npcEnergy, round, phase, outcome,
    battleLog, error, moveset, battleItems, showItemPanel, gates, endNote,
    heartFire, pForm, nForm, npcOmen, cutIn, canBreak, breakUsed, jingHongPending,
    formOptions: forms.map((f) => FORMS[f]),
    npcMovesetLocal, revealedNpcMoves, inspectMove, playerDefenseBroken, combatBuff,
    // 区块组件要调的处理
    setShowItemPanel, setInspectMove,
    handleSelectMove, handleUseItem, handleWithdraw, handleBreakthrough, clearCutIn: () => setCutIn(null), handleContinue, handleClose,
  };
}
