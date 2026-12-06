// LORE-1c：三卷合一《天烹归元诀》——纯判门与裁决（domain 层）。
// 合一铁律：须真实同时持三卷实物，或三卷皆有真实抄录事实（复用 L1-a 归属账本/L1-b 抄录账，不造第二份）。
// 合一事实落 varTree.世界.天烹录合一（fields.js 登记 ai:false，AI 不可写）；基本功不达标/卷不齐一律拒。
import { SCROLL_IDS } from "./heavenlyTome.js";
import { canStudyTome } from "./tomeArts.js";

export const UNITY_WAIGONG_MIN = 30;   // 基本功达标线（六维外功，测试锁）
export const UNITY_HOURS = 12;         // 参悟耗时（时辰）

export const unityFactOf = (state) => state?.varTree?.世界?.天烹录合一?.事实 || null;
export const isTomeUnited = (state) => !!unityFactOf(state)?.united;

// 三卷齐备判定：持卷实物或抄录事实，逐卷独立——混持也算（蜀持卷+藏滇抄录 etc）
export function allScrollsStudied(state) {
  return SCROLL_IDS.every((s) => canStudyTome(state, s));
}

// 合一判门：三卷齐备 + 基本功达标 + 未合一
export function gateTomeUnity(state) {
  if (isTomeUnited(state)) return { pass: false, refuse: "  三卷奥义早已融会贯通，无须再参。" };
  if (!allScrollsStudied(state)) {
    return { pass: false, refuse: "  三卷未齐——食武真经缺卷断章，强参无益。" };
  }
  const waigong = state?.char?.waigong ?? 0;
  if (waigong < UNITY_WAIGONG_MIN) {
    return { pass: false, refuse: `  基本功不到家（外功${waigong}/${UNITY_WAIGONG_MIN}）——三卷经文字字认得，招招使不出。` };
  }
  return { pass: true };
}

// 裁决：合一事实落账+耗时前推。叙事先行通道消费（AI 写成且重裁过闸才落账）。
export function adjudicateTomeUnity(state) {
  const gate = gateTomeUnity(state);
  if (!gate.pass) return { logs: [{ t: "sys", text: gate.refuse }], kind: "blocked" };
  const day = Math.floor(Number(state?.time || 0) / 24);
  return {
    kind: "adjudicated",
    changes: {
      time: (prev) => (prev || 0) + UNITY_HOURS,
      varTree: (prev) => {
        const next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        next.世界.天烹录合一 = { 事实: { united: true, day } };
        return next;
      },
      flags: (prev) => [...new Set([...(prev || []), "title_tianpen_grandmaster"])],
    },
    logs: [
      { t: "sys", text: "  参悟耗时 12 时辰；《天烹归元诀》入招式槽，尊号「天烹宗师」入账。" },
    ],
    narrationPrompt: "玩家集齐《三江天烹录》三卷经文，闭关十二时辰参悟：蜀卷百味、藏卷燃穹、滇卷百草在经脉里汇作一炉——厨即是武，武即是厨，《天烹归元诀》豁然贯通。请写这段豁然贯通的参悟场面，自此江湖尊其「天烹宗师」。",
  };
}

// 合一绝学：十二路外功无视兵器互通化用——本引擎招式本不锁兵器，
// 如实表达为：全通道高倍率攻击+必先+破防（resolveTurn 实消费字段），不空挂互通字段。
export const TOME_UNITY_MOVE = Object.freeze({
  id: "tome_art_guiyuan", name: "天烹归元诀", type: "攻击",
  energyCost: 6, baseDamageMultiplier: 1.6, ignoreDefense: true, forceFirst: true, afterStatusBonus: 0.3,
  tomeArt: "unity",
  desc: "三卷归一，厨武同源——刀勺锅铲皆成利器，一击直取命门。",
});

export function tomeUnityMoveOf(state) {
  return isTomeUnited(state) ? [{ ...TOME_UNITY_MOVE }] : [];
}

// 普通食材保底上品：合一后 cookMeal 评分总分地板（仅当未用 ★/奇珍料——珍品不稀罕保底）。
export const UNITY_SCORE_FLOOR = 65; // 即兴佳肴线（cookAlchemy tier 阈值同口径）
export function tomeUnityScoreFloor(state, items) {
  if (!isTomeUnited(state)) return 0;
  const hasTreasure = (items || []).some((it) => {
    const name = typeof it === "string" ? it : it?.name;
    return typeof name === "string" && name.startsWith("★");
  }) || (items || []).some((it) => it?.tags?.includes?.("奇珍"));
  return hasTreasure ? 0 : UNITY_SCORE_FLOOR;
}
