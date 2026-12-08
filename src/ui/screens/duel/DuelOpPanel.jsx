// 上半操作区：阶段标语、出招网格、战斗内道具栏、敌招迷雾条、推进按钮。

import React from "react";
import { MOVE_TYPE } from "../../../domain/rules/combat/moveTypes.js";
import { MoveButton } from "./MoveButton.jsx";
import { TYPE_ICON, styles } from "./duelShared.js";
import { THEME_VARS } from "../../../utils/theme.js";
import BattleGates from "./BattleGates.jsx";
import { BreakthroughBar } from "./Breakthrough.jsx";

// 胜负标语与收尾按钮按战斗性质分档（#667）：切磋是点到为止（不伤人命，但赢了照样有战利品）；地宫遭遇战与镇宫首领战
// 是真打，赢了即清场/通关——沿用「切磋已分胜负」会让玩家以为没打出结果。
export const DUEL_WORDING = Object.freeze({
  spar: { win: "◆ 切磋已分胜负", lose: "◆ 你落败了", end: "结束切磋", close: "关闭" },
  fight: { win: "◆ 敌手已败，此处清场", lose: "◆ 你落败了", end: "收刀", close: "离开战圈" },
  boss: { win: "◆ 镇宫首领伏诛——地宫已打通", lose: "◆ 你不敌镇宫首领", end: "收刀", close: "清点战利品" },
});

export default function DuelOpPanel({
  kind = "spar",
  npc,
  selecting, phase, outcome, error, round, combatBuff,
  moveset, playerEnergy, playerDefenseBroken, onSelectMove, onInspect,
  battleItems, onUseItem,
  gates = null, onWithdraw, endNote = null,
  canBreak = false, formOptions = [], onBreak, jingHongPending = false,
  npcMovesetLocal, revealedNpcMoves,
  onContinue, onClose,
}) {
  const wording = DUEL_WORDING[kind] || DUEL_WORDING.spar;
  // BATTLE-3：抽身而去与拱手认输各有收场措辞
  const endLabel = endNote === "withdraw" ? "◆ 你抽身而去" : endNote === "yield" ? "◆ 你拱手认输" : null;
  const usableMoves = moveset.filter((m) => !(m.energyCost > playerEnergy[0]) && !(m.type === MOVE_TYPE.DEFENSE && playerDefenseBroken)).length;
  const movesNode = selecting ? (
    <MovesPanel npc={npc} moveset={moveset} playerEnergy={playerEnergy} playerDefenseBroken={playerDefenseBroken}
      onSelectMove={onSelectMove} onInspect={onInspect} npcMovesetLocal={npcMovesetLocal} revealedNpcMoves={revealedNpcMoves} />
  ) : null;
  return (
    <div className="duel-op" style={styles.opSection}>
      <div style={styles.sectionLabel(THEME_VARS)}>
        {selecting ? "◆ 请拿主意" : outcome ? (endLabel || (outcome === "win" ? wording.win : wording.lose)) : "◆ 结算中"}
      </div>

      {selecting && (
        <>
          {error && <div style={styles.warnLine}>⚠ 上一回合结算出错：{error}（已重置，可重新出招）</div>}
          {moveset.length === 0 && <div style={styles.warnLine}>招式数据尚未就绪，请退出重新发起切磋</div>}
          {playerDefenseBroken && <div style={styles.hintLine(THEME_VARS)}>守势已露，此回合不可再守，须变招</div>}
          {round === 1 && (combatBuff.waigong || combatBuff.moveMul || combatBuff.energyBonus || combatBuff.hpBonusRatio) ? (
            <div style={styles.hintLine(THEME_VARS)}>
              战前一餐，药力正盛：{[
                combatBuff.hpBonusRatio ? `气血+${Math.round(combatBuff.hpBonusRatio * 100)}%` : null,
                combatBuff.energyBonus ? `起手真气+${combatBuff.energyBonus}` : null,
                combatBuff.waigong ? `外功+${combatBuff.waigong}` : null,
                combatBuff.moveMul ? `招式威力+${combatBuff.moveMul}` : null,
              ].filter(Boolean).join("，")}
            </div>
          ) : null}
          {/* BATTLE-3 四门：出招 · 锦囊 · 易位 · 抽身，原地变换（旧的可展开道具栏退役） */}
          {/* BATTLE-3 第二期 破境：心火满时在四门上沿亮出 */}
          <BreakthroughBar canBreak={canBreak} formOptions={formOptions} onBreak={onBreak} jingHongPending={jingHongPending} />
          <BattleGates
            moveCount={usableMoves}
            satchel={gates?.satchel}
            onUseItem={onUseItem}
            withdraw={gates?.withdraw}
            onWithdraw={onWithdraw}
            renderMoves={() => movesNode}
          />
        </>
      )}

      {phase === "result" && !outcome && (
        <div style={styles.continueRow}><span onClick={onContinue} style={styles.continueBtn(THEME_VARS)}>下一回合 ▸</span></div>
      )}
      {phase === "result" && outcome && (
        <div style={styles.continueRow}><span onClick={onContinue} style={styles.continueBtn(THEME_VARS)}>{wording.end}</span></div>
      )}
      {phase === "over" && (
        <div style={styles.continueRow}><span onClick={onClose} style={styles.continueBtn(THEME_VARS)}>{wording.close}</span></div>
      )}
    </div>
  );
}

// 出招面板（四门里「出招」一门点开后的内容）：招式网格 + 敌招迷雾条
function MovesPanel({ npc, moveset, playerEnergy, playerDefenseBroken, onSelectMove, onInspect, npcMovesetLocal, revealedNpcMoves }) {
  const moveButtons = moveset.map((move, i) => {
    const blockedByRepeat = move.type === MOVE_TYPE.DEFENSE && playerDefenseBroken;
    return (
      <MoveButton key={move.id || i} move={move}
        disabled={move.energyCost > playerEnergy[0] || blockedByRepeat} onClick={() => onSelectMove(move)}
        onInspect={() => onInspect({ ...move, side: "你" })} />
    );
  });
  // 敌招迷雾：用过才揭示，可点开详细察看
  const enemyChips = npcMovesetLocal.map((m, i) => {
    const revealed = revealedNpcMoves.has(m.id);
    return (
      <div key={m.id || i}
        onClick={revealed ? () => onInspect({ ...m, side: npc.name }) : undefined}
        style={styles.enemyChip(THEME_VARS, revealed)}
        title={revealed ? "点击详细察看" : "尚未见识过这一招"}>
        {revealed ? `${TYPE_ICON[m.type]} ${m.name}` : "？ 未知"}
      </div>
    );
  });
  return (
    <>
      <div className="duel-move-grid" style={styles.moveGrid}>{moveButtons}</div>
      <div style={styles.enemyStripLabel(THEME_VARS)}>{npc.name}的招式（用过才可察看）</div>
      <div style={styles.enemyStrip}>{enemyChips}</div>
    </>
  );
}
