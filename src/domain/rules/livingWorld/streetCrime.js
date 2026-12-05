// BATTLE-2 市井恶行：玩家所在的地方随机冒出一桩恶行——泼皮滋事、拦路抢劫、欺压良民、
// 调戏欺辱、扒窃、强买强卖。行凶者只从「坏人」里出：眼前身份上就是泼皮、恶霸、山贼之流的人，
// 没有就从坏人池现生成一个过路的恶徒（姓名按种子拼，人设由说书人当场写活）；受害者从在场良民里挑。
// 现场一律交说书人写（不预制成句），写到玩家要拿主意那一刻为止；前端给三条路：
//   见义勇为（与行凶者生死相搏）、袖手旁观（两人自己打一场）、助纣为虐（与行凶者二打一）。
// 选了什么都打一架、都有结果，这桩事随即了结，行凶者与受害者从此结仇。
// 纯函数世界规则：随机走 (time, 地点) 种子，可复现；账本 varTree.世界.市井恶行。
// 未成年人：可以受害，但一定有惊无险；不当行凶者，不卷入调戏欺辱，也不给「助纣为虐」。
// 调戏欺辱只受害于成年女子，张力写在险境与挣扎上，不写施暴得逞，也不给「助纣为虐」。
import { seededRand } from "../../../utils/seededRandom.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { calendarOf } from "../time/calendar.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";

// gist 只是给说书人的「这是什么事」，现场怎么写由说书人当场写，不预制成句。
export const CRIME_TYPES = Object.freeze([
  { id: "ruffian", label: "泼皮滋事", w: 3, gist: "借酒撒泼、掀翻摊子、揪人勒索孝敬钱", kinds: ["泼皮", "醉汉"] },
  { id: "robbery", label: "拦路抢劫", w: 2, gist: "拦住去路、亮出刀子、逼人交出钱袋", kinds: ["劫道的", "马贼"] },
  { id: "oppress", label: "欺压良民", w: 2, gist: "仗势打人、逼人按手印认下一笔假账", kinds: ["恶霸", "恶奴"] },
  { id: "harass", label: "调戏欺辱", w: 1, gist: "对成年女子动手动脚、往暗处拖拽", kinds: ["恶少", "登徒子"], victimFemale: true, noAbet: true },
  { id: "pickpocket", label: "扒窃", w: 2, gist: "摸走钱囊、往人堆里钻", kinds: ["扒手"] },
  { id: "coerce", label: "强买强卖", w: 1, gist: "砸案逼人贱卖货物", kinds: ["地头蛇"] },
]);

const CRIME_BY_ID = Object.fromEntries(CRIME_TYPES.map((c) => [c.id, c]));
export const CRIME_COOLDOWN_HOURS = 6;
export const CRIME_WINDOW_HOURS = 2;
const BASE_CHANCE = 0.07;

const MINOR_RE = /童|娃|孩|丫头|稚|少年|少女|小姑娘|小牧|学徒/;
const VILLAIN_RE = /泼皮|无赖|地痞|恶霸|恶少|恶奴|贼|匪|打手|赌棍|醉汉|二流子|混混|扒手|地头蛇|登徒子|劫道/;

const textOf = (npc) => [npc?.name, npc?.title, npc?.brief, npc?.faction].filter(Boolean).join(" ");
const isMinor = (npc) => npc?.minor === true || MINOR_RE.test(textOf(npc));
const eligible = (npc) => npc?.name && !npc.companion && !npc.party && !npc.servantOf;
// 坏人池：身份上就是坏人（泼皮、恶霸、山贼……）、敌对或悬赏在身的；良民、侠客、贵人一概不算。
export const isVillain = (npc) => eligible(npc) && !isMinor(npc) && (VILLAIN_RE.test(textOf(npc)) || npc.hostile === true || !!npc.tag || npc.crimeTransient === true);

// 眼前没有坏人时，从坏人池现生成一个过路的恶徒：姓名按种子拼，身份随恶行类型，人设留给说书人写活。
const SURNAMES = ["刘", "王", "赵", "钱", "孙", "马", "牛", "胡", "黄", "曹", "吕", "葛"];
const NICKS = ["癞子", "三狗", "麻子", "铁拐", "黑皮", "瘸腿", "大嘴", "秃头", "二愣", "豁牙", "疤脸", "歪嘴"];
function spawnVillain(type, district, inner, time, rng) {
  const kind = type.kinds[Math.floor(rng() * type.kinds.length)];
  const name = `${SURNAMES[Math.floor(rng() * SURNAMES.length)]}${NICKS[Math.floor(rng() * NICKS.length)]}`;
  return ensureNpcCombatData({
    id: `crime_villain_${district}_${time}`, name, gender: "男", archetype: "greedy",
    title: `${district}的${kind}`, brief: `${kind}，专干${type.gist}的勾当`,
    levelCap: 1 + Math.floor(rng() * 2), hostile: true, crimeTransient: true,
    ...(inner ? { pursuitInnerRoom: inner } : {}),
  });
}
const isNight = (time) => { const h = (Number(time) || 0) % 24; return h >= 19 || h <= 4; };

function pickWeighted(list, weightOf, rng) {
  const pool = list.map((item) => ({ item, w: Math.max(0, weightOf(item)) })).filter((x) => x.w > 0);
  const total = pool.reduce((s, x) => s + x.w, 0);
  if (!total) return null;
  let r = rng() * total;
  for (const x of pool) { r -= x.w; if (r <= 0) return x.item; }
  return pool[pool.length - 1].item;
}

const ledgerOf = (state) => state?.varTree?.世界?.市井恶行 || {};
const withLedger = (fn) => (prev) => {
  const world = prev?.世界 || {};
  return { ...(prev || {}), 世界: { ...world, 市井恶行: fn(world.市井恶行 || {}) } };
};

// 眼前正在发生、行凶者是 npcName 的恶行（玩家不在案发地则不算）。
export function activeCrimeOf(state, npcName) {
  const active = ledgerOf(state).active;
  if (!active || active.perp !== npcName) return null;
  return active.district === state?.room?.name ? active : null;
}

// 玩家眼前（同一据点、同一内层房）正在发生的那一桩。
export function activeCrimeHere(state) {
  const active = ledgerOf(state).active;
  if (!active || active.district !== state?.room?.name) return null;
  return (active.inner || null) === (state?.innerRoomName ?? null) ? active : null;
}

// 三条路：未成年受害、调戏欺辱不给「助纣为虐」。
export function crimeChoices(active) {
  const type = CRIME_BY_ID[active?.type];
  if (!type) return [];
  return [
    { key: "help", label: `见义勇为：对${active.perp}出手`, note: "生死相搏，可以下杀手" },
    { key: "watch", label: "袖手旁观", note: `${active.perp}和${active.victim}自己打一场` },
    ...(type.noAbet || active.minorVictim ? [] : [{ key: "abet", label: `助纣为虐：帮${active.perp}打${active.victim}`, note: "二打一" }]),
  ];
}

// 现场交说书人写：只给事由、人物与分寸，不给成句。写到玩家拿主意那一刻为止。
function sceneSettle(type, perp, victim, active) {
  const bounds = type.victimFemale
    ? "受害的是成年女子：张力写在险境与挣扎上，写到动手动脚、拖拽、她拼命呼救为止，不写任何露骨的性内容，也不写施暴得逞。"
    : active.minorVictim ? `${victim.name}还是个孩子：写出惊险，但不写血腥伤害。` : "";
  return `【市井恶行·${type.label}】此刻在你眼前发生：${perp.name}（${perp.title || perp.brief || "恶徒"}）正对${victim.name}（${victim.title || victim.brief || "过路人"}）${type.gist}。请用说书人口吻写一段现场（一百五十字以内），张力要足：写清${perp.name}在做什么、说了什么狠话，${victim.name}的处境与反应，四周人的样子。${bounds}写到你要拿主意的那一刻就停，不写结局，不替你做决定，不用冒号破折号。`;
}

// 起一桩恶行（不触发返回 null）。
export function maybeStartCrime(state) {
  const district = state?.room?.name;
  if (!district) return null;
  const time = Number(state.time) || 0;
  const ledger = ledgerOf(state);
  if (ledger.active || time - (ledger.last?.[district] ?? -Infinity) < CRIME_COOLDOWN_HOURS) return null;
  const inner = state.innerRoomName ?? null;
  const rng = seededRand(time, `crime:${district}:${inner || ""}`);
  if (rng() >= BASE_CHANCE * (isNight(time) ? 1.6 : 1)) return null;
  const present = (state.room?.npcs || []).filter((n) => eligible(n) && isNpcVisibleInInnerRoom(district, inner, n));
  const type = pickWeighted(CRIME_TYPES, (c) => c.w, rng);
  const villains = present.filter(isVillain);
  const victims = present.filter((n) => !isVillain(n) && (!type.victimFemale || (n.gender === "女" && !isMinor(n))));
  if (!victims.length) return null;
  const spawned = villains.length ? null : spawnVillain(type, district, inner, time, rng);
  const perp = spawned || villains[Math.floor(rng() * villains.length)];
  const victim = victims[Math.floor(rng() * victims.length)];
  const active = {
    id: `crime_${district}_${time}`, type: type.id, perp: perp.name, victim: victim.name, district, inner,
    since: time, until: time + CRIME_WINDOW_HOURS, ...(isMinor(victim) ? { minorVictim: true } : {}),
    ...(spawned ? { perpTransient: true } : {}),
  };
  return {
    changes: {
      varTree: withLedger((l) => ({ ...l, active, last: { ...(l.last || {}), [district]: time } })),
      ...(spawned ? { room: { ...state.room, npcs: [...(state.room.npcs || []), spawned] } } : {}),
    },
    logs: [{ t: "err", text: `  ⚠ 市井恶行·${type.label}：${perp.name}　${victim.name}` }],
    settle: sceneSettle(type, perp, victim, active),
    settleOptions: { silentCmd: true },
  };
}

// 袖手旁观：两人自己打一场，按品阶与种子定胜负；未成年人和调戏欺辱的受害者一定脱身。
export function resolveWatch(state, active) {
  const type = CRIME_BY_ID[active?.type];
  const npcs = state?.room?.npcs || [];
  const power = (name) => { const n = npcs.find((x) => x.name === name) || {}; return (n.levelCap ?? 1) * 10 + (n.baseAtk ?? 18) / 2; };
  if (active.minorVictim || type?.victimFemale) return "victimEscapes";
  const rng = seededRand(Number(active.since) || 0, `crime-watch:${active.id}`);
  const pv = power(active.perp), pq = power(active.victim);
  return rng() * (pv + pq) < pv ? "perpWins" : "victimWins";
}

const uniqPush = (list, name) => [...new Set([...(Array.isArray(list) ? list : []), name])].slice(-8);

// 恶行收场（三条路都走这里）：清账、行凶者与受害者结仇、事件录记一笔、按结局给人情；
// 袖手旁观的那场架交说书人写；你亲自动手的，战报已经写过，不再补写。
// outcome：win / lose（见义勇为）、abetWin / abetLose（助纣为虐）、watch（袖手旁观，含到期没选）。
export function closeCrime(state, active, { outcome = "watch" } = {}) {
  const type = CRIME_BY_ID[active?.type];
  if (!type) return { changes: { varTree: withLedger((l) => ({ ...l, active: null })) } };
  const time = Number(state?.time) || 0;
  const watch = outcome === "watch" || outcome === "ignored" ? resolveWatch(state, active) : null;
  const who = { win: "你出手见义勇为，打赢了", lose: "你出手见义勇为，没打过", abetWin: `你帮${active.perp}一起打${active.victim}，打赢了`, abetLose: `你帮${active.perp}一起打${active.victim}，没打过`,
    victimEscapes: "你袖手旁观，受害者自己挣脱逃了", perpWins: "你袖手旁观，行凶者得逞", victimWins: "你袖手旁观，受害者拼命反抗占了上风" }[watch || outcome];
  const record = `${active.district}：${active.perp}${type.gist.split("、")[0]}，欺到${active.victim}头上；${who}。两人从此结仇。`;
  const day = calendarOf(time).day;
  const affection = { win: [[active.victim, 8]], abetWin: [[active.perp, 6], [active.victim, -20]], abetLose: [[active.perp, 2], [active.victim, -20]] }[outcome] || [];
  const logs = [{ t: "sys", text: `  ✦ ${active.perp}与${active.victim}从此结仇。` }];
  for (const [name, d] of affection) logs.push({ t: "affection", text: `  💗 ${name} 好感 ${d > 0 ? "+" : ""}${d}` });
  if (outcome === "win") logs.push({ t: "sys", text: "  见义勇为，善缘 +5" });
  if (outcome === "abetWin" || outcome === "abetLose") logs.push({ t: "sys", text: `  ${active.victim}记恨上了你。` });
  const removePerp = active.perpTransient && outcome !== "win";
  return {
    changes: {
      varTree: (prev) => {
        const next = withLedger((l) => ({ ...l, active: null }))(prev);
        const 角色 = { ...(next.角色 || {}) };
        const perpRec = 角色[active.perp] || {}, victimRec = 角色[active.victim] || {};
        角色[active.perp] = { ...perpRec, 仇人: uniqPush(perpRec.仇人, active.victim) };
        角色[active.victim] = { ...victimRec, 仇人: uniqPush(victimRec.仇人, active.perp) };
        for (const [name, d] of affection) {
          const rec = 角色[name] || {};
          角色[name] = { ...rec, 好感度: Math.max(0, Math.min(100, (Number(rec.好感度) || 0) + d)) };
        }
        if (outcome === "abetWin" || outcome === "abetLose") {
          角色[active.victim] = { ...角色[active.victim], 生气状态: { active: true, escalated: true, reason: `你帮${active.perp}欺负了他`, since: time } };
        }
        const events = [...(next.世界?.事件录 || []), {
          id: active.id, day, turn: time, kind: "市井恶行", text: record, district: active.district, knownDistricts: [active.district],
        }].slice(-40);
        return { ...next, 角色, 世界: { ...next.世界, 事件录: events } };
      },
      ...(outcome === "win" ? { dao: { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 5 } } : {}),
      ...(removePerp && state?.room?.npcs ? { room: { ...state.room, npcs: state.room.npcs.filter((n) => n.name !== active.perp) } } : {}),
    },
    logs,
    ...(watch ? {
      settle: `【市井恶行·收场】你袖手旁观。${active.perp}与${active.victim}自己打了一场，结果已定：${{ victimEscapes: `${active.victim}拼命挣脱，逃开了，${active.perp}没能得逞`, perpWins: `${active.perp}占了上风，${active.victim}吃了亏`, victimWins: `${active.victim}拼死反抗，${active.perp}吃了亏，骂骂咧咧地走了` }[watch]}。请用说书人口吻写这场架（一百二十字以内），打得要有画面，结局照上面写，不改；${type.victimFemale ? "不写任何露骨的性内容；" : ""}${active.minorVictim ? "孩子有惊无险，不写血腥伤害；" : ""}写清两人从此结下了仇。不用冒号破折号。`,
      settleOptions: { silentCmd: true },
    } : {}),
  };
}

export const streetCrimeRule = {
  id: "livingWorld.street-crime",
  deps: (state) => [state.time, state.room?.name, state.innerRoomName],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const active = ledgerOf(state).active;
    if (active) return (Number(state.time) || 0) >= active.until ? closeCrime(state, active, { outcome: "watch" }) : null;
    return maybeStartCrime(state);
  },
};
