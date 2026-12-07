// 风俗包·鱼定土司府（设计稿 §6.4）——纯提示词种子与确定性校验数据。
// 铁律：种子是短词组非正文，任何字段不得作玩家可见正文直出（customs.test.js 锁死）。
export default Object.freeze({
  id: "tusi",
  faction: "鱼定土司府",
  feast: Object.freeze({
    stageSeeds: ["联姻大典", "千人坝坝宴", "献哈达", "敬青稞酒", "礼单点验", "床榻与权力博弈"],
    banquet: ["土司府宴客席", "三十年窖藏青稞酒", "洁白献礼哈达", "跑马大会烤全羊"],
    taboos: [],
    musicSeeds: ["法鼓", "铜钦"],
    climaxLeans: ["争位夺印", "使团摩擦", "红穗子行刺"],
  }),
  funeral: Object.freeze({
    stageSeeds: ["大殓", "百官吊唁", "法鼓长鸣", "大印悬置"],
    banquet: ["土司府宴客席", "酥油茶"],
    taboos: [],
    musicSeeds: ["法鼓"],
    climaxLeans: ["争位夺印", "红穗子行刺"],
  }),
});
