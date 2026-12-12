// 盛事武解（喜事压轴、比武招亲、白事血债血偿）的自动车轮战：不另写战斗，直接跑 gauntlet 引擎
// （createGauntlet + autoRunGauntlet），单位走 teamUnits 真实装配（玩家 buildPlayerUnit 与 DuelScreen 同口径，
// 敌方 buildEnemyUnit 经 ensureNpcCombatData 真数据）。
// 审计补链（BATTLE-2）：引擎逐回合的真实交锋记录过交叉动作矩阵（clashFact），按战斗性质产出去数的事实行，
// 说书人照此写——每个分句有主语、玩家恒称「你」、谁倒下紧跟致命一击、生死相搏不抱拳不讲交情，
// 不再只给一句「车轮战 N 回合，气血照实损耗」让说书人自己编。
import { createGauntlet, autoRunGauntlet, gauntletBattleFacts, gauntletVitalityTag } from "../../../domain/rules/combat/gauntlet.js";
import { buildPlayerUnit, buildEnemyUnit } from "../../../domain/rules/combat/teamUnits.js";
import { ensureNpcCombatData } from "../../../domain/rules/npc/npcGeneration.js";
import { resolveCombatBuff } from "../../../utils/buffSystem.js";

const FIGHT_WORD = { spar: "切磋", hostile: "交锋", lethal: "生死相搏" };
const FIGHT_RULE = {
  spar: "点到为止，输家抱拳认输。",
  hostile: "敌对恶战，败者重伤退避或倒地不起，不写抱拳致意，也不讲交情。",
  lethal: "生死相搏，倒下的敌人是死了；你若倒下写重伤倒地。不写抱拳致意，也不讲交情。",
};

// 返回 { outcome, playerHpRatio, rounds, battleFacts, playerState, fightKind }
// deadNamesFor(outcome)：结算实际死亡名单（生死相搏只写名单内的人气绝身亡，其余倒下写重伤倒地）
export function runFeastGauntlet(state, foes, seedNum, { fightKind = "hostile", deadNamesFor = null } = {}) {
  const { char, inv, skills } = state;
  const combatBuff = resolveCombatBuff(char?.pendingCombatBuff);
  const player = buildPlayerUnit({
    playerChar: char, playerInv: inv || [], playerMoveset: char?.moveset || [],
    combatBuff, playerSkills: skills || [], varTree: state.varTree, // COOK-12 厨艺功法战斗修正
  });
  const enemyUnits = foes.map((npc, i) => buildEnemyUnit(ensureNpcCombatData(npc, { levelCap: npc.levelCap || 2 }), i));
  const g = createGauntlet({ allies: [player], enemies: enemyUnits, carryHp: true });
  const { state: fin, log } = autoRunGauntlet(g, { seed: seedNum >>> 0 });
  const ally = [...fin.allyField, ...fin.allyQueue].find((u) => u.id === "player");
  const ratio = ally ? Math.max(0, ally.hp[0] / ally.hp[1]) : 0;
  const deadNames = deadNamesFor ? deadNamesFor(fin.outcome) : null;
  const battleFacts = gauntletBattleFacts(log, { fightKind, playerId: "player", deadNames });
  const playerState = ally ? gauntletVitalityTag(ally.hp, { fightKind }) : "";
  return { outcome: fin.outcome, playerHpRatio: ratio, rounds: fin.round, battleFacts, playerState, fightKind, battleLog: log };
}

// 喂说书人的战斗事实行：性质语义锁 + 逐回合去数交锋 + 你此刻的体态
export function feastBattleFactLines({ fightKind = "hostile", battleFacts = [], playerState = "" } = {}) {
  return [
    `战斗性质：${FIGHT_WORD[fightKind] || "交锋"}。${FIGHT_RULE[fightKind] || FIGHT_RULE.hostile}`,
    ...(battleFacts.length ? ["逐回合交锋（照此写成描写，主谓宾写清，不许报气血与伤害点数）：", ...battleFacts] : []),
    ...(playerState ? [`你此刻${playerState}`] : []),
  ];
}
