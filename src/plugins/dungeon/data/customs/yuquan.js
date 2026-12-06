// 风俗包·玉泉寨（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "yuquan",
  faction: "玉泉寨",
  feast: Object.freeze({
    stageSeeds: ["牧场婚礼", "篝火锅庄", "对歌定情", "鲜鱼炙烤"],
    banquet: ["狼曲冷水鱼", "熊曲鱼汤面", "酥油茶"],
    taboos: [],
    musicSeeds: ["锅庄对歌"],
    climaxLeans: ["水癞子扒窃", "乌拉鬼催粮"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["河畔水葬", "煨桑燃柏", "长老祈福"],
    banquet: ["熊曲鱼汤面"],
    taboos: [],
    musicSeeds: ["煨桑柏烟"],
    climaxLeans: ["乌拉鬼催粮"],
  }),
});
