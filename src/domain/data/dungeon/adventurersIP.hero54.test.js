// v0.24.19 五十四侠客私密字段/据点/初始武学装备行为测试——逐人值与 hero54 字段表一致，
// 品阶≤绿、装备≤3、零年龄措辞、homeDistrict 有效外层据点全锁死。
import { describe, it, expect } from "vitest";
import { ADVENTURER_POOL_IP } from "./adventurersIP.js";
import { QUCUO_MAP } from "../map/qucuoMap.js";
import { CATALOG_INDEX } from "../items/catalog.js";

// [name, homeDistrict, title, archetype, faction, school, gender, move1, move2]
const HERO54 = [
  ["立春·折柳剑", "鱼定村", "春风折柳", "chivalrous", "青城", "青城", "男", "折柳分风", "春风拂面步"],
  ["雨水·青箬笠", "天都镇", "烟雨银链", "opportunist", "唐门", "唐门", "女", "雨丝透骨针", "听澜步"],
  ["惊蛰·丰隆环", "大草甸", "赤臂震雷", "bold", "丐帮", "丐帮", "男", "惊蛰拳", "赤蛇缠腕"],
  ["春分·玄鸟戟", "鱼定土司", "双戟镇关", "chivalrous", "天策", "天策", "女", "玄鸟掠空", "分昼守势"],
  ["清明·杏雨伞", "打箭炉", "素伞青玉", "scholar", "峨眉", "峨眉", "男", "伞骨点穴", "杏雨遮影"],
  ["谷雨·雀舌刃", "鱼定村", "梨涡茶刃", "lively", "百花门", "百花门", "女", "雀舌连斩", "茶烟迷踪"],
  ["立夏·沧海蛟", "鱼定村", "海风踏浪", "bold", "南海", "南海", "男", "踏浪劈波", "蛟龙绞水"],
  ["小满·浮金算", "锦官城", "金算暗匕", "opportunist", "古道会", "古道会", "女", "满珠断财", "暗算一击"],
  ["芒种·麦秋刀", "大草甸", "麦浪重刀", "chivalrous", "少林", "少林", "男", "麦秋横扫", "稳磐架"],
  ["夏至·胡旋刃", "丹霞城", "赤焰旋舞", "lively", "明教", "明教", "女", "胡旋连环", "烈焰迷眼"],
  ["小暑·湘妃扇", "锦官城", "竹影摇风", "scholar", "逍遥", "逍遥", "男", "湘竹点墨", "清风散暑"],
  ["大暑·流火鞭", "打箭炉", "乌金炙炎", "bold", "明教", "明教", "女", "流火抽星", "炙阳缠身"],
  ["立秋·霜雁刀", "鱼定土司", "玄甲雁翎", "chivalrous", "天策", "天策", "男", "雁翎断秋", "铁衣护身"],
  ["处暑·苍山铃", "喇嘛庙", "苗银鹿灵", "lively", "五毒", "五毒", "女", "银铃迷心", "山鹿跃步"],
  ["白露·蒹葭露", "雪山派", "沧溟露壶", "scholar", "蓬莱", "蓬莱", "男", "露水润脉", "海浪拂袖"],
  ["秋分·锦瑟摇", "锦官城", "金钗锦瑟", "opportunist", "皇城司", "皇城司", "女", "步摇惊凤", "护甲封喉"],
  ["寒露·惊鸿箭", "后山平台", "雕翎破风", "chivalrous", "神机营", "神机营", "男", "惊鸿一矢", "太行潜行"],
  ["霜降·朔风刀", "雪山派", "狐裘霜刃", "chivalrous", "雪山派", "雪山派", "女", "朔风寒斩", "边关死守"],
  ["立冬·玄熊裘", "后山平台", "铁塔黑熊", "bold", "铁掌帮", "铁掌帮", "男", "熊抱震岳", "厚皮硬抗"],
  ["小雪·迦楼罗", "喇嘛庙", "雪域金翅", "lively", "雪域密宗", "雪域密宗", "女", "金翅扑击", "天珠祈福"],
  ["大雪·天狼刃", "丹霞城", "银丝孤狼", "opportunist", "狼庭", "狼庭", "男", "狼牙斜斩", "雪原疾驰"],
  ["冬至·琉璃灯", "打箭炉", "八角暖灯", "scholar", "墨家", "墨家", "女", "灯影惑目", "机关护灯"],
  ["小寒·疏影枝", "雪山派", "枯梅暗香", "scholar", "全真", "全真", "男", "梅枝点尘", "寒竹静守"],
  ["大寒·北海鲸", "雪山派", "黑甲白貂", "chivalrous", "雪山派", "雪山派", "女", "冰原破浪", "寒鲸凝视"],
  ["折多雪", "打箭炉", "康巴硬汉", "bold", "康巴武盟", "康巴武盟", "男", "折多劈山", "高原硬气"],
  ["摩尼珠", "喇嘛庙", "转经天珠", "scholar", "雪域密宗", "雪域密宗", "女", "经筒震魂", "定心梵音"],
  ["霜蹄铃", "打箭炉", "茶马马帮", "opportunist", "古道会", "古道会", "男", "马铃惊敌", "背架护背"],
  ["照雪刃", "后山平台", "白裘长刀", "chivalrous", "雪山派", "雪山派", "女", "照雪长斩", "雪岭身法"],
  ["玄翎甲", "鱼定土司", "双翎铁甲", "chivalrous", "吐蕃卫", "吐蕃卫", "男", "铁甲冲撞", "鹰翎护卫"],
  ["浣花针", "锦官城", "蜀锦藏针", "opportunist", "唐门", "唐门", "女", "浣花飞针", "锦绣缠手"],
  ["鹤鸣皋", "鱼定村", "青城剑匣", "chivalrous", "青城", "青城", "男", "鹤鸣九皋", "青城松风"],
  ["山鬼谣", "大草甸", "翠蛇丹蔻", "opportunist", "五毒", "五毒", "女", "青蛇吐信", "丹蔻挠心"],
  ["沧浪客", "大草甸", "黑肤盐铲", "bold", "丐帮", "丐帮", "男", "盐斧开山", "沧浪铁腿"],
  ["曼陀罗", "大草甸", "象钩花影", "lively", "五毒", "五毒", "女", "象钩勾腕", "雨林穿花"],
  ["薜荔客", "大草甸", "黑靛药筒", "scholar", "五毒", "五毒", "男", "薜荔散烟", "山鬼暗药"],
  ["浪淘沙", "鱼定村", "江涛钢叉", "bold", "南海", "南海", "女", "分水刺浪", "水纹锁腕"],
  ["瑶池玉", "雪山派", "羊脂冰心", "scholar", "昆仑", "昆仑", "女", "昆仑寒气", "玉魄护体"],
  ["贺兰霜", "丹霞城", "荒原孤狼", "bold", "狼庭", "狼庭", "男", "贺兰狼扑", "荒原嗜血"],
  ["玄水盾", "鱼定土司", "符咒铁盾", "chivalrous", "天策", "天策", "女", "玄水铁壁", "盾击破阵"],
  ["朱明火", "丹霞城", "赤铜火球", "opportunist", "明教", "明教", "男", "赤铜飞火", "高昌幻步"],
  ["楼兰沙", "丹霞城", "碧眸金铃", "lively", "明教", "明教", "女", "金纱绕影", "沙铃惑神"],
  ["紧那罗", "丹霞城", "五弦浪客", "lively", "明教", "明教", "男", "五弦裂帛", "浪子醉步"],
  ["雪满弓", "雪山派", "枭羽角弓", "chivalrous", "雪山派", "雪山派", "女", "天山贯日", "枭羽辨风"],
  ["玉门霜", "鱼定土司", "残甲陌刀", "chivalrous", "天策", "天策", "男", "玉门斩马", "残铠死战"],
  ["浮屠影", "大草甸", "刺青苦行", "chivalrous", "少林", "少林", "男", "蒲甘古拳", "刺青定禅"],
  ["翠微刃", "大草甸", "双弯玉簪", "opportunist", "五毒", "五毒", "女", "弯月双剪", "丛林潜影"],
  ["优昙华", "丹霞城", "金环朱痣", "lively", "明教", "明教", "女", "环刃飞旋", "莲步曼舞"],
  ["须弥客", "喇嘛庙", "金刚降魔", "chivalrous", "少林", "少林", "男", "金刚杵压", "菩提护念"],
  ["采绿谣", "打箭炉", "苍青双尾", "lively", "扶桑剑客", "扶桑剑客", "女", "葱白拔刀", "双尾拂影"],
  ["玄冥斧", "雪山派", "巨斧狂笑", "bold", "北狄铁骑", "北狄铁骑", "男", "玄冥劈裂", "豪迈咆哮"],
  ["寒星铳", "雪山派", "毛帽火绳", "chivalrous", "神机营", "神机营", "女", "寒星狙击", "冷艳退步"],
  ["银羽剑", "锦官城", "白羽刺剑", "opportunist", "海商盟", "海商盟", "男", "西洋点刺", "火铳补枪"],
  ["琉璃瞳", "丹霞城", "金蓝双刃", "opportunist", "波斯拜火", "波斯拜火", "女", "新月双斩", "异瞳魅惑"],
  ["怒海铳", "鱼定村", "独眼三铳", "bold", "海商盟", "海商盟", "男", "三铳连发", "水手厚斩"],
];

const NON_WORLD = new Set(["心灵之海", "第三新东京市", "山洞", "顶峰"]);
const VALID_HOMES = Object.keys(QUCUO_MAP).filter((d) => !NON_WORLD.has(d));
const QUALITY_ORDER = ["白", "绿", "蓝", "紫", "橙", "红"];
const AGE_WORDS = /少年|少女|幼儿|幼童|童子|童女|\d+\s*岁|[0-9一二三四五六七八九十]+岁|年纪|未成年/;

describe("v0.24.19 五十四侠客字段表逐人落地", () => {
  it("54 人全部在池且 id 唯一", () => {
    for (const [name] of HERO54) {
      expect(ADVENTURER_POOL_IP.filter((a) => a.name === name), name).toHaveLength(1);
    }
  });

  it.each(HERO54.map((r) => [r[0], r]))("%s 据点/称号/ archetype/ faction/门派与字段表一致", (_n, r) => {
    const [name, home, title, archetype, faction, school] = r;
    const adv = ADVENTURER_POOL_IP.find((a) => a.name === name);
    expect(adv.homeDistrict).toBe(home);
    expect(VALID_HOMES, `${name}@${home}`).toContain(home);
    expect(adv.title).toBe(title);
    expect(adv.archetype).toBe(archetype);
    expect(adv.faction).toBe(faction);
    expect(adv.kungfu.school).toBe(school);
  });

  it.each(HERO54.map((r) => [r[0], r]))("%s 初始武学为字段表两招", (_n, r) => {
    const [name, , , , , , , m1, m2] = r;
    const adv = ADVENTURER_POOL_IP.find((a) => a.name === name);
    expect(adv.kungfu.moves.map((m) => m.name)).toEqual([m1, m2]);
    for (const m of adv.kungfu.moves) expect(m.desc.length).toBeGreaterThan(4);
  });

  it.each(HERO54.map((r) => [r[0], r]))("%s 装备≤3 件且品阶≤绿、carry 命中目录", (_n, r) => {
    const [name] = r;
    const adv = ADVENTURER_POOL_IP.find((a) => a.name === name);
    const equipPieces = [
      ...adv.carry.filter((c) => c.slot === "equipment"),
      ...(adv.stealables?.equipment || []),
    ];
    expect(equipPieces.length, `${name} 装备件数`).toBeLessThanOrEqual(3);
    for (const it of equipPieces) {
      expect(QUALITY_ORDER.indexOf(it.quality), `${name} ${it.name} 品阶`).toBeLessThanOrEqual(QUALITY_ORDER.indexOf("绿"));
    }
    for (const c of adv.carry) {
      const entry = CATALOG_INDEX[c.name];
      expect(entry, `${name} carry ${c.name}`).toBeTruthy();
      expect(c.category).toBe(entry.category);
      expect(c.quality).toBe(entry.quality);
    }
  });

  it.each(HERO54.map((r) => [r[0], r]))("%s 私密字段齐备：likes/hobby/tradeStyle/personality/fullBio 无占位话术无年龄措辞", (_n, r) => {
    const [name, , , , , , gender] = r;
    const adv = ADVENTURER_POOL_IP.find((a) => a.name === name);
    for (const k of ["likes", "hobby", "tradeStyle", "personality", "fullBio", "lifeHistory", "brief"]) {
      expect(adv[k], `${name}.${k}`).toBeTruthy();
      expect(adv[k]).not.toMatch(/待后续补录|尚无定数|元话术/);
      expect(adv[k], `${name}.${k} 年龄措辞`).not.toMatch(AGE_WORDS);
    }
    if (gender === "女") {
      expect(adv.nsfw, name).toBeTruthy();
      expect(adv.nsfw).not.toMatch(AGE_WORDS);
    } else {
      expect(adv.nsfw, `${name} 男性 nsfw 应为 null`).toBeNull();
    }
  });

  it("无重复 personality/fullBio 模板——54 人各不相同", () => {
    const advs = HERO54.map(([n]) => ADVENTURER_POOL_IP.find((a) => a.name === n));
    expect(new Set(advs.map((a) => a.personality)).size).toBe(54);
    expect(new Set(advs.map((a) => a.fullBio)).size).toBe(54);
  });
});

describe("v0.24.19 抽查返工锁定——style 分化/随从 desc 两两不同/personality 首句逐人不同/lifeHistory 经历线独立", () => {
  const advs = HERO54.map(([n]) => ADVENTURER_POOL_IP.find((a) => a.name === n));

  it("intimacy.style 不全相同且与各人 archetype 相符", () => {
    const STYLE_POOL = {
      chivalrous: ["重礼慢热", "坦荡端方", "发乎情止乎礼", "克己守礼"],
      bold: ["直来直去", "热烈粗放", "敢爱敢恨", "豪快不羁"],
      scholar: ["含蓄温吞", "斯文慢热", "清雅自持", "温润克制"],
      lively: ["俏皮主动", "灵动娇俏", "活泼大胆", "娇憨黏人"],
      opportunist: ["精明里带真", "半真半玩笑", "看人也看利", "爽利不交浅言深"],
    };
    const styles = new Set();
    for (const adv of advs) {
      expect(adv.intimacy?.style, adv.name).toBeTruthy();
      expect(STYLE_POOL[adv.archetype], `${adv.name} style 须属 ${adv.archetype}`).toContain(adv.intimacy.style);
      styles.add(adv.intimacy.style);
    }
    expect(styles.size).toBeGreaterThan(1);
  });

  it("随从 desc 54 人两两不同", () => {
    const descs = advs.map((a) => a.follower.desc);
    expect(new Set(descs).size).toBe(54);
    // 随从名/钟爱/不可售等其余字段不动
    for (const adv of advs) {
      expect(adv.follower.cherish).toBe(100);
      expect(adv.follower.sellable).toBe(false);
    }
  });

  it("personality 首句（首句截止于；或。）54 人两两不同", () => {
    const firsts = advs.map((a) => a.personality.split(/[；。]/)[0]);
    expect(new Set(firsts).size).toBe(54);
  });

  it("lifeHistory 为独立经历线：≠fullBio、54 人两两不同、无年龄措辞", () => {
    const lhs = advs.map((a) => a.lifeHistory);
    expect(new Set(lhs).size).toBe(54);
    for (const adv of advs) {
      expect(adv.lifeHistory).not.toBe(adv.fullBio);
      expect(adv.lifeHistory.length).toBeGreaterThan(40);
      expect(adv.lifeHistory, adv.name).not.toMatch(AGE_WORDS);
    }
  });
});
