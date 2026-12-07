// 风俗包·鱼定村（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "yuding",
  faction: "鱼定村",
  feast: Object.freeze({
    stageSeeds: ["坝坝席摆开", "哭嫁泣别", "拦门灌酒", "闹洞房荤素打趣"],
    banquet: ["老孙饭馆的糌粑", "青稞酒", "手抓羊肉", "醪糟红糖羹"],
    taboos: [],
    musicSeeds: ["唢呐", "哭腔"],
    climaxLeans: ["讨债", "醉汉闹席", "乌拉鬼逼债"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["全村守灵", "摔丧盆", "打幡送行", "吃豆腐饭", "百家凑香火"],
    banquet: ["牦牛骨汤", "青稞饼", "酥油茶"],
    taboos: [],
    musicSeeds: ["唢呐哭腔"],
    climaxLeans: ["讨债", "乌拉鬼逼债"],
  }),
});
