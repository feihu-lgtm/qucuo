export const BOUNTY_QUESTS = [
  { id: "bounty_daluma", title: "缉拿大路马", desc: "大草甸出没的匪首，官府悬赏，生擒者另行重赏。", target: "大路马", reward: 150, karmaBonus: 5 },
  { id: "bounty_wolves3", title: "清剿狼患", desc: "清剿近期袭击牧民的狼群，击败3只以上方可领赏。", target: "野狼", requiredCount: 3, reward: 80, karmaBonus: 3 },
  { id: "bounty_bandit", title: "驱散流匪", desc: "鱼定村附近出现流匪团伙，击败2名以上方可来此领赏。", target: "流匪", requiredCount: 2, reward: 100, karmaBonus: 4 },
];

/** 一条悬赏认不认这个对手：档案名或 tag 命中 target / targets 任一即算 */
export function bountyMatchesFoe(bounty, foe) {
  const names = [bounty?.target, ...(Array.isArray(bounty?.targets) ? bounty.targets : [])].filter(Boolean);
  return names.some((n) => n === foe?.name || n === foe?.tag);
}
