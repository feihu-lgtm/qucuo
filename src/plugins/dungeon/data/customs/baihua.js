// 风俗包·百花门（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "baihua",
  faction: "百花门",
  feast: Object.freeze({
    stageSeeds: ["百花蜜宴", "花酿争艳", "月下试香"],
    banquet: ["百花宴", "百花全羊席", "百花酿", "松子糖"],
    taboos: [],
    musicSeeds: ["花间丝竹"],
    climaxLeans: ["骚胚子纠缠", "追杀负心汉"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["落英葬花", "花瓣覆棺", "蛊笛送行"],
    banquet: ["百花宴"],
    taboos: [],
    musicSeeds: ["蛊笛"],
    climaxLeans: ["骚胚子纠缠"],
  }),
});
