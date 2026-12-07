// FEAST-6 PR-C 三城厨艺大赛 · 玩家主动行动（probe/settle 纯函数，零 AI）。
// 「呈菜」：本人到赛场所在据点 + 该阶段正在办 + 晋级闸过 + 灶上有合格新菜
// （本届开赛后、本据点灶上真做、seq 未被用过）才办得成；settle 落：
//   time+1 真实耗时 / 仪程 rite 落账 / 成绩 entries 落实例 / 夺冠彩头经既有通道
//   （银两定额常量一次性、厨名 addRenown、决赛≥85 走 awardYuweiStars 既有星账），
//   prize.settled 幂等闸，同一阶段重复呈菜拒。AI 只写评语叙事，失败零状态。

import { currentStage, completeRite, applyCeremonyMeter } from "../../plugins/dungeon/rules/ceremony.js";
import {
  buildCookoffConfig, opponentScore, panelScore,
  playerRank, pickEntryDish, contestAdvanceBlock, prizeFor, COOKOFF_STAR_MIN_SCORE, COOKOFF_CITIES,
} from "../../plugins/dungeon/rules/cookoffContest.js";
import { cookoffBoardOf } from "../../plugins/dungeon/rules/cookoffEvents.js";
import { dishTasteFacts, deriveFeastProfile } from "../../domain/rules/kitchen/culinaryProfile.js";
import { CHEF_ROSTER, awardYuweiStars, pinTierForScores } from "../../domain/rules/kitchen/chefRoster.js";
import { readRenownLedger, addRenown } from "../../domain/rules/life/renown.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });

const readCeremony = (varTree, id) => varTree?.世界?.盛事?.[id] || null;

const cookoffContext = (state, id) => {
  const cur = readCeremony(state.varTree, id);
  const cityKey = cur?.cast?.cityKey;
  const config = cityKey ? buildCookoffConfig(cityKey, { id }) : null;
  return { cur, config, cityKey };
};

// 评委/对手按 cast 名单重建档（与开张时同源推导——档案是只读推导，不落持久字段）。
const rebuildPanel = (cur) => {
  const district = cur?.cast?.district || "";
  const residents = getResidentNpcs(district) || [];
  const byName = new Map();
  for (const c of CHEF_ROSTER) {
    byName.set(c.name, {
      name: c.name, gender: c.gender, faction: c.faction, homeDistrict: c.districts?.[0] || "",
      title: `${c.epithet || ""}${c.role ? `·${c.role}` : ""}`, brief: c.hook || "", lifeHistory: "", fullBio: "", kungfu: {},
    });
  }
  for (const n of residents) if (!byName.has(n.name)) byName.set(n.name, n);
  const judges = (cur?.cast?.judges || [])
    .map((name) => ({ name, profile: deriveFeastProfile(byName.get(name) || { name }) }))
    .filter((j) => j.profile);
  const opponents = (cur?.cast?.opponents || [])
    .map((name) => ({ name, profile: deriveFeastProfile(byName.get(name) || { name }) }));
  return { judges, opponents };
};

export function probeCookoffEntry(state, { id } = {}) {
  const { cur, config } = cookoffContext(state, id);
  if (!cur || cur.status !== "running") return REFUSE("这场赛事不在办");
  if (state?.room?.name !== cur.cast?.district) return REFUSE("人不在赛场——呈菜须本人到赛区");
  const stage = currentStage(config, cur);
  if (!stage) return REFUSE("赛事已散");
  const board = cookoffBoardOf(cur);
  if ((board.entries || []).some((e) => e.stage === stage.id)) return REFUSE("这一场已经呈过菜了——一场只许一道");
  const block = contestAdvanceBlock(state.varTree, cur.clock?.stageIndex ?? 0, board.entries);
  if (block) return REFUSE(block);
  const city = COOKOFF_CITIES[cur.cast?.cityKey];
  const dish = pickEntryDish(state?.varTree?.世界?.灶艺?.dishes, {
    district: cur.cast.district,
    seqFloor: cur.cast.dishSeqMark || 0,
    usedSeqs: (board.entries || []).map((e) => e.dishSeq),
  });
  if (!dish) return REFUSE(`没有合格的参赛菜——须是本届开赛后你在${city?.district || "本城"}灶上亲手做的新菜`);
  return PASS;
}

export function settleCookoffEntry(state, { id } = {}) {
  const probe = probeCookoffEntry(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const { cur, config } = cookoffContext(state, id);
  const stage = currentStage(config, cur);
  const stageIdx = cur.clock?.stageIndex ?? 0;
  const isFinal = stage.id === "jue";
  const board = cookoffBoardOf(cur);
  const { judges, opponents } = rebuildPanel(cur);

  const rawDish = pickEntryDish(state?.varTree?.世界?.灶艺?.dishes, {
    district: cur.cast.district,
    seqFloor: cur.cast.dishSeqMark || 0,
    usedSeqs: (board.entries || []).map((e) => e.dishSeq),
  });
  const dish = { ...rawDish, tasteFacts: dishTasteFacts(rawDish) };
  const score = panelScore(dish, judges, { final: isFinal });
  const rank = playerRank(score, id, stage.id, opponents);
  const prize = prizeFor(stage.id, rank);
  const day = Math.floor(Number(state?.time || 0) / 24);

  const changes = {
    time: (state.time || 0) + 1, // 真实耗时：呈菜评比一场一席，游戏时间 +1 时辰
    varTree: (prev) => {
      const latest = readCeremony(prev, id);
      if (!latest || latest.status !== "running") return prev;
      const lb = cookoffBoardOf(latest);
      // 重验幂等：本阶段已落成绩（并发/重放）零变化
      if ((lb.entries || []).some((e) => e.stage === stage.id)) return prev;
      let next = completeRite(config, latest, stage.rites[0]);
      // 水准条：席评相对 50 基准加减（夹 ±20 单步上限引擎口径）
      next = applyCeremonyMeter(config, next, "水准", Math.round((score - 50) / 5), { reason: `${stage.label}呈菜` });
      const entry = {
        stage: stage.id, dishSeq: dish.seq, dishName: dish.name || "无名菜",
        score, rank, day,
      };
      const prizeKey = stage.id;
      const alreadyPaid = lb.prize?.[prizeKey]?.settled === true;
      next = {
        ...next,
        cookoff: {
          entries: [...(lb.entries || []), entry],
          prize: { ...(lb.prize || {}), [prizeKey]: { settled: alreadyPaid || !!prize, rank, score } },
        },
      };
      const world = prev?.世界 || {};
      let out = { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
      // 彩头：夺冠才发，定额常量一次性，幂等闸在 prize[stage].settled（裁定②）
      if (prize && !alreadyPaid) {
        // 厨名走 addRenown 既有通道
        const renownLedger = readRenownLedger(out);
        const after = addRenown(renownLedger, "厨名", prize.renown);
        out = { ...out, 世界: { ...out.世界, 人生: { ...(out.世界.人生 || {}), 名号: after } } };
        // 初赛夺魁坐实营生 contestWin（§2.3 三阶晋升条件之一，真实账）
        if (stage.id === "chu") {
          const life = out.世界.人生 || {};
          const lv = { ...(life.营生 || {}), contestWin: true };
          out = { ...out, 世界: { ...out.世界, 人生: { ...life, 营生: lv } } };
        }
        // 决赛夺魁且席评≥85：余味鱼尾银簪走既有星账通道
        if (prize.star && score >= COOKOFF_STAR_MIN_SCORE) {
          const z = { ...(out.世界.灶艺 || {}) };
          const pin = pinTierForScores([score]);
          z.余味星 = awardYuweiStars({ 世界: { 灶艺: z } }, { tier: pin || 1, avg: score, day });
          out = { ...out, 世界: { ...out.世界, 灶艺: z } };
        }
      }
      return out;
    },
  };
  // 银两定额扣腰包外无出处（裁定②：不进商铺账、不从玩家/AI 字段读）——一次性发给玩家
  if (prize) {
    const boardNow = cookoffBoardOf(cur);
    if (!boardNow.prize?.[stage.id]?.settled) {
      changes.char = { ...(state.char || {}), money: (state.char?.money ?? 0) + prize.silver };
    }
  }

  // 事实种子：评委 critiqueVoice 只入提示词，正文 AI 现写
  const oppLine = opponents
    .map((o) => `${o.name}${opponentScore(id, stage.id, o)}分`)
    .join("、");
  const judgeVoices = judges.map((j) => `${j.name}（口癖：${j.profile.critiqueVoice}）`).join("、");
  const facts = [
    `场景：${cur.cast.district}${config.displayName}·${stage.label}`,
    `玩家呈上参赛菜：${dish.name || "无名菜"}（本菜 seq#${dish.seq}，灶上实做评分 ${dish.score}）`,
    `系统事实：评委席综合打分 ${score}，本场名次第${rank}（对手：${oppLine}）。`,
    prize ? `系统事实：玩家夺得本场魁首——彩头${prize.silver}两、厨名+${prize.renown}落账${prize.star && score >= COOKOFF_STAR_MIN_SCORE ? "，余味鱼尾银簪授星" : ""}。` : "",
    `评委席：${judgeVoices}。请按各位评委的口癖分别写一句评语口吻的叙事，只叙事不改账。`,
  ].filter(Boolean).join("\n");
  return { changes, facts };
}
