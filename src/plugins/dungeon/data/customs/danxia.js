// 风俗包·丹霞城（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "danxia",
  faction: "丹霞城",
  aliases: ["焚风渡", "风月所"],
  feast: Object.freeze({
    stageSeeds: ["丝路胡商大宴", "馕坑烤全羊", "胡旋舞", "葡萄酒", "风月所头牌雅集", "灯船夜宴", "洞房试探风月缠绵"],
    banquet: ["跑马大会烤全羊", "胡杨炭火酒", "梵衍那的芒果酒", "酥油曲奇"],
    taboos: [],
    musicSeeds: ["胡旋舞", "琵琶"],
    climaxLeans: ["西域沙暴断路", "疯背篼烧仓", "情客争风"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["荒漠沙葬", "商队举火送别", "遗货拍卖抵债"],
    banquet: ["胡杨炭火酒"],
    taboos: [],
    musicSeeds: ["胡笳"],
    climaxLeans: ["疯背篼烧仓"],
  }),
});
