// 建筑屏共用的「此地活世界」条：此地局势、风声、此间人物。打样见 docs/_archive/建筑接入活世界工单.md。
// 只挂两处：建筑标题栏（screens/buildings/common.jsx 的 Header，28 个建筑屏共用）与交易屏（商铺）。
// 展示与取数分开：BuildingWorldStripView 只吃透镜，便于测试；默认导出负责取透镜与点人物开互动菜单。
import { useBuildingLens } from "../../app/hooks/useBuildingLens.js";
import { lensIsEmpty } from "../../app/buildingWorld.js";
import { setActiveNpcMenu } from "../../store/sessionUiStore.js";

export function BuildingWorldStripView({ lens, onPickPerson }) {
  if (lensIsEmpty(lens)) return null;
  return (
    <div className="building-world" data-part="building-world">
      {lens.situations.length > 0 && (
        <div className="building-world-row">
          <span className="building-world-label">此地局势</span>
          {lens.situations.map((s) => (
            <span key={s.id} className="building-world-chip building-world-chip--situation" title={s.hint}>{s.label}</span>
          ))}
        </div>
      )}
      {lens.rumors.length > 0 && (
        <div className="building-world-row">
          <span className="building-world-label">近来风声</span>
          <span className="building-world-text">{lens.rumors.join("；")}</span>
        </div>
      )}
      {lens.people.length > 0 && (
        <div className="building-world-row">
          <span className="building-world-label">此间人物</span>
          {lens.people.map((p) => (
            <button key={p.name} type="button" className="building-world-chip building-world-chip--person"
              title={p.squadName ? `${p.title}·${p.squadName}` : p.title || "与此人互动"} onClick={() => onPickPerson?.(p)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BuildingWorldStrip({ building }) {
  const lens = useBuildingLens(building);
  return <BuildingWorldStripView lens={lens} onPickPerson={(p) => setActiveNpcMenu(p.npc)} />;
}
