// 风俗包·雪山派（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "xueshan",
  faction: "雪山派",
  feast: Object.freeze({
    stageSeeds: ["同门合籍", "雪巅比剑敬酒", "寒玉甜酿助兴"],
    banquet: ["雪山雪鸡肉", "虫草炖雪鸡汤", "雪鸡炖松茸"],
    taboos: [],
    musicSeeds: ["剑鸣"],
    climaxLeans: ["冻死骨寻仇", "夺寒功秘籍"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["冰葬", "雪窖守灵", "剑碑刻名", "弟子披麻"],
    banquet: ["虫草炖雪鸡汤"],
    taboos: [],
    musicSeeds: ["风声如泣"],
    climaxLeans: ["冻死骨寻仇"],
  }),
});
