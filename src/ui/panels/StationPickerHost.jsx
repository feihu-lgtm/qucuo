// 派队友留守的选址菜单宿主：挂在全局浮层这一层（与人物菜单同一层），不在侧栏里弹，
// 手机上不会被顶栏、底栏压住；也不挪到页面最外层，固定夜色的界面里弹出时照样沿用夜色。
// 队伍面板点「留守」只记下要给谁挑（stationPickerFor：{ key 队伍槽位, label 名字 }），这里读到就弹菜单，挑好或唤回后清掉。
import React from "react";
import { setStationPickerFor, useSessionUi } from "../../store/sessionUiStore.js";
import { usePlacePickerPlaces } from "../../app/letters.js";
import StationPicker from "../components/StationPicker.jsx";

export default function StationPickerHost({ companionState, onStationCompanion }) {
  const picking = useSessionUi((s) => s.stationPickerFor);
  const places = usePlacePickerPlaces();
  const slot = picking?.key && companionState?.[picking.key]?.unlocked ? picking : null;
  if (!slot) return null;
  const close = () => setStationPickerFor(null);
  return (
    <StationPicker
      name={slot.label}
      places={places}
      stationedAt={companionState?.[slot.key]?.stationed || null}
      onClose={close}
      onPick={(spot) => { onStationCompanion?.(slot.key, spot); close(); }}
      onRecall={() => { onStationCompanion?.(slot.key, null); close(); }}
    />
  );
}
