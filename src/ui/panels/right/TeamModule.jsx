import { npcAffectionLabel } from "../../../domain/rules/prompt/mvu.js";
import React, { useState } from "react";
import { unlockedCompanions, activeCompanionKey, companionNpcEntry } from "../../../domain/rules/companion/companion.js";
import { companionEquipmentOf } from "../../../domain/rules/companion/companionEquip.js";
import CompanionGearPanel from "./CompanionGearPanel.jsx";
import { INNER_MAP, getDistrictAnchor, getPublicInnerRoomNames } from "../../../domain/rules/map/innerMap.js";
import { setActiveNpcMenu } from "../../../store/sessionUiStore.js";
import NpcAvatar from "../../components/NpcAvatar.jsx";

// 留守落点清单：每个据点的锚点房（玩家进据点实际落脚的房间，如 鱼定村→村口）
// + 全部公共内层房；私宅/上锁房不列——把队友塞进别人家里说不过去。
const STATION_SPOTS = Object.keys(INNER_MAP).flatMap((d) => [
  { district: d, roomId: getDistrictAnchor(d) || d, roomName: getDistrictAnchor(d) || d, label: d },
  ...getPublicInnerRoomNames(d).map((r) => ({ district: d, roomId: r, roomName: r, label: `${d}·${r}` })),
]);

// dungeonLock（副本三栏外壳传入的只读锁）：副本里不许派人留守（派出去就召不回来）；交手中换人、给同伴换装也锁住。
export default function TeamModule({ companionState, varTree, onSwitchCompanion, onStationCompanion, inv = [], room = null, onCompanionEquip, dungeonLock = null }) {
  const combatLock = Boolean(dungeonLock?.inCombat);
  const stationLock = Boolean(dungeonLock?.active);
  const [gearOpen, setGearOpen] = useState(null); // 展开装备三槽的队友 key（同一时刻只展开一位）
  if (!unlockedCompanions(companionState).length) return null;
  // 队伍栏：已解锁的队友都列出来，点头像换出战（单槽互斥）。
  // 【为什么要能换】战斗引擎是 2v2，同时只带一个；明日香入队时会自动顶掉雪豹，
  // 玩家得有地方换回去，否则等于永久失去雪豹。
  const activeKey = activeCompanionKey(companionState);
  const BRIEF = {
    snowLeopard: "格桑的雪豹，通体雪白的灵兽，随行在侧",
    asuka: "红衣长枪的女侠，自称本女侠，跟你从心灵之海一路回来",
  };
  return (
    <div className="right-section">
      <div className="panel-sec-head">
        <span className="panel-sec-label">队伍</span>
        <span className="panel-sec-sub panel-sec-sub--grow" />
        {unlockedCompanions(companionState).length > 1 && (
          <span className="panel-sec-sub">只能带一个 · 点名字换</span>
        )}
      </div>
      {unlockedCompanions(companionState).map(slot => {
        const isOn = activeKey === slot.key;
        const stationedAt = companionState[slot.key].stationed;
        const aff = varTree.角色?.[slot.label]?.好感度;
        // 留守在外地：人不在身边，不能换装（规则层同口径拒绝，这里先置灰写明）
        const awayNote = stationedAt && stationedAt.district !== room?.name ? `${slot.label}留守在${stationedAt.roomName || stationedAt.district}，接回来才能换装。` : null;
        return (
          <React.Fragment key={slot.key}>
          <div className="team-row">
            {/* 换出战：点整行左侧区域 */}
            <div
              onClick={() => !combatLock && onSwitchCompanion?.(isOn ? null : slot.key)}
              data-locked={combatLock || undefined}
              title={isOn ? "点一下换下出战位" : stationedAt ? `${slot.label}留守在${stationedAt.roomName || stationedAt.district}，先去接回来` : `换 ${slot.label} 出战`} className="team-portrait-card" data-on={Boolean(isOn)}
            >
              <NpcAvatar name={slot.label} size="md" dim={!isOn && Boolean(stationedAt)} />
              <div className="team-card-body">
                <div className="team-card-name" data-on={Boolean(isOn)}>
                  {slot.label}
                  {isOn && <span className="team-active-tag">出战</span>}
                  {stationedAt && <span className="team-stationed-tag">留守于{stationedAt.roomName || stationedAt.district}</span>}
                </div>
                {typeof aff === "number" ? (
                  <div className="team-aff-line">{npcAffectionLabel(aff)} · {aff}/100</div>
                ) : (
                  <div className="team-sub-line">{isOn ? "随行在侧" : "留守"}</div>
                )}
              </div>
            </div>
            {!isOn && onStationCompanion && (
              <select
                value={stationedAt ? `${stationedAt.district}|${stationedAt.roomId}` : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) { onStationCompanion(slot.key, null); return; }
                  const [district, roomId] = v.split("|");
                  const spot = STATION_SPOTS.find((s) => s.district === district && s.roomId === roomId);
                  if (spot) onStationCompanion(slot.key, spot);
                }}
                title={stationLock ? "副本里派不了人留守" : "随行在侧，或留守在某处"}
                disabled={stationLock}
                className="team-station-select"
              >
                <option value="">{stationedAt ? "唤回随行" : "随行"}</option>
                {STATION_SPOTS.map((s) => (
                  <option key={`${s.district}|${s.roomId}`} value={`${s.district}|${s.roomId}`}>守·{s.label}</option>
                ))}
                {stationedAt && !STATION_SPOTS.some((s) => s.district === stationedAt.district && s.roomId === stationedAt.roomId) && (
                  <option value={`${stationedAt.district}|${stationedAt.roomId}`}>守·{stationedAt.roomName || stationedAt.district}</option>
                )}
              </select>
            )}
            <span
              onClick={() => setActiveNpcMenu(companionNpcEntry(companionState, slot.key, BRIEF[slot.key] ? { brief: BRIEF[slot.key] } : {}))}
              title="细看/切磋/送礼等" className="team-detail-btn"
            >详</span>
            {onCompanionEquip && (
              <button type="button" className="cg-toggle" data-on={gearOpen === slot.key} aria-expanded={gearOpen === slot.key}
                onClick={() => setGearOpen(gearOpen === slot.key ? null : slot.key)}>装备</button>
            )}
          </div>
          {gearOpen === slot.key && onCompanionEquip && (
            <CompanionGearPanel companionKey={slot.key} name={slot.label} inv={inv} blocked={combatLock ? "交手中换不了行头。" : awayNote}
              equipment={companionEquipmentOf(companionState[slot.key]?.data)} onEquip={onCompanionEquip} />
          )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
