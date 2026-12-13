import { set, updateField } from "../../domain/rules/state/applyWrite.js";
import { isV2Dims } from "../../domain/rules/combat/martialScale.js";
import { withPractice } from "../../domain/rules/combat/lifePractice.js";
import { SKILL_CATALOG, effectiveMaxHp } from "../../domain/data/kungfu/qucuoKungfu.js";
import { isSkillBreakthroughLocked } from "../../domain/rules/economy/skillUnlock.js";
import { hpFromNeigong } from "../../domain/rules/npc/npcGeneration.js";
import { formatMeditateStat } from "../../domain/rules/log/repeatLogs.js";
import { STAGES, STAGE_UP_COST } from "../../utils/mudHelpers.js";
import { crimeScene } from "../../domain/rules/livingWorld/streetCrime.js";

// 眼前有恶行没了结时不许闭目修炼：修炼一次推两个时辰，连点会把抉择窗口整个吞掉（只判成袖手旁观）。
function crimeHoldsTraining(state) {
  const scene = crimeScene(state);
  if (!scene) return null;
  return { logs: [{ t: "err", text: `  眼前${scene.label}正闹着，${scene.active.perp}还没罢手，先在下方拿个主意，再静心修炼。` }] };
}

export const trainCost = (value) => 4 + Math.floor((value ?? 0) / 10);

// 打坐不耗时辰：只回气血，不写 time——世界不动，人也不走。
// 日志带 repeat 标记，连着打坐时由 mergeRepeatLogs 并进同一行，行尾叠「+1」「+2」。
// PR D1：打坐练内功 +1、耳功 +0.25，每日至多 3 次（满血打坐零变化，不算一次）
export function meditate(state) {
  return withPractice(meditateRaw(state), state, "打坐");
}

function meditateRaw(state) {
  const char = state.char;
  const cap = effectiveMaxHp(char.hp[1], state.skills);
  const hpGain = Math.max(1, Math.round(cap * 0.15));
  const nextHp = Math.min(cap, char.hp[0] + hpGain);
  // B12 修：满血打坐不写「气血回转」也不记相等的气血变动（491→491 穿帮）。
  if (nextHp === char.hp[0]) {
    return {
      changes: {},
      logs: [
        { t: "cmd", text: "> 打坐运功" },
        { t: "desc", text: "  你盘膝调息，只觉气血充盈、经络通畅，已无进益余地。", repeat: { key: "meditate", full: true } },
      ],
      note: { text: "打坐调息一回，气血本就充盈，未见增减。", source: "dumb" },
    };
  }
  const repeat = { key: "meditate", from: char.hp[0], to: nextHp, count: 1 };
  return {
    changes: {
      char: updateField("char", set("char.hp", [nextHp, char.hp[1]]))(char),
    },
    logs: [
      { t: "cmd", text: "> 打坐运功" },
      { t: "desc", text: "  你盘膝调息，气血回转了些。" },
      { t: "stat", text: formatMeditateStat(repeat), repeat },
    ],
    note: { text: "打坐调息一回，气血回转了些。", source: "dumb" },
  };
}

// 新版武学体系（六维十一路）的存档里，内外功由十七功派生、武学境界随出招熟练度自动晋阶，
// 花潜能修炼内外功与突破武学这三条一律不开（命令行、旧按钮、AI 都走不通）
function v2Refuse(state) {
  if (!isV2Dims(state?.char?.martialDims)) return null;
  return { logs: [{ t: "sys", text: "  六维十一路：内外功由十七功合成、武学境界随出招熟练自动晋阶，不再花潜能修炼。" }] };
}

export function trainNeigong(state) {
  const v2Held = v2Refuse(state);
  if (v2Held) return v2Held;
  const held = crimeHoldsTraining(state);
  if (held) return held;
  const char = state.char;
  const current = char.neigong ?? 0;
  if (current >= 100) {
    return { logs: [{ t: "sys", text: "  内功已至大成，再无寸进之地（100/100）" }] };
  }

  const cost = trainCost(current);
  if (state.pot < cost) {
    return { logs: [{ t: "err", text: `  潜能不足，运气尚需${cost}点潜能（现有${state.pot}）` }] };
  }

  const next = Math.min(100, current + 1);
  const tiPo = char.special?.体魄 ?? 5;
  const oldMax = char.hp?.[1] ?? (hpFromNeigong(current, tiPo) + (char.hpMaxBonus || 0));
  const newMax = hpFromNeigong(next, tiPo) + (char.hpMaxBonus || 0);
  const delta = Math.max(0, newMax - oldMax);
  const newCurrentHp = Math.min(newMax, (char.hp?.[0] ?? newMax) + delta);
  const name = char.name || "主角";

  return {
    changes: {
      pot: state.pot - cost,
      char: updateField("char", [set("char.neigong", next), set("char.hp", [newCurrentHp, newMax])])(char),
      time: state.time + 2,
    },
    logs: [
      { t: "cmd", text: "> 运气打坐（练内功）" },
      { t: "desc", text: "  你盘膝运气，内息缓缓精进了一分。" },
      { t: "stat", text: `  内功 ${current}→${next}（花费${cost}潜能）· 气血上限 ${oldMax}→${newMax}` },
    ],
    note: { text: "运气打坐，内功精进一分。", source: "dumb" },
    fact: {
      id: `train_neigong_${state.time}_${next}`,
      摘要: `${name}运气打坐，内功精进一分（${current}→${next}）。`,
      标签: "修炼",
      知晓者: [],
      currentTurn: state.time,
    },
  };
}

export function trainWaigong(state) {
  const v2Held = v2Refuse(state);
  if (v2Held) return v2Held;
  const held = crimeHoldsTraining(state);
  if (held) return held;
  const char = state.char;
  const current = char.waigong ?? 0;
  if (current >= 100) {
    return { logs: [{ t: "sys", text: "  外功已至大成，再无寸进之地（100/100）" }] };
  }

  const cost = trainCost(current);
  if (state.pot < cost) {
    return { logs: [{ t: "err", text: `  潜能不足，拆招尚需${cost}点潜能（现有${state.pot}）` }] };
  }

  const next = Math.min(100, current + 1);
  const name = char.name || "主角";
  return {
    changes: {
      pot: state.pot - cost,
      char: updateField("char", set("char.waigong", next))(char),
      time: state.time + 2,
    },
    logs: [
      { t: "cmd", text: "> 拆招练武（练外功）" },
      { t: "desc", text: "  你反复拆解招式，外家功夫扎实了一分。" },
      { t: "stat", text: `  外功 ${current}→${next}（花费${cost}潜能）` },
    ],
    note: { text: "拆招练武，外功扎实一分。", source: "dumb" },
    fact: {
      id: `train_waigong_${state.time}_${next}`,
      摘要: `${name}拆招练武，外功扎实一分（${current}→${next}）。`,
      标签: "修炼",
      知晓者: [],
      currentTurn: state.time,
    },
  };
}

export function breakthroughSkill(state, skillRef) {
  const v2Held = v2Refuse(state);
  if (v2Held) return v2Held;
  const skills = state.skills || [];
  const hasMatchingId = skillRef !== undefined && skills.some((skill) => skill.id === skillRef);
  const index = hasMatchingId
    ? skills.findIndex((skill) => skill.id === skillRef)
    : skills.findIndex((skill) => skill.name === skillRef);
  if (index < 0) return { logs: [] };

  const skill = skills[index];
  if (skill.fixed) {
    return { logs: [{ t: "sys", text: `  ${skill.name}是授业绝学，学即完整，无需修炼。` }] };
  }

  const lock = isSkillBreakthroughLocked(state, skill, Object.values(SKILL_CATALOG).flat());
  if (lock.locked) {
    return { logs: [{ t: "sys", text: `  你已叛出${lock.faction}，「${skill.name}」的后续法门再无人传，只能守着现有火候。` }] };
  }

  const currentStageIndex = STAGES.indexOf(skill.stage);
  if (currentStageIndex < 0 || currentStageIndex >= STAGES.length - 1) {
    return { logs: [{ t: "sys", text: `  ${skill.name}已臻${skill.stage}，登峰造极，再无寸进。` }] };
  }

  const nextStage = STAGES[currentStageIndex + 1];
  const cost = STAGE_UP_COST[nextStage] ?? 12;
  if (state.pot < cost) {
    return { logs: [{ t: "err", text: `  潜能不足，${skill.name}突破${nextStage}需${cost}点潜能（现有${state.pot}）` }] };
  }

  return {
    changes: {
      pot: state.pot - cost,
      skills: skills.map((entry, entryIndex) => entryIndex === index ? { ...entry, stage: nextStage } : entry),
      time: state.time + 2,
    },
    logs: [
      { t: "cmd", text: `> 潜心修炼「${skill.name}」` },
      { t: "desc", text: `  日夜揣摩，${skill.name}的火候更进一层。` },
      { t: "stat", text: `  ${skill.name} ${skill.stage}→${nextStage}（花费${cost}潜能）· 招式威力、品阶随之精进` },
    ],
    note: { text: `潜心修炼${skill.name}，突破至${nextStage}。`, source: "dumb" },
  };
}
