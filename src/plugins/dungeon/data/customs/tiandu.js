// 风俗包·天都镇（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "tiandu",
  faction: "天都镇",
  feast: Object.freeze({
    stageSeeds: ["商贾喜宴", "席间谈买卖", "招商认购", "夜市灯火"],
    banquet: ["天都桂花酿", "酥油曲奇", "松子糖", "冰粉"],
    taboos: [],
    musicSeeds: ["夜市丝竹"],
    climaxLeans: ["分家争产", "黑市抢契", "欠债火并"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["东家丧", "账本点验", "债主守灵"],
    banquet: ["酥油曲奇", "油茶"],
    taboos: [],
    musicSeeds: ["账房算盘"],
    climaxLeans: ["分家争产", "欠债火并"],
  }),
});
