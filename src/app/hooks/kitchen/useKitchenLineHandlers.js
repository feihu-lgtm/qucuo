// 厨房处理器总装（起灶统一·契约）：GameLayout 只调这一个 hook 拿 kitchenHandlers。
// 各线接入时在这里加一行自己的 hook 调用，再把结果传给 mergeKitchenLineHandlers；
// 其余文件（GameLayout、三个栏位）不用再改。
import { useMemo } from "react";
import { mergeKitchenLineHandlers } from "./lineHandlers.js";
import { useServeLineHandlers } from "./useServeLineHandlers.js";
import { useSnackLineHandlers } from "./useSnackLineHandlers.js";
import { useWorkshopLineHandlers } from "./useWorkshopLineHandlers.js";
import { useErrandLineHandlers } from "./useErrandLineHandlers.js";
import { useFestivalServeHandlers } from "./useFestivalServeHandlers.js";
import { useAlmanacLineHandlers } from "./useAlmanacLineHandlers.js";
import { useChefDuelLineHandlers } from "./useChefDuelLineHandlers.js";
import { useCookLineHandlers } from "./useCookLineHandlers.js";
import { useCampCookingHandlers } from "./useCampCookingHandlers.js";

export function useKitchenLineHandlers(buildingHandlers) {
  const serveHandlers = useServeLineHandlers();
  const snackHandlers = useSnackLineHandlers();
  const workshopHandlers = useWorkshopLineHandlers();
  const errandHandlers = useErrandLineHandlers();
  const festivalServeHandlers = useFestivalServeHandlers();
  const almanacHandlers = useAlmanacLineHandlers(buildingHandlers);
  const chefDuelHandlers = useChefDuelLineHandlers();
  const cookHandlers = useCookLineHandlers();
  const campHandlers = useCampCookingHandlers();
  return useMemo(
    () =>
      mergeKitchenLineHandlers(
        buildingHandlers,
        serveHandlers,
        snackHandlers,
        workshopHandlers,
        errandHandlers,
        festivalServeHandlers,
        almanacHandlers,
        chefDuelHandlers,
        cookHandlers,
        campHandlers,
      ),
    [
      buildingHandlers,
      serveHandlers,
      snackHandlers,
      workshopHandlers,
      errandHandlers,
      festivalServeHandlers,
      almanacHandlers,
      chefDuelHandlers,
      cookHandlers,
      campHandlers,
    ],
  );
}
