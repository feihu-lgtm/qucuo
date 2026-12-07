// 风俗包·喇嘛庙（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "lama",
  faction: "喇嘛庙",
  feast: Object.freeze({
    stageSeeds: ["活佛坐床", "大祈愿吉日", "煨桑弥漫", "酥油灯万盏"],
    banquet: ["喇嘛庙罗汉全席", "喇嘛庙罗汉面", "酥油茶", "甜奶茶"],
    taboos: ["荤腥", "酒"],
    musicSeeds: ["法螺", "诵经"],
    climaxLeans: ["烂经筒蛊惑信众"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["法螺法鼓超度", "天葬台仪轨", "塔葬庄严"],
    banquet: ["喇嘛庙罗汉全席", "酥油茶"],
    taboos: ["荤腥", "酒"],
    musicSeeds: ["法螺", "诵经"],
    climaxLeans: ["烂经筒蛊惑信众"],
  }),
});
