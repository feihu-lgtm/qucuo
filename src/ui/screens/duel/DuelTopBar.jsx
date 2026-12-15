// 顶部对峙条：双方名/血条/气力点 + 中央回合徽记。

import React from "react";
import { HpBar, EnergyDots } from "./DuelBars.jsx";
import NpcAvatar from "../../components/NpcAvatar.jsx";
import { styles } from "./duelShared.js";
import { THEME_VARS } from "../../../utils/theme.js";
import { useArtTier } from "../../../store/sessionUiStore.js";
import { HeartFire } from "./Breakthrough.jsx";
import HitFloats from "./HitFloats.jsx";
import { useHitFx } from "./useHitFx.js";

export default function DuelTopBar({ npc, playerHp, playerEnergy, npcHp, npcEnergy, round, heartFire = [0, 0], playerFormName = null, npcFormName = null, npcOmen = false, onZoom }) {
  useArtTier(); // v0.24.20：订阅立绘档位（三档），切档即时重绘本组件立绘
  const playerHpPct = (playerHp[0] / playerHp[1]) * 100;
  const npcHpPct = (npcHp[0] / npcHp[1]) * 100;
  const pfx = useHitFx(playerHp[0], playerHp[1]);
  const nfx = useHitFx(npcHp[0], npcHp[1]);
  const fxCls = (fx, right) => ["dfx-card", right ? "dfx-right" : "", fx.flash === "hit" ? "is-hit" : fx.flash === "heal" ? "is-heal" : ""].filter(Boolean).join(" ");
  return (
    <div className="duel-topbar" style={styles.topBar}>
      <div style={styles.sideInfo} className={fxCls(pfx, false)}>
        <HitFloats floats={pfx.floats} />
        <div style={styles.name(THEME_VARS)}>你</div>
        <HpBar pct={playerHpPct} color={"var(--accent)"} />
        <div style={styles.hpText}>{playerHp[0]}/{playerHp[1]}</div>
        <EnergyDots value={playerEnergy[0]} color={"var(--accent)"} />
        <HeartFire value={heartFire[0]} form={playerFormName} />
      </div>
      <div style={styles.vsBadge(THEME_VARS)}><span key={round} className="dfx-round">第{round}回合</span></div>
      <div style={{ ...styles.sideInfo, textAlign: "right" }} className={fxCls(nfx, true)}>
        <HitFloats floats={nfx.floats} />
        {/* 对手立绘落像：npcArtUrl 按名查登记表，缺图降级单字印章——与人物卡同口径 */}
        <div style={styles.name(THEME_VARS)} className="duel-name-flex">
          {npc.name}<NpcAvatar name={npc.name} roomNpc={npc} size="sm"
            className={onZoom ? "dfx-zoomable" : ""}
            onClick={onZoom ? () => onZoom({ name: npc.name, npc }) : undefined}
            title={onZoom ? "点开看立绘" : undefined} />
        </div>
        <HpBar pct={npcHpPct} color="var(--red-soft)" right />
        <div style={styles.hpText}>{npcHp[0]}/{npcHp[1]}</div>
        <EnergyDots value={npcEnergy[0]} color="var(--red-soft)" right />
        <HeartFire value={heartFire[1]} form={npcFormName} omen={npcOmen} right />
      </div>
    </div>
  );
}
