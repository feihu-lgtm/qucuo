// 风俗包·锦官城（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "jinguan",
  faction: "锦官城",
  feast: Object.freeze({
    stageSeeds: ["十里红妆", "川剧高腔", "官眷攀比", "席面摆盘"],
    banquet: ["锦官城红烧牦牛肉", "天都桂花酿", "蜜渍青梅", "核桃糕"],
    taboos: [],
    musicSeeds: ["川剧高腔"],
    climaxLeans: ["官场构陷", "歪签子查封", "赖壳宝堵门"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["官样大丧", "按品级排吊客", "灵堂分家争产抢棺"],
    banquet: ["锦官城红烧牦牛肉", "核桃糕"],
    taboos: [],
    musicSeeds: ["僧道诵经"],
    climaxLeans: ["分家争产", "歪签子查封"],
  }),
});
