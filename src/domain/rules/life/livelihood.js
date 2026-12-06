// 厨行五阶营生（LIFE-1，设计稿 §2.3）：学徒→帮厨→掌勺→主厨→宗师。
// 纯函数定骨架——晋升条件全部确定性判定，落账 varTree.世界.人生.营生。
//
// 账形：
//   {
//     stage: "学徒",            // 当前品级 label
//     helped: 0,                // 帮厨席次（师傅掌勺你打下手）
//     dishes: 0,                // 独立出菜道数
//     dishScoreTotal: 0,        // 独立出菜评分累计（均分=total/dishes）
//     masterApproval: false,    // 获一位名厨认可
//     contestWin: false,        // 赢下任一场斗厨/厨艺初赛
//   }
//
// 晋升线（§2.3 表，按「该行条件=进阶下一级所需」读）：
//   学徒→帮厨：帮厨满 20 席，且厨中刀法过线（ART_MIN，见识线并入刀法门槛一并由 KITCHEN-1 细化）
//   帮厨→掌勺：独立出菜 30 道且均分 ≥ 60
//   掌勺→主厨：获一位名厨认可，或赢下 1 场斗厨/厨艺初赛
//   主厨→宗师：厨名达到「名动川西」（650）
//   宗师为顶阶：集齐 18 口锅 / 40 位踢馆名厨全通是宗师生涯内容（立谱/天烹），不再晋升。
export const LIVELIHOOD_PATH = ["世界", "人生", "营生"];

export const LIVELIHOOD_STAGES = [
  { key: "apprentice", label: "学徒", rank: 1 },
  { key: "assistant", label: "帮厨", rank: 2 },
  { key: "chef", label: "掌勺", rank: 3 },
  { key: "headchef", label: "主厨", rank: 4 },
  { key: "grandmaster", label: "宗师", rank: 5 },
];

// 各项晋升阈值的唯一出处（测试与后续批次都读这里，不另写魔法数）。
export const PROMOTION_REQS = {
  helpedSessions: 20,   // 学徒→帮厨：帮厨席次
  knifeArtMin: 20,      // 学徒→帮厨：厨中刀法下限
  independentDishes: 30, // 帮厨→掌勺：独立出菜道数
  dishAvgScore: 60,     // 帮厨→掌勺：均分下限
  renownForGrandmaster: 650, // 主厨→宗师：厨名档线（名动川西）
};

export const LIVELIHOOD_MASTER_KITCHENS = [
  { district: "鱼定村", place: "老孙饭馆" },
  { district: "鱼定村", place: "大娘家灶房" },
  { district: "雅江", place: "青衣楼后厨" },
  { district: "天都镇", place: "天都行脚楼" },
  { district: "锦官城", place: "醉仙楼" },
];

const stageOf = (label) => LIVELIHOOD_STAGES.find((s) => s.label === label) || LIVELIHOOD_STAGES[0];

// 读档：旧档/坏档无字段不炸——默认一阶学徒、计数清零、非法 stage 名夹回学徒。
export function readLivelihood(varTree) {
  const raw = varTree?.世界?.人生?.营生 || {};
  const stage = LIVELIHOOD_STAGES.some((s) => s.label === raw.stage) ? raw.stage : "学徒";
  return {
    stage,
    helped: Math.max(0, Math.round(Number(raw.helped) || 0)),
    dishes: Math.max(0, Math.round(Number(raw.dishes) || 0)),
    dishScoreTotal: Math.max(0, Number(raw.dishScoreTotal) || 0),
    masterApproval: raw.masterApproval === true,
    contestWin: raw.contestWin === true,
  };
}

export function livelihoodRank(ledger) {
  return stageOf(ledger?.stage).rank;
}

export function dishAvgOf(ledger) {
  if (!ledger?.dishes) return 0;
  return ledger.dishScoreTotal / ledger.dishes;
}

// 帮厨记一席 / 独立出菜记一道：纯增量，返回新账。
export function recordHelpedSession(ledger, count = 1) {
  return { ...ledger, helped: Math.max(0, ledger.helped + Math.round(Number(count) || 0)) };
}
export function recordDish(ledger, score) {
  const s = Number(score);
  return {
    ...ledger,
    dishes: ledger.dishes + 1,
    dishScoreTotal: ledger.dishScoreTotal + (Number.isFinite(s) ? s : 0),
  };
}

// 晋升判定：输入当前账 + 外部事实（厨中艺 arts、厨名分），
// 返回 { can, missing[] }——missing 逐条列出差什么，UI/AI 只照念不改判。
export function checkPromotion(ledger, { arts = {}, renown = 0 } = {}) {
  const rank = livelihoodRank(ledger);
  const missing = [];
  if (rank >= 5) return { can: false, missing: ["已至宗师，厨行登顶"], next: null };
  if (rank === 1) {
    if (ledger.helped < PROMOTION_REQS.helpedSessions) missing.push(`帮厨席次 ${ledger.helped}/${PROMOTION_REQS.helpedSessions}`);
    const knife = Number(arts.刀法) || 0;
    if (knife < PROMOTION_REQS.knifeArtMin) missing.push(`厨中刀法 ${knife}/${PROMOTION_REQS.knifeArtMin}`);
  } else if (rank === 2) {
    if (ledger.dishes < PROMOTION_REQS.independentDishes) missing.push(`独立出菜 ${ledger.dishes}/${PROMOTION_REQS.independentDishes}`);
    const avg = dishAvgOf(ledger);
    if (ledger.dishes > 0 && avg < PROMOTION_REQS.dishAvgScore) missing.push(`出菜均分 ${avg.toFixed(1)}/${PROMOTION_REQS.dishAvgScore}`);
    if (ledger.dishes === 0) missing.push(`出菜均分 0/${PROMOTION_REQS.dishAvgScore}`);
  } else if (rank === 3) {
    if (!ledger.masterApproval && !ledger.contestWin) missing.push("需获一位名厨认可，或赢下一场斗厨/厨艺初赛");
  } else if (rank === 4) {
    if ((Number(renown) || 0) < PROMOTION_REQS.renownForGrandmaster) {
      missing.push(`厨名 ${Math.round(Number(renown) || 0)}/${PROMOTION_REQS.renownForGrandmaster}（名动川西）`);
    }
  }
  return { can: missing.length === 0, missing, next: LIVELIHOOD_STAGES[rank]?.label || null };
}

// 晋升：条件满足才进阶一级，返回新账；不满足原样返回（调用方先 checkPromotion）。
export function promoteLivelihood(ledger, facts = {}) {
  const { can, next } = checkPromotion(ledger, facts);
  if (!can || !next) return ledger;
  return { ...ledger, stage: next };
}
