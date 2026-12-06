// 风俗包·蜀南唐堡（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "tangmen",
  faction: "蜀南唐堡",
  aliases: ["唐门", "唐门二房"],
  feast: Object.freeze({
    stageSeeds: ["家族秘婚", "机括三关", "试毒菜"],
    banquet: ["藏香猪烤肉", "苞谷酒"],
    taboos: [],
    musicSeeds: ["机括声响"],
    climaxLeans: ["旁枝夺图", "黑指姆偷毒料"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["机关葬", "遗物点验", "宾客提防"],
    banquet: ["苞谷酒"],
    taboos: [],
    musicSeeds: ["机括哀鸣"],
    climaxLeans: ["旁枝夺图", "黑指姆盗毒"],
  }),
});
