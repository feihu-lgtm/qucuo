// PAOMA-5a 跑马会期副本 features 层：探闸/落账纯函数 + 世界规则（只开张推钟）。
// 进场/移动/仪程/会场行动全走 narratePaomaFairBeat（festival.beat）叙事先行：probe → withAI → 守卫 → 最新状态重裁 settle。
// 状态只写系统态 paomaFestival（不进 varTree，AI 不可写）与 time（真实耗时）。
import {
  FAIR_DISTRICT,
  fairAct,
  fairEnter,
  fairMove,
  fairRite,
  tickPaomaFair,
} from "../../domain/rules/dungeon/paomaFair.js";

const ENTRANCE_LABEL = { participant: "看客", artisan: "摊主", organizer: "会首帮办" };

const args = (state, p) => ({ ...p, time: state.time || 0, roomName: state.room?.name || null });
const asProbe = (out) => (out.ok ? { pass: true } : { pass: false, refuse: out.refuse });
const err = (text) => ({ changes: {}, logs: [{ t: "sys", text: `  ${text}` }] });

function settled(state, out, log, facts) {
  if (!out.ok) return err(out.refuse);
  return {
    changes: { paomaFestival: out.paomaFestival, time: (state.time || 0) + out.hours },
    logs: [{ t: "sys", text: `  【跑马会期】${log}（耗时 ${out.hours} 个时辰）` }],
    facts: [`事件：${FAIR_DISTRICT}·跑马会期`, ...facts].join("\n"),
  };
}

export const probeFairEnter = (state, p = {}) => asProbe(fairEnter(state.paomaFestival, args(state, p)));
export function settleFairEnter(state, p = {}) {
  const out = fairEnter(state.paomaFestival, args(state, p));
  const who = ENTRANCE_LABEL[out.entrance] || "";
  return settled(state, out, `你以${who}身份进场，落脚${out.room}`, [
    `玩家以${who}身份从${out.room}进了会场（会期阶段：${out.stage}）`,
  ]);
}

export const probeFairMove = (state, p = {}) => asProbe(fairMove(state.paomaFestival, args(state, p)));
export function settleFairMove(state, p = {}) {
  const out = fairMove(state.paomaFestival, args(state, p));
  return settled(state, out, `你挤过人群，自${out.from}走到${out.room}`, [`玩家在会场里自${out.from}走到${out.room}`]);
}

export const probeFairRite = (state, p = {}) => asProbe(fairRite(state.paomaFestival, args(state, p)));
export function settleFairRite(state, p = {}) {
  const out = fairRite(state.paomaFestival, args(state, p));
  return settled(state, out, `${out.riteId}办妥，${out.meter} ${out.delta >= 0 ? "+" : ""}${out.delta}`, [
    `玩家亲自在${out.room}主持了会期仪程「${out.riteId}」`,
    `后果：会场${out.meter}变动 ${out.delta}`,
  ]);
}

export const probeFairAct = (state, p = {}) => asProbe(fairAct(state.paomaFestival, args(state, p)));
export function settleFairAct(state, p = {}) {
  const out = fairAct(state.paomaFestival, args(state, p));
  return settled(state, out, `你在${out.room}${out.act}，${out.meter} ${out.delta >= 0 ? "+" : ""}${out.delta}`, [
    `玩家在${out.room}${out.act}`,
    `后果：会场${out.meter}变动 ${out.delta}`,
  ]);
}

/** 世界规则：会期开张 + 仪程钟推到当下 + 离场清落脚；不替玩家进场/移动/办仪程。 */
export const paomaFairRule = {
  id: "paoma5aFair",
  deps: (state) => [Math.floor(state?.time || 0), state?.room?.name],
  run: (state) => {
    const next = tickPaomaFair(state?.paomaFestival, { time: state?.time || 0, roomName: state?.room?.name || null });
    return next ? { changes: { paomaFestival: next } } : null;
  },
};
