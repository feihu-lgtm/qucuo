// PAOMA-5c 跑马会首后台 features 层：探闸/落账纯函数（叙事先行走 paomaFairBeat → festival.beat）。
// 闸：本人在后山平台；后台须在当届会期开张前设定（耗时辰、垫付+聘金真扣，不足拒零状态），一言既出不改；
// 招商单次结算 settled 幂等，结余/超支回账同 FEAST-4；会期散后仍可结一次空账，垫付有去有回。
import {
  ORGANIZER_SETUP_HOURS,
  hostGrantOf,
  organizerBackendOf,
  settleBudget,
} from "../../plugins/dungeon/rules/organizerBackend.js";
import { npcWealthTier, rollBuyers } from "../../plugins/dungeon/rules/rollBuyers.js";
import { ceremonyNpcAvailable } from "../../plugins/dungeon/rules/ceremonyNpcAvailable.js";
import { getResidentNpcs, RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";
import { ADVENTURER_BY_NAME } from "../../domain/data/adventurers/adventurers.js";
import { ADVENTURER_IP_BY_NAME } from "../../domain/data/adventurers/adventurersIP.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { FAIR_DISTRICT, fairOf, paomaFairWindow } from "../../plugins/dungeon/rules/paomaFair.js";
import {
  PAOMA_BUYER_DISTRICTS,
  PAOMA_HOST,
  PAOMA_JUDGES,
  PAOMA_VENDOR_CATALOG,
  judgeFeeOf,
  paomaFairEventId,
  paomaOrganizerCost,
  validatePaomaOrganizerConfig,
} from "../../plugins/dungeon/rules/paomaOrganizer.js";

const PASS = { pass: true };
const REFUSE = (refuse) => ({ pass: false, refuse });
const err = (probe) => ({ changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] });

// 真实名册：常驻人物表 → 冒险者池 → IP 游走册；查不到返回 null（不以占位裸壳替代）。
const rosterNpc = (name) => Object.values(RESIDENT_NPCS).flat().find((n) => n?.name === name)
  || ADVENTURER_BY_NAME[name] || ADVENTURER_IP_BY_NAME[name] || null;

/** 可聘裁判：在册（非占位裸壳）且在世、未离场、未入队。 */
export function hireableJudges(state) {
  const available = ceremonyNpcAvailable(state);
  return Object.keys(PAOMA_JUDGES).filter((name) => {
    const npc = rosterNpc(name);
    return !!npc && available(npc);
  });
}

function recordChange(id, step) {
  return {
    varTree: (prev) => {
      const world = prev?.世界 || {};
      const cur = world.盛事?.[id] || null;
      const next = step(cur);
      if (!next || next === cur) return prev;
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    },
  };
}

const currentMonth = (state) => getPaomaCycleInfo(state?.time || 0).monthIndex;
const dayOf = (state) => Math.floor(Number(state?.time || 0) / 24);

export function probePaomaOrganizerSetup(state, { config } = {}) {
  if (state?.room?.name !== FAIR_DISTRICT) return REFUSE("须本人到后山平台会首处筹办。");
  const m = currentMonth(state);
  if (paomaFairWindow(state.time || 0).open || fairOf(state.paomaFestival, m)) return REFUSE("本届会期已开张，后台须在开张前定。");
  if (organizerBackendOf(state.varTree, paomaFairEventId(m))?.configured) return REFUSE("本届后台已经定过了——一言既出，驷马难追。");
  const hireable = new Set(hireableJudges(state));
  const errors = validatePaomaOrganizerConfig(config, { judgeAvailable: (n) => hireable.has(n) });
  if (errors.length) return REFUSE(`配置不合：${errors[0]}`);
  const due = (config.预算?.垫付 || 0) + judgeFeeOf(config.裁判);
  if ((state.char?.money ?? 0) < due) return REFUSE(`垫付加聘金共${due}两，腰包掏不出这个数。`);
  return PASS;
}

export function settlePaomaOrganizerSetup(state, { config } = {}) {
  const probe = probePaomaOrganizerSetup(state, { config });
  if (!probe.pass) return err(probe);
  const m = currentMonth(state);
  const id = paomaFairEventId(m);
  const advance = config.预算?.垫付 || 0;
  const judgeFee = judgeFeeOf(config.裁判);
  const cost = paomaOrganizerCost(config);
  // 主家拨银：鱼定土司府主家真实财力档×规格查表，玩家配置里的拨银字段校验层已拒收。
  const hostGrant = hostGrantOf(npcWealthTier(rosterNpc(PAOMA_HOST) || {}), config.规格);
  const backend = {
    configured: true, config: JSON.parse(JSON.stringify(config)),
    hostGrant, cost, judgeFee, day: dayOf(state), monthIndex: m,
  };
  const changes = {
    ...recordChange(id, (cur) => ({ ...(cur || { kind: "paomaFair", monthIndex: m }), 后台: backend })),
    time: (state.time || 0) + ORGANIZER_SETUP_HOURS,
    char: { ...(state.char || {}), money: (state.char?.money ?? 0) - advance - judgeFee },
  };
  const judge = PAOMA_JUDGES[config.裁判];
  return {
    changes,
    logs: [{ t: "sys", text: `  【会首后台】第${m}届后台定下：赛程${config.赛程.length}项、裁判${config.裁判}，垫付${advance}两、聘金${judgeFee}两已付（耗时 ${ORGANIZER_SETUP_HOURS} 个时辰）` }],
    facts: [
      `事件：${FAIR_DISTRICT}·跑马会首大帐`,
      `系统事实：玩家亲自定下第${m}届跑马会首后台——规格${config.规格}、安保${config.安保}、赛程${config.赛程.join("、")}、裁判${config.裁判}${judge?.bribable ? "（此人风评易受贿）" : ""}；硬开支${cost}两，主家拨银${hostGrant}两。`,
      config.安保 === "撤空设伏" ? "系统事实：安保被故意撤空——会期设下鸿门局。" : "",
      "请写会首大帐里拍板定章程的场面，只叙事不改账。",
    ].filter(Boolean).join("\n"),
  };
}

const editionOf = (state, p) => (Number.isInteger(p?.monthIndex) ? p.monthIndex : currentMonth(state));
// 届次是否已散（散了只清账不招新）——结算与切片 2 往届预演共用。
export const editionEnded = (state, m) => m < currentMonth(state) || fairOf(state.paomaFestival, m)?.status === "ended";

// 会期认购人选：三处据点常驻名册去重（结算与切片 2 认购簿预演同一口径）。
export function paomaBuyerResidents() {
  const seen = new Set();
  return PAOMA_BUYER_DISTRICTS.flatMap((d) => getResidentNpcs(d) || [])
    .filter((n) => n?.name && !seen.has(n.name) && seen.add(n.name));
}

export function probePaomaOrganizerVendors(state, p = {}) {
  if (state?.room?.name !== FAIR_DISTRICT) return REFUSE("须本人到后山平台会首处结账。");
  const rec = state.varTree?.世界?.盛事?.[paomaFairEventId(editionOf(state, p))];
  if (!rec?.后台?.configured) return REFUSE("后台未定，招商无从谈起。");
  if (rec.招商?.settled) return REFUSE("招商已结算过——认购清单一出不再反悔。");
  return PASS;
}

export function settlePaomaOrganizerVendors(state, p = {}) {
  const probe = probePaomaOrganizerVendors(state, p);
  if (!probe.pass) return err(probe);
  const m = editionOf(state, p);
  const id = paomaFairEventId(m);
  const backend = organizerBackendOf(state.varTree, id);
  const ended = editionEnded(state, m);
  const day = dayOf(state);
  // 会期已散：零认购只清账（垫付/拨银对冲硬开支回账），不再招新买家。
  const offers = ended ? [] : [...(backend.config?.招商外售 || []), ...(backend.config?.会期招商 || [])];
  const residents = paomaBuyerResidents();
  const result = rollBuyers({
    eventId: id, day, district: FAIR_DISTRICT, offers,
    config: backend.config, residents, state, catalog: PAOMA_VENDOR_CATALOG,
  });
  const budget = settleBudget({
    allocated: (backend.hostGrant || 0) + (backend.config?.预算?.垫付 || 0),
    spent: backend.cost || 0, revenue: result.revenue,
  });
  const vendoring = {
    settled: true, day, ended, buyers: result.buyers, revenue: result.revenue,
    darkMoney: result.darkMoney, riskWeights: result.riskWeights, budget, entries: result.ledgerEntries,
  };
  const moneyNow = state.char?.money ?? 0;
  const changes = {
    ...recordChange(id, (cur) => (cur ? { ...cur, 招商: vendoring } : cur)),
    char: { ...(state.char || {}), money: Math.max(0, moneyNow + budget.net) },
  };
  const tail = budget.overrun ? `超支${budget.overrun}两自掏腰包` : `结余${budget.surplus}两入腰包`;
  return {
    changes,
    logs: [{ t: "sys", text: `  【会首招商】第${m}届认购${result.buyers.length}笔共${result.revenue}两，${tail}` }],
    facts: [
      `事件：${FAIR_DISTRICT}·跑马会首大帐`,
      ended
        ? `系统事实：第${m}届会期已散，玩家补结会首账——无新认购，预算净额${budget.net}两已回账。`
        : `系统事实：第${m}届会首招商确定性结算——认购${result.buyers.length}笔共${result.revenue}两进账；预算净额${budget.net}两（${tail}）。`,
      "请写会首大帐唱账的场面，只叙事不改账。",
    ].join("\n"),
  };
}
