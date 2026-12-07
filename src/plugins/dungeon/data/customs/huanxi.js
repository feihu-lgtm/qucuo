// 风俗包·欢喜教（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "huanxi",
  faction: "欢喜教",
  feast: Object.freeze({
    stageSeeds: ["花朝结缘", "风月雅集", "合欢花酿", "纱幔低垂", "微醺对诗", "偏院幽会", "洞房花烛"],
    banquet: ["欢喜教天竺手抓饭", "百花酿", "玫瑰酒酿", "桂花糖"],
    taboos: [],
    musicSeeds: ["丝竹", "对诗"],
    climaxLeans: ["骚胚子迷香生事", "情敌修罗场"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["红烛葬花", "旧人追思", "焚香念旧"],
    banquet: ["玫瑰酒酿"],
    taboos: [],
    musicSeeds: ["哀丝"],
    climaxLeans: ["骚胚子生事"],
  }),
});
