// 厨房处理器总装（起灶统一·契约）：GameLayout 只调这一个 hook 拿 kitchenHandlers。
// 各线接入时在这里加一行自己的 hook 调用，再把结果传给 mergeKitchenLineHandlers；
// 其余文件（GameLayout、三个栏位）不用再改。目前还没有线接入，原样交出 buildingHandlers。
import { useMemo } from "react";
import { mergeKitchenLineHandlers } from "./lineHandlers.js";

export function useKitchenLineHandlers(buildingHandlers) {
  return useMemo(() => mergeKitchenLineHandlers(buildingHandlers), [buildingHandlers]);
}
