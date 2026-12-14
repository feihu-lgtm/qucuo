// 中栏视图切换与正文工具：桌面端并进顶栏同一行（不再单占一条中栏标题行）。
// 头像落点与批语档位各收成一枚轮换按钮：点一下换下一档，三档循环，悬停提示写明当前档与下一档。
import { BUILDING_TYPE } from "../../../domain/data/buildings/qucuoBuildings.js";
import { useGameStore } from "../../../store/gameStore.js";
import { unreadLetterCount } from "../../../features/pigeon/inbound.js";
import {
  useSessionUi, setCenterView, setAnnoteMode, setDialoguePortraitMode,
} from "../../../store/sessionUiStore.js";
import { Icon } from "../../primitives/index.js";

export const CENTER_VIEWS = [
  ["story", "正文", "叙事正文"],
  ["digao", "底稿", "每次 AI 调用的提示词与输出全文"],
  ["journal", "卷宗", "一行一事的账目与风闻"],
  ["memory", "记忆", "谁记了什么：心账、知晓、低语合在一处"],
  ["letters", "书信", "来往书信"],
];

export const PORTRAIT_MODES = [
  ["gutter", "书页像", "对白头像落在书页左侧"],
  ["inline", "行内像", "对白头像缩成行首小像"],
  ["off", "纯文", "不显示头像，只留文字"],
];

// 第三档原为「详」：改成「卷」——账目与风闻收回卷宗（玩家钦定 12-11：账默认在主栏，点一下才回第二栏）。
// 「详」批仍可在正文里每回合的批语条上切换。
export const ANNOTE_MODES = [
  ["off", "合", "批语栏收起，账目照常落在正文里"],
  ["brief", "略", "批语栏展开：好感、心账、数值、队友、事实、威望、起居；账目照常落在正文里"],
  ["journal", "卷", "账目与风闻收回卷宗，正文只留一行风闻摘要；批语栏收起"],
];

// 三档循环：返回当前档与下一档（未知取值按第一档算）。
export function cycleStep(modes, value) {
  const index = Math.max(0, modes.findIndex(([key]) => key === value));
  return { current: modes[index], next: modes[(index + 1) % modes.length] };
}

// 建筑面板展开时正文让位（与 CenterPanel 的 hideNarrative 同一口径，地宫共屏除外）。
function useNarrativeHidden() {
  const activeBuilding = useSessionUi(s => s.activeBuilding);
  const tradingShop = useSessionUi(s => s.tradingShop);
  const buildingPanelMinimized = useSessionUi(s => s.buildingPanelMinimized);
  const dungeonCohab = activeBuilding?.type === BUILDING_TYPE.DUNGEON && !tradingShop;
  return Boolean((activeBuilding || tradingShop) && !buildingPanelMinimized && !dungeonCohab);
}

export function CenterViewTabs() {
  const centerView = useSessionUi(s => s.centerView);
  const unreadLetters = useGameStore(unreadLetterCount);
  return (
    <span className="center-view-switch" role="group" aria-label="江湖栏视图">
      {CENTER_VIEWS.map(([key, label, hint]) => (
        <button
          key={key}
          type="button"
          className="center-view-tab"
          data-on={centerView === key}
          aria-pressed={centerView === key}
          title={key === "letters" && unreadLetters > 0 ? `${hint}，${unreadLetters} 封未读` : hint}
          onClick={() => setCenterView(key)}
        >
          {label}
          {key === "letters" && unreadLetters > 0 ? <span className="center-view-badge">{unreadLetters}</span> : null}
        </button>
      ))}
    </span>
  );
}

export function CenterViewTools() {
  const centerView = useSessionUi(s => s.centerView);
  const dialoguePortraitMode = useSessionUi(s => s.dialoguePortraitMode);
  const annoteMode = useSessionUi(s => s.annoteMode || "off");
  const narrativeHidden = useNarrativeHidden();
  return (
    <CenterViewToolsView centerView={centerView} narrativeHidden={narrativeHidden}
      dialoguePortraitMode={dialoguePortraitMode} annoteMode={annoteMode} />
  );
}

// 纯展示：只在正文页、且建筑面板没占满中栏时出现。
export function CenterViewToolsView({ centerView, narrativeHidden, dialoguePortraitMode, annoteMode }) {
  if (centerView !== "story" || narrativeHidden) return null;
  const portrait = cycleStep(PORTRAIT_MODES, dialoguePortraitMode);
  const annote = cycleStep(ANNOTE_MODES, annoteMode);
  return (
    <span className="center-portrait-switch topbar-center-tools" role="group" aria-label="正文显示">
      <button
        type="button"
        className="center-portrait-tab topbar-cycle-btn"
        data-mode={portrait.current[0]}
        aria-label={`对白头像：${portrait.current[1]}，点按换成${portrait.next[1]}`}
        data-tip={`对白头像·${portrait.current[1]}：${portrait.current[2]}。点一下换成${portrait.next[1]}`}
        onClick={() => setDialoguePortraitMode(portrait.next[0])}
      >
        <Icon name={portrait.current[1]} size={15} />
      </button>
      <button
        type="button"
        className="center-portrait-tab topbar-cycle-btn"
        data-mode={annote.current[0]}
        aria-label={`批语栏：${annote.current[1]}，点按换成${annote.next[1]}`}
        data-tip={`批语栏·${annote.current[1]}：${annote.current[2]}。点一下换成${annote.next[1]}`}
        onClick={() => setAnnoteMode(annote.next[0])}
      >
        {annote.current[1]}
      </button>
    </span>
  );
}
