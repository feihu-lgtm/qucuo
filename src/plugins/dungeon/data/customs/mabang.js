// 风俗包·康巴马帮（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "mabang",
  faction: "康巴马帮",
  feast: Object.freeze({
    stageSeeds: ["马队血性迎亲", "真抢亲劫亲阻路", "赛马定头彩", "酥油茶青稞酒"],
    banquet: ["酥油茶", "青稞酒", "风干牦牛肉", "牦牛肉包子"],
    taboos: [],
    musicSeeds: ["马帮号子"],
    climaxLeans: ["雪棒棒劫道", "疯背篼炸桥", "真抢亲劫亲"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["头骡披红", "垭口抛风马", "唱挽歌"],
    banquet: ["风干牦牛肉", "酥油茶"],
    taboos: [],
    musicSeeds: ["马帮挽歌"],
    climaxLeans: ["雪棒棒劫道"],
  }),
});
