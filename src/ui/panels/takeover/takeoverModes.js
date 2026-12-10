// 三栏接管模式登记表（起灶统一 QZ-1.1）：先后即优先级。新模式在这里加一行，三个栏位不用再改。
// 起灶（QZ-1.2）取代了原驻灶三栏；苏唐栏单独一行，只管正文旁的第二条日志。
import { dungeonTakeover } from "../dungeon/DungeonColumns.jsx";
import { stoveSuTangAside, stoveTakeover } from "../kitchen/stove/StoveShell.jsx";

export const TAKEOVER_MODES = Object.freeze([dungeonTakeover, stoveTakeover, stoveSuTangAside]);
