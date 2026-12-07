// WO-25E：活世界离线脉冲——游走编队步进/自动冲突/事件扩散/稳态护栏（纯函数内核）。
//
// 节拍（与 worldRules 壳联动，幂等靠 varTree 记账标记兜底，不靠 firstRun skip）：
//   时辰节拍（每 2 格时间）：编队激活/退场 → 沿 route 在 QUCUO_MAP 外层节点走一步
//     → 同节点敌对编队（张力>=70）抽样结算一场 resolveNpcConflict 离线胜负。
//   跨日节拍（每 24 格）：过期据点局势移除 → decayTension 向基线回落 + 势力战力稳态
//     微恢复（防世界三天打死自毁）→ 事件录沿邻接边向外扩散 1 跳（knownDistricts）。
//
// 状态口径（全部 varTree.世界 之下）：
//   编队册    { [squadId]: { node, routeIndex, dir, active } }——离线位置账，绝不烤进 QUCUO_MAP
//   事件录    最近 80 条 WorldEvent { id, day, turn, kind, text, district, knownDistricts }
//   据点局势  { [district]: [{ id, sinceDay, expireDay, sourceEventId }] }（消费归 WO-25F）
//   势力战力  { [faction]: 0-100 }（无记录视为 100，与 evalWorld 口径一致）
//   活世界时辰 / 活世界日结日——节拍幂等标记
//
// 战斗口径：编队成员按 id 从 RESIDENT_NPCS/NPC_POOL 查实并 buildRoomNpcWithCombat 装配，
// 查无实据的编队不参与离线冲突（绝不编造数值）；种子由 time+节点派生，同 seed 可复现。

import { seededRand } from "../../../utils/seededRandom.js";
import { QUCUO_MAP } from "../../data/map/qucuoMap.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { NPC_POOL } from "../../data/npc/npcPool.js";
import { buildRoomNpcWithCombat } from "../npc/rules.js";
import { resolveNpcConflict } from "../conflict/npcAutoBattle.js";
import { adjustTension, decayTension, getTension } from "../conflict/tension.js";
import { evalWhen, evalWorldStates } from "./evalWorld.js";
import { HUB_LEDGER_KEY, stepHubsInWorld } from "./corridorHub.js";
import { getRngState, setRngState, setSeed } from "../../../utils/rng.js";

export const EVENT_CAP = 80;
export const ENCOUNTER_TENSION_THRESHOLD = 60; // 同节点遭遇战敌对线（BASE 敌对对子 60 即算 hostile）
export const POWER_RECOVER_PER_DAY = 2; // 稳态微恢复：每日向满血 100 回 2 点
export const POWER_BASELINE = 100;
const HOUR_MARK = "活世界时辰";
const DAY_MARK = "活世界日结日";

const CONTENT = [...Object.values(RESIDENT_NPCS).flat(), ...NPC_POOL];

function worldOf(state) {
  return state?.varTree?.世界 || {};
}

// 编队成员 id → 战斗单位（查无实据返回 null，该编队避战）。
// hpBook 是 人物动态.hpRatio 账：带伤编队按现存血量入场——连败会越打越弱，自然退场修整。
function buildSquadSide(squad, hpBook = {}) {
  const members = (squad.members || []).slice(0, 2); // resolveNpcConflict 每方 1-2 人
  if (members.length === 0) return null;
  const side = [];
  for (const memberId of members) {
    const found = CONTENT.find((n) => n.id === memberId);
    if (!found) return null;
    try {
      const built = buildRoomNpcWithCombat(found);
      const ratio = hpBook[built.id ?? memberId]?.hpRatio ?? hpBook[memberId]?.hpRatio;
      if (typeof ratio === "number" && ratio < 1 && built.combatStats?.hp) {
        const [hp, maxHp] = built.combatStats.hp;
        built.combatStats = { ...built.combatStats, hp: [Math.max(1, Math.round(maxHp * ratio)), maxHp] };
      }
      side.push(built);
    } catch {
      return null;
    }
  }
  return side;
}

// 编队平均血量：任一成员 hpRatio 账低于 RETREAT_RATIO 即撤退休整不接战
export const RETREAT_RATIO = 0.35;
function squadFitForBattle(squad, hpBook) {
  const members = (squad.members || []).slice(0, 2);
  for (const memberId of members) {
    // hpRatio 账键是战斗装配后的单位 id（可能带 pool_ 前缀），两种形态都查
    const ratio = hpBook[memberId]?.hpRatio ?? hpBook[`pool_${memberId}`]?.hpRatio;
    if (typeof ratio === "number" && ratio < RETREAT_RATIO) return false;
  }
  return true;
}

function hashStr(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = (Math.imul(h, 0x01000193)) >>> 0;
  }
  return h;
}

// 时辰节拍：返回 { squadBook, events, powerDelta, tensionDeltas, hpUpdates } 纯数据补丁。
export function stepHourlyBeat(state, registry) {
  const world = worldOf(state);
  const rng = seededRand(state.time || 0, "livingWorld.hourly");
  const activeStates = evalWorldStates(registry, state);
  const book = { ...(world.编队册 || {}) };
  const activeSquads = [];

  const boardEffects = []; // 编队到/离站局势效果（onArrive）——侧通道直落局势板，不进事件录
  const earlyPowerDelta = {}; // 到站 boostPower（与冲突 powerDelta 合并）
  for (const squad of registry?.roamingSquads || []) {
    const route = squad.route || [];
    if (route.length < 2) continue;
    const shouldActive = evalWhen(squad.when ?? null, state, { activeStates });
    const prev = book[squad.id];
    if (!shouldActive) {
      if (prev?.active) {
        book[squad.id] = { ...prev, active: false }; // 退场留位置账
        // 退场收市：活跃编队退场时同步清掉其在原驻点挂出的到站市集卡（仅清本编队来源，不误删无关卡）
        if (prev.node && squad.onArrive?.addTargetSituation) {
          boardEffects.push({
            district: prev.node,
            addSituation: null,
            clearSituation: squad.onArrive.addTargetSituation,
            day: Math.floor((state.time || 0) / 24),
            squadId: squad.id,
            onlySourceEventId: `arr_${squad.id}`,
          });
        }
      }
      continue;
    }
    // 激活：首激活落在 route 起点；之后沿 route ping-pong 走一步
    let entry = prev && prev.node ? { ...prev, active: true } : { node: route[0], routeIndex: 0, dir: 1, active: true };
    // 歇脚揣度：以 时辰桶+编队id 为种，约三成拍子原地歇脚不挪窝（确定性可复现）。
    // 没有它编队步进完全同步——共线对子节奏锁死，天天同一节点同一对交手，
    // 风声翻来覆去就那两条（玩家实测「几天不换新」的结构性根因）。
    const hourBucketNow = Math.floor((state.time || 0) / 2);
    const resting = prev?.node != null && hashStr(`${hourBucketNow}|${squad.id}|rest`) % 10 < 3;
    if (!resting) {
      let nextIndex = entry.routeIndex + entry.dir;
      if (nextIndex >= route.length || nextIndex < 0) {
        entry.dir = -entry.dir;
        nextIndex = entry.routeIndex + entry.dir;
      }
      entry = { ...entry, routeIndex: nextIndex, node: route[nextIndex] };
    }
    book[squad.id] = entry;
    activeSquads.push({ squad, entry });
    // 到/离站账：编队挪进新节点触发 onArrive，离开旧节点收走它带来的市集——
    // 注册表校验早认这三个键，但此前没有任何地方消费，茶马帮到站不生云集、
    // 行医队到站不解狼嚎，全是死数据。效果走 boardEffects 侧通道直落局势板，
    // 不进事件录——不然整点到达的流水账会把路遇冷却记录挤出 EVENT_CAP 窗口（Review 实证）。
    const arrived = prev?.node !== entry.node;
    if (arrived && squad.onArrive && (squad.onArrive.clearSituation || squad.onArrive.addTargetSituation || squad.onArrive.boostPower)) {
      boardEffects.push({
        district: entry.node,
        addSituation: squad.onArrive.addTargetSituation || null,
        clearSituation: squad.onArrive.clearSituation || null,
        day: Math.floor((state.time || 0) / 24),
        squadId: squad.id,
      });
      // 离站收市：商队离开的旧节点，它带来的市集（onArrive.add 的局势卡）随之散去
      if (prev?.node && squad.onArrive.addTargetSituation) {
        boardEffects.push({
          district: prev.node,
          addSituation: null,
          clearSituation: squad.onArrive.addTargetSituation,
          day: Math.floor((state.time || 0) / 24),
          squadId: squad.id,
        });
      }
      if (squad.onArrive.boostPower) earlyPowerDelta[squad.faction] = (earlyPowerDelta[squad.faction] || 0) + squad.onArrive.boostPower;
    }
  }

  // 冲突检测：同节点敌对编队张力 >= 70 → 每节拍最多抽样一场（确定性）
  const events = [];
  const hpUpdates = {}; // npcId -> hpRatio
  const powerDelta = { ...earlyPowerDelta }; // faction -> delta（含到站 boostPower）
  const tensionDeltas = []; // [a, b, delta]
  const byNode = new Map();
  for (const item of activeSquads) {
    const list = byNode.get(item.entry.node) || [];
    list.push(item);
    byNode.set(item.entry.node, list);
  }
  const pairs = [];
  for (const [node, list] of [...byNode.entries()].sort()) {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const [x, y] = [list[i], list[j]];
        const tension = getTension(world.tension || {}, x.squad.faction, y.squad.faction);
        if (!x.squad.faction || !y.squad.faction || x.squad.faction === y.squad.faction) continue;
        // 天敌生态位：raider 遇 caravan 必劫（账面张力无关）——商路断货涨价的源头剧本
        const predator = (x.squad.role === "raider" && y.squad.role === "caravan")
          || (y.squad.role === "raider" && x.squad.role === "caravan");
        if (tension >= ENCOUNTER_TENSION_THRESHOLD || predator) {
          pairs.push({ node, x, y, tension });
        }
      }
    }
  }
  const hpBook = world.人物动态 || {};
  const fitPairs = pairs.filter(({ x, y }) => squadFitForBattle(x.squad, hpBook) && squadFitForBattle(y.squad, hpBook));
  if (fitPairs.length > 0) {
    const pick = fitPairs[Math.floor(rng() * fitPairs.length)]; // 抽样一场， seeded 可复现
    const seed = (Math.floor(state.time || 0) * 1000003 + hashStr(`${pick.node}|${pick.x.squad.id}|${pick.y.squad.id}`)) >>> 0;
    // 构建+战斗全程固定 seeded：utils/rng 是进程全局态，不固定则同 seed 两遍结果漂移
    const rngSave = getRngState();
    setSeed(seed);
    let sideA = null;
    let sideB = null;
    let result = null;
    try {
      sideA = buildSquadSide(pick.x.squad, hpBook);
      sideB = buildSquadSide(pick.y.squad, hpBook);
      if (sideA && sideB) result = resolveNpcConflict({ sideA, sideB, seed, lethal: "none" });
    } finally {
      setRngState(rngSave);
    }
    if (sideA && sideB && result) {
      const loser = result.winner === "A" ? pick.y : result.winner === "B" ? pick.x : null;
      const winner = result.winner === "A" ? pick.x : result.winner === "B" ? pick.y : null;
      // 战果记账：成员 hpRatio 写 人物动态、势力战力增减、事件录入册
      // lethal:none 的离线架打不出死人——hp 0 记重伤 0.05；hpRatio 0 专留真死（永不恢复）
      for (const [npcId, [hp, maxHp]] of Object.entries(result.finalHp || {})) {
        hpUpdates[npcId] = maxHp > 0 ? Math.max(0.05, hp / maxHp) : 0.05;
      }
      if (loser && winner) {
        powerDelta[loser.squad.faction] = (powerDelta[loser.squad.faction] || 0) - (loser.squad.onDefeated?.boostPower ? 0 : 4);
        powerDelta[winner.squad.faction] = (powerDelta[winner.squad.faction] || 0) + 2;
        if (loser.squad.onDefeated?.tensionDelta) {
          tensionDeltas.push([loser.squad.faction, winner.squad.faction, loser.squad.onDefeated.tensionDelta]);
        }
      }
      const day = Math.floor((state.time || 0) / 24);
      // 正文分化：同一对子再交手也不能一字不差并排躺（B 系修复包风声重复条）——
      // 败方伤势轻重由战果血量推出，措辞随 seed 变换，两行同文的情况交给展示口去重兜底。
      const loserIds = loser ? (loser.squad.members || []).slice(0, 2) : [];
      const loserRatios = loserIds.map((m) => {
        const rec = hpUpdates[m] != null ? hpUpdates[m] : hpUpdates[`pool_${m}`];
        return typeof rec === "number" ? rec : null;
      }).filter((v) => v != null);
      const worst = loserRatios.length ? Math.min(...loserRatios) : null;
      const flavorSeed = hashStr(`${Math.floor(state.time || 0)}|${pick.x.squad.id}|${pick.y.squad.id}|flavor`);
      // 措辞纪律：lethal:none 的离线架打不出死人——只许写伤情溃退，
      // 不许虚报「死伤/折人」（chronicleChunkOf 会把正文抄进世界编年史，虚报变正史）。
      const heavy = ["被打得溃不成军，抬着伤号退了下去", "人人带伤，连滚带爬地撤了", "溃不成军，狼狈逃回"];
      const mid = ["挂了彩，悻悻退去", "吃了不小的亏，撂下狠话退走", "带伤而退，颜面大损"];
      const light = ["受了些皮肉伤，骂骂咧咧地散了", "没讨着便宜，悻悻收手", "小挫一阵，各自退开"];
      const poolArr = worst != null && worst < 0.15 ? heavy : worst != null && worst < 0.45 ? mid : light;
      const flavor = poolArr[flavorSeed % poolArr.length];
      const winnerName = winner ? (winner.squad.name || winner.squad.id) : null;
      const loserName = loser ? (loser.squad.name || loser.squad.id) : null;
      const outcomeText = winner
        ? `${winnerName}占了上风，${loserName}${flavor}`
        : "两败俱伤各自退去";
      events.push({
        id: `wev_${Math.floor(state.time || 0)}_${pick.x.squad.id}_${pick.y.squad.id}`,
        day, turn: state.time || 0, kind: "编队冲突",
        text: `${pick.node}一带，${pick.x.squad.name || pick.x.squad.id}与${pick.y.squad.name || pick.y.squad.id}遭遇交手，${outcomeText}。`,
        flavor: winner ? flavor : null, // 战果细节独立成字段——戏台亮账据以分化复赛文本
        district: pick.node,
        knownDistricts: [pick.node],
        loserSquad: loser?.squad.id || null,
        winnerSquad: winner?.squad.id || null,
        addTargetSituation: loser?.squad.onDefeated?.addTargetSituation || null, // 字符串或数组均可
      });
    }
  }
  return { squadBook: book, events, boardEffects, hpUpdates, powerDelta, tensionDeltas };
}

// 跨日节拍：过期局势移除/张力回落/战力稳态恢复/事件扩散 1 跳。
export function stepDailyBeat(state, registry) {
  const world = worldOf(state);
  const day = Math.floor((state.time || 0) / 24);
  const situations = registry?.situations || [];
  const sitById = new Map(situations.map((s) => [s.id, s]));

  // 过期据点局势移除
  const boards = {};
  for (const [district, cards] of Object.entries(world.据点局势 || {})) {
    const alive = (cards || []).filter((c) => !(Number.isFinite(c.expireDay) && day > c.expireDay));
    if (alive.length > 0) boards[district] = alive;
  }

  // 张力回落 + 势力战力稳态微恢复（向 100 回 POWER_RECOVER_PER_DAY 点，不越过）
  const tension = decayTension(world.tension || {}, 1);
  const power = { ...(world.势力战力 || {}) };
  for (const [faction, value] of Object.entries(power)) {
    if (value < POWER_BASELINE) power[faction] = Math.min(POWER_BASELINE, value + POWER_RECOVER_PER_DAY);
    if (power[faction] >= POWER_BASELINE) delete power[faction]; // 满血不落账
  }

  // 事件录沿 QUCUO_MAP 邻接边扩散 1 跳
  const events = (world.事件录 || []).map((ev) => {
    const known = new Set(ev.knownDistricts || []);
    const before = known.size;
    for (const d of [...known]) {
      for (const next of Object.values(QUCUO_MAP[d]?.exits || {})) known.add(next);
    }
    return known.size === before ? ev : { ...ev, knownDistricts: [...known] };
  });

  return { boards, tension, power, events, sitById };
}

// 单拍内核：只结算 pseudo.time 所在的当前时辰桶/日（幂等由节拍标记兜底）。
function stepSingleBeat(state, registry) {
  const time = Math.floor(state?.time || 0);
  const hourBucket = Math.floor(time / 2);
  const day = Math.floor(time / 24);
  const world = worldOf(state);
  const doHourly = !(Number.isFinite(world[HOUR_MARK]) && world[HOUR_MARK] >= hourBucket);
  const doDaily = !(Number.isFinite(world[DAY_MARK]) && world[DAY_MARK] >= day);
  if (!doHourly && !doDaily) return null;

  const hourly = doHourly ? stepHourlyBeat(state, registry) : null;
  const daily = doDaily ? stepDailyBeat(state, registry) : null;

  return {
    changes: {
      varTree: (prev) => {
        const pw = prev?.世界 || {};
        const w = { ...pw };
        // 先时辰节拍：编队步进 + 冲突战果落账
        if (hourly) {
          w.编队册 = hourly.squadBook;
          if (Object.keys(hourly.hpUpdates).length > 0) {
            const dyn = { ...(w.人物动态 || {}) };
            for (const [npcId, ratio] of Object.entries(hourly.hpUpdates)) {
              dyn[npcId] = { ...(dyn[npcId] || {}), hpRatio: ratio };
            }
            w.人物动态 = dyn;
          }
          if (Object.keys(hourly.powerDelta).length > 0) {
            const power = { ...(w.势力战力 || {}) };
            for (const [faction, delta] of Object.entries(hourly.powerDelta)) {
              const cur = power[faction] ?? POWER_BASELINE;
              const nextVal = Math.max(0, Math.min(POWER_BASELINE, cur + delta));
              if (nextVal >= POWER_BASELINE) delete power[faction];
              else power[faction] = nextVal;
            }
            w.势力战力 = power;
          }
          let tension = w.tension || {};
          for (const [a, b, delta] of hourly.tensionDeltas) {
            tension = adjustTension(tension, a, b, delta);
          }
          w.tension = tension;
          // 编队到/离站局势效果：侧通道直落局势板，不写事件录
          if (hourly.boardEffects?.length) {
            const boards = { ...(w.据点局势 || {}) };
            for (const eff of hourly.boardEffects) {
              for (const sitId of [].concat(eff.addSituation || []).filter(Boolean)) {
                const sit = registry?.situations?.find((x) => x.id === sitId);
                if (!sit) continue;
                const cards = [...(boards[eff.district] || [])];
                if (!cards.some((c) => c.id === sit.id)) {
                  cards.push({ id: sit.id, sinceDay: eff.day, expireDay: eff.day + (sit.durationDays || 3), sourceEventId: `arr_${eff.squadId}` });
                  boards[eff.district] = cards;
                }
              }
              for (const sitId of [].concat(eff.clearSituation || []).filter(Boolean)) {
                const cards = (boards[eff.district] || []).filter((c) => {
                  if (c.id !== sitId) return true;
                  if (eff.onlySourceEventId && c.sourceEventId && c.sourceEventId !== eff.onlySourceEventId) return true;
                  return false;
                });
                if (cards.length) boards[eff.district] = cards;
                else delete boards[eff.district];
              }
            }
            w.据点局势 = boards;
          }
          if (hourly.events.length > 0) {
            const prevEvents = Array.isArray(w.事件录) ? w.事件录 : [];
            const ids = new Set(prevEvents.map((e) => e?.id));
            const fresh = hourly.events.filter((e) => !ids.has(e.id));
            w.事件录 = [...prevEvents, ...fresh].slice(-EVENT_CAP);
            const boards = { ...(w.据点局势 || {}) };
            for (const ev of fresh) {
              for (const sitId of [].concat(ev.addTargetSituation || []).filter(Boolean)) {
                const sit = registry?.situations?.find((x) => x.id === sitId);
                if (!sit) continue;
                const cards = [...(boards[ev.district] || [])];
                if (!cards.some((c) => c.id === sit.id)) {
                  cards.push({ id: sit.id, sinceDay: ev.day, expireDay: ev.day + (sit.durationDays || 3), sourceEventId: ev.id });
                  boards[ev.district] = cards;
                }
              }
              // 到站清局：onArrive.clearSituation（茶马帮到站解伤药紧俏、行医队到站解狼嚎）
              for (const sitId of [].concat(ev.clearSituation || []).filter(Boolean)) {
                const cards = (boards[ev.district] || []).filter((c) => c.id !== sitId);
                if (cards.length) boards[ev.district] = cards;
                else delete boards[ev.district];
              }
            }
            w.据点局势 = boards;
          }
          w[HOUR_MARK] = hourBucket;
        }
        // 后跨日节拍：在时辰战果之上做回落/恢复/扩散/过期清理
        if (daily) {
          const boards = {};
          for (const [district, cards] of Object.entries(w.据点局势 || {})) {
            const alive = (cards || []).filter((c) => !(Number.isFinite(c.expireDay) && day > c.expireDay));
            if (alive.length > 0) boards[district] = alive;
          }
          w.据点局势 = boards;
          w.tension = decayTension(w.tension || {}, 1);
          const power = {};
          for (const [faction, value] of Object.entries(w.势力战力 || {})) {
            const recovered = value < POWER_BASELINE ? Math.min(POWER_BASELINE, value + POWER_RECOVER_PER_DAY) : value;
            if (recovered < POWER_BASELINE) power[faction] = recovered;
          }
          w.势力战力 = power;
          w.事件录 = (w.事件录 || []).map((ev) => {
            const known = new Set(ev.knownDistricts || []);
            for (const d of [...known]) {
              for (const next of Object.values(QUCUO_MAP[d]?.exits || {})) known.add(next);
            }
            return { ...ev, knownDistricts: [...known] };
          });
          // 伤员稳态恢复：hpRatio 每日向满血回 0.2，回满即销账（防世界三天打死自毁的另一半）。
          // hpRatio<=0 是死人/出局——绝不奶活；显式 status dead/recruited 同例。
          if (w.人物动态) {
            const dyn = {};
            for (const [npcId, rec] of Object.entries(w.人物动态)) {
              const out = rec?.hpRatio <= 0 || rec?.status === "dead" || rec?.status === "recruited";
              if (!out && typeof rec?.hpRatio === "number" && rec.hpRatio < 1) {
                const recovered = Math.min(1, rec.hpRatio + 0.2);
                if (recovered < 1) dyn[npcId] = { ...rec, hpRatio: recovered };
                else if (rec.status) dyn[npcId] = { ...rec, hpRatio: 1 };
              } else {
                dyn[npcId] = rec;
              }
            }
            w.人物动态 = dyn;
          }
          w[DAY_MARK] = day;
        }
        // ARC-5 走廊局势枢纽步进（在时辰/跨日新态之上确定性推演，幂等防重复落账）
        if ((registry?.situationHubs || []).length > 0) {
          const hubStep = stepHubsInWorld({ ...state, varTree: { ...(prev || {}), 世界: w } }, registry);
          if (hubStep) {
            w[HUB_LEDGER_KEY] = hubStep.hubBook;
            if (hubStep.addSituations.length > 0) {
              const boards = { ...(w.据点局势 || {}) };
              for (const item of hubStep.addSituations) {
                const sit = registry?.situations?.find((x) => x.id === item.sitId);
                if (!sit) continue;
                const cards = [...(boards[item.district] || [])];
                if (!cards.some((c) => c.id === sit.id)) {
                  cards.push({ id: sit.id, sinceDay: item.day, expireDay: item.day + (sit.durationDays || 4), sourceEventId: item.sourceEventId });
                  boards[item.district] = cards;
                }
              }
              w.据点局势 = boards;
            }
            if (hubStep.events.length > 0) {
              const prevEvents = Array.isArray(w.事件录) ? w.事件录 : [];
              const ids = new Set(prevEvents.map((e) => e?.id));
              const fresh = hubStep.events.filter((e) => !ids.has(e.id));
              if (fresh.length > 0) w.事件录 = [...prevEvents, ...fresh].slice(-EVENT_CAP);
            }
          }
        }
        return { ...(prev || {}), 世界: w };
      },
    },
    logs: [], // 离线推演静默落账，不刷屏（可读性出口归 WO-25F 投影）
  };
}

// 追赶窗口上限：防病态跳时（如读档跨月） churn 过久，超过则只追最近窗口
export const CATCHUP_CAP_BUCKETS = 240; // 240 时辰桶 = 20 天

// 主入口：按节拍推进。跳时（客栈住宿一跳 23 格等）逐桶追赶——中间的编队步进、
// 冲突与跨日结算一拍不吞。首跑无标记时只结当前拍（firstRun 不补罚原则）。
// 返回 applyResult 兼容 result 或 null。
export function stepLivingWorld(state, registry) {
  const time = Math.floor(state?.time || 0);
  const hourBucket = Math.floor(time / 2);
  const world = worldOf(state);
  const hasMark = Number.isFinite(world[HOUR_MARK]);
  const lastHour = hasMark ? world[HOUR_MARK] : hourBucket - 1;
  if (lastHour >= hourBucket) return null;
  const from = Math.max(lastHour + 1, hourBucket - CATCHUP_CAP_BUCKETS + 1);
  let work = state;
  let stepped = false;
  for (let h = from; h <= hourBucket; h += 1) {
    // 每桶用桶内第二拍结算，但绝不越过真实当前时刻——偶数时刻落地时最后一拍不预支未来
    const pseudo = { ...work, time: Math.min(h * 2 + 1, time) };
    const single = stepSingleBeat(pseudo, registry);
    if (single) {
      work = { ...pseudo, varTree: single.changes.varTree(pseudo.varTree) };
      stepped = true;
    }
  }
  if (!stepped) return null;
  const finalWorld = work.varTree?.世界 || {};
  return {
    changes: {
      // 只覆盖本模块写过的 世界 子键——同拍其他世界规则写入的键不遭殃
      varTree: (prev) => ({
        ...(prev || {}),
        世界: { ...(prev?.世界 || {}), ...finalWorld },
      }),
    },
    logs: [], // 离线推演静默落账，不刷屏（可读性出口归 WO-25F 投影）
  };
}

// 世界规则壳：deps 按时辰桶+日桶。幂等由节拍标记兜底——不靠 firstRun skip
//（读档当日未结也应补上，脉冲不是惩罚性结算）。
export const livingWorldPulseRule = {
  id: "livingWorld.pulse",
  deps: (state) => [Math.floor((state.time || 0) / 2), Math.floor((state.time || 0) / 24)],
  run(state, ctx = {}) {
    const registry = ctx.livingWorldRegistry;
    if (!registry) return null;
    return stepLivingWorld(state, registry);
  },
};
