import { OVERLAY, openOverlay } from "../../../store/uiStore.js";
import { useGameStore } from "../../../store/gameStore.js";
import { listFactionRep } from "../../../domain/rules/economy/factionRep.js";
import JianghuDials from "./jianghuDials.jsx";
import { Button } from "../../primitives/index.js";
import { reputationLabel } from "../../format/reputation.js";
import { CeremonyEntry } from "../../screens/ceremony/CeremonyEntry.jsx";
import { CgGalleryEntry } from "../../screens/cg/RomanticCgHost.jsx";
import { openKitchenAffairs, openStable } from "../../../store/sessionUiStore.js";

export const JIANGHU_ENTRIES = [
  { label: "任务", overlay: OVERLAY.QUEST_LOG },
  { label: "人物关系", overlay: OVERLAY.CHARACTER_PAGE },
  { label: "见闻录", overlay: OVERLAY.LORE },
  { label: "起居注", overlay: OVERLAY.QIJUZHU, title: "起居注：逐日记录起居言动——今日行迹与开局以来的累计" },
];

export default function JianghuModule({ isMobile }) {
  const varTree = useGameStore(s => s.varTree);
  const fame = varTree?.世界?.威望 ?? 0;
  const factions = listFactionRep(varTree);
  return (
    <section aria-label="江湖" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* 桌面版：四个转盘直接转着看；手机屏窄，仍走原弹层入口 */}
      {isMobile ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {JIANGHU_ENTRIES.map(entry => (
            <Button variant="chrome" key={entry.overlay} type="button" title={entry.title} style={{ fontFamily: "inherit" }}
              onClick={() => openOverlay(entry.overlay)}>{entry.label}</Button>
          ))}
        </div>
      ) : (
        <JianghuDials />
      )}
      <Button variant="chrome" type="button" className="jianghu-life-entry" title="江湖一生总账：武学厨艺、名号营生、人情账、天烹录与势力网"
        onClick={() => openOverlay(OVERLAY.JIANGHU_LIFE)}>江湖一生 · 总账</Button>
      <Button variant="chrome" type="button" className="kitchen-affairs-entry" title="溪边酒窖、食材袋新鲜度、请厨差事与围炉夜话"
        onClick={() => openKitchenAffairs("cellar")}>灶事簿</Button>
      <Button variant="chrome" type="button" className="stable-entry" title="坐骑六维、喂料歇蹄、换出赛马；相马、套野马、借马"
        onClick={openStable}>马厩</Button>
      <CeremonyEntry />
      <CgGalleryEntry />
      <div aria-label="声誉" title="威望是全江湖的总名声；势力声誉到「友善」起，在该势力据点买东西打折"
        style={{ width: "100%", fontSize: "var(--fs-xs)", color: "var(--text-dim)", lineHeight: 1.7 }}>
        威望 {fame}（{reputationLabel(fame)}）
        {factions.map(({ name, value, label }) => <span key={name}> · {name} {label} {value}</span>)}
      </div>
    </section>
  );
}
