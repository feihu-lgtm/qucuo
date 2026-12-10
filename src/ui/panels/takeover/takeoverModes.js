// 三栏接管模式登记表（起灶统一 QZ-1.1）：先后即优先级。新模式在这里加一行，三个栏位不用再改。
import { dungeonTakeover } from "../dungeon/DungeonColumns.jsx";
import { kitchenTakeover } from "../kitchen/KitchenColumns.jsx";

export const TAKEOVER_MODES = Object.freeze([dungeonTakeover, kitchenTakeover]);
