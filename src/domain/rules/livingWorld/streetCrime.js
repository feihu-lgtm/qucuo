// BATTLE-1 修正版 · 市井恶行：
// 1. 行凶者严格限定在「坏人池」（isVillainCandidate）：只挑泼皮/恶霸/匪徒/敌对者/贪婪好色投机之徒，
//    绝不把正派侠客、书生、良善居民（如云无月、老孙等）拉去当泼皮；在场无坏人则不起事。
// 2. 一切描写不预制、全部走 AI：CRIME_TYPES 只保留事实种子（seedCue），由 buildCrimeNarrationPrompt
//    交说书人按在场人物真实人设与「色儿美」笔法现写一段，经 backfill 原位落笔。
// 3. 三路抉择（A 见义勇为 / B 袖手旁观 / C 助纣为虐·二打一）：选完开打（或旁观）即刻收场，
//    无论结果如何，行凶者与受害者必然结仇（grudges 落账）；助纣为虐则玩家与受害者亦结仇。
// 4. 未成年人保护红线：未成年人不行凶、不卷入调戏欺辱、不可对其助纣为虐，旁观/失利时必自脱身。
import { seededRand } from "../../../utils/seededRandom.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { calendarOf } from "../time/calendar.js";
import { tagBackfill } from "../log/backfill.js";

export const CRIME_SCENE_SLOT = "scene";
export const CRIME_OUTCOME_SLOT = "outcome";

export const CRIME_CHOICES = Object.freeze({
  INTERVENE: "intervene", // A 见义勇为（单挑/生死相搏行凶者）
  IGNORE: "ignore",       // B 袖手旁观（即刻收场）
  ABET: "abet",           // C 助纣为虐（与行凶者二打一围攻受害者）
});

// 只载结构化事实种子，绝不预制成品叙事正文——场景与收尾全部交 AI 说书人现写。
export const CRIME_TYPES = Object.freeze([
  { id: "ruffian", label: "泼皮滋事", w: 3, seedCue: "借酒撒泼、掀摊勒索孝敬钱" },
  { id: "robbery", label: "拦路抢劫", w: 2, seedCue: "亮刃拦路、强夺钱袋财物" },
  { id: "oppress", label: "欺压良民", w: 2, seedCue: "仗势讹诈、逼按假欠条手印" },
  { id: "harass", label: "调戏欺辱", w: 1, victimFemale: true, seedCue: "轻薄纠缠、拉扯衣袖欲拖往暗处" },
  { id: "pickpocket", label: "扒窃", w: 2, seedCue: "趁乱下手顺走钱囊被当场发觉" },
  { id: "coerce", label: "强买强卖", w: 1, seedCue: "拍案砸碗、强逼贱价交货" },
]);

const CRIME_BY_ID = Object.fromEntries(CRIME_TYPES.map((c) => [c.id, c]));
export const CRIME_COOLDOWN_HOURS = 6;
export const CRIME_WINDOW_HOURS = 2;
const BASE_CHANCE = 0.07;

const MINOR_RE = /童|娃|孩|丫头|稚|少年|少女|小姑娘|小牧|学徒/;
const VILLAIN_RE = /泼皮|无赖|地痞|恶霸|恶少|山贼|强盗|马贼|悍匪|恶匪|贼|匪|打手|赌徒|赌棍|醉汉|酒蒙子|二流子|混混|讹|淫贼|采花|恶棍|亡命/;
const RIGHTEOUS_RE = /大侠|侠客|侠女|师太|道长|道姑|法师|活佛|高僧|喇嘛|圣女|神医|郎中|捕快|捕头|县令|掌门|长老|宗师|书生|夫子|教头|护卫|镖头|将军|公主|郡主/;
// 坏人池只认贪婪、好色、投机三类性情；良善/书生/侠义/骄傲/豪爽/古怪等一律不入坏人池，亦不给默认兜底权重。
const VILLAIN_ARCHETYPE_W = Object.freeze({ greedy: 3, lustful: 3, opportunist: 2 });

const textOf = (npc) => [npc?.name, npc?.title, npc?.brief, npc?.role].filter(Boolean).join(" ");
const isMinor = (npc) => npc?.minor === true || MINOR_RE.test(textOf(npc));
const eligible = (npc) => Boolean(npc?.name && !npc.companion && !npc.party && !npc.servantOf);

export function villainWeight(npc) {
  if (!eligible(npc) || isMinor(npc)) return 0;
  const text = textOf(npc);
  if (VILLAIN_RE.test(text)) return 6;
  if (npc.villain === true || (npc.hostile === true && !npc.spar)) return 5;
  if (RIGHTEOUS_RE.test(text)) return 0;
  return VILLAIN_ARCHETYPE_W[npc?.archetype] || 0;
}

export function isVillainCandidate(npc) {
  return villainWeight(npc) > 0;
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

// 记录两人结仇（去重保序，最多保留最近 60 对）。
function appendGrudges(list, pairs, meta) {
  const next = Array.isArray(list) ? [...list] : [];
  for (const [a, b] of pairs) {
    if (!a || !b || a === b) continue;
    const exists = next.some((g) => (g.a === a && g.b === b) || (g.a === b && g.b === a));
    if (!exists) next.push({ a, b, ...meta });
  }
  return next.slice(-60);
}

// 当前房间正在发生的恶行（给前端行动卡与菜单读取）。
export function activeCrimeInRoom(state) {
  const active = ledgerOf(state).active;
  if (!active || active.district !== state?.room?.name) return null;
  if (active.inner && state?.innerRoomName && active.inner !== state.innerRoomName) return null;
  return active;
}

// 眼前正在发生、行凶者是 npcName 的恶行（玩家不在案发地则不算）。
export function activeCrimeOf(state, npcName) {
  const active = activeCrimeInRoom(state);
  return active && active.perp === npcName ? active : null;
}

// 起一桩恶行（不触发或无坏人候选返回 null）。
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
  if (present.length < 2) return null;
  // 先确认坏人池非空，绝不抓良民/正派充数
  const villains = present.filter(isVillainCandidate);
  if (!villains.length) return null;
  const type = pickWeighted(CRIME_TYPES, (c) => c.w, rng);
  const perp = pickWeighted(villains, (n) => (type.victimFemale && n.gender === "女" ? 0 : villainWeight(n)), rng);
  if (!perp) return null;
  const victims = present.filter((n) => n.name !== perp.name && (!type.victimFemale || (n.gender === "女" && !isMinor(n))));
  const victim = victims.length ? victims[Math.floor(rng() * victims.length)] : null;
  if (!victim) return null;
  const id = `crime_${district}_${time}`;
  const fillKey = `backfill_${id}`;
  const active = {
    id, fillKey, type: type.id, label: type.label, seedCue: type.seedCue,
    perp: perp.name, victim: victim.name, district, inner,
    since: time, until: time + CRIME_WINDOW_HOURS,
    ...(isMinor(victim) ? { minorVictim: true } : {}),
  };
  const place = [district, inner].filter(Boolean).join("·");
  const abetHint = active.minorVictim ? "" : ` / C 助纣为虐（与${perp.name}二打一）`;
  return {
    active,
    changes: { varTree: withLedger((l) => ({ ...l, active, last: { ...(l.last || {}), [district]: time } })) },
    logs: [
      ...tagBackfill([
        { t: "err", text: `  ⚠ 【${type.label}】${place}忽生变故，${perp.name}正朝${victim.name}发难。`, fillSlot: CRIME_SCENE_SLOT },
      ], fillKey),
      { t: "sys", text: `  （抉择：A 见义勇为打${perp.name} / B 袖手旁观${abetHint}）` },
    ],
  };
}

// 将玩家点击的 A / B / C 选项翻译为确定性执行计划（由上层 hooks 拉起单挑、二打一团战或即刻收场）。
export function crimeChoicePlan(state, active, choice) {
  if (!active) return { blocked: true, reason: "眼前并无市井恶行。" };
  if (choice === CRIME_CHOICES.INTERVENE) {
    return {
      mode: "duel",
      lethal: true,
      choice: CRIME_CHOICES.INTERVENE,
      crimeId: active.id,
      targetName: active.perp,
      allyName: null,
    };
  }
  if (choice === CRIME_CHOICES.IGNORE) {
    return {
      mode: "settle",
      choice: CRIME_CHOICES.IGNORE,
      crimeId: active.id,
    };
  }
  if (choice === CRIME_CHOICES.ABET) {
    if (active.minorVictim) {
      return { blocked: true, reason: "对方年幼，不可助纣为虐。" };
    }
    return {
      mode: "teamDuel",
      lethal: true,
      choice: CRIME_CHOICES.ABET,
      crimeId: active.id,
      targetName: active.victim,
      allyName: active.perp,
      enemies: [active.victim],
      allies: [active.perp],
    };
  }
  return { blocked: true, reason: "未知的恶行抉择。" };
}

// 恶行收场：无论选 A / B / C 或超时，均立刻清掉 active，并在两人之间记下结仇。
export function closeCrime(state, active, { choice = CRIME_CHOICES.INTERVENE, outcome = "ignored" } = {}) {
  const type = CRIME_BY_ID[active?.type];
  if (!type) return { changes: { varTree: withLedger((l) => ({ ...l, active: null })) }, logs: [] };
  const time = Number(state?.time) || 0;
  const day = calendarOf(time).day;
  const fillKey = `backfill_${active.id}_end`;
  const grudgeMeta = { since: time, day, district: active.district, type: active.type, label: type.label };

  // B：袖手旁观 或 超时自动收场
  if (choice === CRIME_CHOICES.IGNORE || outcome === "ignored") {
    const factText = active.minorVictim
      ? `${active.victim}趁乱脱身，与${active.perp}就此结仇。`
      : `${active.perp}得手离去，${active.victim}吃了个哑巴亏，二人就此结仇。`;
    return {
      fillKey,
      changes: {
        varTree: (prev) => {
          const next = withLedger((l) => ({
            ...l,
            active: null,
            grudges: appendGrudges(l.grudges, [[active.perp, active.victim]], grudgeMeta),
          }))(prev);
          const events = [...(next.世界?.事件录 || []), {
            id: active.id, day, turn: time, kind: "市井恶行",
            text: `${active.district}：${active.perp}与${active.victim}因「${type.label}」结仇。`,
            district: active.district, knownDistricts: [active.district],
          }].slice(-40);
          return { ...next, 世界: { ...next.世界, 事件录: events } };
        },
      },
      logs: tagBackfill([
        { t: "sys", text: `  ${factText}`, fillSlot: CRIME_OUTCOME_SLOT },
      ], fillKey),
    };
  }

  // C：助纣为虐（二打一围攻受害者）
  if (choice === CRIME_CHOICES.ABET) {
    const won = outcome === "win";
    const affVictimDelta = won ? -30 : -20;
    const affPerpDelta = won ? 6 : 2;
    const karmaDelta = won ? -8 : -5;
    const factText = won
      ? `你与${active.perp}联手压倒${active.victim}，${active.victim}含恨记仇（好感 ${affVictimDelta}），${active.perp}拍手称快（好感 +${affPerpDelta}），善缘 ${karmaDelta}。`
      : `你与${active.perp}围攻${active.victim}未成反遭击退，${active.victim}与你们双双结仇（好感 ${affVictimDelta}），善缘 ${karmaDelta}。`;
    return {
      fillKey,
      changes: {
        varTree: (prev) => {
          const next = withLedger((l) => ({
            ...l,
            active: null,
            grudges: appendGrudges(l.grudges, [[active.perp, active.victim], ["你", active.victim]], grudgeMeta),
          }))(prev);
          const 角色 = { ...(next.角色 || {}) };
          const vRec = 角色[active.victim] || {};
          const pRec = 角色[active.perp] || {};
          角色[active.victim] = { ...vRec, 好感度: Math.max(-100, (Number(vRec.好感度) || 0) + affVictimDelta) };
          角色[active.perp] = { ...pRec, 好感度: Math.min(100, (Number(pRec.好感度) || 0) + affPerpDelta) };
          const events = [...(next.世界?.事件录 || []), {
            id: active.id, day, turn: time, kind: "市井恶行",
            text: `${active.district}：你助${active.perp}围攻${active.victim}，${active.perp}与${active.victim}结下死仇。`,
            district: active.district, knownDistricts: [active.district],
          }].slice(-40);
          return { ...next, 角色, 世界: { ...next.世界, 事件录: events } };
        },
        dao: { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + karmaDelta },
      },
      logs: [
        ...tagBackfill([{ t: "err", text: `  ${factText}`, fillSlot: CRIME_OUTCOME_SLOT }], fillKey),
        { t: "sys", text: `  【结仇】${active.perp}与${active.victim}结仇；${active.victim}亦将你记入仇簿。` },
      ],
    };
  }

  // A：见义勇为（打行凶者）
  if (outcome === "win") {
    return {
      fillKey,
      changes: {
        varTree: (prev) => {
          const next = withLedger((l) => ({
            ...l,
            active: null,
            grudges: appendGrudges(l.grudges, [[active.perp, active.victim]], grudgeMeta),
          }))(prev);
          const 角色 = { ...(next.角色 || {}) };
          const rec = 角色[active.victim] || {};
          角色[active.victim] = { ...rec, 好感度: Math.min(100, (Number(rec.好感度) || 0) + 8) };
          const events = [...(next.世界?.事件录 || []), {
            id: active.id, day, turn: time, kind: "市井恶行",
            text: `${active.district}：你出手制止${active.perp}，救下${active.victim}，${active.perp}与${active.victim}就此结仇。`,
            district: active.district, knownDistricts: [active.district],
          }].slice(-40);
          return { ...next, 角色, 世界: { ...next.世界, 事件录: events } };
        },
        dao: { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 5 },
      },
      logs: [
        ...tagBackfill([{ t: "affection", text: `  💗 ${active.victim}被你救下，连声道谢（好感 +8）；${active.perp}与${active.victim}就此结仇。`, fillSlot: CRIME_OUTCOME_SLOT }], fillKey),
        { t: "sys", text: "  见义勇为，善缘 +5" },
      ],
    };
  }

  // A 见义勇为但落败
  const loseText = active.minorVictim
    ? `${active.victim}趁你拖住${active.perp}的当口自己脱了身，二人就此结仇。`
    : `${active.perp}甩开你扬长而去，${active.victim}没能逃过这一劫，二人就此结仇。`;
  return {
    fillKey,
    changes: {
      varTree: (prev) => {
        const next = withLedger((l) => ({
          ...l,
          active: null,
          grudges: appendGrudges(l.grudges, [[active.perp, active.victim]], grudgeMeta),
        }))(prev);
        const events = [...(next.世界?.事件录 || []), {
          id: active.id, day, turn: time, kind: "市井恶行",
          text: `${active.district}：${loseText}`,
          district: active.district, knownDistricts: [active.district],
        }].slice(-40);
        return { ...next, 世界: { ...next.世界, 事件录: events } };
      },
    },
    logs: tagBackfill([{ t: "sys", text: `  ${loseText}`, fillSlot: CRIME_OUTCOME_SLOT }], fillKey),
  };
}

// ── AI 现场描写提示词（一切不预制，遵循「色儿美」与人设贴合） ──
const npcLine = (label, npc, fallbackName) => {
  if (!npc) return `${label}：${fallbackName}`;
  const bits = [npc.name || fallbackName, npc.gender ? `（${npc.gender}）` : "", npc.title || "", npc.faction ? `·${npc.faction}` : "", npc.brief ? `，${npc.brief}` : ""].filter(Boolean);
  return `${label}：${bits.join("")}`;
};

export function buildCrimeNarrationPrompt(active, { perpNpc = null, victimNpc = null, place = "", nsfwOn = false } = {}) {
  const type = CRIME_BY_ID[active?.type] || { label: active?.label || "市井冲突", seedCue: active?.seedCue || "" };
  const where = place || [active?.district, active?.inner].filter(Boolean).join("·") || "街头";
  const sensualRule = type.victimFemale && nsfwOn
    ? "笔法遵循「色儿美」：着重勾勒衣袂扯动、喘息惊惶与剑拔弩张的艳丽险境，张力拉满但绝不写施暴得逞。"
    : "笔法遵循「色儿美」：注重市井烟火气、动作细节、眼神神态与一句贴合人物身份的短台词，画面鲜活有张力。";
  const sys = [
    "你是曲措乡的说书人。此刻眼前突发一桩市井恶行，请你现场写一段 80 到 140 字的白话古文描写。",
    sensualRule,
    "铁律：严格贴合给定人物的身份、性别与性格，不凭空捏造不在场的人，不替玩家做决定，写到冲突最紧绷、等玩家抉择的那一刻收住。",
    "格式：只输出一段完整正文，不用标题、不用冒号破折号、不加括号提示。",
  ].join("\n");
  const user = [
    `地点：${where}`,
    `事由：【${type.label}】${type.seedCue}`,
    npcLine("行凶者", perpNpc, active?.perp),
    npcLine("受害者", victimNpc, active?.victim),
    active?.minorVictim ? "注意：受害者年幼，只写虚惊险象，绝不写任何残酷或越界细节。" : "",
  ].filter(Boolean).join("\n");
  return { sys, user };
}

export function buildCrimeOutcomePrompt(active, { choice = CRIME_CHOICES.IGNORE, outcome = "ignored", place = "", perpNpc = null, victimNpc = null } = {}) {
  const type = CRIME_BY_ID[active?.type] || { label: active?.label || "市井冲突" };
  const where = place || [active?.district, active?.inner].filter(Boolean).join("·") || "街头";
  const verdict = choice === CRIME_CHOICES.IGNORE
    ? (active?.minorVictim ? `你袖手旁观，${active.victim}趁乱自己脱身，与${active.perp}就此结仇。` : `你袖手旁观，${active.perp}得手离去，${active.victim}含恨结仇。`)
    : choice === CRIME_CHOICES.ABET
      ? (outcome === "win" ? `你助纣为虐，与${active.perp}二打一压倒了${active.victim}，${active.victim}记下死仇。` : `你与${active.perp}二打一反被${active.victim}逼退，双方彻底结仇。`)
      : (outcome === "win" ? `你见义勇为打赢了${active.perp}，救下${active.victim}，二人就此结仇。` : `你见义勇为却落了下风，${active.perp}扬长而去，二人就此结仇。`);
  const sys = [
    "你是曲措乡的说书人。这桩市井恶行已经尘埃落定，请写一段 60 到 100 字的白话古文收尾。",
    "铁律：照给定结果写清场面如何散去、行凶者与受害者如何结下梁子，不改判胜负，不用冒号破折号，只输出一段正文。",
  ].join("\n");
  const user = [
    `地点：${where}`,
    `事由：【${type.label}】`,
    npcLine("行凶者", perpNpc, active?.perp),
    npcLine("受害者", victimNpc, active?.victim),
    `结果：${verdict}`,
  ].join("\n");
  return { sys, user };
}

export const streetCrimeRule = {
  id: "livingWorld.street-crime",
  deps: (state) => [state.time, state.room?.name, state.innerRoomName],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const active = ledgerOf(state).active;
    if (active) return (Number(state.time) || 0) >= active.until ? closeCrime(state, active, { choice: CRIME_CHOICES.IGNORE, outcome: "ignored" }) : null;
    return maybeStartCrime(state);
  },
};
