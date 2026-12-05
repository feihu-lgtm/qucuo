// 地宫插件对外名册（DUNGEON-2）：副本注入出场的 boss 与配招小怪名单。
// 主干的数据完整性检查（专属招不挂空气、内层房指名要人）需要知道这些人存在，
// 一律经门面 ui/plugins/dungeonPlugin.js 的 loadRoster 懒加载本文件，不直连地宫配置。
import { SHUWANG_CRYPT_CONFIG, TANGMEN_TIANJI_CONFIG, JIALUO_JADE_MINE_CONFIG } from "./gridDungeonsC.js";
import { MARKET_FAIR_CONFIG } from "./marketFair.js";

const ROSTER_CONFIGS = [SHUWANG_CRYPT_CONFIG, TANGMEN_TIANJI_CONFIG, JIALUO_JADE_MINE_CONFIG, MARKET_FAIR_CONFIG];

export const DUNGEON_NPC_NAMES = Object.freeze([...new Set(ROSTER_CONFIGS.flatMap((cfg) => [
  cfg?.boss?.name,
  ...(cfg?.npcs || []).map((n) => n?.name),
]).filter(Boolean))]);
