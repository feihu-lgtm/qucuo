import FacePanel from "../components/FacePanel.jsx";
import { KitchenRightColumn } from "./kitchen/KitchenColumns.jsx";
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
import ActivityEntryBar from "./right/ActivityEntryBar.jsx";
import { DungeonRightColumn } from "./dungeon/DungeonColumns.jsx";
import { useActivityFresh } from "../hooks/useActivityFresh.js";
import { THEME_VARS } from "../../utils/theme.js";

const MODULES = {
  profile: ProfileModule, equipmentBonus: EquipmentBonusModule, attributes: AttributesModule,
  team: TeamModule, skills: SkillsModule, combatMoves: CombatMovesModule,
  equipment: EquipmentModule, inventory: InventoryModule, narrator: NarratorModule, jianghu: JianghuModule,
  quest: QuestModule,
};

const isKeyboardBlocked = () => uiStore.getState().overlays.length > 0;

// 装着「任务」模块的面（玩家可能编排过，不一定叫任务）
const faceIdsWithModule = (faces, moduleId) => new Set((faces || []).filter(f => f.modules?.includes(moduleId)).map(f => f.id));

export default function RightPanel(props) {
  const { isMobile, mobileColumn, faces, S, companionState, char, kitchenHandlers } = props;
  const isModuleVisible = id => {
    if (id === "team") return unlockedCompanions(companionState).length > 0;
    if (id === "combatMoves") return (char.moveset || []).some(move => !move.sourceSkill);
    return true;
  };
  // 任务面红点：进行中任务有新的一段还没看过（看过即消，口径同来信未读）
  const { questFresh } = useActivityFresh();
  const badges = questFresh ? faceIdsWithModule(faces?.preferences?.faces, "quest") : null;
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
      {/* 进了副本：右栏整列换成顶开关、战备、事件三段（同一位置的开关翻成「当前：某某 ⇄ 退出 / 暂离」） */}
      <DungeonRightColumn moduleProps={props}>
        <KitchenRightColumn handlers={kitchenHandlers}>
          {/* 右栏顶进出同位：外头是「此地可入」入口条，无活动零占位（设计稿第二节） */}
          <ActivityEntryBar />
          <FacePanel faces={faces} theme={THEME_VARS} label="侠客" isMobile={isMobile} badges={badges}
            renderModule={renderModule} isModuleVisible={isModuleVisible} isKeyboardBlocked={isKeyboardBlocked} />
        </KitchenRightColumn>
      </DungeonRightColumn>
    </div>
  );
}
