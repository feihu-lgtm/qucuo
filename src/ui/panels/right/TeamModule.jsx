import { npcAffectionLabel } from "../../../domain/rules/prompt/mvu.js";
import React from "react";
import { unlockedCompanions, activeCompanionKey, companionNpcEntry } from "../../../domain/rules/companion/companion.js";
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
// 队友装备三槽在「详情与装备」菜单里（GlobalOverlays → CompanionGearSection），这里只管出战、去留与开详情。
// 版式：每位队友一张竖卡——上半头像、名字、状态签与好感条（同旁白卡），下半一排操作按钮。
export default function TeamModule({ companionState, varTree, onSwitchCompanion, onStationCompanion, dungeonLock = null }) {
  const combatLock = Boolean(dungeonLock?.inCombat);
  const stationLock = Boolean(dungeonLock?.active);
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
          <span className="panel-sec-sub">只带一位出战</span>
        )}
      </div>
      <ul className="team-list">
      {unlockedCompanions(companionState).map(slot => {
        const isOn = activeKey === slot.key;
        const stationedAt = companionState[slot.key].stationed;
        const aff = varTree.角色?.[slot.label]?.好感度;
        const pct = typeof aff === "number" ? Math.max(0, Math.min(100, aff)) : 0;
        const switchTo = () => { if (!combatLock) onSwitchCompanion?.(isOn ? null : slot.key); };
        const status = isOn ? "出战中" : stationedAt ? `留守于${stationedAt.roomName || stationedAt.district}` : "随行";
        return (
          <li key={slot.key} className="team-row" data-on={Boolean(isOn)}>
            {/* 上半：头像、名字与状态签，好感档位与进度条（与下方旁白卡同一写法） */}
            <div className="team-portrait-card">
              <NpcAvatar name={slot.label} size="md" dim={!isOn && Boolean(stationedAt)} />
              <div className="team-card-body">
                <div className="team-card-name">
                  <span className="team-card-label">{slot.label}</span>
                  <span className="team-status" data-state={isOn ? "on" : stationedAt ? "stationed" : "follow"}>{status}</span>
                </div>
                {typeof aff === "number" && (
                  <>
                    <div className="team-aff-head">
                      <span className="team-aff-label">{npcAffectionLabel(aff)}</span>
                      <span className="team-aff-num">{aff}/100</span>
                    </div>
                    <div className="night-bar"><div className="night-bar-fill" style={{ width: `${pct}%` }} /></div>
                  </>
                )}
              </div>
            </div>
            {/* 下半一排操作：换出战、随行或留守、详情与装备 */}
            <div className="team-row-ctrl">
              <button type="button" className="team-btn" data-variant={isOn ? "off" : "on"} aria-pressed={Boolean(isOn)}
                disabled={combatLock || (!isOn && Boolean(stationedAt))}
                title={combatLock ? "交手中不能换人" : isOn ? "换下出战位" : stationedAt ? `${slot.label}留守在${stationedAt.roomName || stationedAt.district}，先唤回随行` : `换 ${slot.label} 出战`}
                onClick={switchTo}>{isOn ? "换下" : "出战"}</button>
              {!isOn && onStationCompanion && (
                <select
                  value={stationedAt ? `${stationedAt.district}|${stationedAt.roomId}` : ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) { onStationCompanion(slot.key, null); return; }
                    const [district, roomId] = v.split("|");
                    const spot = STATION_SPOTS.find((sp) => sp.district === district && sp.roomId === roomId);
                    if (spot) onStationCompanion(slot.key, spot);
                  }}
                  aria-label={`${slot.label}随行或留守`}
                  title={stationLock ? "副本里派不了人留守" : "随行在侧，或留守在某处"}
                  disabled={stationLock}
                  className="team-station-select"
                >
                  <option value="">{stationedAt ? "唤回随行" : "随行"}</option>
                  {STATION_SPOTS.map((sp) => (
                    <option key={`${sp.district}|${sp.roomId}`} value={`${sp.district}|${sp.roomId}`}>守·{sp.label}</option>
                  ))}
                  {stationedAt && !STATION_SPOTS.some((sp) => sp.district === stationedAt.district && sp.roomId === stationedAt.roomId) && (
                    <option value={`${stationedAt.district}|${stationedAt.roomId}`}>守·{stationedAt.roomName || stationedAt.district}</option>
                  )}
                </select>
              )}
              {/* 详情：细看、切磋、送礼，以及这位队友的装备三槽 */}
              <button type="button" className="team-btn team-detail-btn" aria-label={`${slot.label}的详情与装备`}
                title="细看、切磋、送礼、换装备"
                onClick={() => setActiveNpcMenu(companionNpcEntry(companionState, slot.key, BRIEF[slot.key] ? { brief: BRIEF[slot.key] } : {}))}
              >详情</button>
            </div>
          </li>
        );
      })}
      </ul>
    </div>
  );
}
