export const WORLD_KEYS = [
  "room",
  "innerRoomName",
  "mapData",
  "time",
  // 地宫内层地图 run 态：进 checkpoint 房落地 checkpointSnapshot 后可随存档持久化
  "dungeonRun",
  // NPC 随身交易账（设计稿 §3）：{[npcId]:{trade:{sold,bought}}}，货随人走随档持久化
  "npcState",
  // 房间缓存：{[地名]:{items,npcs}}，访问过的房间物件/人物快照，移动回读与存档持久化
  // （对接 saves.js 已有 roomMap 字段——读档时旧键 roomMap 由 useAutosave 迁移落入本键）
  "roomCache",
  // 后台备料缓存（WO-24A）：是缓存不是事实——世界状态一变即作废，随存档持久化但绝不进 varTree 事实账
  "prepSeeds",
  // 跑马大会系统状态（#752 U6）：权威值/届数记录/子夜防重——varTree 是 AI 的 mvu 可写区，
  // 这套账放系统状态与 flags 同级，AI 写不到；随存档持久化。
  "paomaFestival",
];
