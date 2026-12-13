// 六维十一路大一统（设计稿 docs/设计稿_六维十一路大一统重构.md 第一章）：一把尺子、后天四维派生与兼容摘要。
// 十七功（六维基本功 + 十一路外功，0–100 整数）是唯一真相源；七维里体魄、根骨、身法、悟性四项由它单向派生，
// 魅力、智谋、气运三项定型不随练武改动。char.neigong / char.waigong 只作只读兼容摘要。
// 开关 martialV2 默认关闭：关闭时本文件的派生一概不触发，现行行为逐字不变；PR D 打开后移除开关。
// 全部纯函数，零 AI，不读写 UI。
import { DIM_KEYS, ART_KEYS } from "./martialDims.js";
import { hpFromNeigong } from "../npc/npcStats.js";

let martialV2Enabled = false;
export const martialV2On = () => martialV2Enabled;
// 仅供测试与开局选择、读档同步使用
export function setMartialV2(on) { martialV2Enabled = !!on; }
// 武学体系按存档走（测试期二选一）：开局选新版即在 flags 里落 MARTIAL_V2_FLAG，读档时据此开关；
// 旧档与选旧版的存档没有这个旗，一律走旧版。
export const MARTIAL_V2_FLAG = "martial_v2";
export function syncMartialMode(flags) { setMartialV2(Array.isArray(flags) && flags.includes(MARTIAL_V2_FLAG)); }

// 潜能的显示名：新版武学体系里潜能进账一律折算成十七功成长（gameStore.setPot），玩家看到的是「历练」
export const potWord = () => (martialV2Enabled ? "历练" : "潜能");

export const MARTIAL_VERSION = 2;
// 七维 0–10 档门槛：3–7 对应檐下灰雀 5 至雪峰金雕 77，九天鹏举落在 8（90）；9（96）与 10（100）仅玩家可达
export const SCORE_THRESHOLDS = Object.freeze([0, 1, 3, 5, 23, 41, 59, 77, 90, 96, 100]);
// 创角投入 0–10 → 初始基本功 5–20
export const START_DIM_TABLE = Object.freeze([5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20]);
export const POSTNATAL_KEYS = Object.freeze(["体魄", "根骨", "身法", "悟性"]);
export const INNATE_KEYS = Object.freeze(["魅力", "智谋", "气运"]);

export function clamp10(v) {
  const n = Number(v ?? 3);
  return Math.max(0, Math.min(10, Math.round(Number.isFinite(n) ? n : 3)));
}
export const clamp100 = (v) => {
  const n = Number(v);
  return Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
};

// 分数 → 连续档位（0.0–10.0）：按门槛表分段线性插值，100 恰为 10.0
export function dimToTier(score) {
  const s = clamp100(score);
  if (s >= 100) return 10;
  let i = 0;
  while (i < 9 && s >= SCORE_THRESHOLDS[i + 1]) i += 1;
  const lo = SCORE_THRESHOLDS[i];
  const hi = SCORE_THRESHOLDS[i + 1];
  return i + (s - lo) / (hi - lo);
}
// 分数 → 整档（0–10）：达到某档门槛即算该档
export function scoreToSpecial(score) {
  const s = Math.round(clamp100(score));
  let tier = 0;
  for (let i = 0; i < SCORE_THRESHOLDS.length; i += 1) if (s >= SCORE_THRESHOLDS[i]) tier = i;
  return tier;
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
function topMean(values, n = 2) {
  const sorted = values.map(num).sort((a, b) => b - a).slice(0, n);
  return sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
}

// 后天四维的构成：主基本功占 70%，外功池占 30%（外功池低于主基本功时按主基本功算，不拖后腿）
export const POSTNATAL_RECIPE = Object.freeze({
  体魄: Object.freeze({ main: (d) => num(d.硬功), pool: (a) => topMean([a.拳掌, a.长柄]), mainKeys: ["硬功"] }),
  根骨: Object.freeze({ main: (d) => num(d.内功), pool: (a, d) => (Math.max(num(a.毒术), num(a.医术)) + num(d.内功)) / 2, mainKeys: ["内功"] }),
  身法: Object.freeze({ main: (d) => num(d.轻功), pool: (a) => topMean([a.腿法, a.剑法, a.刀法, a.暗器]), mainKeys: ["轻功"] }),
  悟性: Object.freeze({ main: (d) => (num(d.眼功) + num(d.耳功) + num(d.软功)) / 3, pool: (a) => topMean([a.指爪, a.短柄, a.琴功]), mainKeys: ["眼功", "耳功", "软功"] }),
});

// 后天一维的合成分（0–100）
export function postnatalScore(md, key) {
  const recipe = POSTNATAL_RECIPE[key];
  if (!recipe || !md?.dims || !md?.arts) return 0;
  const main = recipe.main(md.dims);
  const pool = recipe.pool(md.arts, md.dims);
  return Math.round(0.7 * main + 0.3 * Math.max(main, pool));
}
export function derivePostnatalSpecial(md) {
  return Object.fromEntries(POSTNATAL_KEYS.map((k) => [k, scoreToSpecial(postnatalScore(md, k))]));
}

// 兼容摘要：neigong = 内功；waigong = 十一路前三名 75/15/10 加权（整数运算，免浮点误差）
export function compatNeigong(md) {
  return Math.round(clamp100(md?.dims?.内功));
}
export function compatWaigong(md) {
  const top = ART_KEYS.map((k) => Math.round(num(md?.arts?.[k]))).sort((a, b) => b - a);
  return Math.round((75 * (top[0] || 0) + 15 * (top[1] || 0) + 10 * (top[2] || 0)) / 100);
}

export const isV2Dims = (md) => !!(md && typeof md === "object" && md.version === MARTIAL_VERSION && md.dims && md.arts);

// 气血上限的十七功口径：内功定段位，硬功档位定同段内胖瘦（PR B 战斗气血同一口径）
export const hpCapOf = (md) => hpFromNeigong(num(md?.dims?.内功), dimToTier(md?.dims?.硬功));

// 派生同步：只在写十七功的地方调用（创角、读档迁移、applyPractice 进位），读路径严禁调用。
// prevMd 为写入前的十七功；hp 上限按十七功口径的差值升降（保住其它来源的上限加成），
// 上限升高按原比例抬高当前气血，下降时当前气血钳到新上限。
export function syncDerivedCharStats(char, prevMd = null) {
  const md = char?.martialDims;
  if (!isV2Dims(md)) return char;
  const special = { ...(char.special || {}), ...derivePostnatalSpecial(md) };
  const next = { ...char, special, neigong: compatNeigong(md), waigong: compatWaigong(md) };
  if (isV2Dims(prevMd) && Array.isArray(char.hp) && char.hp.length >= 2) {
    const dCap = hpCapOf(md) - hpCapOf(prevMd);
    if (dCap !== 0) {
      const [cur, max] = char.hp;
      const nextMax = Math.max(1, max + dCap);
      const nextCur = dCap > 0 ? Math.round(cur * (nextMax / Math.max(1, max))) : Math.min(cur, nextMax);
      next.hp = [Math.min(nextCur, nextMax), nextMax];
    }
  }
  return next;
}
