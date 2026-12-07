// COOK-9 食业网可玩界面（灶事簿第四页）：分号盘店与主打菜 / 徒弟带教与出师 / 账房与钱庄汇票 / 掌柜飞鸽急报。
// 只读 store/foodNetworkView 的一帧；写入只走处理器（handleFoodNetwork、markLettersRead）与写信输入胶囊。
import React from "react";
import { foodNetworkView } from "../../../store/foodNetworkView.js";
import { closeKitchenAffairs, setCenterView, setInputCapsule } from "../../../store/sessionUiStore.js";
import { ApprenticesSection, LedgerSection, ShopsSection } from "./FoodNetworkParts.jsx";
import { LettersSection } from "./FoodNetworkLetters.jsx";
import "./foodNetwork.css";

function FoodNetworkTab({ state, handlers = {} }) {
  const view = foodNetworkView(state);
  const onFood = handlers.handleFoodNetwork;
  // 回信：切到写信输入胶囊（与左栏「飞鸽」同一入口），关掉灶事簿；中栏切回正文——在「书信」视图下输入栏不挂载，
  // 胶囊会看不见（PR 921 Review）
  const onReply = (name) => { setCenterView("story"); setInputCapsule({ kind: "pigeon", name }); closeKitchenAffairs(); };
  return (
    <div className="fn-tab">
      <ShopsSection view={view} state={state} onFood={onFood} />
      <div className="fn-col">
        <LettersSection view={view} onReply={onReply} onMarkRead={handlers.markLettersRead} />
        <LedgerSection view={view} />
        <ApprenticesSection view={view} onFood={onFood} />
      </div>
    </div>
  );
}

export { FoodNetworkTab };
