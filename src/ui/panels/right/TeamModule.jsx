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
// 队友装备三槽已挪进「详」菜单（GlobalOverlays → CompanionGearSection），这里只管出战、去留与开详情。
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
          <span className="panel-sec-sub">只带一位出战 · 点卡片换人</span>
        )}
      </div>
      <ul className="team-list">
      {unlockedCompanions(companionState).map(slot => {
        const isOn = activeKey === slot.key;
        const stationedAt = companionState[slot.key].stationed;
        const aff = varTree.角色?.[slot.label]?.好感度;
        const switchTo = () => { if (!combatLock) onSwitchCompanion?.(isOn ? null : slot.key); };
        return (
          <li key={slot.key} className="team-row" data-on={Boolean(isOn)}>
            {/* 换出战：点整张卡（键盘 Enter / 空格同样生效） */}
            <div
              role="button" tabIndex={0} aria-pressed={Boolean(isOn)}
              onClick={switchTo}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); switchTo(); } }}
              data-locked={combatLock || undefined}
              title={isOn ? "点一下换下出战位" : stationedAt ? `${slot.label}留守在${stationedAt.roomName || stationedAt.district}，先去接回来` : `换 ${slot.label} 出战`}
              className="team-portrait-card" data-on={Boolean(isOn)}
            >
              <NpcAvatar name={slot.label} size="md" dim={!isOn && Boolean(stationedAt)} />
              <div className="team-card-body">
                <div className="team-card-name" data-on={Boolean(isOn)}>
                  <span className="team-card-label">{slot.label}</span>
                  {isOn && <span className="team-active-tag">出战</span>}
                </div>
                {typeof aff === "number" ? (
                  <div className="team-aff-line">{npcAffectionLabel(aff)} · {aff}/100</div>
                ) : (
                  <div className="team-sub-line">{isOn ? "随行在侧" : "留守"}</div>
                )}
                {stationedAt && <div className="team-stationed-tag">留守于{stationedAt.roomName || stationedAt.district}</div>}
              </div>
            </div>
            {/* 右侧控件两格定宽：出战的那位没有去留下拉，占位写「出战中」，几行的「详」才对得齐 */}
            <div className="team-row-ctrl">
              {!isOn && onStationCompanion ? (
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
              ) : (
                <span className="team-station-ph">{isOn ? "出战中" : ""}</span>
              )}
              {/* 详：细看、切磋、送礼，以及这位队友的装备三槽 */}
              <button type="button" className="team-detail-btn" aria-label={`${slot.label}的详情与装备`}
                title="细看、切磋、送礼、换装备"
                onClick={() => setActiveNpcMenu(companionNpcEntry(companionState, slot.key, BRIEF[slot.key] ? { brief: BRIEF[slot.key] } : {}))}
              >详</button>
            </div>
          </li>
        );
      })}
      </ul>
    </div>
  );
}
