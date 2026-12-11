// 切片 3·盛事仪程与 13×13 副本（设计稿_五大UI切片规格书 §切片3）：给仪程界面读一帧的只读视图。
// 位于地宫插件内（DUNGEON-1 边界：仪程引擎与盛事结算都属插件，主干只经门面接入），界面经这里转一手。
// 数据全部来自已合入的 FEAST-1~6：
//   varTree.世界.盛事[id]（ceremony 引擎状态 + cast 选角）、buildWeddingConfig / buildFuneralConfig /
//   buildVariantConfig（阶段表、计量条、三入口）、ceremonyMap（13×13 确定性网格）、
//   isCeremonyRoomOpen / isCeremonyBossLive（仪程钟开闭）、19 家风俗包（必备席面与禁忌）、
//   feastClimax（压轴冲突与文解门槛）。只读不写；动作一律走 app 层处理器。
import {
  CEREMONY_ENTRANCES, ceremonyMap, currentStage, isCeremonyBossLive, isCeremonyRoomOpen,
} from "../../../rules/ceremony.js";
import { buildWeddingConfig } from "../../../rules/weddingFeast.js";
import { buildFuneralConfig, FUNERAL_KIND } from "../../../rules/funeralVariants.js";
import { buildVariantConfig, VARIANT_KINDS, VARIANT_LABELS } from "../../../rules/feastVariants.js";
import { climaxDemandSilver, climaxTalkBlock } from "../../../rules/feastClimax.js";
import { packForCast, packTaboosOf, requiredBanquetOf } from "../../../features/customsWiring.js";
import { ceremonyKindOfState, ceremonyVenue, isAtCeremonyVenue, isSupportedCeremony } from "../../../../../store/ceremonyKinds.js";
import { WEDDING_GIFT_TIERS } from "../../../rules/weddingFeast.js";
import { probeWeddingGift, probeWeddingRite, probeWeddingToast } from "../../../features/weddingFeast.js";
import { probeBiwuChallenge, probeClimaxFight, probeClimaxTalk, probeVariantRite } from "../../../features/feastVariant.js";
import { probeFuneralFeudFight, probeFuneralMourn, probeInheritance } from "../../../features/funeralFeud.js";
import { probeBanquetRound } from "../../../features/feastBanquet.js";

export const ENTRANCE_LABELS = Object.freeze({ participant: "参与者", artisan: "掌勺者", organizer: "组织者" });
export { CEREMONY_ENTRANCES };

// 一场盛事是哪一类：与主干入口共用 store/ceremonyKinds.js 的同一谓词（厨艺大赛、跑马会期不在此列）。
export const ceremonyKindOf = ceremonyKindOfState;

export function ceremonyConfigOf(id, cur) {
  const kind = ceremonyKindOf(id, cur);
  const district = cur?.cast?.district || "";
  if (kind === "wedding") return buildWeddingConfig({ id, district });
  if (kind === FUNERAL_KIND) return buildFuneralConfig({ id, district });
  if (kind) return buildVariantConfig(kind, { id, district });
  return null;
}

const KIND_LABEL = (kind) => (kind === "wedding" ? "成亲" : kind === FUNERAL_KIND ? "白事" : VARIANT_LABELS[kind] || "盛事");

// 正在办的盛事（不含跑马会期——那是切片 5 的会期界面）。
export function runningCeremonies(state) {
  const all = state?.varTree?.世界?.盛事 || {};
  return Object.entries(all)
    .filter(([id, cur]) => isSupportedCeremony(id, cur))
    .map(([id, cur]) => {
      const kind = ceremonyKindOf(id, cur);
      // here：人站在会场那间房门前（同据点别的房不算，会场界面只给身在会场的人看）
      return { id, kind, kindLabel: KIND_LABEL(kind), district: cur.cast?.district || "", here: isAtCeremonyVenue(state, id, cur) };
    });
}

function hostLine(kind, cast) {
  if (kind === "wedding") return `新人：${(cast.couple || []).join("、")}`;
  if (kind === FUNERAL_KIND) return `逝者：${cast.deceased}${cast.mourner ? ` · 孝子：${cast.mourner}` : ""}`;
  if (cast.coupleNames) return `主家：${cast.coupleNames.join("、")}`;
  return cast.protagonist ? `主家：${cast.protagonist}` : "";
}

// 压轴冲突：白事凶手灵堂（血债血偿）优先；其余读 cast.climax（债主堵门 / 宿敌行刺 / 暗流劫账）。
function climaxOf(state, kind, cur, config) {
  const live = isCeremonyBossLive(config, cur);
  const cast = cur.cast || {};
  // 白事「凶手灵堂」（FEAST-5b）：死者是你亲手害的横死（cast.killer === 玩家）。你登门吊唁时主丧一方
  // 眼功对你身法掩藏确定性判一次：识破即 feudSparked，血债血偿只能动武（handleFeudFight）。
  if (kind === FUNERAL_KIND && cast.violent && cast.killer === "玩家") {
    const sparked = Boolean(cast.feudSparked);
    return {
      type: "feud", live: sparked || live, resolved: Boolean(cast.feudResolved), sparked, mourned: Boolean(cast.mourned),
      title: "凶手灵堂 · 血债血偿",
      line: sparked
        ? `${cast.mourner || "主丧"}认出了你——${cast.deceased}是你亲手害的，灵前要你血债血偿`
        : `${cast.deceased}是你亲手害的。登门吊唁时，${cast.mourner || "主丧"}一方若眼尖识破，当场便是血债血偿`,
      foe: cast.mourner || "", talkBlock: { reason: "血债说不退" },
    };
  }
  const c = cast.climax;
  if (!c) return null;
  const base = { type: c.type, live, resolved: Boolean(c.resolved), talkBlock: c.resolved ? null : climaxTalkBlock(state, c) };
  if (c.type === "debt") return { ...base, title: "债主堵门", line: `${c.npc}拿着借据堵在门口，要你当众还清 ${climaxDemandSilver(c)} 两`, foe: c.npc, demand: climaxDemandSilver(c) };
  if (c.type === "assassin") return { ...base, title: "宿敌行刺", line: `宿敌${c.npc}${c.faction ? `（${c.faction}）` : ""}混在宾客里，等压轴动手`, foe: c.npc };
  if (c.type === "heist") return { ...base, title: "暗流抢礼金箱", line: `${c.label}（${c.kind}）盯上了礼金箱`, foe: c.label };
  return { ...base, title: "压轴冲突", line: c.npc || c.label || "", foe: c.npc || c.label || "" };
}

// 判门原因：各动作的 probe 不写账，只回「能不能办、为什么不能」，界面据此置灰写明原因。
// 读档里的残缺账目可能让某个 probe 抛错：界面只置灰写原因，不让整块面板炸掉。
const blockOf = (run) => {
  try {
    const probe = run();
    return probe?.pass ? null : probe?.refuse || "眼下办不了";
  } catch {
    return "这一项的账目残缺，暂时办不了";
  }
};

function actionsOf(state, id, kind, cur, climax) {
  const cast = cur.cast || {};
  const riteProbe = kind === "wedding" ? probeWeddingRite : probeVariantRite;
  const out = {
    sendRegards: state?.room?.name !== cast.district,
    banquet: blockOf(() => probeBanquetRound(state, { id })),
  };
  if (kind === "wedding") {
    out.gifts = WEDDING_GIFT_TIERS.map((t) => ({ label: t.label, amount: t.min, block: blockOf(() => probeWeddingGift(state, { id, amount: t.min })) }));
    out.giftedTotal = cur.giftedTotal || 0;
    out.toasts = [...(cast.couple || []), ...(cast.guests || [])].map((name) => ({
      name, done: (cur.toasted || []).includes(name), block: blockOf(() => probeWeddingToast(state, { id, target: name })),
    }));
  }
  if (kind === FUNERAL_KIND) {
    out.mourn = blockOf(() => probeFuneralMourn(state, { id }));
    out.inheritance = blockOf(() => probeInheritance(state, { id }));
    out.feud = blockOf(() => probeFuneralFeudFight(state, { id }));
  }
  // 比武招亲：比武段先「登台」打赢车轮战（handleBiwuChallenge 落 cast.gauntletWon），擂台仪程才放开。
  if (kind === "biwu") {
    out.biwu = { won: Boolean(cast.gauntletWon), challenge: cast.gauntletWon ? null : blockOf(() => probeBiwuChallenge(state, { id })) };
  }
  if (climax && climax.type !== "feud") {
    out.climaxTalk = blockOf(() => probeClimaxTalk(state, { id }));
    out.climaxFight = blockOf(() => probeClimaxFight(state, { id }));
  }
  out.rites = (currentStage(ceremonyConfigOf(id, cur), cur)?.rites || []).map((r) => ({
    id: r, done: cur.doneRites.includes(r), block: cur.doneRites.includes(r) ? null : blockOf(() => riteProbe(state, { id, riteId: r })),
  }));
  return out;
}

// 一场盛事的一帧界面数据。
export function ceremonyView(state, id) {
  const cur = state?.varTree?.世界?.盛事?.[id];
  const config = cur ? ceremonyConfigOf(id, cur) : null;
  if (!cur || !config) return null;
  const kind = ceremonyKindOf(id, cur);
  const cast = cur.cast || {};
  const stage = currentStage(config, cur);
  const stageIndex = cur.clock.stageIndex;
  const stageEnd = cur.clock.stageStartHour + (stage?.hours || 0);
  const map = ceremonyMap(cur.seed, config);
  const stageRoomOf = (name) => config.floors.find((f) => (f.rooms || []).includes(name)) || null;
  const cells = Object.entries(map.rooms).map(([name, r]) => {
    const owner = r.roomKind === "ceremony_stage" ? stageRoomOf(name) : null;
    const entrance = CEREMONY_ENTRANCES.find((e) => map.entrances[e] === name) || null;
    return {
      name, x: r.x, y: r.y, kind: r.roomKind, boss: Boolean(r.isBoss), entrance,
      stageLabel: owner?.label || null, open: isCeremonyRoomOpen(config, map, cur, name),
    };
  });
  const climax = climaxOf(state, kind, cur, config);
  const pack = packForCast(cast);
  const sideKind = kind === FUNERAL_KIND ? FUNERAL_KIND : kind;
  return {
    id, kind, kindLabel: KIND_LABEL(kind), title: config.displayName, district: cast.district || "",
    host: hostLine(kind, cast), guests: cast.guests || [],
    here: isAtCeremonyVenue(state, id, cur),
    venueRoom: ceremonyVenue(id, cur).inner || "",
    invitation: cast.invitation?.tier || null,
    status: cur.status,
    stages: config.floors.map((f, i) => ({
      id: f.id, label: f.label, hours: f.hours, rooms: f.rooms || [],
      phase: i < stageIndex ? "done" : i === stageIndex ? "current" : "upcoming",
      rites: (f.rites || []).map((r) => ({ id: r, done: cur.doneRites.includes(r) })),
    })),
    clock: { hour: cur.clock.hour, stageStart: cur.clock.stageStartHour, stageEnd, hoursLeft: Math.max(0, stageEnd - cur.clock.hour) },
    stageLabel: stage?.label || "",
    meters: config.meters.map((m) => ({ key: m.key, max: m.max, value: cur.meters[m.key] ?? m.start })),
    meterLog: (cur.meterLog || []).slice(-4),
    grid: { size: map.gridSize, cells, bossRoom: map.bossRoom, entrances: map.entrances },
    customs: pack ? { faction: pack.faction, taboos: packTaboosOf(pack, sideKind), banquet: requiredBanquetOf(pack, sideKind) } : null,
    climax,
    actions: actionsOf(state, id, kind, cur, climax),
    funeral: kind === FUNERAL_KIND ? { deceased: cast.deceased, burial: cast.burial || "", mourned: Boolean(cast.mourned), killerIsYou: cast.killer === "玩家", feudSparked: Boolean(cast.feudSparked) } : null,
  };
}
