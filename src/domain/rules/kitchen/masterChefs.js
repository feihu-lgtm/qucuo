// COOK-11 全图 29 位授艺大厨档案（十八厨侠 + 苏唐 + 10 位区域镇店大厨）与大厨亲授解锁通道。
// 不改写 CHEF_ROSTER（18 厨侠硬锁），以只读扩展层补齐 10 位区域镇店名厨的 npc.culinary 档案，
// 确保全部 80 道 master_teach 菜谱的 masterId / coMasterId 均可解析到有效大厨，并支持纯函数亲授解锁。
import { CHEF_ROSTER } from "./chefRoster.js";
import { cookLedgerOf } from "../economy/cookArt.js";
import { RECIPES } from "../economy/cooking.js";
import { duelWonCount, readDuelLedger } from "./chefDuel.js";
import { livelihoodRank, readLivelihood } from "../life/livelihood.js";

// 10 位区域镇店/游方名厨（补齐十八厨侠与苏唐之外的八域授艺大厨）
export const REGIONAL_MASTER_CHEFS = Object.freeze([
  {
    id: "hua_jieyu",
    name: "花解语",
    epithet: "百花门药膳女厨",
    gender: "女",
    region: "YUN",
    faction: "百花门",
    districts: ["百花楼"],
    role: "百花门药膳女厨",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["鲜香", "清淡"],
      techniques: ["蒸", "煨", "煎"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "duan_yushao",
    name: "段玉勺",
    epithet: "云岭游方名厨",
    gender: "男",
    region: "YUN",
    faction: "云岭游方",
    districts: ["大理", "天都镇"],
    role: "云岭游方名厨",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["酱香", "甜酸"],
      techniques: ["焖", "烤"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "long_apo",
    name: "龙阿婆",
    epithet: "黔山酸厨",
    gender: "女",
    region: "GUI",
    faction: "五仙教外镇",
    districts: ["雾隐寨", "黑风寨"],
    role: "黔山酸厨",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["酸辣", "麻辣"],
      techniques: ["烤", "炖", "煨"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "shen_yanweng",
    name: "沈盐翁",
    epithet: "盐帮灶神",
    gender: "男",
    region: "CHU",
    faction: "锦官盐帮",
    districts: ["锦官城", "天都镇"],
    role: "盐帮灶神",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["麻辣", "鲜香"],
      techniques: ["爆", "灼", "炒"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "lan_gupo",
    name: "蓝蛊婆",
    epithet: "五仙毒膳长老",
    gender: "女",
    region: "DIA",
    faction: "五仙教",
    districts: ["雾隐寨"],
    role: "五仙毒膳长老",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["怪味", "酸辣"],
      techniques: ["凉拌", "炸", "炖"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: true,
    }),
  },
  {
    id: "yu_han",
    name: "玉罕",
    epithet: "傣家火塘厨娘",
    gender: "女",
    region: "DIA",
    faction: "滇南傣寨",
    districts: ["雾隐寨", "百花楼"],
    role: "傣家火塘厨娘",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["酸辣", "鲜香"],
      techniques: ["凉拌", "烤", "焖"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "luosang_danba",
    name: "洛桑丹巴",
    epithet: "萨迦御膳师",
    gender: "男",
    region: "ZAN",
    faction: "萨迦世家",
    districts: ["喇嘛庙", "琼隆古墟"],
    role: "萨迦御膳师",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["酱香", "糊辣"],
      techniques: ["烤", "煨"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "luobu_seng",
    name: "罗布僧",
    epithet: "喇嘛庙斋堂首座",
    gender: "男",
    region: "ZAN",
    faction: "喇嘛庙",
    districts: ["喇嘛庙"],
    role: "喇嘛庙斋堂首座",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["清淡", "甜"],
      techniques: ["蒸", "炖"],
      taboos: ["荤腥", "酒"],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "wuyunna",
    name: "乌云娜",
    epithet: "漠北帐王厨",
    gender: "女",
    region: "MEN",
    faction: "跑马会北营",
    districts: ["大草甸"],
    role: "漠北帐王厨",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["鲜香", "酱香"],
      techniques: ["烩", "煨", "蒸"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "gulina",
    name: "古丽娜",
    epithet: "丹霞风月掌勺",
    gender: "女",
    region: "XIY",
    faction: "丹霞城",
    districts: ["丹霞城", "焚风渡"],
    role: "丹霞风月掌勺",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["甜酸", "椒麻", "甜"],
      techniques: ["焖", "凉拌", "烘"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
]);


// COOK-14 7 位中原美女宗师大厨档案（补齐中原 32 道大厨亲授菜谱的授课大厨）
export const ZHONGYUAN_MASTER_CHEFS = Object.freeze([
  {
    id: "kong_lingyi",
    name: "孔令仪",
    epithet: "齐鲁玉箸宗师",
    gender: "女",
    region: "LU",
    faction: "齐鲁游方",
    districts: ["锦官城", "天都镇"],
    role: "齐鲁玉箸宗师",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["鲜香", "酱香"],
      techniques: ["烧", "煨", "烩"],
      taboos: [],
      chefTier: 5,
      judgeWeight: 1.8,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "zhou_qingyi",
    name: "周清漪",
    epithet: "淮扬细刀仙",
    gender: "女",
    region: "HUAIYANG",
    faction: "淮扬游方",
    districts: ["锦官城"],
    role: "淮扬细刀仙",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["清淡", "鲜香"],
      techniques: ["片", "烩", "煨"],
      taboos: [],
      chefTier: 5,
      judgeWeight: 1.8,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "zhao_minghuang",
    name: "赵明凰",
    epithet: "汴梁金凤御厨",
    gender: "女",
    region: "YUQIN",
    faction: "汴梁御厨",
    districts: ["天都镇", "锦官城"],
    role: "汴梁金凤御厨",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["甜酸", "鲜香"],
      techniques: ["炸", "蒸", "烩"],
      taboos: [],
      chefTier: 5,
      judgeWeight: 1.8,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "qin_hongshao",
    name: "秦红勺",
    epithet: "关中红勺女侠",
    gender: "女",
    region: "YUQIN",
    faction: "关中游方",
    districts: ["天都镇"],
    role: "关中红勺女侠",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["鲜香", "酸辣"],
      techniques: ["煨", "焖", "炸"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "liang_yuzhan",
    name: "梁玉盏",
    epithet: "岭南玉盏茶厨",
    gender: "女",
    region: "LINGNAN",
    faction: "广府游方",
    districts: ["锦官城"],
    role: "岭南玉盏茶厨",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["清淡", "鲜香"],
      techniques: ["煨", "烩", "烤"],
      taboos: [],
      chefTier: 5,
      judgeWeight: 1.8,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "lei_xiangjun",
    name: "雷湘君",
    epithet: "湘楚烈焰娘子",
    gender: "女",
    region: "LINGNAN",
    faction: "湘楚游方",
    districts: ["锦官城"],
    role: "湘楚烈焰娘子",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["麻辣", "酸辣"],
      techniques: ["爆", "蒸", "炒"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
  {
    id: "lin_haitang",
    name: "林海棠",
    epithet: "闽海醉棠厨娘",
    gender: "女",
    region: "LINGNAN",
    faction: "闽海游方",
    districts: ["雅江", "锦官城"],
    role: "闽海醉棠厨娘",
    culinary: Object.freeze({
      role: "mentor",
      flavors: ["糟香", "鲜香"],
      techniques: ["煨", "烩", "腌"],
      taboos: [],
      chefTier: 4,
      judgeWeight: 1.5,
      weirdoDarkLover: false,
    }),
  },
]);

const SU_TANG_CHEF = Object.freeze({
  id: "su_tang",
  name: "苏唐",
  epithet: "溪边灶伴",
  gender: "女",
  region: "KAN",
  faction: "鱼定村",
  districts: ["鱼定村"],
  role: "溪边小屋灶伴·酿酒厨娘",
  culinary: Object.freeze({
    role: "mentor",
    flavors: ["甜酸", "糟香", "家常"],
    techniques: ["炖", "烧", "酿"],
    taboos: [],
    chefTier: 3,
    judgeWeight: 1.0,
    weirdoDarkLover: false,
  }),
});

// 全图 29 位具名授艺大厨（18 厨侠 + 苏唐 + 10 位区域镇店大厨）
export const MASTER_CHEFS = Object.freeze([
  ...CHEF_ROSTER.map((c) => Object.freeze({
    id: c.key,
    name: c.name,
    epithet: c.epithet,
    gender: c.gender,
    faction: c.faction,
    districts: c.districts,
    role: c.role,
    culinary: Object.freeze({
      role: "mentor",
      flavors: [...(c.flavors || [])],
      techniques: [...(c.techniques || [])],
      taboos: [],
      chefTier: c.key === "gu_xuanyi" || c.key === "yu_wei" ? 5 : 4,
      judgeWeight: c.key === "yu_wei" ? 2.0 : 1.5,
      weirdoDarkLover: c.key === "tang_wuwei",
    }),
  })),
  SU_TANG_CHEF,
  ...REGIONAL_MASTER_CHEFS,
  ...ZHONGYUAN_MASTER_CHEFS,
]);

export const MASTER_CHEF_BY_ID = Object.freeze(Object.fromEntries(MASTER_CHEFS.map((c) => [c.id, c])));
export const MASTER_CHEF_BY_NAME = Object.freeze(Object.fromEntries(MASTER_CHEFS.map((c) => [c.name, c])));

export function resolveMasterChef(idOrName) {
  if (!idOrName) return null;
  return MASTER_CHEF_BY_ID[idOrName] || MASTER_CHEF_BY_NAME[idOrName] || null;
}

// 大厨亲授解锁：校验菜谱为 master_teach 且授课大厨匹配 masterId / coMasterId，
// 幂等写入 varTree.世界.灶艺.unlockedRecipes（与 PR #941 背包研读同源账本）。
export function unlockMasterTeachRecipe(state, recipeOrId, masterIdOrName) {
  const recipe = typeof recipeOrId === "object" && recipeOrId
    ? recipeOrId
    : RECIPES.find((r) => r.id === recipeOrId || r.name === recipeOrId);
  if (!recipe || recipe.unlockType !== "master_teach") {
    return { ok: false, reason: "not_master_teach" };
  }
  const master = resolveMasterChef(masterIdOrName);
  if (!master) return { ok: false, reason: "unknown_master" };
  const extraCo = Array.isArray(recipe.coMasterIds) ? recipe.coMasterIds : [];
  if (master.id !== recipe.masterId && master.id !== recipe.coMasterId && !extraCo.includes(master.id)) {
    return { ok: false, reason: "master_mismatch", expected: recipe.masterId };
  }
  const ledger = cookLedgerOf(state);
  const prevUnlocked = Array.isArray(ledger.unlockedRecipes) ? ledger.unlockedRecipes : [];
  if (prevUnlocked.includes(recipe.name)) {
    return {
      ok: true,
      alreadyKnown: true,
      recipe,
      master,
      logs: [{ t: "sys", text: `  你早已习得「${recipe.name}」，${master.name}微微颔首，不再重述。` }],
    };
  }
  return {
    ok: true,
    alreadyKnown: false,
    recipe,
    master,
    changes: {
      varTree: (previous) => {
        const next = JSON.parse(JSON.stringify(previous || {}));
        if (!next.世界) next.世界 = { 威望: 0 };
        const prevLedger = cookLedgerOf({ varTree: next });
        const prevList = Array.isArray(prevLedger.unlockedRecipes) ? prevLedger.unlockedRecipes : [];
        const nextList = prevList.includes(recipe.name) ? prevList : [...prevList, recipe.name];
        next.世界.灶艺 = { ...prevLedger, unlockedRecipes: nextList };
        return next;
      },
    },
    logs: [{ t: "sys", text: `  【大厨亲授】${master.name}倾囊相授「${recipe.name}」，已录入灶台菜谱。` }],
  };
}

// COOK-14 其余 18 道非任务奖励中原大厨亲授菜谱的师承解锁条件（斗厨胜出 / 好感 / 厨行阶位）。
export const ZHONGYUAN_TRAINING_UNLOCKS = Object.freeze([
  { recipeId: "RCP-214", masterId: "kong_lingyi", minFavor: 65, requiresDuelWon: true },
  { recipeId: "RCP-215", masterId: "kong_lingyi", minFavor: 80, minChefTier: 4 },
  { recipeId: "RCP-216", masterId: "lao_sun", coMasterId: "kong_lingyi", minFavor: 65 },
  { recipeId: "RCP-217", masterId: "meng_sanniang", requiresDuelWon: "meng_sanniang" },
  { recipeId: "RCP-218", masterId: "xie_zhuxi", minFavor: 75 },
  { recipeId: "RCP-234", masterId: "zhou_qingyi", minFavor: 70, minChefTier: 4 },
  { recipeId: "RCP-236", masterId: "zhou_qingyi", requiresDuelWon: true },
  { recipeId: "RCP-237", masterId: "bai_yanzhou", minFavor: 75 },
  { recipeId: "RCP-239", masterId: "zhou_qingyi", minFavor: 85 },
  { recipeId: "RCP-254", masterId: "zhao_minghuang", minFavor: 75, minChefTier: 3 },
  { recipeId: "RCP-256", masterId: "zhao_minghuang", requiresDuelWon: true },
  { recipeId: "RCP-257", masterId: "hua_jieyu", coMasterId: "qin_hongshao", minFavor: 65 },
  { recipeId: "RCP-258", masterId: "qin_hongshao", minFavor: 70 },
  { recipeId: "RCP-259", masterId: "qin_hongshao", requiresDuelWon: true },
  { recipeId: "RCP-274", masterId: "liang_yuzhan", requiresDuelWon: true },
  { recipeId: "RCP-277", masterId: "liang_yuzhan", minFavor: 70 },
  { recipeId: "RCP-278", masterId: "lei_xiangjun", minFavor: 65 },
  { recipeId: "RCP-279", masterId: "liang_yuzhan", coMasterId: "hua_jieyu", minFavor: 80 },
].map((e) => Object.freeze(e)));

// 师承检定结算（纯函数、幂等）：玩家切磋斗厨胜出或好感/阶位达标时自动触发 unlockMasterTeachRecipe。
export function checkMasterTeachUnlocks(state) {
  const varTree = state?.varTree || {};
  const ledger = cookLedgerOf(state);
  const unlocked = new Set(Array.isArray(ledger.unlockedRecipes) ? ledger.unlockedRecipes : []);
  const duels = readDuelLedger(varTree);
  const wonCount = duelWonCount(varTree);
  const rank = livelihoodRank(readLivelihood(varTree));
  const favorOf = (chefId) => {
    const name = MASTER_CHEF_BY_ID[chefId]?.name;
    return name ? Number(varTree?.角色?.[name]?.好感度 ?? 0) : 0;
  };

  const pending = [];
  for (const spec of ZHONGYUAN_TRAINING_UNLOCKS) {
    const recipe = RECIPES.find((r) => r.id === spec.recipeId);
    if (!recipe || unlocked.has(recipe.name)) continue;
    if (spec.minChefTier != null && rank < spec.minChefTier) continue;
    if (typeof spec.requiresDuelWon === "string") {
      if (!duels[spec.requiresDuelWon]?.won) continue;
    } else if (spec.requiresDuelWon === true) {
      if (wonCount < 1 && !duels[spec.masterId]?.won) continue;
    }
    const candidates = [spec.masterId, ...(spec.coMasterId ? [spec.coMasterId] : [])];
    const matchedMasterId = spec.minFavor != null
      ? candidates.find((cid) => favorOf(cid) >= spec.minFavor)
      : spec.masterId;
    if (!matchedMasterId) continue;

    const res = unlockMasterTeachRecipe({ ...state, varTree }, recipe, matchedMasterId);
    if (res.ok && !res.alreadyKnown) {
      pending.push({ recipe, res });
      unlocked.add(recipe.name);
    }
  }
  if (!pending.length) return null;
  return {
    unlockedIds: pending.map((p) => p.recipe.id),
    changes: {
      varTree: (prev) => pending.reduce((acc, p) => p.res.changes.varTree(acc), prev),
    },
    logs: pending.flatMap((p) => p.res.logs || []),
  };
}

// 世界规则包装：好感、踢馆账或厨行阶位变化时自动结算大厨亲授菜谱（幂等、无新解锁返回 null）。
export const masterChefTeachRule = {
  id: "masterChefTeach",
  deps: (state) => [
    state.varTree?.角色,
    state.varTree?.世界?.灶艺?.踢馆,
    state.varTree?.世界?.人生?.营生,
    state.varTree?.世界?.灶艺?.unlockedRecipes,
  ],
  run(state) {
    const out = checkMasterTeachUnlocks(state);
    if (!out) return null;
    return { changes: out.changes, logs: out.logs };
  },
};
