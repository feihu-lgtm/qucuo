import FacePanel from "../components/FacePanel.jsx";
import { RIGHT_DOCK_MODULES, makeDockSplit } from "../components/faces/dockSplit.js";
import { TakeoverRight } from "./takeover/TakeoverColumns.jsx";
import { uiStore } from "../../store/uiStore.js";
import { unlockedCompanions } from "../../domain/rules/companion/companion.js";
import ProfileModule from "./right/ProfileModule.jsx";
import EquipmentBonusModule from "./right/EquipmentBonusModule.jsx";
import AttributesModule from "./right/AttributesModule.jsx";
import TeamModule from "./right/TeamModule.jsx";
import SkillsModule from "./right/SkillsModule.jsx";
import CombatMovesModule from "./right/CombatMovesModule.jsx";
import EquipmentModule from "./right/EquipmentModule.jsx";
import InventoryModule from "./right/InventoryModule.jsx";
import NarratorModule from "./right/NarratorModule.jsx";
import JianghuModule from "./right/JianghuModule.jsx";
import QuestModule from "./right/QuestModule.jsx";
import ItineraryModule from "./right/ItineraryModule.jsx";
import { useActivityInside } from "./right/ActivityEntryBar.jsx";
import { THEME_VARS } from "../../utils/theme.js";

const MODULES = {
  profile: ProfileModule, equipmentBonus: EquipmentBonusModule, attributes: AttributesModule,
  team: TeamModule, skills: SkillsModule, combatMoves: CombatMovesModule,
  equipment: EquipmentModule, inventory: InventoryModule, narrator: NarratorModule, jianghu: JianghuModule,
  quest: QuestModule, itinerary: ItineraryModule,
};

const isKeyboardBlocked = () => uiStore.getState().overlays.length > 0;

// 装着某模块的面（玩家可能编排过，面名不一定对得上）
// 桌面右栏上下分栏（规则见 faces/dockSplit.js）：七维、临阵招式、装备、旁白卡钉在栏底，列表占满上方；
// 手机上右栏照旧整面滚动
const splitRightFace = makeDockSplit(RIGHT_DOCK_MODULES);

const faceIdsWithModule = (faces, moduleId) => new Set((faces || []).filter(f => f.modules?.includes(moduleId)).map(f => f.id));

export default function RightPanel(props) {
  const { isMobile, mobileColumn, faces, S, companionState, char, kitchenHandlers } = props;
  const isModuleVisible = id => {
    if (id === "team") return unlockedCompanions(companionState).length > 0;
    if (id === "combatMoves") return (char.moveset || []).some(move => !move.sourceSkill);
    return true;
  };
  // 面标签红点（看过即消，口径同来信未读）：任务面看进行中任务有没有新的一段，行程面看此地有没有新开的去处。
  // 行程面不在眼前也要记「已在里头」，所以这个钩子挂在右栏本身。
  const { questFresh, entryFresh } = useActivityInside();
  const faceList = faces?.preferences?.faces;
  const badgeIds = [
    ...(questFresh ? faceIdsWithModule(faceList, "quest") : []),
    ...(entryFresh ? faceIdsWithModule(faceList, "itinerary") : []),
  ];
  const badges = badgeIds.length ? new Set(badgeIds) : null;
  const renderModule = id => {
    const Component = MODULES[id];
    return <Component {...props} />;
  };
  return (
    <div
      data-testid="right-panel"
      className={`right-panel-col${isMobile && mobileColumn !== "right" ? " mobile-col-hidden" : ""}`}
      data-mobile={Boolean(isMobile)}
    >
      {/* 三栏接管槽：进了副本右栏整列换成顶开关、战备、事件三段；驻灶时多一面灶台（模式表见 takeover/takeoverModes.js） */}
      <TakeoverRight ctx={{ handlers: kitchenHandlers, moduleProps: props }}>
        {/* 「此地可入」已并进「行程」面顶端，右栏顶不再单占一条 */}
        <FacePanel faces={faces} theme={THEME_VARS} label="侠客" isMobile={isMobile} badges={badges}
          renderModule={renderModule} isModuleVisible={isModuleVisible} isKeyboardBlocked={isKeyboardBlocked}
          splitFace={isMobile ? null : splitRightFace} />
      </TakeoverRight>
    </div>
  );
}
