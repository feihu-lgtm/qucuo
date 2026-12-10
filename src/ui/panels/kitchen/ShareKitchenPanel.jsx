// 灶上分赠附卡（起灶统一 W4-1）：在丐帮破庙大灶起灶时，右栏摆出分赠卡，挑菜库里一道菜整锅分给流民。
// 只经 store/kitchen/shareKitchenView 门面读，写入走 kitchenHandlers.handleShareDish；别的灶前返回 null。
import React, { useMemo } from "react";
import { shareKitchenView } from "../../../store/kitchen/shareKitchenView.js";
import { registerStoveAside } from "./stoveRegistry.js";
import { useKitchenState } from "./useKitchenMode.js";

export const SHARE_KITCHEN_ASIDE = Object.freeze({ key: "shareKitchen", order: 20 });

/** 分赠卡本体（纯展示）：view 来自 shareKitchenView */
export function ShareKitchenCard({ view, handlers }) {
  if (!view?.available) return null;
  const share = handlers?.handleShareDish;
  return (
    <section className="stove-su-card" aria-label="粥棚分赠">
      <div className="km-row-h"><span className="km-name">粥棚分赠</span><span className="km-dim">{view.faction}声誉 +{view.rep}</span></div>
      <p className="km-sub">从菜库挑一道，整锅{view.deed}。分出去的菜自己不吃。</p>
      {view.dishes.length === 0 && <p className="km-empty">菜库还空着，先做一道再来分。</p>}
      {view.dishes.map((d) => (
        <button key={d.seq} type="button" className="km-link" disabled={typeof share !== "function"} onClick={() => share?.(d.seq)}>
          分出「{d.name}」{d.portions} 份
        </button>
      ))}
    </section>
  );
}

export function ShareKitchenAside({ ctx }) {
  const state = useKitchenState();
  const view = useMemo(() => shareKitchenView(state), [state]);
  return <ShareKitchenCard view={view} handlers={ctx?.handlers} />;
}

export function registerShareKitchenAside() {
  registerStoveAside({ ...SHARE_KITCHEN_ASIDE, Component: ShareKitchenAside });
}
