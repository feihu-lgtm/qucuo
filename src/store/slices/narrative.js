export const NARRATIVE_KEYS = [
  "log",
  "convo",
  "narrator",
  "varTree",
  "flags",
  // 原文段落时间线谱系（读档按需分叉）：随快照存取，buildSnapshot 经 GAME_KEYS 自然带走
  "proseLineage",
  "proseSeq",
  // 回合批语快照（夜色精修 §三）：随档走，appendRoundNote 按 ROUND_NOTES_CAP 裁剪
  "roundNotes",
];
