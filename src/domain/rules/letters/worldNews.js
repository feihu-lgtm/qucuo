// MAIL-6a 江湖大事回响与说书人采风（设计稿《鸿雁千里与活世界书信系统合稿终版》§8.1、§九#7）：
// 覆盖八类江湖大事 + 说书人采风定调：
//   1. 熟人身故（生死簿新增 → 亲友丧讯 + 吊唁行程）
//   2. 局势升级（狼曲走廊定局 → 巴桑按四解法寄绝交信或土烧信）
//   3. 盛事与赛会（跑马夺魁 → 笑敖吐槽庄家赔惨并附黑市情报；各地喜事主家或受邀宾客里的熟人来信相请）
//   4. 市井大案（玩家袖手旁观之案 → 受害者亲友点破）
//   5. 宿敌动向（宿敌出没落追踪行程 / 斩宿敌后熟人贺喜与燕绾烟分战利品）
//   6. 门派大事（五仙保冠龙汐月谢礼 / 五仙失冠易主燕绾烟密报荒庙《银冠余烬》）
//   7. 分号与生意（开新分号元朵朵剪彩 + 苏唐《开张避坑小账本》 / 分号急报与酒窖酸败）
//   8. 天时异象（大雪封山 / 灾年粮贵 → 福贵急信《百味施粥账》，且封山期远信延迟 +1 日）
//   9. 茶楼说书人采风（跑马夺魁 / 斩宿敌 / 压轴胜出后寄茶资 2 两请定调外号版本）
// 硬护栏：事发 1–2 日内触发、同事至多两人报（MAX_REPORTERS_PER_EVENT = 2）、亲历只收后话信、死人不写信。
// 纯函数、确定性、零 AI。
import { HOURS_PER_DAY } from "../time/calendar.js";
import { SHOP_SITE_BY_KEY } from "../kitchen/foodNetwork.js";
import { isOutlawName } from "../../data/livingWorld/outlawGroups.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { isBeast } from "../../data/npc/beastNames.js";
import { COMPANION_PROFILES } from "../../data/npc/companionProfiles.js";
import { travelingCompanionKeys, unlockedCompanionKeyByName } from "../companion/companion.js";
import { ceremonyFacts, ceremonyKnownVia, runningCeremonies } from "../festival/ceremonyKnowledge.js";

export const MAX_REPORTERS_PER_EVENT = 2;
export const SNOWSTORM_DELAY_TICKS = HOURS_PER_DAY; // 大雪封山远信延迟 +1 日

const dayOf = (t) => Math.floor((Number(t) || 0) / HOURS_PER_DAY);

function isDead(varTree, name) {
  const st = varTree?.世界?.生死?.[name]?.status;
  return st === "dead" || st === "dying";
}

function liveKnown(varTree) {
  const known = Array.isArray(varTree?.世界?.已认识人物) ? varTree.世界.已认识人物 : [];
  return known.filter((n) => n && !isDead(varTree, n));
}

const NON_HUMAN_NAMES = (() => {
  const names = new Set(["大公鸡"]);
  for (const list of Object.values(RESIDENT_NPCS || {})) {
    for (const n of list || []) {
      if (n?.name && (n.beast || n.cannotSpeak)) names.add(n.name);
    }
  }
  for (const prof of Object.values(COMPANION_PROFILES || {})) {
    if (prof?.beastName) names.add(prof.beastName);
  }
  return names;
})();

function ineligibleSenders(state) {
  const blocked = new Set(NON_HUMAN_NAMES);
  for (const n of state?.room?.npcs || []) {
    if (!n?.name) continue;
    // 同室 NPC（就在身边）与禽畜/不能言语者不发飞鸽来信
    blocked.add(n.name);
  }
  const cs = state?.companionState;
  if (cs) {
    const traveling = new Set(travelingCompanionKeys(cs));
    const known = Array.isArray(state?.varTree?.世界?.已认识人物) ? state.varTree.世界.已认识人物 : [];
    for (const name of known) {
      const key = unlockedCompanionKeyByName(cs, name);
      if (key && traveling.has(key)) blocked.add(name);
    }
    for (const [key, entry] of Object.entries(cs)) {
      if (traveling.has(key) || (entry?.unlocked && (entry?.active || entry?.reserve) && !entry?.stationed)) {
        if (entry?.label) blocked.add(entry.label);
        if (entry?.data?.name) blocked.add(entry.data.name);
      }
    }
  }
  return blocked;
}

function pickReporters(varTree, preferred = [], exclude = new Set(), blocked = new Set()) {
  const known = liveKnown(varTree).filter((n) => !exclude.has(n) && !blocked.has(n));
  const roles = varTree?.角色 || {};
  const out = [];
  for (const name of preferred) {
    if (name && !exclude.has(name) && !blocked.has(name) && !isDead(varTree, name) && known.includes(name) && !out.includes(name)) {
      out.push(name);
      if (out.length >= MAX_REPORTERS_PER_EVENT) return out;
    }
  }
  const rest = known
    .filter((n) => !out.includes(n) && !roles[n]?.生气状态)
    .sort((a, b) => (Number(roles[b]?.好感度) || 0) - (Number(roles[a]?.好感度) || 0));
  for (const n of rest) {
    out.push(n);
    if (out.length >= MAX_REPORTERS_PER_EVENT) break;
  }
  return out;
}

// 天时异象：大雪封山是否正在生效（供 inbound.js 对远信叠加 +1 日延迟）
export function isSnowstormSealed(state) {
  const sits = state?.varTree?.世界?.活世界?.situations || {};
  for (const list of Object.values(sits)) {
    if (Array.isArray(list) && list.some((s) => s?.id === "sit_snowstorm_seal")) return true;
  }
  const flags = state?.flags || [];
  return flags.includes("sit_snowstorm_seal") || flags.includes("snowstorm_sealed");
}

// 八类江湖大事 + 说书人采风扫描入口（供 reasons.js collectLetterReasons 消费）
export function scanWorldNewsReasons(state) {
  const varTree = state?.varTree || {};
  const world = varTree.世界 || {};
  const memory = world.信件记忆 || {};
  const flags = Array.isArray(state?.flags) ? state.flags : [];
  const time = Number(state?.time) || 0;
  const day = dayOf(time);
  const out = [];
  const blockedSenders = ineligibleSenders(state);

  const pushCandidate = (c) => {
    if (!c?.npcName || isDead(varTree, c.npcName) || blockedSenders.has(c.npcName)) return;
    if (c.reasonKey && memory[c.reasonKey] != null) return;
    out.push(c);
  };

  const funeralIdOf = (deceased) => runningCeremonies(varTree)
    .find(([, cur]) => cur?.cast?.kind === "funeral" && cur.cast.deceased === deceased)?.[0] || null;

  // ── 1. 熟人身故（生死簿近 2 日新增 → 丧讯单列 urgent + 吊唁行程；恶徒伏诛不发丧讯） ──
  const deathBook = world.生死 || {};
  const playerName = state?.char?.name || "你";
  for (const [deceased, rec] of Object.entries(deathBook)) {
    if (!rec || (rec.status !== "dead" && rec.status !== "dying")) continue;
    if (rec.villain || rec.beast || isOutlawName(deceased) || isBeast(deceased)) continue;
    const evDay = dayOf(rec.turn);
    if (day < evDay || day - evDay > 2) continue;
    const reporters = pickReporters(varTree, [rec.kin, "苏唐", "老孙"].filter(Boolean), new Set([deceased]), blockedSenders);
    const killerLabel = rec.killer === "玩家" ? playerName : rec.killer;
    for (const rep of reporters) {
      const violent = Boolean(rec.violent || rec.killer);
      const summary = violent
        ? `${deceased}在${rec.place || "外头"}遇害身亡，${killerLabel ? `传闻凶手与${killerLabel}有关，` : ""}亲友定于明日设灵，邀你前往吊唁`
        : `${deceased}于${rec.place || "故里"}病逝，灵堂已设，特致丧讯邀你送最后一程`;
      pushCandidate({
        npcName: rep,
        reason: "obituary",
        reasonKey: `world_event:obituary:${deceased}:${rep}`,
        facts: { eventType: "bereavement", deceased, place: rec.place || "鱼定村", summary },
        ...(rec.relic ? { giftItem: { ...rec.relic, tags: ["遗物"] }, gifts: [{ ...rec.relic, tags: ["遗物"] }] } : {}),
        itinerary: { kind: "funeral", district: rec.place || "鱼定村", note: `${deceased}吊唁`, startAt: time + 6, endAt: time + HOURS_PER_DAY * 2,
          // 这位熟人的白事若已开办，丧讯即是这场白事的知会：约会条目带 ceremonyId，行程并进那场白事
          ...(funeralIdOf(deceased) ? { ceremonyId: funeralIdOf(deceased) } : {}) },
      });
    }
  }

  // ── 2. 局势升级：狼曲走廊定局（对齐 corridorHub.js 真实账本 世界.局势枢纽.langqu_corridor 与 flags） ──
  const ws = world.活世界?.worldStates || {};
  const hubLangqu = world.局势枢纽?.langqu_corridor || null;
  const hubResolved = hubLangqu?.stage === "resolved" && hubLangqu.resolutionId
    && (hubLangqu.resolutionDay == null || (day >= Number(hubLangqu.resolutionDay) && day - Number(hubLangqu.resolutionDay) <= 2));
  const HUB_OPT_MAP = {
    o_player_broker: "brokered",
    o_tusi_enforce: "tusi",
    o_langqu_raid: "force",
    o_caravan_escort: "truce",
  };
  const corridorOutcome = (hubResolved && HUB_OPT_MAP[hubLangqu.resolutionId])
    || (flags.includes("hub_langqu_corridor_o_player_broker") || ws.ws_langqu_brokered ? "brokered"
      : (flags.includes("hub_langqu_corridor_o_langqu_raid") || ws.ws_langqu_force || flags.includes("langqu_resolved_force")) ? "force"
        : (flags.includes("hub_langqu_corridor_o_tusi_enforce") || ws.ws_langqu_tusi || flags.includes("langqu_resolved_tusi")) ? "tusi"
          : (flags.includes("hub_langqu_corridor_o_caravan_escort") || ws.ws_langqu_truce || flags.includes("langqu_resolved_truce")) ? "truce"
            : null);
  if (corridorOutcome) {
    const reporters = pickReporters(varTree, ["巴桑", "陈狐飞"], new Set(), blockedSenders);
    for (const rep of reporters) {
      const isBasang = rep === "巴桑";
      const summary = isBasang
        ? (corridorOutcome === "tusi"
          ? "狼曲走廊既按土司衙门规矩定局，你我道不同不相为谋，这封绝交信权作两清"
          : corridorOutcome === "brokered"
            ? "狼曲与熊山口走通了暗账分利这条第四路，捎来一壶土烧酒，敬你居中周旋的本事"
            : "狼曲走廊风波已定，山道重开，顺手寄一壶土烧问候近况，若日后愿寻第四条野路子再来找我")
        : `狼曲走廊局势既定（${corridorOutcome}），茶马商道货脚已见松动，特来报一声行市变化`;
      pushCandidate({
        npcName: rep,
        reason: "rumor",
        reasonKey: `world_event:corridor:${corridorOutcome}:${rep}`,
        facts: { eventType: "corridor", outcome: corridorOutcome, summary },
        ...(isBasang && corridorOutcome !== "tusi" ? { giftItem: { name: "康巴土烧", quality: "绿", category: "misc", tags: ["心意"] } } : {}),
      });
    }
  }

  // ── 3. 盛事与赛会：跑马夺魁（笑敖吐槽庄家赔惨并附黑市情报） ──
  const champions = world.跑马赛绩?.总魁 || {};
  for (const [seasonKey, champ] of Object.entries(champions)) {
    if (!champ) continue;
    const isPlayerWin = champ.isPlayer || champ.winner === state?.char?.name || champ.winner === "主角";
    const evDay = champ.day != null ? Number(champ.day) : day;
    if (day - evDay > 2) continue;
    const reporters = pickReporters(varTree, ["笑敖", "梅朵"], new Set(), blockedSenders);
    for (const rep of reporters) {
      const summary = rep === "笑敖"
        ? (isPlayerWin
          ? `你这一回跑马夺魁把台下庄家赔得底朝天，我笑得直拍大腿——顺手附一条黑市暗货风声当作贺礼`
          : `本届跑马大会由${champ.winner || "黑马骑手"}夺魁，庄家盘口翻了车，黑市近两日有不少急出奇货`)
        : (isPlayerWin
          ? `跑马大会夺魁的消息传遍大草甸，亲历赛场还不尽兴，特致后话贺你扬名`
          : `本届跑马大会落幕，${champ.winner || "冠军"}拔得头筹，下届草甸再战`);
      pushCandidate({
        npcName: rep,
        reason: isPlayerWin ? "good_news" : "rumor",
        reasonKey: `world_event:paoma_champ:${seasonKey}:${rep}`,
        facts: { eventType: "paoma_champion", seasonKey, isPlayerWin, summary },
      });
    }
  }

  // ── 3b. 盛事请柬：各地在办的喜事与五种变体。玩家不全知——主家或受邀宾客里有熟人，才有人来信相请；
  // 没有熟人就没人告诉你，只能自己撞见。白事走上面的丧讯，拜师 / 出师是自家的事，都不在此列；
  // 人已在当地（亲眼看得见）或已经知道的不再寄。只寄一封：主家优先，其次宾客里好感最高的熟人。
  const knownAlive = new Set(liveKnown(varTree));
  const roles = varTree?.角色 || {};
  for (const [id, cur] of runningCeremonies(varTree)) {
    if (cur.cast.kind === "funeral" || cur.cast.playerCentered) continue;
    if (ceremonyKnownVia(varTree, id, cur) || state?.room?.name === cur.cast.district) continue;
    const opened = Number(cur.startHour ?? cur.clock?.hour);
    if (Number.isFinite(opened) && day - dayOf(opened) > 1) continue;
    const facts = ceremonyFacts(id, cur, varTree);
    const eligible = (n) => knownAlive.has(n) && !blockedSenders.has(n);
    const host = facts.hosts.find(eligible);
    const guest = facts.guests.filter(eligible)
      .sort((a, b) => (Number(roles[b]?.好感度) || 0) - (Number(roles[a]?.好感度) || 0))[0];
    const rep = host || guest;
    if (!rep) continue;
    const summary = host
      ? `${facts.cause}，酒席设在${facts.place}，正在办，特来信请你去吃杯酒`
      : `${rep}受邀去${facts.place}赴${facts.title}（${facts.cause}），来信问你去不去`;
    pushCandidate({
      npcName: rep,
      reason: "good_news",
      reasonKey: `world_event:ceremony:${id}:${rep}`,
      facts: { eventType: "ceremony_invite", ceremonyId: id, title: facts.title, cause: facts.cause, place: facts.place, host: facts.hosts.join("、"), hostTitle: facts.hostTitle, fromHost: Boolean(host), summary },
      itinerary: { kind: "feast", district: facts.district, inner: facts.inner, note: facts.title, startAt: time, endAt: time + HOURS_PER_DAY, ceremonyId: id },
    });
  }

  // ── 4. 市井大案：玩家袖手旁观之案（对齐 streetCrime.js closeCrime 写入的 事件录 + 市井恶行.grudges） ──
  const grudgesById = new Map(
    (Array.isArray(world.市井恶行?.grudges) ? world.市井恶行.grudges : [])
      .filter((g) => g?.crimeId)
      .map((g) => [g.crimeId, g]),
  );
  const eventCrimes = (Array.isArray(world.事件录) ? world.事件录 : [])
    .filter((ev) => ev?.kind === "市井恶行" && /袖手旁观/.test(ev.text || ""))
    .map((ev) => {
      const g = grudgesById.get(ev.id);
      return {
        id: ev.id,
        day: ev.day,
        turn: ev.turn,
        outcome: "bystander",
        place: ev.district || "街市",
        perp: g?.a || null,
        victim: g?.b || null,
        text: ev.text || "",
      };
    });
  const legacyCrimes = (Array.isArray(world.市井恶行?.history) ? world.市井恶行.history : []).filter((ev) => ev?.outcome === "bystander");
  const seenCrimeIds = new Set();
  for (const ev of [...eventCrimes, ...legacyCrimes]) {
    if (!ev) continue;
    const cid = ev.id || `d${ev.day ?? dayOf(ev.turn)}`;
    if (seenCrimeIds.has(cid)) continue;
    seenCrimeIds.add(cid);
    const evDay = ev.day != null ? Number(ev.day) : dayOf(ev.turn);
    if (day < evDay || day - evDay > 2) continue;
    const rawText = String(ev.text || "");
    const victimName = ev.victim || "苦主";
    const perpName = ev.perp || "歹徒";
    const crimeResult = /挣脱跑了/.test(rawText) || ev.result === "escaped"
      ? "escaped"
      : (/拼死打退|打退了/.test(rawText) || ev.winner === "victim" || ev.result === "repelled")
        ? "repelled"
        : "harmed";
    const summary = crimeResult === "escaped"
      ? `${ev.place || "街市"}那桩恶行你明明在场却袖手旁观，幸亏${victimName}机灵趁隙挣脱跑了，可街坊们都在议论你见死不救`
      : crimeResult === "repelled"
        ? `${ev.place || "街市"}那桩恶行你明明在场却袖手旁观，多亏${victimName}拼死打退了${perpName}，可你站在一旁不动手的事乡里人都看在眼里`
        : `${ev.place || "街市"}那桩恶行你明明在场却袖手旁观，${victimName}吃了大亏，这笔账乡里人都看在眼里`;
    const reporters = pickReporters(varTree, [ev.kin, ev.victim, "老孙"].filter(Boolean), new Set([ev.perp].filter(Boolean)), blockedSenders);
    for (const rep of reporters) {
      pushCandidate({
        npcName: rep,
        reason: "rumor",
        reasonKey: `world_event:crime_bystander:${cid}:${rep}`,
        facts: {
          eventType: "street_crime",
          crimeId: ev.id || null,
          crimeResult,
          ...(rawText ? { outcomeText: rawText } : {}),
          summary,
        },
      });
    }
  }

  // ── 5. 宿敌动向：宿敌出没（urgent 追踪） / 斩宿敌（熟人贺喜 + 燕绾烟分战利品） ──
  const nemesisBook = world.宿敌谱 || {};
  for (const [faction, pack] of Object.entries(nemesisBook)) {
    for (const [eid, entry] of Object.entries(pack?.entries || {})) {
      if (!entry) continue;
      const nemName = entry.name || entry.npcName || eid;
      if (entry.status === "dead") {
        const slainDay = entry.slainDay != null ? Number(entry.slainDay) : dayOf(entry.slainAt ?? time);
        if (day - slainDay <= 2) {
          const reporters = pickReporters(varTree, ["燕绾烟", "呼延雪"], new Set([nemName]), blockedSenders);
          for (const rep of reporters) {
            const isYan = rep === "燕绾烟";
            pushCandidate({
              npcName: rep,
              reason: "good_news",
              reasonKey: `world_event:nemesis_slain:${eid}:${rep}`,
              facts: {
                eventType: "nemesis_slain",
                nemesis: nemName,
                summary: isYan
                  ? `宿敌${nemName}既已伏诛，我顺手替你摸了件散落战利品捎来，省得便宜了外人`
                  : `闻听你亲手斩了宿敌${nemName}，替江湖除一大害，特来致贺，顺带提醒提防其亲党反扑`,
              },
              ...(isYan ? { giftItem: { name: "宿敌残囊战利品", quality: "蓝", category: "misc", tags: ["心意"] } } : {}),
            });
          }
        }
      } else if (entry.status === "active" && entry.sightedDistrict) {
        const seenDay = entry.sightedDay != null ? Number(entry.sightedDay) : day;
        if (day - seenDay <= 2) {
          const reporters = pickReporters(varTree, ["陈狐飞", "苏唐"], new Set([nemName]), blockedSenders);
          for (const rep of reporters.slice(0, 1)) {
            pushCandidate({
              npcName: rep,
              reason: "urgent",
              reasonKey: `world_event:nemesis_sighted:${eid}:d${seenDay}:${rep}`,
              facts: {
                eventType: "nemesis_sighted",
                nemesis: nemName,
                district: entry.sightedDistrict,
                summary: `急报：${faction}宿敌${nemName}近日在${entry.sightedDistrict}现身打听你下落，务必提防或抢先截杀`,
              },
              itinerary: { kind: "urgent", district: entry.sightedDistrict, note: `追踪宿敌${nemName}`, startAt: time + 4, endAt: time + HOURS_PER_DAY * 2 },
            });
          }
        }
      }
    }
  }

  // ── 6. 门派大事：五仙易主 / 五仙失冠 / 保冠 ──
  const wuxianLost = flags.includes("wuxian_chiwu_crowned") || flags.includes("wuxian_crown_lost");
  const wuxianKept = flags.includes("wuxian_holy_oath") && !wuxianLost;
  if (wuxianLost) {
    const reporters = pickReporters(varTree, ["燕绾烟", "龙汐月"], new Set(), blockedSenders);
    for (const rep of reporters) {
      pushCandidate({
        npcName: rep,
        reason: "rumor",
        reasonKey: `world_event:wuxian_lost:${rep}`,
        facts: {
          eventType: "wuxian_sect",
          branch: "lost_crown",
          summary: rep === "燕绾烟"
            ? "五仙教失冠易主，荒庙夜里频见旧部暗影，龙汐月那边似有《银冠余烬》后手，你速来一探"
            : "五仙教生变失冠，教中旧部四散，切莫轻信新主传言",
        },
      });
    }
  } else if (wuxianKept) {
    const reporters = pickReporters(varTree, ["龙汐月"], new Set(), blockedSenders);
    for (const rep of reporters.slice(0, 1)) {
      pushCandidate({
        npcName: rep,
        reason: "good_news",
        reasonKey: `world_event:wuxian_kept:${rep}`,
        facts: {
          eventType: "wuxian_sect",
          branch: "kept_crown",
          summary: "五仙教银冠稳固，此番多亏你力挽狂澜，备了一份五仙秘制解毒香丸聊表谢意",
        },
        giftItem: { name: "五仙秘制解毒香丸", quality: "蓝", category: "misc", tags: ["谢礼"] },
      });
    }
  }

  // ── 7. 分号与生意：开新分号贺信 / 旧账本急报 / 酒窖酸败 ──
  // 注：真实分号 世界.食业.shops 的欠租求援信与回店行程已由 foodNetwork.js（settleFoodNetwork）单口权威发出，
  // 此处仅保留新分号开张贺信、旧结构 食业网.branches 兼容与酒窖酸败急报，杜绝双发或丢行程。
  const foodNet = world.食业 || {};
  const realBranches = Object.entries(foodNet.shops || {}).map(([siteKey, shop]) => {
    const site = SHOP_SITE_BY_KEY[siteKey] || SHOP_SITE_BY_KEY[shop?.siteKey];
    const mgr = shop?.managerId ? foodNet.apprentices?.[shop.managerId]?.name : null;
    return {
      key: siteKey,
      district: site?.district || shop?.district || siteKey,
      openedDay: shop?.openedDay,
      manager: mgr,
      crisis: null,
      episodeKey: null,
    };
  });
  const legacyBranches = Array.isArray(world.食业网?.branches) ? world.食业网.branches : [];
  const seenBranchKeys = new Set();
  const branches = [...realBranches, ...legacyBranches].filter((br) => {
    const k = br?.key || br?.district;
    if (!k || seenBranchKeys.has(k)) return false;
    seenBranchKeys.add(k);
    return true;
  });
  for (const br of branches) {
    if (!br?.key && !br?.district) continue;
    const brId = br.key || br.district;
    const openDay = br.openedDay != null ? Number(br.openedDay) : day;
    if (day - openDay <= 2) {
      const reporters = pickReporters(varTree, ["元朵朵", "苏唐"], new Set(), blockedSenders);
      for (const rep of reporters) {
        const isSu = rep === "苏唐";
        pushCandidate({
          npcName: rep,
          reason: "good_news",
          reasonKey: `world_event:branch_open:${brId}:${rep}`,
          facts: {
            eventType: "food_network_open",
            branch: brId,
            summary: isSu
              ? `恭贺${br.district || brId}新分号开张，我连夜抄了一份《开张避坑小账本》捎给你，留心采买与火候`
              : `听说你在${br.district || brId}开了新分号！我这就挑日去给你凑热闹剪彩讨头彩酒喝`,
          },
          ...(isSu ? { giftItem: { name: "开张避坑小账本", quality: "绿", category: "misc", tags: ["心意"] } } : {}),
        });
      }
    }
    if (br.crisis) {
      const rep = pickReporters(varTree, [br.manager, "苏唐"].filter(Boolean), new Set(), blockedSenders)[0];
      if (rep) {
        const epTag = br.episodeKey || `legacy_${br.crisis}`;
        pushCandidate({
          npcName: rep,
          reason: "urgent",
          reasonKey: `world_event:branch_crisis:${brId}:${epTag}:${rep}`,
          facts: { eventType: "food_network_crisis", branch: brId, summary: `急报：${br.district || brId}分号出了状况（${br.crisis}），盼速归坐镇` },
          itinerary: { kind: "urgent", district: br.district || "鱼定村", note: `赶回处置${br.district || brId}分号急报`, startAt: time + 4, endAt: time + HOURS_PER_DAY * 2 },
        });
      }
    }
  }
  const spoiledTanks = (world.酒窖?.tanks || []).filter((tk) => tk?.state === "spoiled");
  if (spoiledTanks.length) {
    const rep = pickReporters(varTree, ["苏唐", "福贵"], new Set(), blockedSenders)[0];
    if (rep) {
      pushCandidate({
        npcName: rep,
        reason: "urgent",
        reasonKey: `world_event:cellar_spoiled:${spoiledTanks[0].id || day}:${rep}`,
        facts: { eventType: "cellar_spoiled", summary: "溪边酒窖有酒坛逾期酸败，趁还没串味赶紧回小屋清坛" },
        itinerary: { kind: "urgent", district: "鱼定村", inner: "溪边小屋", note: "赶回清理酸败酒坛", startAt: time + 4, endAt: time + HOURS_PER_DAY * 2 },
      });
    }
  }

  // ── 8. 天时异象：大雪封山 / 灾年粮贵（福贵急信引出《百味施粥账》） ──
  if (isSnowstormSealed(state)) {
    const reporters = pickReporters(varTree, ["福贵", "白栖雪"], new Set(), blockedSenders);
    for (const rep of reporters) {
      pushCandidate({
        npcName: rep,
        reason: "rumor",
        reasonKey: `world_event:snowstorm_seal:y${Math.floor(day / 360)}:${rep}`,
        facts: {
          eventType: "weather_crisis",
          summary: rep === "福贵"
            ? "大雪封山路断米涨，我正拟《百味施粥账》救济滞留行旅，封山期间远信也要多慢一日"
            : "大雪封了山道，往来行旅稀少，雪线风紧，远信怕要比平日慢上一日",
        },
      });
    }
  }

  // ── 9. 茶楼说书人采风来信（跑马夺魁 / 斩宿敌 / 压轴胜出后寄茶资 2 两请定调） ──
  const bigFeat = Object.values(champions).some((c) => c?.isPlayer || c?.winner === state?.char?.name || c?.winner === "主角")
    ? { id: "paoma_win", desc: "跑马大会一举夺魁" }
    : Object.values(nemesisBook).some((p) => Object.values(p?.entries || {}).some((e) => e?.status === "dead"))
      ? { id: "nemesis_win", desc: "亲手斩落宿敌" }
      : flags.includes("feast_grand_win")
        ? { id: "feast_win", desc: "大宴压轴拔得头筹" }
        : null;
  if (bigFeat) {
    const storyteller = liveKnown(varTree).find((n) => /说书/.test(n)) || "茶楼说书人";
    const key = `world_event:storyteller:${bigFeat.id}`;
    if (memory[key] == null) {
      out.push({
        npcName: storyteller,
        reason: "rumor",
        reasonKey: key,
        moneyGift: 2,
        facts: {
          eventType: "storyteller_interview",
          feat: bigFeat.id,
          summary: `听闻少侠${bigFeat.desc}，奉上润笔茶资二两，请问这一段书场该怎么替您定调传唱`,
        },
        actions: [
          { id: "tone_humble", label: "谦逊归功同伴" },
          { id: "tone_heroic", label: "渲染一刀定乾坤" },
          { id: "tone_mystery", label: "故意留白装神秘" },
        ],
      });
    }
  }

  return out;
}
