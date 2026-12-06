// 风俗包·丐帮三星分舵（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "gaibang",
  faction: "丐帮三星分舵",
  feast: Object.freeze({
    stageSeeds: ["百家饭喜宴", "同坐上席", "摔碗拼酒"],
    banquet: ["苞谷酒", "手抓羊肉", "青稞饼"],
    taboos: [],
    musicSeeds: ["莲花落"],
    climaxLeans: ["赖壳宝吃白食", "抢地盘"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["破庙送终", "打狗棒击地", "舵主主祭"],
    banquet: ["青稞饼"],
    taboos: [],
    musicSeeds: ["莲花落哀调"],
    climaxLeans: ["抢地盘"],
  }),
});
