export const QUEST_KEYS = [
  "questProgress",
  "persuasionProgress",
  "claimedMilestones",
  // 补证迁移一次性戳（Review 实证：不落盘则读档循环再造证物、典当套现）——
  // 必须随 GAME_KEYS 进出快照，读档还原回 store。
  "questEvidenceBackfilled",
];
