// 风俗包·黑风寨（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "heifeng",
  faction: "黑风寨",
  feast: Object.freeze({
    stageSeeds: ["压寨抢亲", "聚义酒", "烤全羊", "摔跤定座次"],
    banquet: ["黑风寨出征席", "跑马大会烤全羊", "苞谷酒"],
    taboos: [],
    musicSeeds: ["绿林号子"],
    climaxLeans: ["外寨寻仇", "血性火并"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["烈火焚棺", "割腕歃血", "烈酒泼地"],
    banquet: ["黑风寨出征席", "苞谷酒"],
    taboos: [],
    musicSeeds: ["绿林挽歌"],
    climaxLeans: ["外寨寻仇", "血性火并"],
  }),
});
