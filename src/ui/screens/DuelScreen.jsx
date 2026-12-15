// 切磋战斗界面
// 布局参照传统回合制对战游戏的信息组织方式（双方血条对峙+中央VS+底部技能栏），
// 视觉语言用曲措乡自己的水墨主题（tokens.css 的 CSS 变量），不是抄二次元卡通美术，
// 只是复用"血条在哪、技能在哪、回合提示在哪"这套久经考验的信息层级。
//
// 结构：useDuelBattle 持有全部回合状态与结算处理，本组件只做调度+拼装；
// 展示区块拆在 duel/ 目录（对峙条/操作区/战报流/察看弹层/血条气力/出招按钮）。

import React, { useEffect, useState } from "react";
import { useDuelBattle } from "./duel/useDuelBattle.js";
import DuelTopBar from "./duel/DuelTopBar.jsx";
import DuelOpPanel from "./duel/DuelOpPanel.jsx";
import DuelLog from "./duel/DuelLog.jsx";
import { MoveInspect } from "./duel/MoveInspect.jsx";
import { styles } from "./duel/duelShared.js";
import { BreakthroughCutIn } from "./duel/Breakthrough.jsx";
import { enterCombatUi } from "../../store/sessionUiStore.js";
import PortraitZoom from "./duel/PortraitZoom.jsx";

// TYPE_ICON / HpBar / EnergyDots / MoveButton / MoveInspect 同时导出给
// TeamDuelScreen.jsx（2v2团战界面）复用——纯展示组件，不含任何1v1状态逻辑。
export { TYPE_ICON } from "./duel/duelShared.js";
export { HpBar, EnergyDots } from "./duel/DuelBars.jsx";
export { MoveButton } from "./duel/MoveButton.jsx";
export { MoveInspect } from "./duel/MoveInspect.jsx";

// kind：spar（默认，点到为止的切磋）/ fight（地宫遭遇战）/ boss（镇宫首领战），只影响胜负标语与收尾按钮措辞。
export default function DuelScreen({ npc, playerChar, pendingCombatBuff, playerInv, playerMoveset, playerSkills = [], onFinish, kind = "spar" }) {
  useEffect(() => enterCombatUi(), []);
  const b = useDuelBattle({ npc, playerChar, pendingCombatBuff, playerInv, playerMoveset, playerSkills, onFinish, kind });
  const selecting = b.phase === "select";
  const [zoom, setZoom] = useState(null);

  return (
    <div className="mobile-duel-root duel-solo-root" style={styles.overlay}>
      <div className="mobile-duel-panel duel-solo-panel" style={{ ...styles.container, background: "var(--bg-panel)", border: `1px solid var(--border)` }}>

        {/* ── 血/气条（保留）：双方对峙状态 ── */}
        <DuelTopBar
          npc={npc} round={b.round}
          playerHp={b.playerHp} playerEnergy={b.playerEnergy}
          npcHp={b.npcHp} npcEnergy={b.npcEnergy}
          heartFire={b.heartFire} npcOmen={b.npcOmen}
          playerFormName={b.pForm ? (b.pForm.form === "怒目" ? "金刚怒目" : "菩萨低眉") : null}
          npcFormName={b.nForm ? (b.nForm.form === "怒目" ? "金刚怒目" : "菩萨低眉") : null}
          onZoom={setZoom}
        />

        {/* ── 上半：操作区 ── */}
        <DuelOpPanel
          kind={kind}
          npc={npc}
          selecting={selecting} phase={b.phase} outcome={b.outcome} error={b.error}
          round={b.round} combatBuff={b.combatBuff}
          moveset={b.moveset} playerEnergy={b.playerEnergy} playerDefenseBroken={b.playerDefenseBroken}
          onSelectMove={b.handleSelectMove} onInspect={b.setInspectMove}
          battleItems={b.battleItems} onUseItem={b.handleUseItem}
          gates={b.gates} onWithdraw={b.handleWithdraw} endNote={b.endNote}
          canBreak={b.canBreak} formOptions={b.formOptions} onBreak={b.handleBreakthrough} jingHongPending={b.jingHongPending}
          npcMovesetLocal={b.npcMovesetLocal} revealedNpcMoves={b.revealedNpcMoves}
          onContinue={b.handleContinue} onClose={b.handleClose}
        />

        {/* ── 下半：MUD形式的结算展示 ── */}
        <DuelLog battleLog={b.battleLog} npc={npc} />
      </div>

      <BreakthroughCutIn cutIn={b.cutIn} onDone={b.clearCutIn} />
      <PortraitZoom target={zoom} onClose={() => setZoom(null)} />

      {b.inspectMove && (
        <MoveInspect move={b.inspectMove} onClose={() => b.setInspectMove(null)} />
      )}
    </div>
  );
}
