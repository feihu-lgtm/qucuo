export const BOUNTY_QUESTS = [
  { id: "bounty_daluma", title: "缉拿大路马", desc: "大草甸出没的匪首，官府悬赏，生擒者另行重赏。", target: "大路马", reward: 150, karmaBonus: 5 },
  { id: "bounty_wolves3", title: "清剿狼患", desc: "清剿近期袭击牧民的狼群，击败3只以上方可领赏。", target: "野狼", requiredCount: 3, reward: 80, karmaBonus: 3 },
  { id: "bounty_bandit", title: "驱散流匪", desc: "鱼定村附近出现流匪团伙，击败2名以上方可来此领赏。", target: "流匪", requiredCount: 2, reward: 100, karmaBonus: 4 },
  // 反差私托（设计稿《随机支线委托与开源奖励生成》第四节 QUIRKY_HEIRLOOM_QUESTS）：小人物的私仇执念，
  // 报酬是压箱底的真东西，不受日常品阶上限。giver/district 写明谁托的、在哪；targets 是可计数的目标名（档案名或 tag）；
  // rewardItem 交给 makeItem 按品类与品阶的统一公式算数值，这里只定名、类、品与来历。
  {
    id: "quirk_laosun_rooster", kind: "quirk", giver: "老孙", district: "鱼定村",
    title: "替老孙出口恶气",
    desc: "老孙年轻时偷懒，被村口那只大公鸡追着啄掉半把胡子，至今路过村口都绕道走。谁替他把这只村霸收拾服了，他就把压箱底的东西拿出来。",
    target: "大公鸡", targets: ["大公鸡", "村口大公鸡"], requiredCount: 1, reward: 20, karmaBonus: 0,
    rewardItem: {
      name: "祖传冷铁剔骨刀", category: "weapon", quality: "蓝",
      desc: "老孙饭馆灶台底下压了几十年的剔骨刀，冷铁打的，刃口薄得透光。他说是他爹当年跟商队走藏边时换来的。",
    },
  },
];

/** 一条悬赏认不认这个对手：档案名或 tag 命中 target / targets 任一即算 */
export function bountyMatchesFoe(bounty, foe) {
  const names = [bounty?.target, ...(Array.isArray(bounty?.targets) ? bounty.targets : [])].filter(Boolean);
  return names.some((n) => n === foe?.name || n === foe?.tag);
}
