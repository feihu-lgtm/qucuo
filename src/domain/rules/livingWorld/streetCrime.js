import { isInDungeonSession } from "../npc/dungeonOccupancy.js";
// BATTLE-2 市井恶行：玩家所在的地方冒出一桩恶行——泼皮滋事、拦路抢劫、欺压良民、调戏欺辱、扒窃、强买强卖。
// 行凶者只从坏人池出（身份带泼皮恶霸贼匪之类字样、显式 villain/敌对、悬赏在身、暗流中人）；
// 眼前没有坏人时，按 (time, 地点) 种子从当地活跃的十二路川康暗流里现生成一名过路恶徒注入房间。
// 现场正文不预制，只落一行系统标头并挂回填槽，由说书人现写；玩家在输入框上方四路抉择：
// 见义勇为（1v1 生死相搏）、交涉（晓之以理按成算掷一次，或破财消灾替受害者掏钱）、
// 袖手旁观（双方自己当场打一场，确定性结算）、助纣为虐（2v1 围攻受害者）。
// 交涉成了不动刀、双方不结仇；说和不成对方当场翻脸，转成见义勇为的生死相搏。其余三路都打一架，
// 打完这件事即刻收场；行凶者与受害者从此结仇，过路恶徒没被打死就离开房间。
// 未成年人：可以受害，但一定有惊无险，不行凶，不卷入调戏欺辱，助纣为虐对其禁用。
import { seededRand } from "../../../utils/seededRandom.js";
import { add, updateField } from "../state/applyWrite.js";
import { getInnerRoom, isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { calendarOf } from "../time/calendar.js";
import { formatRepChanges, grantFactionRep } from "../economy/factionRep.js";
import { OUTLAW_BY_ID, OUTLAW_LABELS, namePoolOf, outlawGroupsAt } from "../../data/livingWorld/outlawGroups.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";
import { outlawLooksOf } from "../../data/livingWorld/outlawLooks.js";
import { outlawUnrestRate } from "../../data/factions/factionWeb.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { getCurrentStage } from "../quests/questEngine.js";
import { afterAffection, temperamentById, temperamentOf } from "./temperament.js";

// seedCue 是喂给说书人的结构化事实，不是成品正文。
export const CRIME_TYPES = Object.freeze([
  { id: "ruffian", label: "泼皮滋事", w: 3, seedCue: (p, v) => `${p}踹翻${v}的摊子，揪住衣领逼要孝敬钱` },
  { id: "robbery", label: "拦路抢劫", w: 2, seedCue: (p, v) => `${p}持刀拦住${v}，逼交钱袋` },
  { id: "oppress", label: "欺压良民", w: 2, seedCue: (p, v) => `${p}殴打${v}，逼其在假欠条上按手印` },
  { id: "harass", label: "调戏欺辱", w: 1, victimFemale: true, seedCue: (p, v) => `${p}扣住${v}的手腕往暗巷拖，${v}挣扎呼救` },
  { id: "pickpocket", label: "扒窃", w: 2, seedCue: (p, v) => `${p}摸走${v}的钱囊，正要钻进人堆` },
  { id: "coerce", label: "强买强卖", w: 1, seedCue: (p, v) => `${p}拍案逼${v}贱价卖货，不卖就砸铺子` },
]);

const CRIME_BY_ID = Object.fromEntries(CRIME_TYPES.map((c) => [c.id, c]));
// 频率（玩家反馈「太频繁」后下调）：同一据点两日内不再起第二桩，全图一日至多一桩，开局头两日不起。
export const CRIME_COOLDOWN_HOURS = 48;
export const CRIME_GLOBAL_COOLDOWN_HOURS = 24;
export const CRIME_GRACE_HOURS = 48;
// 新手落脚的鱼定村不起市井恶行，也不往村里生过路恶徒（村口的恶丐、乌拉鬼另有任务线来演）。
export const CRIME_SAFE_DISTRICTS = Object.freeze(new Set(["鱼定村"]));
export const CRIME_WINDOW_HOURS = 2;
export const CRIME_CHOICES = Object.freeze({
  BRAVE: "brave", STANDBY: "standby", ABET: "abet", PARLEY_REASON: "parley_reason", PARLEY_PAY: "parley_pay",
  // 借刀：请旁人出手
  BORROW: "borrow", BORROW_TALK: "borrow_talk", BORROW_WATCH: "borrow_watch", BORROW_JOIN: "borrow_join",
  // 借刀事后：道谢、酬谢、与他攀谈、作罢
  AFTER_THANK: "after_thank", AFTER_PAY: "after_pay", AFTER_TALK: "after_talk", AFTER_SKIP: "after_skip",
});
const BASE_CHANCE = 0.04;
const CRIME_REP_GAIN = 3;

const MINOR_RE = /童|娃|孩|丫头|稚|少年|少女|小姑娘|小牧|学徒/;
const VILLAIN_RE = /泼皮|恶霸|恶少|贼|匪|打手|扒手|地头蛇|登徒子|混混|恶棍|亡命|无赖|地痞|二流子/;
const OUTLAW_LABEL_RE = new RegExp(OUTLAW_LABELS.join("|"));

const textOf = (npc) => [npc?.name, npc?.title, npc?.brief].filter(Boolean).join(" ");
const isMinor = (npc) => npc?.minor === true || MINOR_RE.test(textOf(npc));
const eligible = (npc) => npc?.name && !npc.companion && !npc.party && !npc.servantOf;

// 坏人池硬过滤：一律排除未成年人与侠义性情；其余必须有明确的坏人标记。
export function isVillain(npc) {
  if (!npc?.name || isMinor(npc) || npc.archetype === "chivalrous") return false;
  if (npc.villain === true || npc.outlawGroup || npc.bounty || npc.wanted) return true;
  if (npc.hostile === true && !npc.spar) return true;
  return VILLAIN_RE.test(textOf(npc)) || OUTLAW_LABEL_RE.test(textOf(npc));
}

const isNight = (time) => { const h = (Number(time) || 0) % 24; return h >= 19 || h <= 4; };
const levelOf = (npc) => Math.max(0, Number(npc?.levelCap) || 1);

function pickWeighted(list, weightOf, rng) {
  const pool = list.map((item) => ({ item, w: Math.max(0, weightOf(item)) })).filter((x) => x.w > 0);
  const total = pool.reduce((s, x) => s + x.w, 0);
  if (!total) return null;
  let r = rng() * total;
  for (const x of pool) { r -= x.w; if (r <= 0) return x.item; }
  return pool[pool.length - 1].item;
}
const pickOne = (list, rng) => (list.length ? list[Math.floor(rng() * list.length)] : null);

const ledgerOf = (state) => state?.varTree?.世界?.市井恶行 || {};
const withLedger = (fn) => (prev) => {
  const world = prev?.世界 || {};
  return { ...(prev || {}), 世界: { ...world, 市井恶行: fn(world.市井恶行 || {}) } };
};

// 过路恶徒：暗流俗称 + 姓氏/藏名 + 方言绰号，带等级与随身物，战斗数据开打时按常规补齐。
export function makeTransientOutlaw(group, { rng, district, time, taken = new Set() }) {
  const pool = namePoolOf(group);
  // 坏人形象预设：外貌钩子喂说书人，lookId 对应立绘 public/art/outlaw/<id>.webp
  const look = pickOne(outlawLooksOf(group.id), rng);
  for (let i = 0; i < 12; i += 1) {
    const name = `${group.label}·${pickOne(pool.surnames, rng)}${pickOne(pool.nicknames, rng)}`;
    if (taken.has(name)) continue;
    return {
      id: `outlaw_${group.id}_${district}_${time}`,
      name,
      title: `${group.label}（${group.kind}）`,
      brief: `${group.kind}，${group.lore}`,
      gender: look?.gender || "男",
      ...(look ? { look: look.look, lookId: look.id } : {}),
      levelCap: group.levelCap,
      outlawGroup: group.id,
      transientOutlaw: true,
      villain: true,
      carry: group.carry.map((c) => ({ ...c })),
    };
  }
  return null;
}

// 群战团伙：同一场恶行在生成时确定性凑齐同伙（1-2 名），成员与主犯同一暗流、同种子链，
// 名字互斥不重名；单位嵌入主犯对象持久化（crimeGang），开打时 duelLineup 只读不生成。
export function composeCrimeGang(group, { rng, district, time, taken }) {
  const roll = rng();
  if (roll >= 0.55) return [];
  const count = roll < 0.22 ? 2 : 1;
  const gang = [];
  const used = new Set(taken);
  for (let i = 0; i < count; i += 1) {
    const m = makeTransientOutlaw(group, { rng, district, time, taken: used });
    if (!m) break;
    used.add(m.name);
    gang.push({ ...m, id: `${m.id}__g${i + 1}` });
  }
  return gang;
}

// 眼前正在发生、行凶者是 npcName 的恶行（玩家不在案发地则不算）。
export function activeCrimeOf(state, npcName) {
  const active = ledgerOf(state).active;
  if (!active || active.perp !== npcName) return null;
  return active.district === state?.room?.name ? active : null;
}

export function activeCrimeById(state, id) {
  const active = ledgerOf(state).active;
  return active && id && active.id === id ? active : null;
}

// 输入框上方三路抉择要用的现场：行凶者、受害者在房间里的本体，助纣为虐是否可用。
export function crimeScene(state) {
  const active = ledgerOf(state).active;
  if (!active || active.district !== state?.room?.name) return null;
  const npcs = state?.room?.npcs || [];
  const perpNpc = npcs.find((n) => n?.name === active.perp) || null;
  const victimNpc = npcs.find((n) => n?.name === active.victim) || null;
  if (!perpNpc || !victimNpc) return null;
  // 说和不成之后只剩迎战一条路（取消迎战按 parley_backdown 收场），不再回到四路菜单
  const parleyFailed = active.parley === "failed";
  return { active, label: CRIME_BY_ID[active.type]?.label || "", perpNpc, victimNpc, canAbet: !active.minorVictim && !parleyFailed, canParley: !parleyFailed, parleyFailed, borrow: parleyFailed ? [] : borrowCandidates(state, active) };
}

// ── 交涉：晓之以理看魅力、智谋、威望、善缘对上恶徒品阶，成算一成到八成半；
// 破财消灾按恶行类型、恶徒品阶与同伙人数定价，钱不够不能选。掷骰按恶行 id 定种子，读档重来结果不变。
const PARLEY_BASE_PRICE = Object.freeze({ ruffian: 20, robbery: 40, oppress: 30, harass: 30, pickpocket: 15, coerce: 25 });
const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function parleyTerms(state, active) {
  if (!active) return null;
  const perpNpc = (state?.room?.npcs || []).find((n) => n?.name === active.perp) || null;
  const lv = levelOf(perpNpc);
  const sp = state?.char?.special || {};
  const prestige = Number(state?.varTree?.世界?.威望) || 0;
  const karma = Number(state?.dao?.karma) || 0;
  const raw = 0.3 + ((Number(sp.魅力) || 0) + (Number(sp.智谋) || 0) - 10) * 0.04
    + clampNum(prestige, -50, 100) / 250 + clampNum(karma, -50, 50) / 250 - Math.max(0, lv - 1) * 0.06;
  const odds = Math.round(clampNum(raw, 0.1, 0.85) * 20) / 20;
  const gang = active.members?.length || 0;
  const price = Math.max(5, Math.round(((PARLEY_BASE_PRICE[active.type] || 25) * (1 + 0.5 * Math.max(0, lv - 1)) * (1 + 0.5 * gang)) / 5) * 5);
  const money = Number(state?.char?.money) || 0;
  return { odds, oddsTenths: Math.round(odds * 10), price, affordable: money >= price, canParley: active.parley !== "failed" };
}

export function rollParley(active, odds) {
  const rng = seededRand(Number(active?.since) || 0, `crime-parley:${active?.id || ""}`);
  return rng() < odds;
}

// ── 借刀：请在场旁人替你出手。成算看魅力、智谋（说服）、对方对你的好感、对方与恶徒的品阶差；
// 每人只掷一次，掷不中可以当面说服一回（对话不耗时辰，说服界面同任务说服）；说动之后，
// 或看他出手（确定性当场一架，你观战），或与他同去（他作临时随从上阵，不听你调遣）。
// 借刀不请恶人：名号或来历写明是恶汉、泼皮、恶霸、勒索收过路费之流的，不进名单（Devin Review：
// 天都镇口的赫连铸没有恶人标记，isVillain 漏掉他）。只看名号与来历，不看性格，免得误筛「嫉恶如仇」。
// 只认「此人是加害者」的名号与写法：被勒索、遭拦路的苦主（「曾遭勒索的镖师」）不算（Devin Review）
const BORROW_BAD_RE = /恶汉|泼皮|无赖|恶霸|地痞|混混|打手|(?<![被遭受])(?:勒索|收过路费|拦路)/;
const badForBorrow = (n) => BORROW_BAD_RE.test(`${n?.title || ""} ${n?.brief || ""}`);
export function borrowCandidates(state, active) {
  if (!active) return [];
  if (active.district !== state?.room?.name || (active.inner ?? null) !== (state?.innerRoomName ?? null)) return [];
  const npcs = state?.room?.npcs || [];
  const perpNpc = npcs.find((n) => n?.name === active.perp) || null;
  const perpLv = levelOf(perpNpc);
  const sp = state?.char?.special || {};
  const tried = active.borrow || {};
  return npcs
    .filter((n) => eligible(n) && n.name !== active.perp && n.name !== active.victim && !(active.members || []).includes(n.name)
      && !isMinor(n) && !n.beast && !isVillain(n) && !badForBorrow(n)
      && isNpcVisibleInInnerRoom(active.district, active.inner ?? null, n))
    .map((n) => {
      const aff = Number(state?.varTree?.角色?.[n.name]?.好感度) || 0;
      // 性情：嫉恶如仇的几乎不用开口，胆小怕事的最难请
      const temper = temperamentOf(n);
      const raw = 0.2 + temper.oddsMod + ((Number(sp.魅力) || 0) + (Number(sp.智谋) || 0) - 10) * 0.04 + clampNum(aff, -50, 100) / 200 + (levelOf(n) - perpLv) * 0.05;
      return { name: n.name, odds: Math.round(clampNum(raw, 0.05, 0.95) * 20) / 20, status: tried[n.name] || "untried", temper: temper.label };
    });
}

export function rollBorrow(active, helperName, odds) {
  return seededRand(Number(active?.since) || 0, `crime-borrow:${active?.id || ""}:${helperName}`)() < odds;
}

// 借刀的账：untried → won（说动）/ failed（掷不中，还能当面说一次）→ won / refused（说不动）
export function borrowMarkResult(active, helperName, status) {
  return {
    changes: { varTree: withLedger((l) => ({ ...l, active: l.active && l.active.id === active.id ? { ...l.active, borrow: { ...(l.active.borrow || {}), [helperName]: status } } : l.active })) },
    logs: [{ t: "sys", text: status === "won"
      ? `  ✦ ${helperName}答应出手（可看他出手，或与他同去）`
      : status === "failed" ? `  ${helperName}没有答应（还可当面说服一回）` : `  ${helperName}没被说动` }],
  };
}

// 当面说服的题面（PersuasionScreen 同任务说服一套）：心结与突破口随此人性情走
export function borrowPersuadeSpec(state, active, helperName) {
  const helper = (state?.room?.npcs || []).find((n) => n?.name === helperName) || { name: helperName };
  const aff = Number(state?.varTree?.角色?.[helperName]?.好感度) || 0;
  const temper = temperamentOf(helper);
  return {
    who: helperName,
    knot: `${temper.label}：${temper.knot}`,
    opening: temper.opening,
    keys: temper.keys(active),
    resistance: aff >= 40 ? Math.max(1, temper.resistance - 1) : temper.resistance,
    bribe: Math.max(10, Math.round(15 * Math.max(1, levelOf(helper)) * temper.bribeMul)),
  };
}

// 事后：出手的人还在跟前、还没过一个时辰，就有一桩「谢不谢」等你表态
export const AFTERMATH_HOURS = 2;
export function aftermathScene(state) {
  const a = ledgerOf(state).aftermath;
  if (!a || a.district !== state?.room?.name) return null;
  if ((Number(state?.time) || 0) - (Number(a.since) || 0) > AFTERMATH_HOURS) return null;
  if (!(state?.room?.npcs || []).some((n) => n?.name === a.helper && isNpcVisibleInInnerRoom(a.district, state?.innerRoomName ?? null, n))) return null;
  const temper = temperamentById(a.temper);
  return { ...a, temperLabel: temper.label, affordable: (Number(state?.char?.money) || 0) >= a.price };
}

// 表态：道谢、酬谢（实扣银两）、与他攀谈（转去真对话，好感照道谢算）、作罢
export function settleAftermath(state, choice) {
  const a = aftermathScene(state);
  if (!a) return null;
  const kind = choice === "pay" ? "pay" : choice === "skip" ? "skip" : "thank";
  if (kind === "pay" && !a.affordable) return { logs: [{ t: "sys", text: `  银两不足${a.price}两` }] };
  const delta = afterAffection(a.temper, kind);
  const fact = {
    thank: `你向${a.helper}道谢`,
    pay: `你付给${a.helper}${a.price}两，作${a.win ? "酬谢" : "汤药钱"}`,
    skip: `你没有表示，转身离开`,
  }[kind];
  const temper = temperamentById(a.temper);
  const key = `crime:${a.crimeId}:after:${kind}`;
  return {
    changes: {
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const ledger = world.市井恶行 || {};
        const 角色 = { ...(prev?.角色 || {}) };
        if (delta) 角色[a.helper] = { ...(角色[a.helper] || {}), 好感度: Math.max(-100, Math.min(100, (Number(角色[a.helper]?.好感度) || 0) + delta)) };
        return { ...(prev || {}), 角色, 世界: { ...world, 市井恶行: { ...ledger, aftermath: null } } };
      },
      ...(kind === "pay" ? { char: updateField("char", add("char.money", -a.price)) } : {}),
    },
    // 事实行先落，两人这一来一往的对话交说书人现写（零预制台词）
    logs: [
      { t: "sys", text: `  ✦ ${fact}`, fillKey: key, fillSlot: 0 },
      ...(kind === "pay" ? [{ t: "item", text: `  💰 银两 −${a.price}` }] : []),
      ...(delta ? [{ t: "affection", text: `  ${delta > 0 ? "💗" : "💔"} ${a.helper} 好感度 ${delta > 0 ? "+" : ""}${delta}` }] : []),
    ],
    crimeNarration: { key, request: {
      sys: "你是曲措乡的说书人。一桩市井恶行刚由旁人出手了结，下面是主角事后的表示，事实由系统定好。用白话古文写一段四十到九十字：主角怎么表示，出手之人怎么回应，回应贴着他的性情与这一架的胜负。不改事实，不写任何数字，不用冒号破折号，人物开口一律用直角引号「」直接包住原话。主角称「你」。只输出正文。",
      user: [`出手之人：${a.helper}，性情${temper.label}（${temper.knot}）`, `这一架：${a.win ? "他赢了" : "他输了"}`, `主角的表示：${fact}`, kind === "skip" ? "主角没有道谢，他对此有些在意" : ""].filter(Boolean).join("\n"),
    } },
  };
}

// 看他出手：他与恶徒当场一架，按品阶与种子确定性结算
export function proxyBout(active, { helperNpc = null, perpNpc = null } = {}) {
  const rng = seededRand(Number(active?.since) || 0, `crime-proxy:${active?.id || ""}`);
  const h = levelOf(helperNpc) + rng() * 1.5;
  const p = levelOf(perpNpc) + rng() * 1.5;
  return h >= p ? "proxy_win" : "proxy_lose";
}

// 说和不成：记在现场上（不能再交涉第二回），随后由上层转见义勇为的生死相搏。
export function parleyFailedResult(active) {
  return {
    changes: { varTree: withLedger((l) => ({ ...l, active: l.active && l.active.id === active.id ? { ...l.active, parley: "failed" } : l.active })) },
    logs: [{ t: "sys", text: `  说和不成：${active.perp}翻脸，只能迎战` }],
  };
}

const backfillKeyOf = (active) => `crime:${active.id}`;

// 说书人现场一段的请求：事实种子 + 双方人设；成品不预制。
export function crimeNarrationRequest(active, { perpNpc = null, victimNpc = null, phase = "start", outcomeFact = "", peaceful = false, helper = null } = {}) {
  const type = CRIME_BY_ID[active?.type];
  const group = OUTLAW_BY_ID[active?.outlaw];
  const persona = (npc, role) => (npc ? `${role}：${npc.name}${npc.gender ? `（${npc.gender}）` : ""}${npc.title ? `，${npc.title}` : ""}${npc.brief ? `，${npc.brief}` : ""}${npc.look ? `，外貌${npc.look}` : ""}` : `${role}：${role === "行凶者" ? active.perp : active.victim}`);
  const peacefulEnd = `你是曲措乡的说书人。下面一桩市井恶行已经由主角出面交涉平息，经过由系统定好。用白话古文写一段六十到一百二十字，写主角怎么开口说和或掏钱打发、行凶者怎么罢手离开、受害者怎样脱了身。这件事没有动手，不写打斗，不写谁胜谁负，也不写谁与谁结仇。照事实写，不改判，不写任何数字，不用冒号破折号，凡人物开口一律用直角引号「」直接包住原话、禁无引号逗号转述（须写「喝道「……」」，禁写「喝道，……」）。只输出正文。`;
  const sys = phase !== "start" && peaceful ? peacefulEnd : phase === "start"
    ? `你是曲措乡的说书人。眼前地方上正冒出一桩市井恶行，事实已由系统定好。用白话古文写一段八十到一百四十字的现场，贴着双方真实人设与出身写，张力拉满，写到主角必须拿主意的那一刻收住，不替主角做决定，不写结果。主角称「你」。${active?.minorVictim ? "受害者是孩子，只写险境，不写伤害细节。" : ""}${type?.victimFemale ? "只写险境与挣扎，不写施暴得逞。" : ""}不用冒号破折号，凡人物开口一律用直角引号「」直接包住原话、禁无引号逗号转述（须写「喝道「……」」，禁写「喝道，……」），不写任何数字。只输出正文。`
    : `你是曲措乡的说书人。下面一桩市井恶行已经收场，胜负由系统定好。用白话古文写一段六十到一百二十字，写清双方怎么交的手、谁占了上风、这件事怎么作结，以及两人从此结下了仇。胜负照事实写，不改判，不写任何数字，不用冒号破折号，凡人物开口一律用直角引号「」直接包住原话、禁无引号逗号转述（须写「喝道「……」」，禁写「喝道，……」）。只输出正文。`;
  const user = [
    `地点：${[active?.district, active?.inner].filter(Boolean).join("·")}`,
    `恶行：${type?.label || ""}。${type ? type.seedCue(active.perp, active.victim) : ""}`,
    persona(perpNpc, "行凶者"),
    group ? `行凶者出身：${group.label}，${group.lore}` : "",
    persona(victimNpc, "受害者"),
    outcomeFact ? `收场：${outcomeFact}` : "",
    helper ? `出手之人：${helper.name}，性情${helper.temper}（${helper.knot}），这一架${helper.won ? "赢了" : "输了"}。末尾另写一两句他收势后走到主角跟前说的话，贴着他的性情与胜负，原话用直角引号「」包住。` : "",
  ].filter(Boolean).join("\n");
  return { sys, user };
}

// 支线正在此地推进：进行中任务的当前一步落在这里（据点对上；写了内屋的连内屋一起对上）。
// 这时不另起市井恶行，免得两桩事抢同一批人、同一个抉择栏。
export function questBusyHere(state, district, inner) {
  const progress = state?.questProgress || {};
  return QUCUO_QUESTS.some((quest) => {
    const prog = progress[quest.id];
    if (prog?.status !== "active") return false;
    const rl = getCurrentStage(quest, prog)?.requireLocation;
    return Boolean(rl?.district) && rl.district === district && (!rl.inner || rl.inner === inner);
  });
}

// 进行中支线牵着的人（发布人、当前一步的收件人）：不拿来当行凶者或受害者。
export function questBoundNames(state) {
  const progress = state?.questProgress || {};
  const names = new Set();
  for (const quest of QUCUO_QUESTS) {
    const prog = progress[quest.id];
    if (prog?.status !== "active") continue;
    if (quest.giver) names.add(quest.giver);
    const stage = getCurrentStage(quest, prog);
    if (stage?.deliver?.to) names.add(stage.deliver.to);
    for (const c of stage?.choices || []) if (c?.deliverTo) names.add(c.deliverTo);
  }
  return names;
}

// 人在回气血（气血未满，打坐、歇息、疗伤之间）时不起恶行，不把带伤的人往架上推。
const recovering = (state) => {
  const hp = state?.char?.hp;
  return Array.isArray(hp) && Number(hp[0]) < Number(hp[1]);
};

const lastAnyOf = (ledger) => (Number.isFinite(ledger.lastAny)
  ? ledger.lastAny
  : Math.max(-Infinity, ...Object.values(ledger.last || {}).map(Number).filter(Number.isFinite)));

// 起一桩恶行（不触发返回 null）。
export function maybeStartCrime(state) {
  if (isInDungeonSession(state)) return null;
  const district = state?.room?.name;
  if (!district || CRIME_SAFE_DISTRICTS.has(district)) return null;
  const time = Number(state.time) || 0;
  if (time < CRIME_GRACE_HOURS) return null;
  const ledger = ledgerOf(state);
  if (ledger.active || time - (ledger.last?.[district] ?? -Infinity) < CRIME_COOLDOWN_HOURS) return null;
  if (time - lastAnyOf(ledger) < CRIME_GLOBAL_COOLDOWN_HOURS) return null;
  if (recovering(state)) return null;
  const inner = state.innerRoomName ?? null;
  if (questBusyHere(state, district, inner)) return null;
  // 私密胜景里只有玩家、随行同伴与飞鸽约来的人：赴约的人到了也不在这里出市井恶行（Devin Review，PR 1004）
  if (inner && getInnerRoom(district, inner)?.secludedRomantic) return null;
  const rng = seededRand(time, `crime:${district}:${inner || ""}`);
  if (rng() >= BASE_CHANCE * (isNight(time) ? 1.6 : 1)) return null;
  const deathBook = state.varTree?.世界?.生死 || {};
  const deadNames = new Set(
    Object.entries(deathBook)
      .filter(([, rec]) => rec && !rec.returnedAt && (rec.status === "dead" || rec.status === "dying" || rec.fakeDead))
      .map(([name]) => name)
  );
  const bound = questBoundNames(state);
  const present = (state.room?.npcs || []).filter((n) => eligible(n) && !deadNames.has(n?.name) && !bound.has(n?.name)
    && isNpcVisibleInInnerRoom(district, inner, n));
  const villains = present.filter(isVillain);
  const victimsFor = (type, perpName) => present.filter((n) => n.name !== perpName && !isVillain(n)
    && (!type.victimFemale || (n.gender === "女" && !isMinor(n))));

  let type;
  let perp;
  let group = null;
  if (villains.length) {
    perp = pickOne(villains, rng);
    group = OUTLAW_BY_ID[perp.outlawGroup] || null;
    const allowed = group ? CRIME_TYPES.filter((c) => group.crimes.includes(c.id)) : CRIME_TYPES;
    type = pickWeighted(allowed, (c) => (victimsFor(c, perp.name).length ? c.w : 0), rng);
  } else {
    group = pickOne(outlawGroupsAt(district), rng);
    const allowed = CRIME_TYPES.filter((c) => group.crimes.includes(c.id));
    type = pickWeighted(allowed, (c) => (victimsFor(c, null).length ? c.w : 0), rng);
    if (type) {
      perp = makeTransientOutlaw(group, { rng, district, time, taken: new Set([...present.map((n) => n.name), ...deadNames]) });
      if (perp) {
        const gang = composeCrimeGang(group, { rng, district, time, taken: new Set([...present.map((n) => n.name), ...deadNames, perp.name]) });
        if (gang.length) perp = { ...perp, crimeGang: gang };
        // 战斗数据在事件生成时一次补齐并持久化——开打前已是状态里真实存在的完整单位，
        // duelLineup/开打时零生成零重掷（render 路径调用 ensureNpcCombatData 会每次重掷
        // 属性并消耗共享 RNG）。levelCap 显式传入，属性档与战力档一致。
        perp = ensureNpcCombatData(perp, { levelCap: perp.levelCap ?? group.levelCap ?? 2 });
        if (perp.crimeGang?.length) {
          perp = { ...perp, crimeGang: perp.crimeGang.map((m) => ensureNpcCombatData(m, { levelCap: m.levelCap ?? group.levelCap ?? 2 })) };
        }
      }
    }
  }
  // 暗流断线压低作乱率；未断线时不多耗随机数，种子序列与旧档一致。
  const unrest = group ? outlawUnrestRate(state.varTree, group.id) : 1;
  if (unrest < 1 && rng() >= unrest) return null;
  if (!type || !perp) return null;
  const victim = pickOne(victimsFor(type, perp.name), rng);
  if (!victim) return null;
  const active = {
    id: `crime_${district}_${time}`, type: type.id, perp: perp.name, victim: victim.name, district, inner,
    since: time, until: time + CRIME_WINDOW_HOURS,
    ...(isMinor(victim) ? { minorVictim: true } : {}),
    ...(group ? { outlaw: group.id } : {}),
    ...(perp.transientOutlaw ? { transient: true } : {}),
    ...(perp.crimeGang?.length ? { members: perp.crimeGang.map((m) => m.name) } : {}),
  };
  const key = backfillKeyOf(active);
  return {
    changes: {
      varTree: withLedger((l) => ({ ...l, active, last: { ...(l.last || {}), [district]: time }, lastAny: time })),
      ...(perp.transientOutlaw ? { room: (prev) => ({ ...prev, npcs: [...(prev?.npcs || []).filter((n) => n?.name !== perp.name), perp] }) } : {}),
    },
    logs: [
      // 标头一并点明下方抉择栏，免得玩家没留意底部就接着修炼走开
      { t: "err", text: `  ⚠ 市井恶行·${type.label}：${perp.name}　${victim.name}（下方抉择栏：见义勇为、交涉、袖手旁观${isMinor(victim) ? "" : "、助纣为虐"}）`, fillKey: key, fillSlot: 0 },
    ],
    crimeNarration: { key, request: crimeNarrationRequest(active, { perpNpc: perp, victimNpc: victim }) },
  };
}

// 袖手旁观：行凶者与受害者自己当场打一场，按等级与种子确定性结算；未成年受害者必自己脱身。
export function standbyBout(active, { perpNpc = null, victimNpc = null } = {}) {
  if (active?.minorVictim) return { winner: "victim", fact: `${active.victim}趁${active.perp}不备挣脱跑了` };
  const rng = seededRand(Number(active?.since) || 0, `crime-bout:${active?.id || ""}`);
  const p = levelOf(perpNpc) + rng() * 1.5;
  const v = levelOf(victimNpc) + rng() * 1.5;
  return p >= v
    ? { winner: "perp", fact: `${active.perp}与${active.victim}当场交手，${active.perp}占了上风，恶行得逞` }
    : { winner: "victim", fact: `${active.perp}与${active.victim}当场交手，${active.victim}拼死打退了${active.perp}` };
}

const bumpAffection = (角色, name, delta, extra = {}) => {
  const rec = 角色[name] || {};
  return { ...角色, [name]: { ...rec, ...extra, 好感度: Math.max(-100, Math.min(100, (Number(rec.好感度) || 0) + delta)) } };
};

// 恶行收场。outcome：
//   brave_win / brave_lose   见义勇为打赢 / 打输（交涉不成转来的同此）
//   parley_reason            晓之以理劝住了（不结仇）
//   parley_pay               破财消灾（opts.price 两，不结仇）
//   parley_backdown          说和不成后又不肯动手（取消了那一场），恶行得逞，照样结仇
//   standby                   袖手旁观（含超时未选），双方自己打
//   abet_win / abet_lose     助纣为虐二打一打赢 / 打输
// 旧档兼容：win → brave_win，lose → brave_lose，ignored → standby。
export function closeCrime(state, active, { outcome = "standby", price = 0, helper = "" } = {}) {
  const LEGACY = { win: "brave_win", lose: "brave_lose", ignored: "standby" };
  const out = LEGACY[outcome] || outcome;
  const type = CRIME_BY_ID[active?.type];
  if (!type) return { changes: { varTree: withLedger((l) => ({ ...l, active: null })) } };
  const time = Number(state?.time) || 0;
  const npcs = state?.room?.npcs || [];
  const perpNpc = npcs.find((n) => n?.name === active.perp) || null;
  const victimNpc = npcs.find((n) => n?.name === active.victim) || null;
  const group = OUTLAW_BY_ID[active.outlaw];

  let fact;
  const logs = [];
  let dao = null;
  let 角色Fn = (r) => r;
  let unlock = null;
  let repDeltas = null;
  let flag = null;
  let charChange = null;
  const parleyed = out === "parley_reason" || out === "parley_pay";
  if (out === "parley_reason") {
    fact = `你出面说和，劝住了${active.perp}，${active.victim}免了这一劫`;
    角色Fn = (r) => bumpAffection(r, active.victim, 5);
    dao = { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 2 };
    logs.push({ t: "affection", text: `  💗 ${active.victim}承你说和之情，好感 +5` }, { t: "sys", text: "  息事宁人，善缘 +2" });
  } else if (out === "parley_pay") {
    const paid = Math.max(0, Math.round(Number(price) || 0));
    fact = `你替${active.victim}掏了${paid}两银子，${active.perp}拿了钱走人`;
    角色Fn = (r) => bumpAffection(bumpAffection(r, active.victim, 6), active.perp, 2);
    dao = { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 1 };
    charChange = updateField("char", add("char.money", -paid));
    logs.push(
      { t: "item", text: `  💰 银两 −${paid}` },
      { t: "affection", text: `  💗 ${active.victim}欠下你一份人情，好感 +6` },
      { t: "sys", text: "  破财消灾，善缘 +1" },
    );
  } else if (out === "proxy_win" || out === "proxy_lose") {
    const h = helper || "旁人";
    fact = out === "proxy_win"
      ? `你说动${h}出手，${h}打退了${active.perp}，救下${active.victim}`
      : active.minorVictim ? `你说动${h}出手，${h}不敌${active.perp}，${active.victim}自己趁乱挣脱跑了` : `你说动${h}出手，${h}不敌${active.perp}，${active.perp}得逞而去`;
    角色Fn = out === "proxy_win"
      ? (r) => bumpAffection(bumpAffection(r, active.victim, 4), h, 2)
      : (r) => bumpAffection(r, h, -3);
    if (out === "proxy_win") dao = { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 2 };
    logs.push(out === "proxy_win"
      ? { t: "affection", text: `  💗 ${active.victim}好感 +4，${h}好感 +2；借刀退恶，善缘 +2` }
      : { t: "affection", text: `  💔 ${h}替你吃了亏，好感 −3` });
  } else if (out === "brave_withdraw") {
    fact = active.minorVictim
      ? `你出手后临阵脱逃，${active.victim}自己趁乱挣脱跑了`
      : `你出手后临阵脱逃，${active.perp}得逞而去`;
    角色Fn = (r) => bumpAffection(r, active.victim, -5);
    logs.push({ t: "affection", text: `  💔 ${active.victim}眼看你抽身走了，好感 −5` });
  } else if (out === "parley_backdown") {
    fact = active.minorVictim
      ? `你说和不成，又收手退开，${active.victim}自己趁乱挣脱跑了`
      : `你说和不成，又收手退开，${active.perp}得逞而去`;
  } else if (out === "brave_win") {
    fact = active.members?.length
      ? `你见义勇为，打赢了${active.perp}一伙，救下${active.victim}，${active.members.join("、")}四散而逃`
      : `你见义勇为，打赢了${active.perp}，救下${active.victim}`;
    角色Fn = (r) => bumpAffection(r, active.victim, 8);
    dao = { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 5 };
    logs.push({ t: "affection", text: `  💗 ${active.victim}被你救下，好感 +8` }, { t: "sys", text: "  见义勇为，善缘 +5" });
    // 压住一路暗流，涨与之为敌的权威势力的声誉（系统直结算，连带对头扣分照常）
    if (group?.rivals?.length) {
      repDeltas = Object.fromEntries(group.rivals.map((r) => [r, CRIME_REP_GAIN]));
      const preview = formatRepChanges(grantFactionRep(state?.varTree || {}, repDeltas).applied);
      if (preview) logs.push({ t: "sys", text: `  压住了${group.label}，${preview}` });
    }
  } else if (out === "brave_lose") {
    fact = active.minorVictim
      ? `你没能制住${active.perp}，${active.victim}自己趁乱挣脱跑了`
      : `你没能制住${active.perp}，${active.perp}得逞而去`;
  } else if (out === "abet_win" || out === "abet_lose") {
    fact = out === "abet_win"
      ? `你帮着${active.perp}二打一，打倒了${active.victim}`
      : `你帮着${active.perp}二打一，到底被${active.victim}打退`;
    角色Fn = (r) => bumpAffection(bumpAffection(r, active.victim, -20, { 记恨: true }), active.perp, 6);
    dao = { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) - 5 };
    logs.push(
      { t: "affection", text: `  💔 ${active.victim}记恨上了你，好感 −20` },
      { t: "affection", text: `  ${active.perp}对你另眼相看，好感 +6` },
      { t: "sys", text: "  助纣为虐，善缘 −5" },
    );
    if (group && out === "abet_win") {
      unlock = group.id;
      flag = group.blackMarketFlag && !(state?.flags || []).includes(group.blackMarketFlag) ? group.blackMarketFlag : null;
      logs.push({ t: "sys", text: `  你摸到了${group.label}的门路${flag ? "，知道了他们销赃的黑市怎么走" : ""}。` });
    }
  } else {
    const bout = standbyBout(active, { perpNpc, victimNpc });
    fact = `你袖手旁观。${bout.fact}`;
  }

  // 借刀：出手之后他先开口说一句，事后留一桩「谢不谢」等你表态（底部抉择条）
  const helperFought = helper && (out === "proxy_win" || out === "proxy_lose" || out === "brave_win" || out === "brave_lose");
  const helperNpc = helperFought ? npcs.find((n) => n?.name === helper) || { name: helper } : null;
  const helperTemper = helperNpc ? temperamentOf(helperNpc) : null;
  const helperWon = out === "proxy_win" || out === "brave_win";
  const aftermath = helperNpc ? { crimeId: active.id, helper, win: helperWon, temper: helperTemper.id, district: active.district, since: time, price: Math.max(10, 10 * Math.max(1, levelOf(helperNpc))) } : null;
  const day = calendarOf(time).day;
  if (active.parley === "failed" && out.startsWith("brave_")) fact = `你说和不成，${fact}`;
  if (helper && out.startsWith("brave_")) fact = `你与${helper}并肩出手，${fact.replace(/^你/, "")}`;
  const grudge = { a: active.perp, b: active.victim, crimeId: active.id, since: time };
  const key = `${backfillKeyOf(active)}:end`;
  // 恶徒已在这一架里伏诛（生死簿记着垂死或身亡）：死人不再跟谁结仇，收场只写伏诛（#1007 存档审计第 2 条）
  const perpFate = state?.varTree?.世界?.生死?.[active.perp]?.status;
  const perpSlain = perpFate === "dying" || perpFate === "dead";
  const settledQuiet = parleyed || perpSlain;
  logs.unshift({ t: "sys", text: `  市井恶行收场：${fact}。${parleyed ? "这件事就此平息。" : perpSlain ? `${active.perp}已伏诛，这桩恶行就此了结。` : `${active.perp}与${active.victim}从此结了仇。`}`, fillKey: key, fillSlot: 0 });
  return {
    changes: {
      varTree: (prev) => {
        const next = withLedger((l) => ({
          ...l, active: null,
          ...(aftermath ? { aftermath } : {}),
          grudges: settledQuiet ? (l.grudges || []) : [...(l.grudges || []).filter((g) => g.crimeId !== active.id), grudge].slice(-60),
          ...(unlock ? { 门路: [...new Set([...(l.门路 || []), unlock])] } : {}),
        }))(prev);
        const events = [...(next.世界?.事件录 || []), {
          id: active.id, day, turn: time, kind: "市井恶行",
          text: parleyed ? `${active.district}：${fact}` : perpSlain ? `${active.district}：${fact}；${active.perp}已伏诛` : `${active.district}：${fact}；${active.perp}与${active.victim}结了仇`,
          district: active.district, knownDistricts: [active.district],
        }].slice(-40);
        const settled = { ...next, 角色: 角色Fn({ ...(next.角色 || {}) }), 世界: { ...next.世界, 事件录: events } };
        return repDeltas ? grantFactionRep(settled, repDeltas).varTree : settled;
      },
      ...(flag ? { flags: [...(state?.flags || []), flag] } : {}),
      ...(dao ? { dao } : {}),
      ...(charChange ? { char: charChange } : {}),
      // 过路恶徒事了离场（被打死的已由生死簿清出房间，这里过滤是空操作）
      ...(active.transient ? { room: (prev) => ({ ...prev, npcs: (prev?.npcs || []).filter((n) => n?.name !== active.perp) }) } : {}),
    },
    logs,
    // 出手之人收势后对主角说的那一两句，同这段收场一起交说书人现写（只给性情与胜负，零预制台词）
    crimeNarration: { key, request: crimeNarrationRequest(active, {
      perpNpc, victimNpc, phase: "end", outcomeFact: fact, peaceful: parleyed,
      helper: helperNpc ? { name: helper, temper: helperTemper.label, knot: helperTemper.knot, won: helperWon } : null,
    }) },
  };
}

// 说书人上下文：此人与谁结过市井之仇。
export function crimeGrudgesOf(state, name) {
  return (ledgerOf(state).grudges || [])
    .filter((g) => g.a === name || g.b === name)
    .map((g) => (g.a === name ? g.b : g.a));
}

export const streetCrimeRule = {
  id: "livingWorld.street-crime",
  deps: (state) => [state.time, state.room?.name, state.innerRoomName],
  run(state, { firstRun, roomMap } = {}) {
    if (firstRun || isInDungeonSession(state)) return null;
    const active = ledgerOf(state).active;
    if (!active) {
      // 事后那一桩：人走了、换了地方或过了时限就悄悄收掉，但不吞掉本次抵达的新恶行判定
      const staleAftermath = Boolean(ledgerOf(state).aftermath && !aftermathScene(state));
      const started = maybeStartCrime(state);
      if (!staleAftermath) return started;
      const clearAftermath = withLedger((l) => ({ ...l, aftermath: null }));
      if (!started) return { changes: { varTree: clearAftermath } };
      const startVarTree = started.changes?.varTree;
      return {
        ...started,
        changes: {
          ...started.changes,
          varTree: (prev) => {
            const cleared = clearAftermath(prev);
            return typeof startVarTree === "function" ? startVarTree(cleared) : cleared;
          },
        },
      };
    }
    // 玩家离开案发地，或超时未选：按袖手旁观收场
    const away = state?.room?.name !== active.district;
    if (!away && (Number(state.time) || 0) < active.until) return null;
    const closed = closeCrime(state, active, { outcome: "standby" });
    if (!away) return closed;
    // 人已不在案发地：房间清人改到案发地的房间缓存上，不动玩家眼前的房间
    const { room: _room, ...changes } = closed.changes;
    const cached = roomMap?.[active.district];
    const nextMap = active.transient && cached
      ? { ...roomMap, [active.district]: { ...cached, npcs: (cached.npcs || []).filter((n) => n?.name !== active.perp) } }
      : null;
    return { ...closed, changes, ...(nextMap ? { roomMap: nextMap } : {}) };
  },
};
