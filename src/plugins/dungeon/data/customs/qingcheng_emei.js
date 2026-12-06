// 风俗包·青城派（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "qingcheng_emei",
  faction: "青城派",
  aliases: ["峨眉派"],
  feast: Object.freeze({
    stageSeeds: ["道门喜宴", "雅致素席", "剑舞助兴"],
    banquet: ["喇嘛庙罗汉面", "蜜渍青梅", "桂花糖"],
    taboos: ["荤腥"],
    musicSeeds: ["道乐", "剑舞"],
    climaxLeans: ["歪道士行骗", "破戒旧怨"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["打醮做道场", "诵经超度", "剑冢公祭"],
    banquet: ["喇嘛庙罗汉面"],
    taboos: ["荤腥"],
    musicSeeds: ["诵经"],
    climaxLeans: ["歪道士行骗"],
  }),
});
