import { getHomestead } from "../../domain/rules/map/homestead.js";
import { hasInnerMap } from "../../domain/rules/map/innerMap.js";
import { passableExits } from "../../domain/rules/map/blockedNotice.js";
import { QUCUO_MAP } from "../../domain/data/map/qucuoMap.js";
import { useSessionUi, setInteractMode } from "../../store/sessionUiStore.js";
import { DIRS } from "../../utils/mudHelpers.js";
import FacePanel from "../components/FacePanel.jsx";
import LocationModule from "./left/LocationModule.jsx";
import ExitsModule from "./left/ExitsModule.jsx";
import HomesteadModule from "./left/HomesteadModule.jsx";
import BuildingsModule, { visibleBuildings } from "./left/BuildingsModule.jsx";
import NpcsModule from "./left/NpcsModule.jsx";
import MapModule, { OuterMapModule, InnerMapModule } from "./left/MapModule.jsx";
import { THEME_VARS } from "../../utils/theme.js";
import { TakeoverLeft } from "./takeover/TakeoverColumns.jsx";

// 桌面人物面上下分半（小狐狸钦定）：上半人物，下半固定一张建筑卡（其余在卡位里上下滑）加内层图。
// 只要这一面既有人物又有任一下半模块就分；其余面照旧整面滚动。
const SPLIT_BOTTOM = ["buildings", "homestead", "innerMap"];
export function splitPeopleFace(face, modules) {
  if (!modules.includes("npcs")) return null;
  const bottom = SPLIT_BOTTOM.filter(id => modules.includes(id));
  if (!bottom.length) return null;
  return { top: modules.filter(id => !SPLIT_BOTTOM.includes(id)), bottom };
}

const MODULES = {
  location: LocationModule,
  exits: ExitsModule,
  outerMap: OuterMapModule,
  buildings: BuildingsModule,
  homestead: HomesteadModule,
  innerMap: InnerMapModule,
  npcs: NpcsModule,
  map: MapModule,
};

export default function LeftPanel(props) {
  const { isMobile, mobileColumn, faces, room, innerRoomName, mapData, questProgress, flags, autoTravelTo, act, kitchenHandlers } = props;
  const loading = useSessionUi(s => s.loading);
  const exitByDir = QUCUO_MAP[room.name]?.exits || {};
  const outerPassable = passableExits(exitByDir, { layer: "outer", questProgress, flags });

  const onGoOuter = (dir) => {
    if (loading) return;
    const dest = exitByDir[dir];
    if (dest && mapData?.[dest] && outerPassable[dir]) {
      autoTravelTo?.(dest);
      return;
    }
    setInteractMode("action");
    act?.(DIRS[dir] || dir, [], { forceLayer: "outer" });
  };

  const isModuleVisible = id => {
    if (id === "homestead") return !!(innerRoomName && getHomestead(innerRoomName));
    if (id === "buildings") return visibleBuildings(room, innerRoomName).length > 0 || hasInnerMap(room.name) || !(innerRoomName && getHomestead(innerRoomName));
    if (id === "innerMap") return hasInnerMap(room.name);
    return true;
  };
  const renderModule = (id, ctx) => {
    const Component = MODULES[id];
    return <Component {...props} loading={loading} onGoOuter={onGoOuter} slot={ctx?.slot} />;
  };
  // 手机窄屏（小狐狸钦定）：不分面不滑动——上半屏滚动区先人物再建筑（家园/位置/外图殿后），
  // 下半屏锁死移动（邻近地点）+内层小地图，不随内容滚动。桌面端布局不动，仍走面孔切换。
  if (isMobile) {
    const scrollIds = ["npcs", "buildings", "homestead", "location", "outerMap"];
    const lockIds = ["exits", "innerMap"];
    return (
      <div
        data-testid="left-panel"
        className={`left-panel-col mobile-left-split${mobileColumn !== "left" ? " mobile-col-hidden" : ""}`}
        data-mobile="true"
      >
        {/* 驻灶营业时手机端同样多一面「食客」：选客后切到侠客栏「灶台」上菜（Review 修：原先手机端没有选客入口） */}
        {/* 进了副本：左栏换成当前同处 / 随行同伴与副本小地图，外层人与大地图一概不出 */}
        <TakeoverLeft ctx={{ handlers: kitchenHandlers }}>
          <div className="mobile-left-scroll">
            {scrollIds.filter(isModuleVisible).map(id => (
              <div key={id} data-module={id} className="mobile-left-block">{renderModule(id)}</div>
            ))}
          </div>
          <div className="mobile-left-lock">
            {lockIds.filter(isModuleVisible).map(id => (
              <div key={id} data-module={id} className="mobile-left-block">{renderModule(id)}</div>
            ))}
          </div>
        </TakeoverLeft>
      </div>
    );
  }
  return (
    <div
      data-testid="left-panel"
      className="left-panel-col"
      data-mobile={Boolean(isMobile)}
    >
      <TakeoverLeft ctx={{ handlers: kitchenHandlers }}>
        <FacePanel faces={faces} theme={THEME_VARS} label="天地" isMobile={isMobile}
          renderModule={renderModule} isModuleVisible={isModuleVisible} splitFace={splitPeopleFace} />
      </TakeoverLeft>
    </div>
  );
}
