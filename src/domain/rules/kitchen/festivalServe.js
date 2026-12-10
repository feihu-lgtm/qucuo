// 起灶统一 W3-1（QZ-7.1）：盛事掌勺上席接入统一上菜去处、菜库 dishStore 与评分三式。
// 铁律：确定性纯函数零 AI、零地宫插件耦合（只读 世界.盛事 与驻灶账）；
// 任一校验不过整批拒绝零状态，通过则统一扣减菜库份数与配酒、推进三巡账、结算同桌宾客点评与好感。
import { readStove, isServeDestination } from "./qizaoLedger.js";
import { dishTierName } from "../../data/items/tierNames.js";
import { scoreServeDish, serveBandOf } from "./serveRules.js";
import { deriveCulinaryProfile } from "./culinaryProfile.js";
import { isWineItem } from "./chefErrand.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { dayOfTime } from "../economy/pouch.js";
import { applyWrite, add, set } from "../state/applyWrite.js";
import { INITIAL_FAVORABILITY } from "../npc/npcAwareness.js";

export const FESTIVAL_SERVE_KEY = "festivalBanquet";
export const FESTIVAL_SERVE_LABEL = "盛事掌勺上席";
export const FESTIVAL_MAX_FOOD = 3;
export const FESTIVAL_BANQUET_ROUNDS = 3;
export const FESTIVAL_WINE_BONUS = 5;
export const FESTIVAL_OFFEND_ETIQUETTE_COST = 5;
export const FESTIVAL_OFFEND_FAVOR_PENALTY = 10;
export const FESTIVAL_WINE_TABOO_PENALTY = 15;

export const FESTIVAL_ROUND_LABELS = Object.freeze(["头巡", "二巡", "压轴三巡"]);

const NON_BANQUET_KINDS = new Set(["cookoff", "paoma"]);

const CEREMONY_KIND_LABELS = Object.freeze({
  wedding: "喜宴",
  shou: "寿宴",
  manyue: "满月席",
  baishi: "拜师宴",
  chushi: "出师宴",
  kaiye: "开业宴",
  funeral: "白事素席",
});

const FLAVOR_LABELS = Object.freeze({
  qingdan: "清鲜本味",
  mala: "麻辣劲道",
  suanla: "酸辣开胃",
  tiansuan: "糖醋酸甜",
  tian: "温润清甜",
  xianxiang: "咸鲜醇厚",
  jiachang: "家常豆瓣香",
  yuxiang: "鱼香回甜",
  jiangxiang: "酱香浓润",
  jiaoma: "椒麻爽口",
  hongyou: "红油喷香",
  zaoxiang: "醪糟微醺",
  guaiwei: "怪味奇巧",
  hula: "糊辣焦香",
});

const itemNameOf = (it) => (typeof it === "object" ? it?.name : it) || "";

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const roundLabelOf = (idx) => FESTIVAL_ROUND_LABELS[idx] || `第${idx + 1}巡`;

const ceremonyLabelOf = (ceremony, id = "") => {
  const kind = ceremony?.cast?.kind;
  if (kind && CEREMONY_KIND_LABELS[kind]) return CEREMONY_KIND_LABELS[kind];
  if (String(id).startsWith("wedding_")) return CEREMONY_KIND_LABELS.wedding;
  return "盛事席面";
};

const readBanquetLedger = (ceremony) => {
  const raw = ceremony?.banquet || {};
  return {
    round: clamp(Number(raw.round) || 0, 0, FESTIVAL_BANQUET_ROUNDS),
    mark: Number.isFinite(raw.mark) ? raw.mark : (ceremony?.cast?.dishSeqMark ?? 0),
    history: Array.isArray(raw.history) ? raw.history : [],
  };
};

/** 定位当前据点正在开办的盛事（跳过厨艺大赛与跑马会期）；指定 ceremonyId 时按 id 精确查找 */
export function resolveActiveFestival(state, ceremonyId = null) {
  const all = state?.varTree?.世界?.盛事 || {};
  if (ceremonyId) {
    const cur = all[ceremonyId];
    if (!cur) return { ok: false, reason: "查无这场盛事的席帖。" };
    if (cur.status !== "running") return { ok: false, reason: "这场盛事眼下未在办席。" };
    if (NON_BANQUET_KINDS.has(cur.cast?.kind)) return { ok: false, reason: "这处会场不走盛事掌勺席面。" };
    return { ok: true, id: ceremonyId, ceremony: cur };
  }
  const district = state?.room?.name || null;
  if (!district) return { ok: false, reason: "眼下不知身在何处，找不到开席的院落。" };
  for (const [id, cur] of Object.entries(all)) {
    if (!cur || cur.status !== "running") continue;
    if (NON_BANQUET_KINDS.has(cur.cast?.kind)) continue;
    if (cur.cast?.district === district) return { ok: true, id, ceremony: cur };
  }
  return { ok: false, reason: `${district}眼下没有正在开席的盛事。` };
}

/** 收集同桌宾客并按据点驻场名录补齐 NPC 档案，保证口味偏好与忌口逐人可查 */
export function extractFestivalDiners(ceremony, district, fallbackGuests = []) {
  const cast = ceremony?.cast || {};
  const names = [];
  const push = (n) => {
    const clean = String(n || "").trim();
    if (clean && !names.includes(clean)) names.push(clean);
  };
  push(cast.protagonist);
  for (const n of cast.coupleNames || cast.couple || []) push(n);
  for (const n of cast.guests || []) push(n);
  if (!names.length) {
    for (const n of fallbackGuests) push(n);
  }
  const residents = district ? getResidentNpcs(district) : [];
  const byName = new Map(residents.map((n) => [n.name, n]));
  return names.map((name) => ({ name, npc: byName.get(name) || null }));
}

/** 盛事单巡评分三式：复用 scoreServeDish（味型/技法/点名食材 + 心愿），叠加配酒与酒忌判定 */
export function scoreFestivalRound(lines, diners, wishes = {}) {
  const fulfilledWishes = new Set();
  const perDiner = (diners || []).map(({ name, npc }) => {
    const profile = deriveCulinaryProfile(npc || { name });
    const wish = wishes?.[name] || null;
    const hasWineTaboo = (profile.taboos || []).includes("酒");
    const dishScores = (lines || []).map(({ dish, wine }) => {
      const scored = scoreServeDish(
        { score: dish.base, techniqueId: dish.techniqueId, flavorId: dish.flavorId, materials: dish.materials },
        profile,
        wish,
      );
      const hits = [...scored.hits];
      const violations = [...scored.violations];
      let score = scored.score;
      let offended = scored.offended;
      let wineBonus = 0;
      if (wine) {
        if (hasWineTaboo) {
          score = Math.max(0, score - FESTIVAL_WINE_TABOO_PENALTY);
          violations.push(`配酒犯酒忌-${FESTIVAL_WINE_TABOO_PENALTY}`);
          offended = true;
        } else {
          wineBonus = FESTIVAL_WINE_BONUS;
          score = Math.min(100, score + wineBonus);
          hits.push(`配酒增香+${wineBonus}`);
        }
      }
      if (scored.wishBonus > 0) fulfilledWishes.add(name);
      return {
        seq: dish.seq,
        name: dish.name || "无名菜",
        flavorId: dish.flavorId || null,
        techniqueId: dish.techniqueId || null,
        wine: wine?.name || null,
        score,
        hits,
        violations,
        wishBonus: scored.wishBonus,
        wineBonus,
        offended,
      };
    });
    const total = dishScores.reduce((s, x) => s + x.score, 0);
    const avg = dishScores.length ? total / dishScores.length : 0;
    const bestDish = [...dishScores].sort((a, b) => b.score - a.score)[0] || null;
    const worstOffense = dishScores.find((d) => d.offended) || null;
    return {
      name,
      npc,
      profile,
      dishScores,
      avg,
      bestDish,
      worstOffense,
      offended: dishScores.some((x) => x.offended),
      wishHit: dishScores.some((x) => x.wishBonus > 0),
    };
  });

  const roundAvg = perDiner.length ? perDiner.reduce((s, d) => s + d.avg, 0) / perDiner.length : 0;
  const band = serveBandOf(Math.round(roundAvg));
  const offendedNames = perDiner.filter((d) => d.offended).map((d) => d.name);
  const meterDelta = clamp(Math.round((roundAvg - 50) / 5), -10, 20);
  return { perDiner, roundAvg, band, offendedNames, meterDelta, fulfilledWishes: [...fulfilledWishes] };
}

/** 江湖气宾客点评（确定性短评，随实评、忌口、心愿、配酒与人物脾性贴肉落笔，禁机械模板词） */
export function composeDinerCritique(dinerScore, { roundIndex = 0, ceremonyLabel = "盛事席面" } = {}) {
  const name = dinerScore?.name || "座上客";
  const best = dinerScore?.bestDish;
  const dishName = best?.name || "这巡热菜";
  const flavorNote = best?.flavorId ? FLAVOR_LABELS[best.flavorId] : null;
  const archetype = dinerScore?.npc?.archetype || "";
  const isMonk = (dinerScore?.profile?.taboos || []).includes("荤腥") && (dinerScore?.profile?.taboos || []).includes("酒");

  if (dinerScore?.offended) {
    const bad = dinerScore.worstOffense || best;
    const badName = bad?.name || dishName;
    const hasAlcoholIssue = (bad?.violations || []).some((v) => v.includes("酒"));
    const hasMeatIssue = (bad?.violations || []).some((v) => v.includes("荤"));
    if (isMonk && (hasMeatIssue || hasAlcoholIssue)) {
      return `${name}瞧见「${badName}」便敛袖搁箸，淡声道「出家人戒荤戒酒，这道菜贫僧动不得。」`;
    }
    if (hasAlcoholIssue) {
      return `${name}闻着酒气眉头一拧，把「${badName}」往前一推「我素来滴酒不沾，这席配得太莽撞了。」`;
    }
    if (hasMeatIssue) {
      return `${name}看清「${badName}」里的荤腥，脸色一沉「今日持素，这道菜还是撤下去吧。」`;
    }
    return `${name}刚尝一口「${badName}」便撂下筷子，沉声道「犯了我的忌口，掌勺的没打听清席上规矩。」`;
  }

  const avg = Number(dinerScore?.avg) || 0;
  const wine = best?.wine;
  if (dinerScore?.wishHit && avg >= 75) {
    return `${name}夹起一筷「${dishName}」眼角舒展，笑道「正合我方才惦记的那一口${flavorNote ? `，${flavorNote}` : ""}，灶上听进心里去了。」`;
  }
  if (avg >= 90) {
    if (archetype === "fierce") {
      return `${name}连动三筷「${dishName}」，击节赞道「火候掐得丝毫不差${wine ? `，再抿一口${wine}` : ""}，这场${ceremonyLabel}真叫人痛快。」`;
    }
    if (archetype === "proud") {
      return `${name}细品过「${dishName}」，难得颔首「${flavorNote || "火候与滋味"}俱在分寸里，算得上今夜${roundLabelOf(roundIndex)}的压场菜。」`;
    }
    return `${name}趁热尝过「${dishName}」，眉眼带笑「锅气足、滋味透${wine ? `，配这壶${wine}更显温润` : ""}，这一巡给足了主家体面。」`;
  }
  if (avg >= 75) {
    if (archetype === "gentle") {
      return `${name}慢条斯理抿着汤汁，温声道「「${dishName}」鲜味走得稳当${wine ? `，佐着${wine}正好解腻` : ""}，吃着熨帖。」`;
    }
    return `${name}尝罢「${dishName}」连连点头「${flavorNote ? `${flavorNote}拿捏得准，` : ""}趁热吃最见功力，掌勺手艺没得说。」`;
  }
  if (avg >= 60) {
    return `${name}夹了两筷「${dishName}」，神色平和「滋味端正，垫肚子下酒都妥帖，对得起这台${ceremonyLabel}。」`;
  }
  return `${name}挑了半筷「${dishName}」便放缓了动作，轻叹道「火候略欠几分灵气，${roundLabelOf(roundIndex)}只算勉强过得去。」`;
}

/** 拼装盛事上席 AI 事实种子（喂 festivalBanquet.beat，不含机械模板词与说教腔） */
export function formatFestivalServeFacts({
  district,
  ceremonyLabel,
  roundIndex,
  lines,
  scored,
  critiques,
  secondMeterKey,
}) {
  const roundLabel = roundLabelOf(roundIndex);
  const dishSummary = (lines || [])
    .map(({ dish, wine }) => `「${dish.name}」${dish.techniqueId ? `（${dish.techniqueId}）` : ""}${wine ? `佐${wine.name}` : ""}`)
    .join("、");
  const pleased = scored.perDiner.filter((d) => !d.offended && d.avg >= 60).map((d) => d.name);
  const parts = [
    `地点与席面：${district || "本地"}·${ceremonyLabel}（${roundLabel}）`,
    `掌勺端上：${dishSummary}`,
    `席面实评：均分 ${Math.round(scored.roundAvg)}（${dishTierName(scored.band.label)}）${scored.meterDelta !== 0 ? `，${secondMeterKey || "席面口碑"}${scored.meterDelta > 0 ? "+" : ""}${scored.meterDelta}` : ""}`,
    pleased.length ? `吃得称心的宾客：${pleased.join("、")}` : "",
    scored.offendedNames.length
      ? `犯忌动怒的宾客：${scored.offendedNames.join("、")}（礼数 -${FESTIVAL_OFFEND_ETIQUETTE_COST * scored.offendedNames.length}，好感 -${FESTIVAL_OFFEND_FAVOR_PENALTY}）`
      : "满桌无人犯忌",
    ...(critiques || []).slice(0, 3).map((c) => `宾客口风：${c.text}`),
  ].filter(Boolean);
  return parts.join("\n");
}

/** 构造「盛事掌勺上席」统一上菜去处（严格满足 isServeDestination 契约） */
export function makeFestivalServeDestination({ ceremonyId = null } = {}) {
  return {
    key: FESTIVAL_SERVE_KEY,
    label: FESTIVAL_SERVE_LABEL,
    maxFood: FESTIVAL_MAX_FOOD,
    wineRule: "optional",
    settle(state, picks) {
      const refuse = (text) => ({
        changes: {},
        logs: [{ t: "err", text: `  ${text}` }],
        served: [],
        critiques: [],
        facts: "",
      });

      const resolved = resolveActiveFestival(state, ceremonyId);
      if (!resolved.ok) return refuse(resolved.reason);
      const { id, ceremony } = resolved;
      const district = ceremony.cast?.district || null;
      if (district && state?.room?.name !== district) {
        return refuse(`人不在${district}席前，热菜端不到桌上。`);
      }

      const banquet = readBanquetLedger(ceremony);
      if (banquet.round >= FESTIVAL_BANQUET_ROUNDS) {
        return refuse("三巡已毕，这台宴席收得圆满了。");
      }

      const list = Array.isArray(picks) ? picks : [];
      if (!list.length) return refuse("手里还没端菜，空盘子可上不得席。");
      if (list.length > FESTIVAL_MAX_FOOD) {
        return refuse(`一巡至多端上 ${FESTIVAL_MAX_FOOD} 道菜，再多桌子摆不下。`);
      }

      const stove = readStove(state?.varTree);
      const inv = Array.isArray(state?.inv) ? state.inv : [];
      const dishUsage = new Map();
      const wineUsedIndices = new Set();
      const lines = [];

      for (const pick of list) {
        const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
        if (!dish) return refuse(`菜库里找不见第 ${pick?.seq ?? "？"} 样菜。`);
        const needPortions = (dishUsage.get(dish.seq) || 0) + 1;
        if (needPortions > (dish.portions || 1)) {
          return refuse(`「${dish.name}」份数不够这一巡分派。`);
        }
        dishUsage.set(dish.seq, needPortions);

        let wine = null;
        if (pick?.wine) {
          const idx = inv.findIndex((it, i) => !wineUsedIndices.has(i) && itemNameOf(it) === pick.wine);
          if (idx < 0) return refuse(`行囊里没有多余的「${pick.wine}」可斟。`);
          if (!isWineItem(inv[idx])) return refuse(`「${pick.wine}」不是酒水，配不得席面。`);
          wineUsedIndices.add(idx);
          wine = { name: pick.wine, index: idx };
        }
        lines.push({ pick, dish, wine });
      }

      const fallbackGuests = list.map((p) => p?.guest).filter(Boolean);
      const diners = extractFestivalDiners(ceremony, district, fallbackGuests);
      if (!diners.length) {
        return refuse("席上尚未落座宾客，先等东家请齐人再开巡。");
      }

      const scored = scoreFestivalRound(lines, diners, stove.wishes);
      const roundIndex = banquet.round;
      const nextRound = roundIndex + 1;
      const ceremonyLabel = ceremonyLabelOf(ceremony, id);
      const secondMeterKey = Object.keys(ceremony.meters || {}).find((k) => k !== "礼数") || null;
      const day = dayOfTime(state?.time);

      const critiques = scored.perDiner.map((d) => ({
        guest: d.name,
        avg: Math.round(d.avg),
        offended: d.offended,
        text: composeDinerCritique(d, { roundIndex, ceremonyLabel }),
      }));

      const facts = formatFestivalServeFacts({
        district,
        ceremonyLabel,
        roundIndex,
        lines,
        scored,
        critiques,
        secondMeterKey,
      });

      const dishNames = lines.map((l) => l.dish.name);
      const wineNames = lines.filter((l) => l.wine).map((l) => l.wine.name);
      const maxSeq = lines.reduce((m, l) => Math.max(m, l.dish.seq || 0), banquet.mark);

      const changes = {
        time: (Number(state?.time) || 0) + 1,
        varTree: (prev) => {
          const curStove = readStove(prev);
          const dishStore = curStove.dishStore
            .map((d) => {
              const used = dishUsage.get(d.seq) || 0;
              return used > 0 ? { ...d, portions: Math.max(0, (d.portions || 1) - used) } : d;
            })
            .filter((d) => d.portions > 0);

          const wishes = { ...curStove.wishes };
          for (const guest of scored.fulfilledWishes) {
            if (wishes[guest]) delete wishes[guest];
          }

          const roundEntry = {
            day,
            destination: FESTIVAL_SERVE_KEY,
            ceremonyId: id,
            round: nextRound,
            dishes: dishNames,
            wines: wineNames,
            score: Math.round(scored.roundAvg),
            band: scored.band.label,
            offended: scored.offendedNames,
          };

          const prevWorld = prev?.世界 || {};
          const prevEvents = prevWorld.盛事 || {};
          const latestCeremony = prevEvents[id] || ceremony;
          const lb = readBanquetLedger(latestCeremony);
          const nextBanquet = {
            round: Math.min(FESTIVAL_BANQUET_ROUNDS, lb.round + 1),
            mark: Math.max(lb.mark, maxSeq),
            history: [
              ...lb.history,
              {
                round: lb.round + 1,
                dishSeqs: lines.map((l) => l.dish.seq),
                dishNames,
                wineNames,
                roundAvg: Math.round(scored.roundAvg * 10) / 10,
                offended: scored.offendedNames,
                critiques: critiques.map((c) => ({ guest: c.guest, text: c.text })),
              },
            ].slice(-FESTIVAL_BANQUET_ROUNDS),
          };

          let nextMeters = latestCeremony.meters ? { ...latestCeremony.meters } : undefined;
          if (nextMeters) {
            if (scored.offendedNames.length && typeof nextMeters.礼数 === "number") {
              nextMeters.礼数 = clamp(nextMeters.礼数 - FESTIVAL_OFFEND_ETIQUETTE_COST * scored.offendedNames.length, 0, 100);
            }
            if (secondMeterKey && scored.meterDelta !== 0 && typeof nextMeters[secondMeterKey] === "number") {
              nextMeters[secondMeterKey] = clamp(nextMeters[secondMeterKey] + scored.meterDelta, 0, 100);
            }
          }

          const updatedCeremony = {
            ...latestCeremony,
            banquet: nextBanquet,
            ...(nextMeters ? { meters: nextMeters } : {}),
          };

          let vt = {
            ...(prev || {}),
            世界: {
              ...prevWorld,
              驻灶: {
                ...(prevWorld.驻灶 || {}),
                dishStore,
                wishes,
                roundLog: [...curStove.roundLog, roundEntry],
              },
              盛事: {
                ...prevEvents,
                [id]: updatedCeremony,
              },
            },
          };

          for (const d of scored.perDiner) {
            const delta = d.offended ? -FESTIVAL_OFFEND_FAVOR_PENALTY : (d.avg >= 60 ? scored.band.favor : 0);
            if (!delta) continue;
            const existing = vt.角色?.[d.name]?.好感度;
            const write = typeof existing === "number"
              ? add(["角色", d.name, "好感度"], delta)
              : set(["角色", d.name, "好感度"], Math.max(0, INITIAL_FAVORABILITY + delta));
            vt = applyWrite({ varTree: vt }, write).state.varTree;
          }
          return vt;
        },
      };

      const wineIdxs = [...wineUsedIndices].sort((a, b) => b - a);
      if (wineIdxs.length) {
        changes.inv = (prev) => {
          const next = [...(prev || [])];
          for (const idx of wineIdxs) if (idx >= 0 && idx < next.length) next.splice(idx, 1);
          return next;
        };
      }

      const dishText = dishNames.map((n) => `「${n}」`).join("、");
      const wineText = wineNames.length ? ` · 佐${wineNames.map((w) => `「${w}」`).join("、")}` : "";
      const offendText = scored.offendedNames.length ? ` · 犯忌：${scored.offendedNames.join("、")}` : "";
      const logs = [
        {
          t: "stat",
          text: `  ${ceremonyLabel}${roundLabelOf(roundIndex)}上席：呈${dishText}${wineText} · 席面实评 ${Math.round(scored.roundAvg)}（${dishTierName(scored.band.label)}）${offendText}`,
        },
        ...critiques.slice(0, 3).map((c) => ({ t: "sys", text: `  ${c.text}` })),
      ];

      return {
        changes,
        logs,
        ceremonyId: id,
        round: nextRound,
        roundAvg: Math.round(scored.roundAvg * 10) / 10,
        band: scored.band,
        meterDelta: scored.meterDelta,
        offendedNames: scored.offendedNames,
        served: lines.map((l) => ({ seq: l.dish.seq, dish: l.dish.name, wine: l.wine?.name || null })),
        critiques,
        facts,
      };
    },
  };
}

export const FESTIVAL_SERVE_DESTINATION = makeFestivalServeDestination();
export const FESTIVAL_SERVE_DESTINATION_VALID = isServeDestination(FESTIVAL_SERVE_DESTINATION);
