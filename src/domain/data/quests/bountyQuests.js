// 只存事实（目标、一带、数目、赏格）；告示上的事由由说书人现写（commission.board），写不出只显示事实行。
export const BOUNTY_QUESTS = [
  { id: "bounty_daluma", title: "缉拿大路马", area: "大草甸", target: "大路马", reward: 150, karmaBonus: 5 },
  { id: "bounty_wolves3", title: "清剿狼患", area: "大草甸", target: "野狼", requiredCount: 3, reward: 80, karmaBonus: 3 },
  { id: "bounty_bandit", title: "驱散流匪", area: "鱼定村", target: "流匪", requiredCount: 2, reward: 100, karmaBonus: 4 },
];

/** 一条悬赏认不认这个对手：档案名或 tag 命中 target / targets 任一即算 */
export function bountyMatchesFoe(bounty, foe) {
  const names = [bounty?.target, ...(Array.isArray(bounty?.targets) ? bounty.targets : [])].filter(Boolean);
  return names.some((n) => n === foe?.name || n === foe?.tag);
}
