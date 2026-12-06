// KITCHEN-3 PR-C 私房菜版权契约（设计稿 §4.2）：上限 3 份、会倒闭赖账、确定性种子判定。
// 纯函数零 AI：立约/日结/毁约全部确定性；银两走 changes.char 既有通道，Math.max(0,·) 不得为负。
// 账存 世界.灶艺.版权：{ contracts: [{recipe, venueKey, venueName, sinceDay, royalty, defaulted, tillDay}], lastSettleDay }
// 私房谱数据只读（COOK-4 privateRecipes，COOK-9 正交不抢占）。
const KEY = "版权";
export const COPYRIGHT_CONTRACT_CAP = 3;
export const ROYALTY_GRACE_DAYS = 7;      // 立约头七天不倒闭（新店磨合期）
export const DEFAULT_CHANCE = 0.02;       // 其后每日 2% 倒闭赖账，种子判定可重放

// 可立约的真实酒楼/茶馆/客栈（驻场核验过的真实房间，与游方名厨落点同源）。
export const LICENSABLE_VENUES = Object.freeze({
  "锦官城·醉仙楼": { district: "锦官城", inner: "醉仙楼" },
  "锦官城·锦官大车店": { district: "锦官城", inner: "锦官大车店" },
  "天都镇·天都行脚楼": { district: "天都镇", inner: "天都行脚楼" },
  "雅江·青衣楼": { district: "雅江", inner: "青衣楼" },
  "鱼定村·老孙饭馆": { district: "鱼定村", inner: "老孙饭馆" },
  "焚风渡·烈火铜锅肆": { district: "焚风渡", inner: "烈火铜锅肆" },
  "打箭炉·大锅庄总号": { district: "打箭炉", inner: "大锅庄总号" },
});

// DJB2 确定性散列（与全域测试同款）：字符串 → uint32 种子
export function hashSeed(str) {
  let x = 5381;
  for (let i = 0; i < str.length; i++) x = ((x * 33) ^ str.charCodeAt(i)) >>> 0;
  return x >>> 0;
}

// mulberry32 一步取值（不依赖全局 rng，纯种子重放）
function seeded01(seed) {
  let state = seed >>> 0;
  state = (state + 0x6D2B79F5) >>> 0;
  let value = Math.imul(state ^ (state >>> 15), 1 | state);
  value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
  return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
}

export function readCopyrightLedger(varTree) {
  const raw = varTree?.世界?.灶艺?.[KEY];
  if (!raw || typeof raw !== "object") return { contracts: [], lastSettleDay: null };
  return { contracts: Array.isArray(raw.contracts) ? raw.contracts : [], lastSettleDay: raw.lastSettleDay ?? null };
}

// 分红档：私房菜立谱分（≥80）越高日息越厚，1–4 两/日。
// cookScore 封顶 100：80–84 一两、85–89 二两、90–94 三两、95+ 四两（顶档须真实可达）。
export function royaltyOf(score) {
  return Math.min(4, Math.max(1, 1 + Math.floor(((Number(score) || 80) - 80) / 5)));
}

export function activeContracts(ledger) {
  return (ledger?.contracts || []).filter((c) => !c.defaulted);
}

// 立约校验：谱里有这道菜、active 未超 3 份、同菜未在约、酒楼真实在册
export function canSignContract(cookLedger, copyrightLedger, { recipe, venueKey }) {
  const recipes = cookLedger?.privateRecipes || [];
  if (!recipes.some((r) => r.name === recipe)) return { ok: false, reason: "谱中无此菜" };
  if (!LICENSABLE_VENUES[venueKey]) return { ok: false, reason: "此楼不可立约" };
  const active = activeContracts(copyrightLedger);
  if (active.length >= COPYRIGHT_CONTRACT_CAP) return { ok: false, reason: "契约已满三份" };
  if (active.some((c) => c.recipe === recipe)) return { ok: false, reason: "此菜已有约在身" };
  if (active.some((c) => c.venueKey === venueKey)) return { ok: false, reason: "此楼已有约" };
  return { ok: true };
}

// 立约：返回新账与条目（纯函数，不落账——调用方经 applyResult 写）
export function signContract(cookLedger, copyrightLedger, { recipe, venueKey, day }) {
  const gate = canSignContract(cookLedger, copyrightLedger, { recipe, venueKey });
  if (!gate.ok) return { ledger: copyrightLedger, signed: false, reason: gate.reason };
  const hit = (cookLedger?.privateRecipes || []).find((r) => r.name === recipe);
  const entry = {
    recipe, venueKey, venueName: LICENSABLE_VENUES[venueKey].inner,
    sinceDay: day, royalty: royaltyOf(hit?.score), defaulted: false, tillDay: day,
  };
  return {
    ledger: { ...(copyrightLedger || { contracts: [], lastSettleDay: null }), contracts: [...(copyrightLedger?.contracts || []), entry] },
    signed: true, entry,
  };
}

// 日结：每日一次幂等（lastSettleDay 闸）。倒账种子 = hash(recipe|venue|day)，全确定性可重放。
// 返回 { ledger, silver, payments, defaults }——silver 恒 ≥0（分红只进不出；赖账是不得而不是倒扣）。
export function settleCopyrightDaily(copyrightLedger, day) {
  const ledger = copyrightLedger || { contracts: [], lastSettleDay: null };
  if (ledger.lastSettleDay === day) return null; // 当日已结，幂等
  const contracts = [];
  const payments = [];
  const defaults = [];
  let silver = 0;
  for (const c of ledger.contracts || []) {
    if (c.defaulted || day <= (c.tillDay ?? c.sinceDay)) { contracts.push(c); continue; }
    const pastGrace = day - c.sinceDay > ROYALTY_GRACE_DAYS;
    const roll = seeded01(hashSeed(`${c.recipe}|${c.venueKey}|${day}`));
    if (pastGrace && roll < DEFAULT_CHANCE) {
      // 酒楼倒闭赖账：约废、当日及以后分文无有
      const dead = { ...c, defaulted: true, tillDay: day };
      contracts.push(dead);
      defaults.push(dead);
      continue;
    }
    const paid = { ...c, tillDay: day };
    contracts.push(paid);
    payments.push({ recipe: c.recipe, venueName: c.venueName, amount: c.royalty });
    silver += c.royalty;
  }
  return { ledger: { contracts, lastSettleDay: day }, silver: Math.max(0, silver), payments, defaults };
}

// SIGN_COPYRIGHT 事实落账助手（materializeFacts 调用）：打假胜诉后山寨方立契。
// 确定性：取该据点第一处牌照酒楼、谱册序第一道无约在身的菜；立不成原样返回（零虚构零写入）。
export function signCopyrightFromFact(varTree, district, day) {
  const stove = varTree?.世界?.灶艺 || {};
  const recipes = stove?.privateRecipes || [];
  let copyright = readCopyrightLedger(varTree);
  let changed = false;
  // 本据点牌照酒楼逐楼试：醉仙楼已有约就落大车店，不因一楼占约卡住整镇
  for (const [venueKey, v] of Object.entries(LICENSABLE_VENUES)) {
    if (v.district !== district) continue;
    const active = activeContracts(copyright);
    const recipe = recipes.find((r) => !active.some((c) => c.recipe === r.name));
    if (!recipe) break;
    const signed = signContract({ privateRecipes: recipes }, copyright, { recipe: recipe.name, venueKey, day });
    if (!signed.signed) continue;
    copyright = signed.ledger;
    changed = true;
    break; // 一次打假立一契，不一次签空谱
  }
  if (!changed) return varTree;
  return { ...varTree, 世界: { ...varTree.世界, 灶艺: { ...stove, [KEY]: copyright } } };
}

// ── 世界规则：跨界日结（deps 含日序与账本，当日结过即返 null 零写入）──
export const copyrightRoyaltyRule = {
  id: "copyrightRoyalty",
  deps: (state) => [Math.floor((Number(state?.time) || 0) / 24), state?.varTree?.世界?.灶艺?.[KEY]],
  run(state) {
    const day = Math.floor((Number(state?.time) || 0) / 24);
    const ledger = readCopyrightLedger(state?.varTree);
    if (!(ledger.contracts || []).length) return null;
    const settled = settleCopyrightDaily(ledger, day);
    if (!settled) return null;
    if (!settled.payments.length && !settled.defaults.length) {
      // 无收付也要推进 lastSettleDay，免得每日重结同一批
      return {
        changes: {
          varTree: (prev) => writeLedger(prev, settled.ledger),
        },
      };
    }
    const logs = [];
    for (const p of settled.payments) logs.push({ t: "sys", text: `  ✦ 版权账：${p.venueName}按约奉上「${p.recipe}」分红 ${p.amount} 两。` });
    for (const d of settled.defaults) logs.push({ t: "sys", text: `  ✦ 版权账：${d.venueName}倒闭赖账，「${d.recipe}」的契约就此作废。` });
    return {
      changes: {
        varTree: (prev) => writeLedger(prev, settled.ledger),
        // 银两走既有 char.money 通道，Math.max(0,·) 守不得为负（分红本为正，钳制作不变量兜底）
        ...(settled.silver > 0 ? { char: (c) => ({ ...c, money: Math.max(0, (c?.money || 0) + settled.silver) }) } : {}),
      },
      logs,
    };
  },
};

function writeLedger(prev, ledger) {
  const stove = prev?.世界?.灶艺 || {};
  return { ...prev, 世界: { ...prev.世界, 灶艺: { ...stove, [KEY]: ledger } } };
}
