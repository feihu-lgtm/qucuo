// 风俗包·三星派（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "sanxing",
  faction: "三星派",
  feast: Object.freeze({
    stageSeeds: ["广汉古礼", "青铜礼乐鸣钟", "论道宴"],
    banquet: ["锦官豆瓣酱", "青稞饼", "牦牛骨汤"],
    taboos: [],
    musicSeeds: ["青铜编钟"],
    climaxLeans: ["盗墓贼", "歪道士冒充", "争夺蜀卷"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["鸭子河畔古祭", "青铜陪葬", "残碑传人"],
    banquet: ["牦牛骨汤"],
    taboos: [],
    musicSeeds: ["青铜编钟哀音"],
    climaxLeans: ["盗墓贼", "争夺蜀卷"],
  }),
});
