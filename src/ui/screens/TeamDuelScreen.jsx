// 团战切磋界面（玩家 + 随行伙伴们 vs 1~2个对手；无伙伴时玩家单挑两人也走这里）
// ============================================================================
// 状态管理基于 teamBattleEngine.js 的单位数组结构（不照抄 DuelScreen.jsx 那种
// player/npc 平铺 useState——2v2 会让状态变量翻倍以上，不可维护）。
// 本组件只负责三件事：
//   ① 收集本回合每个存活单位的行动意图 {move, targetId}（玩家/雪豹手动选或
//      托管AI选；敌方AI选目标随机分散——都已与作者确认的规则）；
//   ② 集齐后调一次 runTeamTurn()，把更新后的单位数组写回 state，渲染 turnLog；
//   ③ checkBattleOver() 判定胜负，结束后把整场经过打包给外层 onFinish
//      （MudRPG.jsx 的同一个 handler，逐回合文字喂给主叙事AI写整场战报）。
// 招式相克/伤害/状态判定全部在 resolveTurn.js（经 teamBattleEngine 调度），
// 这里不做任何数值裁决——跟 DuelScreen.jsx 的分工一致。
// ============================================================================

import React, { useState, useRef, useEffect } from "react";
import { MOVE_TYPE } from "../../domain/rules/combat/moveTypes.js";
import { runTeamTurn, decideUnitMove, decideUnitTarget, checkBattleOver } from "../../domain/rules/combat/teamBattleEngine.js";
import { FIELD_MAX, refillField, refillAllyField, PLAYER_UNIT_ID } from "../../domain/rules/combat/gauntlet.js";
import { GauntletRelay } from "./duel/GauntletRelay.jsx";
import { buildPlayerUnit, buildLeopardUnit, buildEnemyUnit } from "../../domain/rules/combat/teamUnits.js";
import { gameStore } from "../../store/gameStore.js";
import { seenMoveNamesOf } from "../../domain/rules/combat/seenMoves.js";
import { scarKindsOfNemesis } from "../../domain/rules/nemesis/nemesisScarVuln.js";
import { nemesisFactionOf } from "../../domain/rules/nemesis/nemesisEngine.js";
import { rollBattleLoot } from "../../domain/rules/npc/npcGeneration.js";
import { duelSpoilsAllowed } from "../../app/combatWorld.js";
import { resolveCombatBuff } from "../../utils/buffSystem.js";
import { MoveButton, MoveInspect, TYPE_ICON } from "./DuelScreen.jsx";
import TeamUnitCard from "./duel/TeamUnitCard.jsx";
import PortraitZoom from "./duel/PortraitZoom.jsx";
import { styles } from "./duel/teamDuelStyles.js";
import { addTeamDodgeStealNotes, excludeDodgeStolenItems, useDuelDodgeSteal } from "./useDuelDodgeSteal.js";
import { THEME_VARS } from "../../utils/theme.js";
import { formatClashFact } from "../../domain/rules/combat/clashFact.js";
import { enterCombatUi } from "../../store/sessionUiStore.js";

// COOK-5 道具行样式（提升为常量——内联 style={{}} 棘轮只减不增，视觉与目标按钮一致）
const ITEM_ROW_LABEL_STYLE = { fontSize: "var(--fs-xs)", color: "var(--text-dim)", flexShrink: 0 };
const itemBtnStyle = (chosen) => ({
  cursor: "pointer", fontSize: "var(--fs-xs)", padding: "3px 10px", borderRadius: 0, userSelect: "none",
  color: chosen ? "var(--bg)" : "var(--accent)",
  background: chosen ? "var(--accent)" : "transparent",
  border: "1px solid var(--accent)",
});
// COOK-5 团战道具栏：最小数据接线（视觉样式复用既有 style 对象，不新增样式）
import { battleItemKind, listTeamBattleItems, resolveItemIntents } from "../../domain/rules/combat/battleItems.js";
import BattleGates from "./duel/BattleGates.jsx";
import { BreakthroughBar, BreakthroughCutIn, HeartFire } from "./duel/Breakthrough.jsx";
import { addHeartFire, enterForm, formMove, heartFireFull, idleMove, jingHong, startingHeartFire } from "../../store/battleGatesView.js";
import {
  applyTeamBreak, reserveCounters, rollTeamWithdraw, shareSoup, shieldPost, shieldPre, stillWaterTick, teamFormOptions, teamHeartGain,
  teamSatchelView, teamTakePlan, teamWithdrawView,
} from "../../store/teamGatesView.js";
export default function TeamDuelScreen({ enemies, companions = [], allyQueue = [], playerChar, pendingCombatBuff, playerInv, playerMoveset, onFinish , playerSkills = [] }) {
  useEffect(() => enterCombatUi(), []);
  const fightKind = enemies?.[0]?.lethal ? "lethal" : enemies?.[0]?.forcedHostile ? "hostile" : "spar";
  // 战前餐 buff：跟 DuelScreen 同一套进场应用（waigong/气血上限进玩家单位装配，
  // moveMul 在出招时叠进攻击招倍率——见下方 pickMoveForUnit）。
  const combatBuff = resolveCombatBuff(pendingCombatBuff);

  // COMP-1 己方统一 FIELD_MAX 守卫：场上至多 FIELD_MAX 人（主角 + 1 出战伙伴），
  // 溢出伙伴与同行替补（allyQueue）一律进 allyQueueRef，出战伙伴倒下后原位接力，彻底杜绝五打二。
  const [initialAllies] = useState(() => [
    buildPlayerUnit({ playerChar, playerInv, playerMoveset, combatBuff, playerSkills }),
    ...companions.map(buildLeopardUnit),
    ...allyQueue.map(buildLeopardUnit),
  ]);
  const [allyUnits, setAllyUnits] = useState(() => initialAllies.slice(0, FIELD_MAX));
  const allyQueueRef = useRef(initialAllies.slice(FIELD_MAX));
  // WO-23C5：装配时按谱注入旧伤属性（谱只读，战斗中不变）；无谱/非五势力空数组零效果
  // COMBAT-3 车轮战：场上至多 FIELD_MAX 人，其余排队，倒下一人原位替补（≤2 人时队列为空，旧行为不变）
  const [initialEnemies] = useState(() => (enemies || []).map((n, i) => ({
    ...buildEnemyUnit(n, i),
    scarKinds: scarKindsOfNemesis(gameStore.getState().varTree?.世界?.宿敌谱, nemesisFactionOf(n), n.name),
  })));
  const [enemyUnits, setEnemyUnits] = useState(() => initialEnemies.slice(0, FIELD_MAX));
  const enemyQueueRef = useRef(initialEnemies.slice(FIELD_MAX));

  const [round, setRound] = useState(1), { dodgeStolenItems, tryStealOnDodge } = useDuelDodgeSteal();
  const [phase, setPhase] = useState("select"); // select | result | over
  const [outcome, setOutcome] = useState(null); // win | lose | draw
  // 选招向导：player → leopard（第一位伙伴）→ ready。玩家已倒下时开场直接跳过 player 段；
  // 伙伴托管/已倒下时 leopard 段自动跳过（见下方 needLeopardPick）。
  const [stage, setStage] = useState(() => "player");
  const [playerIntent, setPlayerIntent] = useState(null); // {move, targetId}
  const [leopardIntent, setLeopardIntent] = useState(null);
  const [leopardAuto, setLeopardAuto] = useState(true); // 第一位伙伴托管：按各自战斗性格自行出招（默认）
  const [error, setError] = useState(null);
  const [inspectMove, setInspectMove] = useState(null);
  const [zoom, setZoom] = useState(null); // 点头像放大看立绘
  // 敌招迷雾：对方的招式一开始全是"？"，用过才揭示（按敌方单位id分别记录）；
  // 以前交手见识过的招（识招账）开场就揭开
  const [revealed, setRevealed] = useState(() => {
    const vt = gameStore.getState().varTree;
    const m = new Map();
    for (const u of initialEnemies) {
      const known = seenMoveNamesOf(vt, u.name);
      const ids = (u.movesetLocal || []).filter((mv) => known.has(mv.name)).map((mv) => mv.id);
      if (ids.length) m.set(u.id, new Set(ids));
    }
    return m;
  });
  // rounds：逐回合战报（渲染用 + 结束时打包给外层）
  const [rounds, setRounds] = useState([]);
  const [usedItems, setUsedItems] = useState([]); // COOK-5：已用道具名列表，结束随 onFinish 第五参真扣背包
  const battleItems = listTeamBattleItems(playerInv, usedItems);
  // BATTLE-3 双打四门与破境：每人腹余与丹毒、暗器掷数、抽身次数、收场措辞；全队一排心火、一场一次破境
  const [bellyByUnit, setBellyByUnit] = useState({});
  const [doseByUnit, setDoseByUnit] = useState({});
  const [throwsUsed, setThrowsUsed] = useState(0);
  const [withdrawAttempts, setWithdrawAttempts] = useState(0);
  const [endNote, setEndNote] = useState(null);
  const [teamHeart, setTeamHeart] = useState(() => startingHeartFire(enemies?.[0]));
  const [breakUsed, setBreakUsed] = useState(false);
  const [broken, setBroken] = useState(null);
  const [jingHongFor, setJingHongFor] = useState(null);
  const [cutIn, setCutIn] = useState(null);

  // 按真实身份取玩家单位（id = "player"），不按 0 号位
  const playerUnit = allyUnits.find((u) => u.id === PLAYER_UNIT_ID) || allyUnits[0];
  const leopardUnit = allyUnits[1]; // 第一位伙伴（变量名沿用雪豹时代）；无伙伴时为 undefined
  // 借刀请来的临时随从：只按自己的路数出手，不听调遣（恒托管，开关不出）
  const leopardLocked = !!leopardUnit?.tempAlly;
  const leopardIsAuto = leopardAuto || leopardLocked;
  const autoAllyUnits = allyUnits.slice(2); // 其余伙伴恒托管
  const partnerName = leopardUnit?.name || "队友";
  const aliveEnemies = enemyUnits.filter(u => u.alive);
  const needPlayerPick = playerUnit?.alive;
  const needLeopardPick = !!leopardUnit?.alive && !leopardIsAuto;
  // 当前阶段的初始段（本回合从哪一段开始）：玩家活着先玩家，否则雪豹，都不行就 ready
  const firstStage = () => (needPlayerPick ? "player" : needLeopardPick ? "leopard" : "ready");

  // MUD结算日志自动滚到底
  const logRef = useRef(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [rounds.length]);

  // 选招：给"当前在选的那个单位"登记意图。只剩一个存活敌人时自动锁定目标
  // （已与作者确认：不用玩家再点一次）；多于一个时必须显式选目标——
  // 防御招也要指定"防的是谁"（裸奔规则，见 teamBattleEngine.js 文件头）。
  const pickMoveForUnit = (which, move) => {
    if (phase !== "select") return;
    const autoTarget = aliveEnemies.length === 1 ? aliveEnemies[0].id : null;
    if (which === "player") setPlayerIntent({ move, targetId: autoTarget });
    else setLeopardIntent({ move, targetId: autoTarget });
  };
  const pickItemForUnit = (which, invItem) => {
    if (phase !== "select") return;
    const item = invItem?.item || invItem;
    const kind = battleItemKind(item);
    if (!kind) return;
    const autoTarget = aliveEnemies.length === 1 ? aliveEnemies[0].id : null;
    let defaultSupportTarget = which === "player" ? playerUnit.id : leopardUnit?.id;
    if (kind !== "throw" && !teamTakePlan(item, defaultSupportTarget, { bellyByUnit, doseByUnit }).ok) {
      const alt = allyUnits.find((u) => u.alive && teamTakePlan(item, u.id, { bellyByUnit, doseByUnit }).ok);
      if (alt) defaultSupportTarget = alt.id;
    }
    const intent = { useItem: { item, targetId: kind === "throw" ? autoTarget : defaultSupportTarget } };
    if (which === "player") setPlayerIntent(intent);
    else setLeopardIntent(intent);
  };
  const pickTargetForUnit = (which, targetId) => {
    if (phase !== "select") return;
    if (which === "player") setPlayerIntent(prev => prev?.useItem ? { useItem: { ...prev.useItem, targetId } } : prev ? { ...prev, targetId } : prev);
    else setLeopardIntent(prev => prev?.useItem ? { useItem: { ...prev.useItem, targetId } } : prev ? { ...prev, targetId } : prev);
  };

  // 各段是否已备齐：玩家段=玩家无行动能力 或 playerIntent有招且(单敌自动锁 或 已选目标)
  const intentReady = (it) => it?.useItem
    ? (battleItemKind(it.useItem.item) !== "throw" || it.useItem.targetId != null || aliveEnemies.length === 1)
    : (it?.move && (it.targetId != null || aliveEnemies.length === 1));
  const playerReady = !needPlayerPick || intentReady(playerIntent);
  const leopardReady = !needLeopardPick || intentReady(leopardIntent);

  // 出击：集齐全部存活单位意图，调一次 runTeamTurn 结算本回合
  // opts.playerIdle：抽身未成，这一回合主角出空招
  const handleResolve = (opts) => {
    if (phase !== "select") return;
    const o = opts && opts.playerIdle ? opts : {};
    setError(null);
    try {
      const intents = {};
      const plans = [];
      // 工作副本逐条校验并预留同回合计数，防止两人同回合吃爆腹余、错算丹毒或超三掷上限
      const workBelly = { ...bellyByUnit };
      const workDose = Object.fromEntries(Object.entries(doseByUnit).map(([k, v]) => [k, { ...v }]));
      let workThrows = throwsUsed;
      // 锦囊：按受食者算腹余与丹毒，丹毒折算后的物件副本才进引擎
      const planUse = (unitId, use) => {
        const eaterId = battleItemKind(use.item) === "throw" ? unitId : (use.targetId || unitId);
        const plan = teamTakePlan(use.item, eaterId, { bellyByUnit: workBelly, doseByUnit: workDose, throwsUsed: workThrows });
        if (!plan.ok) throw new Error(plan.reason);
        if (plan.bellyCost) workBelly[eaterId] = (workBelly[eaterId] || 0) + plan.bellyCost;
        if (plan.kind === "丹药") {
          workDose[eaterId] = { ...(workDose[eaterId] || {}), [use.item.name]: ((workDose[eaterId] || {})[use.item.name] || 0) + 1 };
        }
        if (plan.kind === "暗器") workThrows += 1;
        plans.push({ ...plan, actorId: unitId, eaterId, name: use.item.name });
        return plan.item;
      };
      if (playerUnit.alive && o.playerIdle) {
        intents[playerUnit.id] = { move: idleMove(o.label || "抽身未成"), targetId: aliveEnemies[0]?.id ?? null };
      } else if (playerUnit.alive && playerIntent?.useItem) {
        const use = playerIntent.useItem;
        const item = planUse(playerUnit.id, { ...use, targetId: use.targetId ?? (battleItemKind(use.item) === "throw" ? null : playerUnit.id) });
        intents[playerUnit.id] = { move: null, targetId: null, useItem: { item, targetId: use.targetId ?? aliveEnemies[0]?.id ?? playerUnit.id } };
      } else if (playerUnit.alive && playerIntent?.move) {
        let move = playerIntent.move;
        // 战前餐 moveMul：攻击招倍率加一截"武功发挥更强"（跟 DuelScreen 同一处理点）
        if (combatBuff.moveMul && move.type === MOVE_TYPE.ATTACK) {
          move = { ...move, baseDamageMultiplier: (move.baseDamageMultiplier ?? 1) + combatBuff.moveMul };
        }
        intents[playerUnit.id] = { move, targetId: playerIntent.targetId ?? aliveEnemies[0]?.id ?? null };
      }
      // 托管单位：第一位伙伴（托管时）+ 其余伙伴。按各自战斗性格选招，随机选目标，不配合玩家战术
      const autoUnits = [...(leopardUnit?.alive && leopardIsAuto ? [leopardUnit] : []), ...autoAllyUnits.filter(u => u.alive)];
      for (const u of autoUnits) {
        const bs = { npcHistory: u.history, npcEnergy: u.energy[0], forbidDefense: u.defenseBroken };
        const move = decideUnitMove(u, bs);
        if (!move) throw new Error(`${u.name}没有可用的招式（数据残缺），已中止本回合`);
        intents[u.id] = { move, targetId: decideUnitTarget(aliveEnemies) };
      }
      if (leopardUnit?.alive && !leopardIsAuto && leopardIntent?.useItem) {
        const use = leopardIntent.useItem;
        let item;
        try {
          item = planUse(leopardUnit.id, { ...use, targetId: use.targetId ?? (battleItemKind(use.item) === "throw" ? null : leopardUnit.id) });
        } catch (err) {
          // 同伴的单与主角的单合起来超限：清掉同伴这一单、退回同伴那一步重选，不让回合卡死
          setLeopardIntent(null);
          setStage("leopard");
          throw err;
        }
        intents[leopardUnit.id] = { move: null, targetId: null, useItem: { item, targetId: use.targetId ?? aliveEnemies[0]?.id ?? leopardUnit.id } };
      } else if (leopardUnit?.alive && !leopardIsAuto && leopardIntent?.move) {
        intents[leopardUnit.id] = { move: leopardIntent.move, targetId: leopardIntent.targetId ?? aliveEnemies[0]?.id ?? null };
      }
      for (const e of aliveEnemies) {
        const bs = { npcHistory: e.history, npcEnergy: e.energy[0], forbidDefense: e.defenseBroken };
        const move = decideUnitMove(e, bs);
        if (!move) throw new Error(`${e.name}没有可用的招式（数据残缺），已中止本回合`);
        intents[e.id] = { move, targetId: decideUnitTarget(allyUnits.filter(u => u.alive)) };
      }

      // 破境：当回合第一招化惊鸿一式；入相者的招式冠相字
      if (jingHongFor && intents[jingHongFor]?.move) intents[jingHongFor] = { ...intents[jingHongFor], move: jingHong(intents[jingHongFor].move) };
      if (broken && intents[broken.unitId]?.move) intents[broken.unitId] = { ...intents[broken.unitId], move: formMove(intents[broken.unitId].move, broken.form) };

      // COOK-5：道具意图先落定（耗当回合行动、效果入现有状态槽），再交引擎结算
      const pre = resolveItemIntents({ allyField: allyUnits, enemyField: enemyUnits, intents });
      const consumedActors = new Set(pre.itemLogs.filter((l) => !l.itemUse?.undelivered).map((l) => l.actor?.id).filter(Boolean));
      const committedPlans = plans.filter((p) => consumedActors.has(p.actorId));
      // 同席：羹汤在双打里场上两人同饮
      let preAlly = pre.allyField;
      for (const plan of committedPlans) {
        if (!plan.shared) continue;
        const shared = shareSoup(preAlly, plan.item, plan.eaterId);
        preAlly = shared.allyField;
        if (shared.log) pre.itemLogs.push(shared.log);
      }
      // 护体罡气：挂在 unit.shield 上交引擎独立扣减，回合后回收余盾
      const shieldHolder = broken?.shield ? preAlly.find((u) => u.id === broken.unitId) : null;
      const turn = runTeamTurn(shieldPre(preAlly, broken?.unitId, broken?.shield || 0), pre.enemyField, pre.intents);
      const turnLog = turn.turnLog;
      const post = shieldPost(turn.updatedAlly, broken?.unitId, shieldHolder ? broken.shield : 0);
      let updatedAlly = post.allies;
      let updatedEnemy = turn.updatedEnemy;
      if (shieldHolder && post.shield < broken.shield) turnLog.push({ skipped: true, actor: { id: broken.unitId, name: shieldHolder.name }, reason: "", text: `护体罡气替${broken.unitId === playerUnit.id ? "你" : shieldHolder.name}挡下${broken.shield - post.shield}点` });
      // 菩萨低眉：每回合多回一点真气；止水罩全场，敌方各积一层沉疴
      if (broken?.form === "低眉") {
        updatedAlly = updatedAlly.map((u) => (u.id === broken.unitId && u.alive ? { ...u, energy: [Math.min(u.energy[1], u.energy[0] + 1), u.energy[1]] } : u));
        if (broken.stillWater > 0) updatedEnemy = stillWaterTick(updatedEnemy);
      }
      if (broken) setBroken({ ...broken, shield: post.shield, stillWater: Math.max(0, (broken.stillWater || 0) - 1) });
      if (jingHongFor && intents[jingHongFor]?.move) setJingHongFor(null);
      // 心火（全队一排）：已破境后不再涨
      if (!breakUsed) {
        const food = committedPlans.reduce((sum, p) => sum + (p.heartFire || 0), 0);
        setTeamHeart(addHeartFire(teamHeart, teamHeartGain({ before: allyUnits, after: updatedAlly, turnLog, allyIds: allyUnits.map((u) => u.id), food })));
      }
      // 锦囊记账：仅对引擎实际消耗的行动落账；出过一招，抽身累计清零
      if (committedPlans.length) {
        setBellyByUnit((prev) => { const next = { ...prev }; for (const p of committedPlans) if (p.bellyCost) next[p.eaterId] = (next[p.eaterId] || 0) + p.bellyCost; return next; });
        setDoseByUnit((prev) => { const next = { ...prev }; for (const p of committedPlans) if (p.kind === "丹药") next[p.eaterId] = { ...(next[p.eaterId] || {}), [p.name]: ((next[p.eaterId] || {})[p.name] || 0) + 1 }; return next; });
        const throwsNow = committedPlans.filter((p) => p.kind === "暗器").length;
        if (throwsNow) setThrowsUsed((n) => n + throwsNow);
      }
      if (intents[playerUnit.id]?.move?.type === MOVE_TYPE.ATTACK && !o.playerIdle) setWithdrawAttempts(0);
      turnLog.unshift(...pre.itemLogs);
      if (o.note) turnLog.unshift({ skipped: true, actor: { id: playerUnit.id, name: playerUnit.name }, reason: "", text: o.note });
      if (pre.usedItemNames.length) setUsedItems(prev => [...prev, ...pre.usedItemNames]);

      // 已用招式类型历史（avoidRepeat 决策依据）：引擎 {...unit} 展开保留 history 字段，
      // 这里把本回合各单位真正用掉的类型 append 上去
      const withHist = (units) => units.map(u => intents[u.id]?.move
        ? { ...u, history: [...(u.history || []), intents[u.id].move.type] }
        : u);
      // 己方替补只补同伴空位，玩家那一格倒了也留着（Review 修：替补顶进 0 号位被当成玩家结算）
      const { field: nextAlly, queue: nextAllyQueue } = refillAllyField(withHist(updatedAlly), allyQueueRef.current);
      allyQueueRef.current = nextAllyQueue;
      const { field: nextEnemy, queue: enemyQueue } = refillField(withHist(updatedEnemy), enemyQueueRef.current);
      enemyQueueRef.current = enemyQueue;
      setAllyUnits(nextAlly);
      setEnemyUnits(nextEnemy);

      // 敌招揭示：敌方单位这轮用了什么招，对应招式位揭开（之后可详细察看）
      setRevealed(prev => {
        const next = new Map(prev);
        for (const e of turnLog) {
          if (e.skipped) continue;
          const owner = nextEnemy.find(u => u.id === e.actor.id && u.side === "enemy");
          if (!owner) continue;
          const mv = owner.movesetLocal.find(m => m.name === e.actor.move.name);
          if (!mv) continue;
          next.set(owner.id, new Set([...(next.get(owner.id) || []), mv.id]));
        }
        return next;
      });

      // 本回合战报文字：渲染用 + 结束时打包给外层（teamText 单行格式，
      // MudRPG onFinish 的逐回合系统日志和AI整场战报都直接复用这行文字）
      const lines = turnLog.map(e => {
        if (e.skipped && e.text) return { ...e, notes: [], statusLog: [] };
        if (e.itemUse) {
          const who = e.actor?.id === playerUnit.id ? "你" : e.actor?.name;
          return { ...e, notes: [], statusLog: [], text: `${who}使出${e.itemUse.item}${e.itemUse.kind === "throw" ? `掷向${e.itemUse.target}` : ""}，${(e.itemUse.facts || []).join("，")}。` };
        }
        addTeamDodgeStealNotes([e], playerUnit.id, playerIntent?.move, { id: enemyUnits[0]?.id, carriedItems: enemies[0]?.carriedItems }, tryStealOnDodge);
        // BATTLE-1 战报行：「谁以什么招打谁，谁怎么招架，打中多少/反被震伤多少」，玩家一律称「你」，
        // 回气守势这类不伤人的招写「运起」；不再出「占了上风」「同门相撞」这类系统用语。
        const who = (u) => (u?.id === playerUnit.id ? "你" : u?.name);
        if (e.skipped) return { ...e, text: e.text || `${who(e.actor)}这一击落了空（${e.reason}）。`, notes: [], statusLog: [] };
        const { actor, target, result } = e;
        // BATTLE-2：交叉动作矩阵出句——每个动作分句带显式主语，趁隙打断写明是谁用什么招，
        // 倒下紧跟致命一击；占位留点数，promptFact 只给档位喂说书人。
        const clash = formatClashFact({
          a: { name: actor.name, isPlayer: actor.id === playerUnit.id, move: actor.move, hp: result.hpAfterA },
          b: { name: target.name, isPlayer: target.id === playerUnit.id, move: target.move, hp: result.hpAfterB },
          dmgToA: result.damageToA, dmgToB: result.damageToB, healA: result.hpRestoreA, healB: result.hpRestoreB,
          statusToA: result.statusAppliedToA, statusToB: result.statusAppliedToB,
          redirected: !!e.targetRedirected, fightKind,
          critA: !!result.critA, critB: !!result.critB, softA: result.softCounterA > 0, softB: result.softCounterB > 0,
        });
        const rename = (n) => (n === actor.name ? who(actor) : n === target.name ? who(target) : n);
        return {
          ...e, result: { ...result, nameA: who(actor), nameB: who(target), worseName: rename(result.worseName) },
          notes: result.notes,
          statusLog: [...result.statusLogA, ...result.statusLogB],
          text: clash.placeholder,
          promptFact: clash.promptFact,
        };
      });
      setRounds(prev => [...prev, { round, lines }]);

      const over = checkBattleOver(nextAlly, nextEnemy);
      if (over) setOutcome(over);
      setPhase("result");
    } catch (e) {
      // 跟 DuelScreen 同一个兜底哲学：结算出错不死在空白阶段，显式抛给玩家并可重选
      console.error("2v2回合结算出错", e);
      setError(e?.message || "回合结算时发生未知错误");
    }
  };

  // BATTLE-3 双打抽身与拱手：切磋拱手当场认输；抽身按己方均值对敌方最高身法掷，退不成主角这一回合出空招
  const withdrawView = teamWithdrawView({
    fightKind, enemies, allies: allyUnits, foes: enemyUnits, attempts: withdrawAttempts, usedItems, playerInv, playerStatus: playerUnit?.statusSlots,
  });
  const handleTeamWithdraw = (methodId) => {
    if (phase !== "select" || !withdrawView.allowed) return;
    if (withdrawView.label === "拱手") { setEndNote("yield"); setOutcome("lose"); setPhase("result"); return; }
    const m = withdrawView.methods.find((x) => x.id === methodId);
    if (!m) return;
    if (m.itemName) setUsedItems((prev) => [...prev, m.itemName]);
    if (rollTeamWithdraw({ odds: m.odds, npcName: enemies?.[0]?.name || "", round, attempts: withdrawAttempts + 1 })) {
      setEndNote("withdraw"); setOutcome("withdraw"); setPhase("result");
      return;
    }
    setWithdrawAttempts((n) => n + 1);
    handleResolve({ playerIdle: true, label: m.label, note: "抽身未成：本回合空过" });
  };

  // BATTLE-3 双打破境：全队一排心火满、本场未破，给主角或同伴入相；气脉相通，场上己方真气补满
  const formOptions = breakUsed ? [] : teamFormOptions(allyUnits);
  const canBreak = phase === "select" && !breakUsed && heartFireFull(teamHeart) && formOptions.length > 0;
  const handleTeamBreak = (optionId) => {
    if (!canBreak) return;
    const option = formOptions.find((f) => f.id === optionId);
    const [unitId, form] = String(optionId).split(":");
    const unit = allyUnits.find((u) => u.id === unitId);
    if (!option || !unit?.alive) return;
    setAllyUnits(applyTeamBreak(allyUnits, unitId, form));
    setBroken({ unitId, ...enterForm(form, { hpMax: unit.hp[1] }) });
    setBreakUsed(true);
    setTeamHeart(0);
    setJingHongFor(unitId);
    setCutIn({ side: "player", name: option.name.split(" · ")[0] });
  };

  const handleContinue = () => {
    if (outcome) { setPhase("over"); return; }
    setRound(r => r + 1);
    setPlayerIntent(null);
    setLeopardIntent(null);
    setStage(firstStage());
    setPhase("select");
  };

  const handleClose = () => {
    // 掉落只从主敌（enemies[0]）身上roll——跟1v1同一个 rollBattleLoot；
    // draw 按"罢手"处理（外层 outcome 三分支：win/lose/其他=不了了之）。
    // B16：普通切磋不夺物，生死战/宿敌/敌对局照掉。
    const loot = outcome === "win" && duelSpoilsAllowed(gameStore.getState(), enemies[0], { lethal: !!enemies[0]?.lethal })
      ? rollBattleLoot(excludeDodgeStolenItems(enemies[0], dodgeStolenItems))
      : null;
    const battleLog = rounds.flatMap(r => r.lines.map(l => ({ ...l, round: r.round, teamText: l.text, narration: null })));
    // 永久成长型招式的威力累积在玩家单位的 movesetLocal 里，回传外层持久化
    // （跟 DuelScreen 第四参同一约定）；COOK-5：第五参 usedItems 真扣背包。
    onFinish?.(outcome === "draw" ? null : outcome, loot, battleLog, playerUnit.movesetLocal, usedItems, playerUnit.hp, dodgeStolenItems);
  };

  const selecting = phase === "select";
  const pickingUnit = stage === "player" ? playerUnit : stage === "leopard" ? leopardUnit : null;
  const pickingMoveset = pickingUnit?.movesetLocal || [];
  const pickingIntent = stage === "player" ? playerIntent : leopardIntent;
  const pickingMoveChosen = !!pickingIntent?.move || !!pickingIntent?.useItem;
  const pickingIsThrow = !!pickingIntent?.useItem && battleItemKind(pickingIntent.useItem.item) === "throw";
  const pickingNeedTarget = pickingMoveChosen && aliveEnemies.length > 1 && (!pickingIntent?.useItem || pickingIsThrow);
  // 出招面板（四门里「出招」一门点开后的内容）
  const movesGrid = (
    <div style={styles.moveGrid}>
                {pickingMoveset.map((move, i) => {
                  const blockedByRepeat = move.type === MOVE_TYPE.DEFENSE && pickingUnit?.defenseBroken;
                  const chosen = pickingIntent?.move?.id === move.id;
                  return (
                    <div key={move.id || i} style={chosen ? { outline: `2px solid var(--accent)`, borderRadius: 0 } : undefined}>
                      <MoveButton move={move}
                        disabled={move.energyCost > (pickingUnit?.energy?.[0] ?? 0) || blockedByRepeat}
                        onClick={() => pickMoveForUnit(stage, move)}
                        onInspect={() => setInspectMove({ ...move, side: stage === "player" ? "你" : partnerName })} />
                    </div>
                  );
                })}
              </div>
  );

  return (
    <div className="mobile-duel-root" style={styles.overlay}>
      <div className="mobile-duel-panel" style={{ ...styles.container, background: "var(--bg-panel)", border: `1px solid var(--border)` }}>

        {/* ── 双方单位状态：我方2（玩家+雪豹） vs 敌方1~2 ── */}
        <div style={styles.teamsRow}>
          <div style={styles.teamCol}>
            {allyUnits.map(u => (
              <TeamUnitCard key={u.id} unit={u} color={u.id === "player" ? "var(--accent)" : "var(--violet)"} onZoom={setZoom} />
            ))}
          </div>
          <div style={styles.vsCol(THEME_VARS)}>
            <span key={round} className="dfx-round">第{round}回合</span>
            <HeartFire value={teamHeart} form={broken ? (broken.form === "怒目" ? "金刚怒目" : "菩萨低眉") : null} />
          </div>
          <div style={styles.teamCol}>
            {enemyUnits.map(u => (
              <TeamUnitCard key={u.id} unit={u} color="var(--red-soft)" right onZoom={setZoom} />
            ))}
          </div>
        </div>

        {/* 切片 5：车轮战接力条——敌方超过场上上限时显示替补队列与已倒下人数 */}
        <GauntletRelay total={initialEnemies.length} field={enemyUnits} queue={enemyQueueRef.current} fieldMax={FIELD_MAX} />

        {/* ── 上半：操作区（选招向导 → 出击）── */}
        <div style={styles.opSection}>
          <div style={styles.sectionLabel(THEME_VARS)}>
            {!selecting
              ? (outcome ? (endNote === "withdraw" ? "◆ 你们抽身而去" : endNote === "yield" ? "◆ 你拱手认输" : outcome === "win" ? "◆ 切磋已分胜负" : outcome === "lose" ? "◆ 你落败了" : "◆ 两败俱伤") : "◆ 结算中")
              : stage === "player" ? "◆ 你的出招"
              : stage === "leopard" ? `◆ ${partnerName}的出招`
              : "◆ 本回合就绪"}
            {selecting && leopardUnit?.alive && !leopardLocked && (
              <span
                onClick={() => { setLeopardAuto(v => !v); setLeopardIntent(null); if (stage === "leopard") setStage(firstStage()); }}
                title={`托管=${partnerName}按自己的路数自行出招选目标；手动=你替${partnerName}选招选目标`}
                style={{ float: "right", cursor: "pointer", fontSize: "var(--fs-2xs)", color: leopardAuto ? "var(--text-dim)" : "var(--violet)", border: `1px solid ${leopardAuto ? "var(--border)" : "var(--violet)"}`, borderRadius: 0, padding: "1px 7px" }}
              >{partnerName}：{leopardAuto ? "托管中" : "手动"}</span>
            )}
          </div>

          {selecting && stage !== "ready" && (
            <>
              {error && <div style={styles.warnLine}>⚠ 上一回合结算出错：{error}（可重新出招）</div>}
              {pickingUnit?.defenseBroken && <div style={styles.hintLine(THEME_VARS)}>{stage === "player" ? "你" : partnerName}守势已露，此回合不可再守，须变招</div>}
              {round === 1 && (combatBuff.waigong || combatBuff.moveMul || combatBuff.hpBonusRatio) ? (
                <div style={styles.hintLine(THEME_VARS)}>
                  战前一餐，药力正盛：{[
                    combatBuff.hpBonusRatio ? `气血+${Math.round(combatBuff.hpBonusRatio * 100)}%` : null,
                    combatBuff.waigong ? `外功+${combatBuff.waigong}` : null,
                    combatBuff.moveMul ? `招式威力+${combatBuff.moveMul}` : null,
                  ].filter(Boolean).join("，")}
                </div>
              ) : null}

              {/* BATTLE-3 破境：全队心火满时亮出，可给主角或同伴 */}
              <BreakthroughBar canBreak={canBreak} formOptions={formOptions} onBreak={handleTeamBreak} jingHongPending={Boolean(jingHongFor)} />
              {/* BATTLE-3 四门：出招 · 锦囊 · 易位 · 抽身；同伴那一步不出抽身（由你下令） */}
              <BattleGates
                moveCount={pickingMoveset.length}
                satchel={teamSatchelView(playerInv, usedItems, pickingUnit?.id, {
                  ...(stage === "leopard" ? reserveCounters({ bellyByUnit, doseByUnit, throwsUsed }, playerIntent?.useItem, playerUnit.id) : { bellyByUnit, doseByUnit, throwsUsed }),
                  aliveAllyIds: allyUnits.filter((u) => u.alive).map((u) => u.id),
                })}
                onUseItem={(item) => pickItemForUnit(stage, item)}
                withdraw={stage === "player" ? withdrawView : { allowed: false, label: "抽身", reason: "由你下令抽身" }}
                onWithdraw={handleTeamWithdraw}
                swapHint="倒下自有候阵接位"
                renderMoves={() => movesGrid}
              />
              {/* 喂同伴：选了丹药或膳食后，点给谁吃（按各自腹余/丹毒显示可用性） */}
              {pickingIntent?.useItem && battleItemKind(pickingIntent.useItem.item) !== "throw" && allyUnits.filter((u) => u.alive).length > 1 && (
                <div style={styles.targetRow}>
                  <span style={ITEM_ROW_LABEL_STYLE}>{`「${pickingIntent.useItem.item.name}」给谁：`}</span>
                  {allyUnits.filter((u) => u.alive).map((u) => {
                    const recPlan = teamTakePlan(pickingIntent.useItem.item, u.id, { bellyByUnit, doseByUnit });
                    const label = u.id === playerUnit.id ? "你" : u.name;
                    return (
                      <span key={u.id} className="mobile-duel-control"
                        onClick={() => recPlan.ok && pickTargetForUnit(stage, u.id)}
                        title={recPlan.ok ? "" : recPlan.reason}
                        style={itemBtnStyle((pickingIntent.useItem.targetId || pickingUnit?.id) === u.id)}>
                        {recPlan.ok ? label : `${label}（${recPlan.reason}）`}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* 选目标：多于一个存活敌人时必选（防御招也要指定防谁）；单敌自动锁定 */}
              {pickingNeedTarget && (
                <div style={styles.targetRow}>
                  <span style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", flexShrink: 0 }}>
                    {pickingIsThrow ? "掷谁：" : pickingIntent?.move?.type === MOVE_TYPE.DEFENSE ? "防谁：" : "打谁："}
                  </span>
                  {aliveEnemies.map(e => (
                    <span key={e.id} className="mobile-duel-control"
                      onClick={() => pickTargetForUnit(stage, e.id)}
                      style={{
                        cursor: "pointer", fontSize: "var(--fs-xs)", padding: "3px 10px", borderRadius: 0, userSelect: "none",
                        color: pickingIntent?.targetId === e.id ? "var(--bg)" : "var(--red-soft)",
                        background: pickingIntent?.targetId === e.id ? "var(--red-soft)" : "transparent",
                        border: "1px solid var(--red-soft)",
                      }}>{e.name}（{e.hp[0]}/{e.hp[1]}）</span>
                  ))}
                </div>
              )}

              {/* 段推进：玩家段备齐→雪豹段（或就绪）；雪豹段备齐→就绪 */}
              <div style={styles.continueRow}>
                {stage === "player" && playerReady && (needLeopardPick
                  ? <span onClick={() => setStage("leopard")} style={styles.continueBtn(THEME_VARS)}>{partnerName}出招 ▸</span>
                  : <span onClick={() => setStage("ready")} style={styles.continueBtn(THEME_VARS)}>就绪 ▸</span>)}
                {stage === "player" && !playerReady && needPlayerPick && (
                  <span style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)" }}>选好招式{pickingNeedTarget ? "与目标" : ""}后继续</span>
                )}
                {stage === "leopard" && (
                  <>
                    {leopardReady
                      ? <span onClick={() => setStage("ready")} style={styles.continueBtn(THEME_VARS)}>就绪 ▸</span>
                      : <span style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)" }}>替{partnerName}选好招式{pickingNeedTarget ? "与目标" : ""}后继续</span>}
                    <span onClick={() => setStage("player")} style={{ marginLeft: 12, fontSize: "var(--fs-xs)", color: "var(--text-dim)", cursor: "pointer" }}>◂ 回改你的招</span>
                  </>
                )}
              </div>
            </>
          )}

          {selecting && stage === "ready" && (
            <div style={{ textAlign: "center" }}>
              <div style={styles.hintLine(THEME_VARS)}>
                {playerUnit.alive && playerIntent?.move ? `你使「${playerIntent.move.name}」${aliveEnemies.length > 1 ? `击向${enemyUnits.find(e => e.id === playerIntent.targetId)?.name || "?"}` : ""}` : "你已无法行动"}
                {leopardUnit?.alive ? `　·　${partnerName}${leopardIsAuto ? (leopardLocked ? "临时助拳，自行出手" : "自行出招") : leopardIntent?.move ? `使「${leopardIntent.move.name}」${aliveEnemies.length > 1 ? `击向${enemyUnits.find(e => e.id === leopardIntent.targetId)?.name || "?"}` : ""}` : "待定"}` : ""}
                {autoAllyUnits.filter(u => u.alive).map(u => `　·　${u.name}自行出招`).join("")}
              </div>
              {error && <div style={styles.warnLine}>⚠ 上一回合结算出错：{error}（可重新出击）</div>}
              <div style={styles.continueRow}>
                <span onClick={handleResolve} style={styles.continueBtn(THEME_VARS)}>出击 ▸</span>
                {(needPlayerPick || needLeopardPick) && (
                  <span onClick={() => setStage(firstStage())} style={{ marginLeft: 12, fontSize: "var(--fs-xs)", color: "var(--text-dim)", cursor: "pointer" }}>◂ 回改</span>
                )}
              </div>
            </div>
          )}

          {phase === "result" && !outcome && (
            <div style={styles.continueRow}><span onClick={handleContinue} style={styles.continueBtn(THEME_VARS)}>下一回合 ▸</span></div>
          )}
          {phase === "result" && outcome && (
            <div style={styles.continueRow}><span onClick={handleContinue} style={styles.continueBtn(THEME_VARS)}>结束切磋</span></div>
          )}
          {phase === "over" && (
            <div style={styles.continueRow}><span onClick={handleClose} style={styles.continueBtn(THEME_VARS)}>关闭</span></div>
          )}

          {/* 敌招迷雾：每个敌方单位各自一排，用过才揭示 */}
          {selecting && enemyUnits.map(e => (
            <div key={e.id}>
              <div style={styles.enemyStripLabel(THEME_VARS)}>{e.name}的招式（用过才可察看）</div>
              <div style={styles.enemyStrip}>
                {e.movesetLocal.map((m, i) => {
                  const isRev = (revealed.get(e.id) || new Set()).has(m.id);
                  return (
                    <div key={m.id || i}
                      onClick={isRev ? () => setInspectMove({ ...m, side: e.name }) : undefined}
                      style={styles.enemyChip(THEME_VARS, isRev)}
                      title={isRev ? "点击详细察看" : "尚未见识过这一招"}>
                      {isRev ? `${TYPE_ICON[m.type]} ${m.name}` : "？ 未知"}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* ── 下半：MUD形式的结算展示 ── */}
        <div style={styles.logSection} ref={logRef}>
          {rounds.length === 0 && <div style={styles.logHint(THEME_VARS)}>——{allyUnits.map(u => u.name).join("与")}拉开架势，静待第一招——</div>}
          {rounds.map(r => (
            <div key={r.round} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: "var(--fs-xs)", color: "var(--accent)" }}>▸ 第 {r.round} 回合</div>
              {r.lines.map((l, i) => (
                <div key={i} style={{ marginTop: 2 }}>
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--text)" }}>{l.text}</div>
                  {(l.notes || []).map((n, j) => (
                    <div key={j} style={{ fontSize: "var(--fs-sm)", color: "var(--text-dim)" }}>{n}。</div>
                  ))}
                  {(l.statusLog || []).map((s, j) => (
                    <div key={"s" + j} style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)" }}>{s}</div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <BreakthroughCutIn cutIn={cutIn} onDone={() => setCutIn(null)} />

      <PortraitZoom target={zoom} onClose={() => setZoom(null)} />
      {inspectMove && (
        <MoveInspect move={inspectMove} onClose={() => setInspectMove(null)} />
      )}
    </div>
  );
}
