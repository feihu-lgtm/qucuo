// 切片 4·江湖一生总账面板（CharacterPage 扩张）：ModalShell screen-high 档，四个纯文字细线页签，
// 右侧页边脂批用楷体。数据经 store/jianghuLifeView.js 只读转接，不直连 domain/rules。
import React, { useMemo, useState } from "react";
import ModalShell from "../../primitives/ModalShell.jsx";
import { useGameStore } from "../../../store/gameStore.js";
import { selectJianghuLife } from "../../../store/jianghuLifeView.js";
import { JianghuLifeBody, JianghuLifeTabBar } from "./JianghuLifeLayout.jsx";
import "./jianghuLife.css";

export default function JianghuLifeScreen({ onClose, onRepay, initialTab = "martial" }) {
  const [tab, setTab] = useState(initialTab);
  const char = useGameStore((s) => s.char);
  const varTree = useGameStore((s) => s.varTree);
  const inv = useGameStore((s) => s.inv);
  const time = useGameStore((s) => s.time);
  const view = useMemo(() => selectJianghuLife({ char, varTree, inv, time }), [char, varTree, inv, time]);
  return (
    <ModalShell title="江湖一生 · 总账" onClose={onClose} layer="screen-high" panelClassName="jianghu-life-panel"
      headerExtra={<JianghuLifeTabBar tab={tab} onTab={setTab} />}>
      <JianghuLifeBody view={view} tab={tab} onRepay={onRepay} />
    </ModalShell>
  );
}
