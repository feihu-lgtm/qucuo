// BATTLE-3 抽身与拱手：照宝可梦野战逃跑改写——身法不低于对方必成，否则按身法比与尝试次数累加；
// 有组织的对局（地宫、擂台、任务首领、车轮）不容退走；切磋里这一门叫「拱手」，当场认输。
// 纯函数；成算掷骰按（对手、回合、第几次）定种子，读档重来结果一致。
import { BATTLE_TUNE } from "./battleTune.js";
import { firstStrikeBonus } from "./martialDims.js";
import { v2Of, speedOfV2 } from "./martialCombat.js";
import { seededRand } from "../../../utils/seededRandom.js";

const BIND_CONTROLS = new Set(["麻穴", "冰蚕丝缚", "昏厥点"]);
const controlName = (slots) => (typeof slots?.control === "string" ? slots.control : slots?.control?.name || null);

// 这一战能不能退。fightKind：spar / hostile / lethal；kind：单挑界面的 spar / fight / boss（地宫用后两者）
export function withdrawGate({ kind = "spar", fightKind = "spar", npc = {}, statusSlots = null } = {}) {
  if (kind === "fight" || kind === "boss") return { allowed: false, label: "抽身", reason: "地宫之中无路可退" };
  if (npc.arenaBout || npc.tomeGauntlet || npc.questBranchFlag || npc.noWithdraw) return { allowed: false, label: "抽身", reason: "此战不容退走" };
  const bound = controlName(statusSlots);
  if (bound && BIND_CONTROLS.has(bound)) return { allowed: false, label: fightKind === "spar" ? "拱手" : "抽身", reason: `身中${bound}，动弹不得` };
  if (fightKind === "spar") return { allowed: true, label: "拱手", reason: "" };
  return { allowed: true, label: "抽身", reason: "" };
}

// 身法：七维身法 + 轻功等效（与同类对撞比先手同一把尺子）
// PR B：十八功单位读轻功档位；裸单位身法为 0 时不再被 || 误变成 5
export const speedOf = (unit) => (v2Of(unit) ? speedOfV2(unit) : (Number(unit?.special?.身法 ?? 5) || 0) + firstStrikeBonus(unit));

// 成算（0~1）。attempts 含这一次。
export function withdrawOdds({ mySpeed, foeSpeed, attempts = 1, lethal = false, mod = 0 } = {}) {
  const a = Math.max(0.1, Number(mySpeed) || 0.1);
  const b = Math.max(0.1, Number(foeSpeed) || 0.1);
  const sure = lethal ? a >= b * BATTLE_TUNE.lethalSureRatio : a >= b;
  let p = sure ? 1 : Math.min(1, (128 * a / b + BATTLE_TUNE.withdrawStep * attempts) / 256);
  p = Math.max(0, Math.min(1, p * (1 + mod)));
  return lethal ? Math.min(p, BATTLE_TUNE.lethalCap) : p;
}

const SMOKE_RE = /烟丸|烟遁/;

// 可用的抽身法：抽身而退（按公式）、烟遁（身上有烟丸，必成）、策马（坐骑在场，加二成）
// lethal：生死相搏时策马加成后同样封顶八成五，不能凭坐骑必走（Devin Review）
export function withdrawMethods({ baseOdds, inv = [], usedItems = [], hasMount = false, lethal = false } = {}) {
  const cap = lethal ? BATTLE_TUNE.lethalCap : 1;
  const left = (re) => {
    const have = (inv || []).filter((it) => it && re.test(String(it.name || ""))).map((it) => it.name);
    const name = have.find((n) => have.filter((x) => x === n).length > usedItems.filter((u) => u === n).length);
    return name || null;
  };
  const out = [{ id: "run", label: "抽身而退", odds: baseOdds, cost: "退不成白费一回合，对方攻招打在背后空门" }];
  const smoke = left(SMOKE_RE);
  if (smoke) out.push({ id: "smoke", label: "烟遁", odds: 1, cost: `耗一枚${smoke}`, itemName: smoke });
  if (hasMount) out.push({ id: "mount", label: "策马", odds: Math.min(cap, baseOdds + BATTLE_TUNE.mountBonus), cost: "退不成坐骑替你挨这一招" });
  return out;
}

// 掷一次：确定性
export function rollWithdraw({ odds, npcName = "", round = 0, attempts = 1 } = {}) {
  if (odds >= 1) return true;
  if (odds <= 0) return false;
  return seededRand(Number(round) || 0, `withdraw:${npcName}:${attempts}`)() < odds;
}

// 自身修正：气血不足四分之一减一成
export function selfMod(hp) {
  const [cur, max] = Array.isArray(hp) ? hp : [1, 1];
  return max > 0 && cur / max < BATTLE_TUNE.lowHpLine ? -BATTLE_TUNE.lowHpPenalty : 0;
}
