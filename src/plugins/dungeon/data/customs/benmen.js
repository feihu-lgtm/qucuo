// 风俗包·古象雄苯门（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "benmen",
  faction: "古象雄苯门",
  feast: Object.freeze({
    stageSeeds: ["祭天酬神", "青铜古鼎献祭", "暗火歌舞"],
    banquet: ["牦牛肉包子", "青稞酒", "牦牛骨汤"],
    taboos: [],
    musicSeeds: ["骨笛", "暗火歌舞"],
    climaxLeans: ["古墟盗宝", "争夺藏卷"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["古墟秘葬", "骨笛长鸣", "轮回仪轨"],
    banquet: ["牦牛骨汤"],
    taboos: [],
    musicSeeds: ["骨笛"],
    climaxLeans: ["古墟盗宝"],
  }),
});
