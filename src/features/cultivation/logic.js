import { set, updateField } from "../../domain/rules/state/applyWrite.js";
import { withPractice } from "../../domain/rules/combat/lifePractice.js";
import { effectiveMaxHp } from "../../domain/data/kungfu/qucuoKungfu.js";
import { formatMeditateStat } from "../../domain/rules/log/repeatLogs.js";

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

// 潜能退场（PR D4）：运气练内功、拆招练外功、花潜能突破武学三条已删——内外功由十八功派生，
// 武学境界随出招熟练度自动晋阶（martialPractice.advanceSkillStages），潜能进账经 gameStore.setPot 折算成长。
