// BATTLE-1 市井恶行：玩家所在的地方随机冒出一桩恶行——泼皮滋事、拦路抢劫、欺压良民、
// 调戏欺辱、扒窃、强买强卖。行凶者与受害者都从眼前在场的 NPC 里挑（按性情与身份加权），
// 玩家可以上前见义勇为（生死相搏，可以下杀手），也可以袖手旁观，过两个时辰恶行得逞、传成风声。
// 纯函数世界规则：随机走 (time, 地点) 种子，可复现；账本 varTree.世界.市井恶行。
// 未成年人：可以受害，但一定有惊无险——玩家不出手，他们也会自己脱身；不当行凶者，也不卷入调戏欺辱。
// 调戏欺辱只受害于成年女子，张力写在险境与挣扎上，到期一律是她自己挣脱，不写施暴得逞。
import { seededRand } from "../../../utils/seededRandom.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { calendarOf } from "../time/calendar.js";

export const CRIME_TYPES = Object.freeze([
  { id: "ruffian", label: "泼皮滋事", w: 3,
    start: (p, v) => `${p}借着酒劲一脚踹翻了${v}的摊子，揪住衣领把人提得脚尖离地，唾沫星子喷了一脸：「这月的孝敬钱呢？」四下的人都缩着脖子，没一个敢吭声。`,
    ignored: (p, v) => `${p}从${v}怀里掏走了几串铜钱，临走又踹了一脚，${v}蹲在地上，一件一件去捡散了一地的东西。`,
    escaped: (p, v) => `${v}趁${p}低头数钱，猫腰钻进人堆跑了，${p}骂骂咧咧追了两步，到底没追上。` },
  { id: "robbery", label: "拦路抢劫", w: 2,
    start: (p, v) => `${p}一把拽住${v}的钱袋，刀子抵在喉头上，刀刃已经压出一道血线：「银子，还是命？」`,
    ignored: (p, v) => `${p}抢了${v}的钱袋扬长而去，${v}追了几步，被一脚踹翻在泥里。`,
    escaped: (p, v) => `${v}一口咬在${p}手腕上，钱袋也不要了，撒腿就跑，${p}捂着手骂了一句，没再追。` },
  { id: "oppress", label: "欺压良民", w: 2,
    start: (p, v) => `${p}仗势欺人，把${v}掼在地上拳脚相加，一张写好的欠条拍在脸上，逼着按手印认下一笔子虚乌有的旧账。`,
    ignored: (p, v) => `${v}被打得鼻青脸肿，抖着手在${p}的欠条上按了印。`,
    escaped: (p, v) => `${v}挨了几下，趁${p}去掏印泥的工夫爬起来就跑，一头扎进了邻家的院子。` },
  { id: "harass", label: "调戏欺辱", w: 1, victimFemale: true,
    start: (p, v) => `${p}一把扣住${v}的手腕，把人往暗巷里拖，${v}的衣袖被扯开半幅，发簪掉在地上，她一面拼命挣一面喊人，${p}咧着嘴笑得下流，旁人都别开了眼。`,
    ignored: (p, v) => `${v}拔下另一支簪子狠狠扎在${p}手背上，挣脱出来跑了，${p}捂着手骂骂咧咧，到底没追上去。` },
  { id: "pickpocket", label: "扒窃", w: 2,
    start: (p, v) => `${p}趁${v}不备，两根手指一勾就摸走了钱囊，${v}刚觉出腰间一轻，${p}已经转身往人堆里钻。`,
    ignored: (p, v) => `${p}早没了影，${v}一摸腰间才知道钱囊没了，急得团团转。`,
    escaped: (p, v) => `${v}一把揪住了${p}的后襟大喊抓贼，${p}只得把钱囊一扔，挣开跑了。` },
  { id: "coerce", label: "强买强卖", w: 1,
    start: (p, v) => `${p}一拳砸在案上，碗碟跳起老高，逼着${v}贱价卖货，不卖就要把铺子砸个稀烂。`,
    ignored: (p, v) => `${v}含着泪把货贱卖给了${p}，${p}拎着东西大摇大摆地走了。`,
    escaped: (p, v) => `${v}抱着货从后门溜了，${p}在铺子里摔了两只碗，悻悻而去。` },
]);

const CRIME_BY_ID = Object.fromEntries(CRIME_TYPES.map((c) => [c.id, c]));
export const CRIME_COOLDOWN_HOURS = 6;
export const CRIME_WINDOW_HOURS = 2;
const BASE_CHANCE = 0.07;

const MINOR_RE = /童|娃|孩|丫头|稚|少年|少女|小姑娘|小牧|学徒/;
const VILLAIN_RE = /泼皮|无赖|地痞|恶霸|恶少|贼|匪|打手|赌|醉|酒蒙子|流民|二流子|混混|讹/;
const ARCHETYPE_W = { greedy: 3, opportunist: 3, lustful: 2, bold: 2, proud: 1, eccentric: 1, lively: 0.5, devoted: 0.3, gentle: 0.2, scholar: 0.2, chivalrous: 0 };

const textOf = (npc) => [npc?.name, npc?.title, npc?.brief].filter(Boolean).join(" ");
const isMinor = (npc) => npc?.minor === true || MINOR_RE.test(textOf(npc));
const eligible = (npc) => npc?.name && !npc.companion && !npc.party && !npc.servantOf;
const villainWeight = (npc) => (VILLAIN_RE.test(textOf(npc)) ? 6 : 0) + (ARCHETYPE_W[npc?.archetype] ?? 0.5);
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
  if (present.length < 2) return null;
  const type = pickWeighted(CRIME_TYPES, (c) => c.w, rng);
  const perp = pickWeighted(present, (n) => (isMinor(n) || (type.victimFemale && n.gender === "女") ? 0 : villainWeight(n)), rng);
  if (!perp) return null;
  const victims = present.filter((n) => n.name !== perp.name && (!type.victimFemale || (n.gender === "女" && !isMinor(n))));
  const victim = victims.length ? victims[Math.floor(rng() * victims.length)] : null;
  if (!victim) return null;
  const active = {
    id: `crime_${district}_${time}`, type: type.id, perp: perp.name, victim: victim.name, district, inner,
    since: time, until: time + CRIME_WINDOW_HOURS, ...(isMinor(victim) ? { minorVictim: true } : {}),
  };
  return {
    changes: { varTree: withLedger((l) => ({ ...l, active, last: { ...(l.last || {}), [district]: time } })) },
    logs: [
      { t: "err", text: `  ⚠ 【${type.label}】${type.start(perp.name, victim.name)}` },
      { t: "sys", text: `  （可上前对${perp.name}见义勇为——这是生死相搏，可以下杀手；也可以袖手旁观。）` },
    ],
  };
}

// 恶行收场：袖手旁观到期 → 得逞并传成风声；玩家出手 → 按胜负收场。
export function closeCrime(state, active, { outcome = "ignored" } = {}) {
  const type = CRIME_BY_ID[active?.type];
  if (!type) return { changes: { varTree: withLedger((l) => ({ ...l, active: null })) } };
  const time = Number(state?.time) || 0;
  if (outcome === "win") {
    return {
      changes: {
        varTree: (prev) => {
          const next = withLedger((l) => ({ ...l, active: null }))(prev);
          const 角色 = { ...(next.角色 || {}) };
          const rec = 角色[active.victim] || {};
          角色[active.victim] = { ...rec, 好感度: Math.min(100, (Number(rec.好感度) || 0) + 8) };
          return { ...next, 角色 };
        },
        dao: { ...(state?.dao || {}), karma: ((state?.dao || {}).karma || 0) + 5 },
      },
      logs: [
        { t: "affection", text: `  💗 ${active.victim}被你救下，连声道谢，好感 +8` },
        { t: "sys", text: "  见义勇为，善缘 +5" },
      ],
    };
  }
  // 未成年受害者有惊无险：不管玩家出没出手、输没输，都是自己脱身
  const text = active.minorVictim && type.escaped
    ? type.escaped(active.perp, active.victim)
    : outcome === "ignored" ? type.ignored(active.perp, active.victim) : `${active.perp}甩开你扬长而去，${active.victim}到底没能逃过这一劫。`;
  const day = calendarOf(time).day;
  return {
    changes: {
      varTree: (prev) => {
        const next = withLedger((l) => ({ ...l, active: null }))(prev);
        const events = [...(next.世界?.事件录 || []), {
          id: active.id, day, turn: time, kind: "市井恶行", text: `${active.district}：${text}`,
          district: active.district, knownDistricts: [active.district],
        }].slice(-40);
        return { ...next, 世界: { ...next.世界, 事件录: events } };
      },
    },
    logs: [{ t: "sys", text: `  ${text}` }],
  };
}

export const streetCrimeRule = {
  id: "livingWorld.street-crime",
  deps: (state) => [state.time, state.room?.name, state.innerRoomName],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const active = ledgerOf(state).active;
    if (active) return (Number(state.time) || 0) >= active.until ? closeCrime(state, active, { outcome: "ignored" }) : null;
    return maybeStartCrime(state);
  },
};
