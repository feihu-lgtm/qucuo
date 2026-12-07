// FEAST-5a 白事送终（设计稿 §6.2）：复用 ceremony 引擎，换六阶段表与葬俗。
// 全部确定性纯函数零 AI；葬俗数据只作提示词种子（白描事实），不直出玩家可见正文。
// 触发只取生死簿已有真实死亡——本模块绝不制造死亡。
import { seededRand } from "../../../utils/seededRandom.js";
import { isMinorNpc } from "./weddingFeast.js";
import { ceremonyNpcAvailable } from "./ceremonyNpcAvailable.js";

// ── 六阶段表（§6.2 报丧/守灵/出殡/下葬/头七/分家争产）────────────────────
export const FUNERAL_STAGES = Object.freeze([
  { id: "bao", label: "报丧", hours: 2, rites: ["发丧帖", "设灵堂"], rooms: [] },
  { id: "shou", label: "守灵", hours: 4, rites: ["烧纸哭丧", "道场诵经"], rooms: ["守灵棚"] },
  { id: "chu", label: "出殡", hours: 3, rites: ["摔丧盆", "抬棺起灵"], rooms: ["出殡路"] },
  { id: "zang", label: "下葬", hours: 2, rites: ["安葬礼"], rooms: ["葬地"] },
  { id: "touqi", label: "头七", hours: 2, rites: ["豆腐饭"], rooms: ["偏院"] },
  { id: "fenjia", label: "分家", hours: 2, rites: ["宣读遗嘱"], rooms: [] },
]);
export const FUNERAL_KIND = "funeral";

// ── 14 家葬俗（§6.2/§5.5 葬俗表，土/天/水/火/塔/冰葬+禁忌与压轴倾向）──────
// 只作提示词种子：仪式白描+葬法+禁忌，正文 AI 现写，绝不直出。
export const BURIAL_CUSTOMS = Object.freeze({
  鱼定村: Object.freeze({ rite: "土葬", taboo: "忌喧哗", flavor: "全村守灵，孝子摔丧盆打幡，唢呐哭腔，吃豆腐饭，百家凑香火", climax: "讨债醉汉闹灵" }),
  鱼定土司府: Object.freeze({ rite: "土葬", taboo: "忌失仪", flavor: "老土司大殓百官吊唁，法鼓长鸣，家主大印悬而未决", climax: "争位夺印" }),
  锦官城: Object.freeze({ rite: "土葬", taboo: "忌逾制", flavor: "官样大丧按品级排吊客，灵堂前分家争产", climax: "官场构陷" }),
  天都镇: Object.freeze({ rite: "土葬", taboo: "忌赖账", flavor: "商号东家丧，账本比棺材要紧，债主捧借据守在灵前", climax: "欠债火并" }),
  雪山派: Object.freeze({ rite: "冰葬", taboo: "忌热血腥", flavor: "师门冰葬雪窖守灵，剑碑刻名，弟子披麻立誓", climax: "夺秘籍" }),
  青城派: Object.freeze({ rite: "土葬", taboo: "忌粗鄙", flavor: "打醮做道场，剑冢公祭", climax: "破戒旧怨" }),
  峨眉派: Object.freeze({ rite: "火葬", taboo: "忌粗鄙", flavor: "诵经超度，剑冢公祭", climax: "破戒旧怨" }),
  蜀南唐堡: Object.freeze({ rite: "土葬", taboo: "忌碰机括", flavor: "家族机关葬，遗物暗藏机括残图，宾客步步提防", climax: "旁枝夺图" }),
  丐帮三星分舵: Object.freeze({ rite: "土葬", taboo: "忌摆谱", flavor: "破庙送终，打狗棒击地送行，舵主亲自主祭", climax: "抢地盘" }),
  黑风寨: Object.freeze({ rite: "火葬", taboo: "忌官腔", flavor: "寨中烈火焚棺，兄弟割腕歃血，烈酒泼地祭亡魂", climax: "外寨寻仇" }),
  康巴马帮: Object.freeze({ rite: "天葬", taboo: "忌哭泣失态", flavor: "头骡披红送行，垭口抛撒风马，马帮汉子唱挽歌", climax: "劫道断路" }),
  玉泉寨: Object.freeze({ rite: "水葬", taboo: "忌荤油入河", flavor: "河畔水葬送别，长老煨桑燃柏烟祈福", climax: "扒窃催粮" }),
  喇嘛庙: Object.freeze({ rite: "塔葬", taboo: "严禁荤腥杀生", flavor: "吹法螺敲法鼓超度，高僧塔葬庄严肃穆", climax: "蛊惑信众" }),
  萨迦世家: Object.freeze({ rite: "塔葬", taboo: "禁粗野失礼", flavor: "贵族灵塔供奉，高僧诵经七七，庄园典籍继承博弈", climax: "世家权斗" }),
  古象雄苯门: Object.freeze({ rite: "天葬", taboo: "忌乱仪轨", flavor: "琼隆古墟秘葬，骨笛长鸣，古老轮回仪轨", climax: "盗宝争鼎" }),
});
// 驻地别名：名册据点名与势力名不一致的归属（Review 0002——琼隆古墟随古象雄苯门天葬、丹霞城随萨迦世家塔葬）
const DISTRICT_ALIASES = Object.freeze({
  琼隆古墟: "古象雄苯门", 丹霞城: "萨迦世家", 三星坪: "丐帮三星分舵",
});
// 据点→葬俗归属映射（名册据点名归一）
export function burialCustomOf(district) {
  if (BURIAL_CUSTOMS[district]) return BURIAL_CUSTOMS[district];
  if (DISTRICT_ALIASES[district] && BURIAL_CUSTOMS[DISTRICT_ALIASES[district]]) return BURIAL_CUSTOMS[DISTRICT_ALIASES[district]];
  // 土司府辖下村落随土司府、分舵随丐帮——就近归属，取不到用鱼定村乡俗兜底
  if (/土司|鱼定/.test(district)) return BURIAL_CUSTOMS.鱼定土司府;
  if (/丐|三星/.test(district)) return BURIAL_CUSTOMS.丐帮三星分舵;
  return BURIAL_CUSTOMS.鱼定村;
}

// ── 配置工厂：与红事同一把 ceremony 校验，白事专属阶段表/计量条/入口 ─────
export function buildFuneralConfig({ id, district } = {}) {
  const custom = burialCustomOf(district);
  return {
    kind: "ceremony",
    id,
    displayName: `${district}白事·送终`,
    outerDistrict: district,
    anchor: "主家大门",
    bossRoom: "灵堂",
    envTag: "funeral",
    gridSize: 13,
    baseTier: 1,
    bossStage: "shou",
    variant: FUNERAL_KIND,
    prefixPool: ["东", "西", "南", "北", "前", "后"],
    suffixPool: ["廊", "院", "厢", "棚", "坪", "巷"],
    descPool: [`{name}白幡低垂，${custom.flavor}。`, "{name}香火缭绕，吊客络绎不绝。", "{name}灵烛长明，哭声时断时续。"],
    exitsPool: ["甲", "乙", "丙", "丁", "戊", "己"].map((n) => ({ name: `${n}门`, type: "free" })),
    puzzles: [
      { id: "funeral_order", label: "出殡次序" },
      { id: "funeral_seat", label: "吊客座次" },
      { id: "funeral_rite", label: "安葬仪轨" },
    ],
    enemies: ["刺探者", "拦棺债主", "截道仇家", "抢遗物贼", "闹灵恶徒"].map((name) => ({ name })),
    floors: FUNERAL_STAGES.map((f) => ({ ...f })),
    meters: [
      { key: "礼数", max: 100, start: 60 },
      { key: "哀荣", max: 100, start: 50 },
    ],
    entrances: { participant: "主家大门", artisan: "灶棚", organizer: "礼账台" },
    entrancePools: {
      participant: [
        { kind: "meet", desc: "吊客致哀", check: null, dc: 0, outcome: "" },
        { kind: "event", desc: "奠仪唱名", check: null, dc: 0, outcome: "" },
      ],
      artisan: [
        { kind: "event", desc: "灶棚备豆腐饭", check: null, dc: 0, outcome: "" },
        { kind: "supply", desc: "采买香烛纸钱", check: null, dc: 0, outcome: "" },
      ],
      organizer: [
        { kind: "event", desc: "礼账台唱奠仪单", check: null, dc: 0, outcome: "" },
        { kind: "appraise", desc: "核预算调安保", check: null, dc: 0, outcome: "" },
      ],
    },
    eventSeeds: ["fight", "event", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint"]
      .map((k) => ({ kind: k, desc: `${k}事`, check: null, dc: 0, outcome: "" })),
    hostLabel: "孝家",
  };
}

// ── 选角（真实名册在世非同伴，取不到不出）────────────────────────────────
const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
const shuffledNames = (pool, seedStr, count) => {
  const rand = seededRand(hashOf(`funeral|guests|${seedStr}`), "funeral");
  const arr = [...pool].sort((a, b) => (a.name < b.name ? -1 : 1));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count).map((n) => n.name);
};
export const FUNERAL_GUEST_COUNT = 6;
// deceased=生死簿真实死者名（调用方溯源）；家属=同据点真实在世 NPC 中种子定选。
export function castFuneral({ residents = [], seedStr = "", deceasedName, state = null } = {}) {
  if (!deceasedName) return null;
  // 人选口径与盛事宾客同源（#880 修法）：生死簿死者/goneFlags 离场/已入队同伴不做主丧不吊唁
  const available = state ? ceremonyNpcAvailable(state) : () => true;
  const adults = (residents || []).filter((npc) => npc?.name && available(npc) && !isMinorNpc(npc) && (npc.gender === "男" || npc.gender === "女") && npc.name !== deceasedName);
  if (!adults.length) return null;
  const mourner = adults[hashOf(`mourner|${seedStr}`) % adults.length].name; // 主丧家属
  const exclude = new Set([mourner, deceasedName]);
  const guests = shuffledNames(adults.filter((n) => !exclude.has(n.name)), seedStr, FUNERAL_GUEST_COUNT);
  return { deceased: deceasedName, mourner, guests };
}
