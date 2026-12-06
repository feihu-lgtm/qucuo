// 风俗包·萨迦世家（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "sakya",
  faction: "萨迦世家",
  feast: Object.freeze({
    stageSeeds: ["世家联姻", "三色绘墙设宴", "藏香古茶"],
    banquet: ["酥油茶", "甜奶茶", "酥油炒面", "牦牛奶酪"],
    taboos: [],
    musicSeeds: ["宫廷古乐"],
    climaxLeans: ["世家权斗", "烂经筒盗宝"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["灵塔供奉", "诵经七七", "庄园典籍继承"],
    banquet: ["酥油茶", "牦牛奶酪"],
    taboos: [],
    musicSeeds: ["诵经"],
    climaxLeans: ["世家权斗"],
  }),
});
