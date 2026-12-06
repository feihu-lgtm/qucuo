// 风俗包·五仙教（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "wuxian",
  faction: "五仙教",
  feast: Object.freeze({
    stageSeeds: ["百蛊迎亲", "酸辣奇宴", "夜林火把舞"],
    banquet: ["过桥米线", "大理乳扇", "鸡枞菌", "缅甸蛇酒"],
    taboos: [],
    musicSeeds: ["火把舞", "蛊笛"],
    climaxLeans: ["毒术试探", "黑指姆盗蛊", "唐门暗战"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["百虫送行", "秘林悬棺", "蛊王择主"],
    banquet: ["鸡枞菌", "缅甸蛇酒"],
    taboos: [],
    musicSeeds: ["蛊笛哀鸣"],
    climaxLeans: ["黑指姆盗蛊"],
  }),
});
