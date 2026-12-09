// 零预制正文：这里只给规则与提示词素材（性情、心结、突破口），人物开口说什么一律交说书人现写。
// 借刀等「请人出手」用的性情：按人物的性格、来历、类型标签归入几类，决定请不请得动、当面说服时心结在哪、
// 哪几句话说得到点子上。荆棘这类嫉恶如仇的，请他出手几乎不用开口；胆小怕事的，最难。
// 只读人物数据，纯函数；归类按优先级取第一个命中的。
const TEMPERAMENTS = Object.freeze([
  {
    id: "嫉恶", label: "嫉恶如仇", oddsMod: 0.3, resistance: 1, bribeMul: 1,
    re: /嫉恶|仗义|侠义|打抱不平|见不得|看不惯|回护|护短|正气|心软.*硬|嘴硬心软|狂放|桀骜|傲骨|血性/,
    archetypes: ["chivalrous", "eccentric"],
    knot: "见不得恶人横行，只嫌旁人磨蹭",
    keys: (a) => [
      { id: "k1", hint: `不说教，直说${a.perp}欺软怕硬、仗势欺人`, need: null },
      { id: "k2", hint: `激他一句：这地界没人敢碰${a.perp}`, need: null },
      { id: "k3", hint: `点出${a.victim}无辜受欺`, need: null },
    ],
  },
  {
    id: "慈悲", label: "心慈面软", oddsMod: 0.15, resistance: 1, bribeMul: 1,
    re: /慈|悲悯|心善|善心|温柔|和善|宽厚|菩萨心/,
    archetypes: [],
    knot: "心软，却怕动手伤了人",
    keys: (a) => [
      { id: "k1", hint: `说只需吓退${a.perp}，不必伤人`, need: null },
      { id: "k2", hint: `点出${a.victim}可怜，再拖就要出事`, need: null },
      { id: "k3", hint: "许诺你在旁照应，出不了乱子", need: null },
    ],
  },
  {
    id: "好胜", label: "争强好胜", oddsMod: 0.1, resistance: 1, bribeMul: 1,
    re: /好斗|好胜|逞强|争强|斗狠|武痴|较量|比试/,
    archetypes: ["brawler"],
    knot: "嫌对手不配，又怕旁人小看",
    keys: (a) => [
      { id: "k1", hint: `激将：说他怕了${a.perp}`, need: null },
      { id: "k2", hint: `说${a.perp}身手不弱，正好试刀`, need: null },
      { id: "k3", hint: "许他赢了你当众认他一声好", need: null },
    ],
  },
  {
    id: "贪利", label: "无利不起早", oddsMod: -0.05, resistance: 2, bribeMul: 0.6,
    re: /贪|财迷|市侩|精明|算计|唯利|锱铢|抠门|吝啬|生意/,
    archetypes: ["merchant", "greedy"],
    knot: "没好处的事不干",
    keys: (a) => [
      { id: "k1", hint: "许他事后一份实打实的酬谢", need: null },
      { id: "k2", hint: `说${a.perp}身上有值钱的东西`, need: null },
      { id: "k3", hint: `点出救下${a.victim}日后有人情可收`, need: null },
    ],
  },
  {
    id: "冷淡", label: "事不关己", oddsMod: -0.1, resistance: 2, bribeMul: 1,
    re: /冷淡|淡漠|孤僻|寡言|清高|出世|不问世事|冷眼|漠然/,
    archetypes: ["recluse"],
    knot: "事不关己，高高挂起",
    keys: (a) => [
      { id: "k1", hint: `说${a.perp}一伙迟早找到他头上`, need: null },
      { id: "k2", hint: `点出${a.victim}与他同在一地`, need: null },
      { id: "k3", hint: "许他一个清静的人情", need: null },
    ],
  },
  {
    id: "胆怯", label: "胆小怕事", oddsMod: -0.15, resistance: 2, bribeMul: 1,
    re: /胆小|怕事|懦|畏缩|老实巴交|息事宁人|唯唯诺诺/,
    archetypes: ["timid"],
    knot: "怕惹祸上身，和恶徒那伙结仇",
    keys: (a) => [
      { id: "k1", hint: `说你会挡在前头，${a.perp}记不到他头上`, need: null },
      { id: "k2", hint: `说${a.perp}一伙今日人少，正是时候`, need: null },
      { id: "k3", hint: "许他事后一份压惊的谢礼", need: null },
    ],
  },
]);

const PLAIN = Object.freeze({
  id: "平常", label: "寻常人", oddsMod: 0, resistance: 2, bribeMul: 1,
  knot: "怕惹祸上身，和恶徒结下梁子",
  keys: (a) => [
    { id: "k1", hint: `说${a.perp}欺人太甚，今日不管明日就轮到别人`, need: null },
    { id: "k2", hint: "许他事后一份人情或酬谢", need: null },
    { id: "k3", hint: `点出${a.victim}与他抬头不见低头见`, need: null },
  ],
});

export function temperamentOf(npc = {}) {
  const text = [npc.personality, npc.brief, npc.archetypeLabel, npc.title].filter(Boolean).join(" ");
  return TEMPERAMENTS.find((t) => t.re.test(text) || t.archetypes.includes(npc.archetype)) || PLAIN;
}

// 事后表态的好感：道谢、酬谢、作罢，随性情增减
const AFTER_AFFECTION = Object.freeze({
  嫉恶: { thank: 4, pay: 2, skip: 0 },
  慈悲: { thank: 4, pay: 3, skip: 0 },
  好胜: { thank: 4, pay: 3, skip: -2 },
  贪利: { thank: 1, pay: 10, skip: -3 },
  冷淡: { thank: 2, pay: 3, skip: 0 },
  胆怯: { thank: 3, pay: 5, skip: -1 },
  平常: { thank: 3, pay: 5, skip: -1 },
});
export const afterAffection = (temperId, choice) => (AFTER_AFFECTION[temperId] || AFTER_AFFECTION.平常)[choice] ?? 0;
export const temperamentById = (id) => TEMPERAMENTS.find((t) => t.id === id) || PLAIN;
