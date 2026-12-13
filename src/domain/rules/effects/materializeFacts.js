import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { martialV2On } from "../combat/martialScale.js";
import { shiftSpecialV2, shiftCompatV2 } from "../combat/martialPractice.js";
import { isV2Dims } from "../combat/martialScale.js";
import { advanceQuestStages, createQuestProgress } from "../quests/questEngine.js";
import { nextStageHintLine } from "../quests/stageBrief.js";

// 这面旗是不是属于已经走过的段：任务已结（完成/失败）或旗所在段早于当前段
// 一段任务的全部推进旗：完成旗 + 各抉择的胜/败旗
const stageFlagsOf = (st) => [].concat(st?.completionFlag || [], (st?.choices || []).flatMap((c) => [c?.flag, c?.loseFlag]).filter(Boolean));
export function questFlagIsBehind(quest, progress, flag) {
  if (!quest?.stages?.length || !progress) return false;
  if (progress.status && progress.status !== "active") return true;
  const idx = quest.stages.findIndex((st) => stageFlagsOf(st).includes(flag));
  return idx >= 0 && idx < (progress.currentStageIndex ?? 0);
}
// WO-11 十二律世界事实落盘引擎：把判官杀青的铁案 facts（契约 C 十二律事实码）
// 一次性编译成可落盘的状态写指令。纯函数（不碰 store/Date.now/Math.random），同一输入必得同一输出，可重放可对账。
//
// 输入：
//   state             状态袋快照 { inv, room, char, skills, exp, pot, dao, flags, time, varTree, claimedMilestones, companionState, ... }
//   facts             JudgeVerdict.facts：[{ id, op, ... }]
//   compiledWarrants  WO-10 编译产物索引：factId/warrantId → 物品实例或武学记录
//                    （接受对象表或 Map；键按 factId 优先、warrantId 兜底）
// 输出 { changes, patches, receipts, logs }：
//   changes   状态切片直写（inv/room/char/skills/exp/pot/dao/flags/claimedMilestones），
//             由 commitRound 的统一 changes 写入口落盘
//   patches   标准 applyPatches 指令集（MUTATE_SOCIAL/BIND_OR_SETTLE_PACT/MUTATE_COMPANION/ALTER_WORLD_SCENE）
//   receipts  落账回执（装备/丹药/武学卡，WO-14 天机落账卡消费）
//   logs      事实短句日志行
//
// 保守原则：编译产物缺失或实体找不到时，绝不丢事实——能降格落地就降格落地
// （如 GRANT_ITEM 无编译产物时用事实字段拼白档兜底物），实在无法落地才进 logs 记异。

import { QUALITY, statsForQuality } from "../economy/equipment.js";
import { mintItemId } from "../clapboard/entityId.js";
import { hpFromNeigong } from "../npc/npcGeneration.js";
import { effectiveMaxHp } from "../../data/kungfu/qucuoKungfu.js";
import { makeBuffFlag, mergeCombatBuff } from "../../../utils/buffSystem.js";
import { STAGES } from "../../../utils/mudHelpers.js";
import { systemAffectionDelta, systemAffectionPin, hasNoAffectionTrack } from "../state/affection.js";
import { createHeartLedgerEntry, capHeartLedgerEntries, dedupeHeartLedgerId } from "../memory/npcLedger.js";
import { INITIAL_FAVORABILITY } from "../npc/npcAwareness.js";
import { followingCompanionKey } from "../companion/companion.js";
import { readDailyLootUsed } from "../judge/budgetInput.js";
import { relicById } from "../judge/floatingRelics.js";
import { CATALOG_INDEX, makeCatalogItem } from "../../data/items/catalog.js";
import { applyFactionRep } from "../economy/factionRep.js";
import { PLAYER_ID, playerDebtsTo, readFavorLedger, settleFavor } from "../life/favorLedger.js";
import { adjustTension } from "../conflict/tension.js";
import { buildDefaultRegistry } from "../../data/livingWorld/index.js";
import { displayNameOf } from "../companion/displayName.js";
import { signCopyrightFromFact } from "../kitchen/recipeCopyright.js";
import { rendezvousCompanionKey } from "../npc/itemDelivery.js";
import { itemTier, tierNameOf, tierOfQuality } from "../../data/items/tierNames.js";

const PLAYER = "player";

function lookupCompiled(compiledWarrants, fact) {
  if (!compiledWarrants) return null;
  const keys = [fact?.id, fact?.warrantId, fact?.factId].filter(Boolean);
  if (compiledWarrants instanceof Map) {
    for (const k of keys) if (compiledWarrants.has(k)) return compiledWarrants.get(k);
    return null;
  }
  for (const k of keys) if (compiledWarrants[k]) return compiledWarrants[k];
  return null;
}

function qualityStepUp(quality) {
  const i = QUALITY.indexOf(quality);
  if (i === -1) return QUALITY[0];
  return QUALITY[Math.min(QUALITY.length - 1, i + 1)];
}

// 在 inv / room.items / room.npcs[].carriedItems 三个池里按 itemId（或名字兜底）定位
function locateItem(state, itemId, itemName) {
  // 留档条目（dropped/sold/stolen）只是外观账，不再持有实物——定位时必须跳过，
  // 否则第二人归还同名器物时会错配到前者的留档，复制出神兵
  // WO-16F-F4a：字符串池条目（初始存档遗产形态，如 inv 里的「半袋青稞」）按名字面量命中——
  // 字符串无 id，itemId 位传进来的就是名字（judgeTurn/调用方同口径）。
  const match = (e) => {
    if (typeof e === "string") return (itemId && e === itemId) || (itemName && e === itemName);
    return e && typeof e === "object" && !e.dropped && !e.sold && !e.stolen
      && ((itemId && e.id === itemId) || (!itemId && itemName && e.name === itemName) || (itemId && itemName && e.name === itemName && !e.id));
  };
  // WO-16F-F4a 复审：池内两段查找——itemId 精确命中（对象 id）优先于名字面量命中，
  // 否则混合背包 [字符串「青稞」, {id:it_x, name:'青稞'}] 按 id 转移时会被靠前的同名字符串
  // 串位抢占：选中的对象还在背包，NPC 收到的却是另一件。
  const exactId = (e) => itemId && e && typeof e === "object" && !e.dropped && !e.sold && !e.stolen && e.id === itemId;
  const locateIn = (pool) => {
    const exact = pool.findIndex(exactId);
    return exact !== -1 ? exact : pool.findIndex(match);
  };
  const invIdx = locateIn(state.inv || []);
  if (invIdx !== -1) return { pool: "inv", index: invIdx, item: state.inv[invIdx] };
  const groundIdx = locateIn(state.room?.items || []);
  if (groundIdx !== -1) return { pool: "ground", index: groundIdx, item: state.room.items[groundIdx] };
  for (let n = 0; n < (state.room?.npcs || []).length; n += 1) {
    const idx = locateIn(state.room.npcs[n].carriedItems || []);
    if (idx !== -1) return { pool: "npc", npcIndex: n, index: idx, item: state.room.npcs[n].carriedItems[idx] };
  }
  return null;
}

// SITUATION_TRIGGER 化解判定（WO-25P）：按 WO-25G 冻结扩展包的局势声明
// resolveTriggers 匹配——精确命中或 `:any` 通配（caravan_arrived:any 匹配任意货物到站）。
// 注册表是静态数据聚合，纯函数可直读；无声明的局势卡不被触发词化解。
function triggerMatches(decl, trigger) {
  const triggers = decl?.resolveTriggers || [];
  if (triggers.includes(trigger)) return true;
  const head = String(trigger || "").split(":")[0];
  return triggers.includes(`${head}:any`);
}
function situationDecl(id) {
  try {
    return buildDefaultRegistry()?.situations?.find((x) => x.id === id) || null;
  } catch {
    return null;
  }
}

export function materializeFacts(state, facts, compiledWarrants) {
  const changes = {};
  const patches = [];
  // 玩家送礼/送银即还此人送来的礼（COOK-6 人情账）。
  const repayGiftPatch = (npcName, factId) => {
    if (!playerDebtsTo(readFavorLedger(state.varTree), npcName).some((e) => e.kind === "gift")) return;
    patches.push({
      op: "merge", path: ["varTree", "世界", "人情"],
      value: (prev) => settleFavor(Array.isArray(prev) ? prev : [], { from: npcName, to: PLAYER_ID, kind: "gift" }),
      factId,
    });
  };
  const receipts = [];
  const logs = [];
  const turn = state.time ?? 0;
  // WO-16E：每日搜刮账本基线——跨日自动归零，旧档无账本按 0 起
  const lootDay = Math.floor(turn / 24) + 1;
  const lootBase = readDailyLootUsed(state.varTree, lootDay);
  let warrantLootCount = 0;

  // 工作副本：只在内存里演进，最终一次性写进 changes（纯函数，不改入参）
  let inv = (state.inv || []).map((e) => (e && typeof e === "object" ? { ...e } : e));
  let room = state.room ? { ...state.room, items: [...(state.room.items || [])], npcs: (state.room.npcs || []).map((n) => ({ ...n, carriedItems: (n.carriedItems || []).map((c) => ({ ...c })) })) } : state.room;
  let char = state.char ? { ...state.char, hp: [...(state.char.hp || [0, 0])], special: { ...(state.char.special || {}) } } : state.char;
  let skills = (state.skills || []).map((s) => ({ ...s }));
  let flags = [...(state.flags || [])];
  let exp = state.exp ?? 0;
  let pot = state.pot ?? 0;
  let dao = state.dao ? { ...state.dao } : state.dao;
  let claimed = state.claimedMilestones instanceof Set ? new Set(state.claimedMilestones) : new Set(state.claimedMilestones || []);
  let pendingCombatBuff = char?.pendingCombatBuff ? { ...char.pendingCombatBuff } : undefined;

  let invDirty = false; let roomDirty = false; let charDirty = false;
  let skillsDirty = false; let flagsDirty = false; let daoDirty = false; let claimedDirty = false;
  let expDirty = false; let potDirty = false;

  const syncWorkState = () => ({ ...state, inv, room, char, skills, flags, exp, pot, dao });

  let factIndex = -1;
  // 社交事实游标：同一批多条 MUTATE_SOCIAL 必须串行叠加——每条在前一条的
  // 结果树上结算，否则同 NPC 两次搭话/群聊互相覆盖（都从同一快照起算），
  // 也会丢掉同回合其他 NPC 已入账的日涨额度。
  let socialTreeCursor = null;
  for (const fact of facts || []) {
    factIndex += 1;
    if (!fact || !fact.op) continue;
    switch (fact.op) {
      // ── 1. GRANT_ITEM：入 inv + 装备/丹药回执 ──
      case "GRANT_ITEM": {
        let item = lookupCompiled(compiledWarrants, fact);
        if (!item) {
          // 保守不丢事实：编译缺失时按事实字段拼白档兜底物
          if (!fact.itemName) { logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id} 无物可授（缺编译产物与物名）` }); break; }
          // id 幂等维度取 fact.id：同一事实重复出现时 mint 结果一致被去重；
          // 两件独立奖励（不同 factId）同名同回合也自然分叉
          const seq = fact.id || factIndex;
          const supplied = typeof fact.itemId === "string" && fact.itemId.startsWith("it_") ? fact.itemId : null;
          // 供来的 id 若已在任何池存在（NPC 身上/地上/袋里），说明指的是那件实物——
          // GRANT 是新生一件，必须另 mint，否则后续 transfer/reforge 寻址错配
          const collision = supplied ? locateItem({ ...state, inv, room }, supplied, null) : null;
          const id = (supplied && !collision) ? supplied : mintItemId(fact.itemName, turn, seq);
          // WO-24F 兜底装备基础数值最小修：并入唯一确定性表 statsForQuality——
          // weapon 有 atk/armor 有 def/misc 自然空。spread 在最后：事实字段（含外部
          // 传入的 atk/def）不得覆盖系统表数值，品阶升降数值随表变。
          const fallbackCategory = fact.category || "misc";
          const fallbackQuality = fact.quality || "白";
          // COOK-2 Review 修：名录具名物（锅具等）必须带名录价落地——裸拼的兜底物没有
          // sellPrice/buyPrice，交易面板不卖（路遇得的锅卖不掉）。有名录按名录全量落，
          // 系统数值表仍最后覆盖，品阶升降不动。
          const catalogEntry = typeof fact.itemName === "string" ? CATALOG_INDEX[fact.itemName] : null;
          const catalogBase = catalogEntry ? makeCatalogItem(catalogEntry) : {};
          item = {
            ...catalogBase,
            id, name: fact.itemName, category: fallbackCategory, quality: fallbackQuality,
            desc: fact.desc || catalogBase.desc || "来历成谜的物件（编译缺失兜底）",
            ...(Array.isArray(fact.tags) ? { tags: [...fact.tags] } : {}), // COOK-1：名录具名物（锅具）带标签落袋
            ...statsForQuality(fallbackCategory, fallbackQuality),
          };
        }
        if (inv.some((e) => e && e.id && e.id === item.id)) break; // 幂等：同 id 不重复入袋
        inv.push({ ...item });
        invDirty = true;
        // WO-16E 每日搜刮配额账：只有天机券实际编译入袋的新品计数——
        // lookupCompiled 命中即编译产物；预设物/备料物/悬空秘宝/兜底物不占配额。
        if (lookupCompiled(compiledWarrants, fact)) warrantLootCount += 1;
        receipts.push({ kind: "grant_item", factId: fact.id || "", item: { ...item } });
        logs.push({ t: "item", text: `  获得 ${item.name}${item.quality ? `（${itemTier(item).name}）` : ""}` });
        // WO-22B-P2 唯一锁最小扩展：GRANT 的 itemId 命中悬空秘宝登记 id 时，
        // 写 varTree.世界.悬空秘宝[id] = { placed, droppedAt, turn }——之后注入侧
        // 不再放行，世间无第二件。碎片（fragment_ 前缀）不命中登记表，天然不锁。
        const relic = fact.itemId ? relicById(fact.itemId) : null;
        if (relic) {
          patches.push({
            op: "merge", path: ["varTree", "世界", "悬空秘宝", relic.id],
            value: () => ({ placed: true, droppedAt: state.room?.name || "", turn }),
            factId: fact.id,
          });
        }
        break;
      }

      // ── 2. TRANSFER_ITEM：三池间原子增删 ──
      case "TRANSFER_ITEM": {
        const loc = locateItem({ ...state, inv, room }, fact.itemId, fact.itemName);
        if (!loc) { logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：找不到器物 ${fact.itemName || fact.itemId}` }); break; }
        // WO-16F-F4a：字符串条目规范化成对象再入目标池（目录属性并入）——
        // 直接展开字符串会得到数字键残骸 {0:'半',1:'袋',...}。
        const moving = typeof loc.item === "string"
          ? { name: loc.item, ...(CATALOG_INDEX[loc.item] || {}) }
          : { ...loc.item };
        // 源头摘除：玩家给 NPC 的反向不管；NPC → 玩家时源头条目置 dropped:true
        // （装备外观同步刷新靠这个标记，条目留档不删）
        if (loc.pool === "inv") inv.splice(loc.index, 1);
        else if (loc.pool === "ground") room.items.splice(loc.index, 1);
        else if (fact.to === PLAYER) room.npcs[loc.npcIndex].carriedItems[loc.index] = { ...loc.item, dropped: true };
        else room.npcs[loc.npcIndex].carriedItems.splice(loc.index, 1);
        invDirty = true; roomDirty = true;
        // 目标入池
        if (fact.to === PLAYER) {
          if (!inv.some((e) => e && e.id && e.id === moving.id)) inv.push({ ...moving, dropped: undefined, equipped: false });
        } else if (fact.to === "ground" || fact.to === "room") {
          room.items.push({ ...moving, dropped: undefined, equipped: false });
        } else if (fact.to) {
          if (loc.pool === "inv") repayGiftPatch(fact.to, fact.id);
          const target = room.npcs.find((n) => n.name === fact.to);
          // 赴约挂进房间的随从临时副本：礼物写进随从花名册（散约撤副本不丢物，PR #967 Review）
          const pinnedKey = target ? rendezvousCompanionKey(state, target) : null;
          // 玩家亲手给出去的打上收礼记号——轮换离场时凭它寄存、人回来再还（keepGiftsAcrossRotation）。
          if (pinnedKey) {
            const entry = { ...moving, dropped: undefined, equipped: false, ...(loc.pool === "inv" ? { gift: true } : {}) };
            patches.push({
              op: "merge", path: ["companionState", pinnedKey, "data", "carriedItems"],
              value: (prev) => [...(Array.isArray(prev) ? prev : []), entry],
              factId: fact.id,
            });
          } else if (target) target.carriedItems.push({ ...moving, dropped: undefined, equipped: false, ...(loc.pool === "inv" ? { gift: true } : {}) });
          else {
            // D6 Review 修：目标是跟随同伴时进 companionState carrier——同伴形影不离在场
            // （判官名单可见），但不挂 room.npcs；之前一律落地上，玩家「送出」的礼躺原地。
            const ckey = followingCompanionKey(state.companionState, fact.to);
            if (ckey) {
              const entry = { ...moving, dropped: undefined, equipped: false };
              patches.push({
                op: "merge", path: ["companionState", ckey, "data", "carriedItems"],
                value: (prev) => [...(Array.isArray(prev) ? prev : []), entry],
                factId: fact.id,
              });
            } else room.items.push({ ...moving, dropped: undefined, equipped: false }); // 目标不在场：落地上，不丢事实
          }
        }
        const fromLabel = loc.pool === "inv" ? "你" : loc.pool === "ground" ? "地上" : displayNameOf(state.companionState, room.npcs[loc.npcIndex]?.name) || "某人";
        const toLabel = fact.to === PLAYER ? "你" : fact.to === "ground" || fact.to === "room" ? "地上" : displayNameOf(state.companionState, fact.to);
        logs.push({ t: "sys", text: `  ${moving.name}：${fromLabel} → ${toLabel}` });
        break;
      }

      // ── 3. REFORGE_ITEM：原地升阶 + 重算数值 + 新词条 + 器史 ──
      case "REFORGE_ITEM": {
        const loc = locateItem({ ...state, inv, room }, fact.itemId, fact.itemName);
        if (!loc) { logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：找不到可重铸之器 ${fact.itemName || fact.itemId}` }); break; }
        const pool = loc.pool === "inv" ? inv : loc.pool === "ground" ? room.items : room.npcs[loc.npcIndex].carriedItems;
        const old = pool[loc.index];
        const nextQuality = qualityStepUp(old.quality);
        const restatted = {
          ...old,
          quality: nextQuality,
          ...statsForQuality(old.category, nextQuality),
          affixes: [...(old.affixes || []), ...(fact.affix ? [fact.affix] : [])],
          history: [...(old.history || []), { turn, text: fact.note || `重铸升阶（${old.quality || "白"}→${nextQuality}）` }],
        };
        pool[loc.index] = restatted;
        invDirty = true; roomDirty = true;
        receipts.push({ kind: "reforge_item", factId: fact.id || "", item: { ...restatted } });
        logs.push({ t: "stat", text: `  ${old.name} 重铸升阶：${old.quality || "白"} → ${nextQuality}` });
        break;
      }

      // ── 4. BESTOW_SKILL：入 skills + 同路数 active 槽位 ──
      case "BESTOW_SKILL": {
        // WO-16F-F4b 直签转写：fact.skills 数组（feature 门规已确定的招式目录快照）
        // 逐条直落，幂等已习得跳过——不走天机券编译lookup。
        if (Array.isArray(fact.skills) && fact.skills.length) {
          for (const raw of fact.skills) {
            if (!raw || typeof raw !== "object" || !raw.name) continue;
            // 幂等身份与 collectLearnableMoves 同口径（v0.24.19 Review 三轮 0001）：
            // 招名+品阶为招式身份——同 id 异名（换代招）是另一招，照授不误（定价端已按此口径
            // 把它列为可学，此处若按 id 跳过会「花了钱没学到」）；同名同品才是同一招，
            // 跳过足够保证同一事实重放幂等。任一侧缺品阶回退纯名匹配。
            const dupSkill = (sk) => sk?.name === raw.name
              && (!sk.quality || !raw.quality || sk.quality === raw.quality);
            if (skills.some(dupSkill)) continue;
            const entry = { ...raw };
            if (entry.active) {
              const routeKey = entry.moveType || entry.type;
              skills = skills.map((sk) => (sk.active && (sk.moveType || sk.type) === routeKey ? { ...sk, active: false } : sk));
            }
            skills.push(entry);
            skillsDirty = true;
            receipts.push({ kind: "bestow_skill", factId: fact.id || "", skill: { ...entry } });
            logs.push({ t: "skill", text: `  习得武学 ${entry.name}${entry.quality ? `（${tierNameOf("martial", tierOfQuality(entry.quality))}）` : ""}` });
          }
          break;
        }
        let skill = lookupCompiled(compiledWarrants, fact);
        if (!skill) {
          if (!fact.skillName) { logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id} 无武学可授（缺编译产物与武学名）` }); break; }
          skill = { id: `kf_fallback_${fact.id || "x"}`, name: fact.skillName, type: "外功", quality: fact.quality || "白", level: 1, exp: 0, maxExp: 100, stage: "入门", active: false, source: "奇遇" };
        }
        if (skills.some((s) => s.id === skill.id || s.name === skill.name)) break; // 已习得：幂等跳过
        const entry = { ...skill };
        // 同路数 active 槽位：新武学带 active 上岗时，同 moveType/同类型的在役旧武学退槽
        if (entry.active) {
          const routeKey = entry.moveType || entry.type;
          skills = skills.map((s) => (s.active && (s.moveType || s.type) === routeKey ? { ...s, active: false } : s));
        }
        skills.push(entry);
        skillsDirty = true;
        receipts.push({ kind: "bestow_skill", factId: fact.id || "", skill: { ...entry } });
        logs.push({ t: "skill", text: `  习得武学 ${entry.name}${entry.quality ? `（${tierNameOf("martial", tierOfQuality(entry.quality))}）` : ""}` });
        break;
      }

      // ── 5. PROGRESS_CULTIVATION：修为增减 / 武学 stage 推进 ──
      case "PROGRESS_CULTIVATION": {
        // WO-16F-F1 调息同时辰幂等：restKey 落 varTree.世界.调息账，判官下回合据此跳过。
        if (fact.restKey) {
          patches.push({
            op: "merge",
            path: ["varTree", "世界", "调息账"],
            value: (prev) => [...(Array.isArray(prev) ? prev : []), fact.restKey].slice(-24),
            factId: fact.id,
          });
        }
        if (fact.expDelta) { exp = Math.max(0, exp + fact.expDelta); expDirty = true; }
        if (fact.potDelta) { pot = Math.max(0, pot + fact.potDelta); potDirty = true; }
        if ((fact.neigongDelta || fact.waigongDelta) && char && isV2Dims(char.martialDims)) {
          // 新版武学体系：内外功是十八功派生摘要，剧情加减改落十八功——内功直加，外功加在当前最高一路
          const shifted = shiftCompatV2(char, { neigong: fact.neigongDelta || 0, waigong: fact.waigongDelta || 0 });
          char = shifted.char;
          charDirty = true;
          logs.push(...shifted.logs);
        } else if (fact.neigongDelta && char) {
          const cur = char.neigong ?? 0;
          const next = Math.max(0, Math.min(100, cur + fact.neigongDelta));
          // 同步重算气血上限（复用 trainNeigong 的口径：hpFromNeigong(neigong, 体魄)）
          const tiPo = char.special?.体魄 ?? 5;
          const oldMax = char.hp?.[1] ?? hpFromNeigong(cur, tiPo);
          const newMax = hpFromNeigong(next, tiPo) + (char.hpMaxBonus || 0);
          const delta = Math.max(0, newMax - oldMax);
          char.neigong = next;
          char.hp = [Math.min(newMax, (char.hp?.[0] ?? newMax) + delta), newMax];
          charDirty = true;
          logs.push({ t: "stat", text: `  内功 ${cur}→${next} · 气血上限 ${oldMax}→${newMax}` });
        }
        if (fact.waigongDelta && char && !isV2Dims(char.martialDims)) {
          const prevWai = char.waigong ?? 0;
          char.waigong = Math.max(0, Math.min(100, prevWai + fact.waigongDelta));
          charDirty = true;
          logs.push({ t: "stat", text: `  外功 ${prevWai}→${char.waigong}` });
        }
        if (fact.skillId || fact.skillName) {
          const idx = skills.findIndex((s) => (fact.skillId && s.id === fact.skillId) || (fact.skillName && s.name === fact.skillName));
          if (idx !== -1) {
            const curStage = skills[idx].stage || STAGES[0];
            const si = STAGES.indexOf(curStage);
            const target = fact.stage && STAGES.includes(fact.stage)
              ? fact.stage
              : STAGES[Math.min(STAGES.length - 1, si + (fact.stageDelta ?? 1))];
            if (target !== curStage) {
              skills[idx] = { ...skills[idx], stage: target };
              skillsDirty = true;
              logs.push({ t: "stat", text: `  ${skills[idx].name} 境界精进：${curStage} → ${target}` });
            }
          }
        }
        break;
      }

      // ── 6. SHIFT_SPECIAL_STAT：七维 ±1 + 里程碑登记 ──
      case "SHIFT_SPECIAL_STAT": {
        if (!fact.attr || !char) break;
        if (fact.milestoneKey && claimed.has(fact.milestoneKey)) {
          logs.push({ t: "sys", text: `  里程碑 ${fact.milestoneKey} 已登记过，跳过重复增减` });
          break;
        }
        const delta = fact.delta ?? (fact.direction === "down" ? -1 : 1);
        // martialV2：后天四项改抬/降主基本功到目标档门槛并派生同步，先天三项照旧加减
        const shifted = martialV2On() ? shiftSpecialV2(char, fact.attr, delta) : null;
        const cur = shifted ? shifted.cur : char.special[fact.attr] ?? 5;
        const next = shifted ? shifted.next : Math.max(0, Math.min(10, cur + delta));
        if (shifted) char = shifted.char; else char.special[fact.attr] = next;
        charDirty = true;
        if (fact.milestoneKey) { claimed.add(fact.milestoneKey); claimedDirty = true; }
        logs.push({ t: "stat", text: `  ${fact.attr} ${cur}→${next}` });
        break;
      }

      // ── 7. CHANGE_VITALS_SILVER：气血/银两/因果/业障安全增减 ──
      case "CHANGE_VITALS_SILVER": {
        if (fact.hpDelta && char) {
          const cap = effectiveMaxHp(char.hp[1], skills);
          const prevHp = char.hp[0];
          const next = Math.max(0, Math.min(cap, prevHp + fact.hpDelta));
          char.hp = [next, char.hp[1]];
          charDirty = true;
          logs.push({ t: "stat", text: `  气血 ${prevHp}→${next}` });
        }
        if (fact.repayFavor && fact.payee && fact.moneyDelta < 0) repayGiftPatch(fact.payee, fact.id);
        if (fact.moneyDelta && char) {
          // 买断净额账本（裁决：总净额恒定为系统定价，与 AI 写没写/写多少无关）——
          // 负向 moneyDelta 累计进 _factPay：turn 内首笔记回合初余额 start，paid 累加实扣。
          const before = char.money ?? 0;
          const next = Math.max(0, before + fact.moneyDelta);
          if (fact.moneyDelta < 0) {
            // paid 记实扣（clamp 后实际少掉的银子），不是名义值——退款才不多退。
            // 按收款人分账（裁决）：witnesses 里首个非「主角」作收款方，没有的归「未归因」——
            // 买断 reconcile 只退付给买断对象的，未归因与他人一律不退。
            // 只认事实显式对象字段（payee/npc/target），取不到归「未归因」——
            // witnesses 是目击者不是收款人，顺序也不保证，绝不拿来猜（协调者二裁）。
            const payee = fact.payee ?? fact.npc ?? fact.target ?? "未归因";
            const prev = char._factPay?.turn === turn ? char._factPay : { turn, start: before, paid: 0, byPayee: {} };
            const actual = before - next;
            char._factPay = {
              turn, start: prev.start, paid: prev.paid + actual,
              byPayee: { ...(prev.byPayee || {}), [payee]: (prev.byPayee?.[payee] || 0) + actual },
            };
          }
          logs.push({ t: "stat", text: `  银两 ${before}→${next}` });
          char.money = next;
          charDirty = true;
        }
        if (fact.karmaDelta && dao) {
          dao.karma = (dao.karma ?? 0) + fact.karmaDelta;
          daoDirty = true;
        }
        if (fact.jieDelta && dao) {
          dao.jie = (dao.jie ?? 0) + fact.jieDelta;
          daoDirty = true;
        }
        break;
      }

      // ── 8. APPLY_CONDITION：正向 buff / 负向伤病 ──
      case "APPLY_CONDITION": {
        const duration = fact.durationTurns ?? fact.duration ?? 30;
        if (fact.combatBuff && typeof fact.combatBuff === "object") {
          // 战前餐类一次性战斗 buff：合并进 char.pendingCombatBuff
          pendingCombatBuff = mergeCombatBuff(pendingCombatBuff, fact.combatBuff);
          char.pendingCombatBuff = pendingCombatBuff;
          charDirty = true;
          logs.push({ t: "sys", text: `  战势加护已记下（下一场战斗生效）` });
          break;
        }
        if (!fact.attr) {
          // 具名状态账本（路遇 cond 码契约接线）：flag 形状无数值语义，
          // 记「名+到期回合+正邪」入 char.conditions——挂得上、看得见、会消退。
          // 同名重挂刷新到期回合（不叠加条数），顺手清掉已过期条目。
          const name = typeof fact.flag === "string" ? fact.flag.trim() : "";
          if (!name) break;
          const untilTurn = turn + duration;
          const rest = (Array.isArray(char.conditions) ? char.conditions : [])
            .filter((c) => c && c.name !== name && turn <= Number(c.untilTurn ?? 0));
          char.conditions = [...rest, { name, untilTurn, negative: fact.negative !== false }];
          charDirty = true;
          logs.push({ t: "stat", text: `  状态「${name}」缠身（${duration} 回合）` });
          break;
        }
        const val = Math.abs(fact.val ?? fact.value ?? 1);
        const negative = fact.negative === true || (fact.val ?? fact.value ?? 1) < 0;
        // 正向：buff_<attr>+<val>_untilturn_<T>；负向伤病：buff_<attr>-<val>_untilturn_<T>
        // （负号解析支持见 buffSystem.js 本工单补的一行）
        const flag = negative
          ? `buff_${fact.attr}-${val}_untilturn_${turn + duration}`
          : makeBuffFlag(fact.attr, val, turn, duration);
        if (!flags.includes(flag)) { flags.push(flag); flagsDirty = true; }
        logs.push({ t: "stat", text: `  ${fact.attr}${negative ? "-" : "+"}${val}（${duration} 回合）` });
        break;
      }

      // ── 8b. ADVANCE_QUEST：任务推进扩展律（十二律外显式扩展，见 docs）──
      // 只把白名单核验过的 completionFlag 写进 flags——阶段推进/奖励发放/交付
      // 扣件全部由 questFlagRule 世界规则扫描 flags 自动接管，这里不做任何
      // 任务状态机操作（十二律没有任务语义，复用 buff/scene 会造假）。
      case "ADVANCE_QUEST": {
        const questFlag = typeof fact.flag === "string" ? fact.flag.trim() : "";
        if (!questFlag) break;
        const questObj = QUCUO_QUESTS.find((q) => q.id === fact.questId);
        // 旧段的旗（早已走过的一步）或已立的旗不算推进：不写「任务推进」，也不把早已过去那一段的
        // 抉择当「下一步」再报一遍（溪边借灶送锅、复命两轮都报出第二段三选一的实证）。
        if (flags.includes(questFlag) || questFlagIsBehind(questObj, state.questProgress?.[fact.questId], questFlag)) break;
        flags.push(questFlag); flagsDirty = true;
        logs.push({ t: "quest", text: `  ❖ 任务推进 「${fact.questTitle || fact.questId || "未知任务"}」` });
        if (questObj?.stages?.length) {
          const curProg = state.questProgress?.[questObj.id] || createQuestProgress(questObj.id);
          const preview = advanceQuestStages(questObj, curProg, { flags, char: state.char || {}, varTree: state.varTree });
          // 「下一步」按这面旗所属那一段的下一段来报：进度号可能落后（一次只推一格、交付闸未过），
          // 拿当前进度报会把早已走过那一段的抉择当下一步（12-11 苏唐接锅后又报「出手帮苏唐…」三选一）。
          const ownIdx = questObj.stages.findIndex((st) => stageFlagsOf(st).includes(questFlag));
          const hintProg = ownIdx >= 0
            ? (ownIdx + 1 >= questObj.stages.length
              ? { ...curProg, status: "completed" }
              : { ...curProg, status: "active", currentStageIndex: ownIdx + 1 })
            : (preview.advanced ? preview.progress : curProg);
          const nextHint = nextStageHintLine(questObj, hintProg);
          if (nextHint) logs.push(nextHint);
        }
        break;
      }

      // ── 9. MUTATE_SOCIAL：好感/人情账 → applyPatches 指令 ──
      // WO-16A：好感增量不再裸 patch——判官签的社交事实同样走系统好感账本语义
      // （domain/rules/state/affection.js，与 WO-16B #444 同接口）：魅力修正、
      // 0-100 clamp、每日 +12 上限、无好感轨道跳过。负向增量（言语冲撞等）不经
      // 日涨上限但也做 clamp 与轨道跳过；无好感轨道者整条事实跳过（含心账——
      // 谈不上人情的对象不留人情账）。
      case "MUTATE_SOCIAL": {
        if (!fact.npc) break;
        const npcObj = (state.room?.npcs || []).find((n) => n?.name === fact.npc) || null;
        if (hasNoAffectionTrack(npcObj)) {
          logs.push({ t: "sys", text: `  ${fact.npc}无好感轨道，社交事实跳过` });
          break;
        }
        let appliedDelta = 0; // 本条事实实际落账的好感增减（心账条目记一份，误会解开时据此回补）
        if (fact.affectionDelta) {
          // 串行游标：从本批已结算社交事实的结果树继续，而非原始快照
          let cursor = socialTreeCursor || state.varTree || {};
          // 首识基线：尚无好感数值的对象按系统初始好感打底再结算增量，
          // 否则 2-3 点的小额搭话正增量会顶替 INITIAL_FAVORABILITY 基线，
          // 让首次友好结识反而比旧路更少。pin 只在低于基线时抬升，不覆盖已有高分。
          if (typeof cursor?.角色?.[fact.npc]?.好感度 !== "number") {
            cursor = systemAffectionPin(cursor, fact.npc, INITIAL_FAVORABILITY).tree;
          }
          // 正增量吃魅力修正与日涨 +12 上限；负增量（言语冲撞）不吃魅力、
          // 不进日涨账，clamp 到 0——统一走 helper 的同一份系统语义。
          const result = systemAffectionDelta(cursor, fact.npc, fact.affectionDelta,
            { charm: state.effectiveSpecialNow?.魅力 ?? state.char?.special?.魅力 ?? 5, time: turn });
          socialTreeCursor = result.tree;
          appliedDelta = result.delta || 0;
          if (result.delta !== 0) {
            const next = result.tree?.角色?.[fact.npc]?.好感度;
            // 好感增减主栏上屏（设计缺口补）：报数为主零文学修饰，与内功/外功 stat 行
            // 同口径；日涨封顶吃掉部分括注。心账落条不上屏——记忆层不混数值层。
            if (Number.isFinite(next)) {
              // 好感增减主栏上屏（设计缺口补）：沿用游戏内现成好感行格式
              // （judgePhase 拒止扣好感同一条），不新写措辞；日涨封顶括注一句。
              // 心账落条不上屏——记忆层不混数值层。
              const sign = result.delta > 0 ? "+" : "";
              logs.push({ t: "affection", text: `  💗 ${displayNameOf(state.companionState, fact.npc)} 好感度 ${sign}${result.delta}（${result.before} → ${next}）` });
              patches.push({ op: "set", path: ["varTree", "角色", fact.npc, "好感度"], value: next, factId: fact.id });
            }

          }
          if (result.note) logs.push({ t: "sys", text: `  ${result.note}` });
        }
        // WO-16F-F3 赔罪奏效消气：生气状态.active 置 false（与 commitRound 信号字段同语义，
        // 但由判官事实系统签发而非模型）。
        if (fact.angerRelease) {
          patches.push({
            op: "merge",
            path: ["varTree", "角色", fact.npc, "生气状态"],
            value: (prev) => (prev && typeof prev === "object" ? { ...prev, active: false } : { active: false, reason: "", turnsLeft: 0, attempts: prev?.attempts || [] }),
            factId: fact.id,
          });
        }
        // WO-16F-F1 steal 败露生气标记：按现有 varTree 生气状态最小字段落账。
        if (fact.anger && fact.anger.active) {
          patches.push({
            op: "set",
            path: ["varTree", "角色", fact.npc, "生气状态"],
            value: { active: true, reason: fact.anger.reason || "", turnsLeft: fact.anger.turnsLeft ?? 3, attempts: [] },
            factId: fact.id,
          });
        }
        // D2 坑⑤：旁观者「见」等 ledgerKind 事实若目标尚未建档（好感度 undefined），
        // 只写心账不写好感——CharacterPage 按好感度过滤会直接隐形，「见」永远看不见。
        // 先补 INITIAL_FAVORABILITY 建档 patch 与已认识人物登记（markNpcAsKnown 同源）。
        if (fact.ledgerKind) {
          const cursorBefore = socialTreeCursor || state.varTree || {};
          if (typeof cursorBefore?.角色?.[fact.npc]?.好感度 !== "number") {
            socialTreeCursor = systemAffectionPin(cursorBefore, fact.npc, INITIAL_FAVORABILITY).tree;
            patches.push({ op: "set", path: ["varTree", "角色", fact.npc, "好感度"], value: INITIAL_FAVORABILITY, factId: fact.id });
            patches.push({
              op: "merge",
              path: ["varTree", "世界", "已认识人物"],
              value: (prev) => {
                const list = Array.isArray(prev) ? [...prev] : [];
                return list.includes(fact.npc) ? list : [...list, fact.npc];
              },
              factId: fact.id,
            });
          }
        }
        if (fact.ledgerKind) {
          // WO-21B 写侧收口：心账写径必须走 createHeartLedgerEntry——新写只允许
          // 恩/怨/欠/诺/见五类，旧类目（谊/隙/和）与未知类目拒写不静默（note 留痕）。
          // 数值/好感逻辑不变，只迁移类目；witnesses/turn/place 保留。
          const entry = createHeartLedgerEntry({
            tag: fact.ledgerKind, summary: fact.reason || "", turn,
            place: state.room?.name || "", witnesses: fact.witnesses || [], delta: appliedDelta,
          });
          if (!entry) {
            logs.push({ t: "sys", text: `  心账类目「${fact.ledgerKind}」非法/已废弃，拒写` });
          } else {
            patches.push({
              op: "merge",
              path: ["varTree", "角色", fact.npc, "心账"],
              // 单人 16 条上限淘汰最旧（roadmap，成本低顺手做）
              value: (prev) => {
              let list = Array.isArray(prev) ? [...prev] : [];
              // WO-16F-F3 赔罪奏效：消解最近一条未了「怨」——不删原文，打 resolvedTurn/resolved
              // 标记，幂等只一条（已 resolved 的不重复标）。
              if (fact.grudgeResolve) {
                for (let i = list.length - 1; i >= 0; i--) {
                  if (list[i]?.tag === "怨" && !list[i]?.resolved) {
                    list[i] = { ...list[i], resolved: true, resolvedTurn: turn, resolveWhy: "你赔了不是，对方消了气" };
                    break;
                  }
                }
              }
              return capHeartLedgerEntries([...list, dedupeHeartLedgerId(entry, prev)]);
            },
              factId: fact.id,
            });
          }
        }
        break;
      }

      // ── 10. BIND_OR_SETTLE_PACT：契约缔结/了结 → applyPatches 指令 ──
      case "BIND_OR_SETTLE_PACT": {
        if (!fact.npc) break;
        // 契约按 pactKey（fact.pactId 或本条 factId）一人一约共存——同一 NPC 的
        // 多份约定互不覆盖，旧约原文永不丢（手册未定字段，保守取舍）
        const pactKey = fact.pactId || fact.id || `pact_${turn}`;
        if (fact.settle === true || fact.settleKey) {
          // 了结：在旧约上打 settled 标记，不删原文。settleKey/pactId 可点名；
          // 都没点名时按 state 里该 NPC 现存的全部未结旧约落标——否则 settled 会
          // 写成本条事实自己名下的新条目，旧约依然悬着（手册未定，保守全结取舍）
          const existing = Object.keys(state.varTree?.世界?.契约?.[fact.npc] || {})
            .filter((k) => k !== "settled" && !(state.varTree?.世界?.契约?.[fact.npc]?.[k]?.settled));
          const keys = fact.settleKey ? [fact.settleKey] : fact.pactId ? [fact.pactId] : (existing.length ? existing : [pactKey]);
          for (const key of keys) {
            // WO-22B-P3 履约物化闸：违约（breachTurn）后不可再履约——整条 settle
            // 拒落（标记也不打）；已 settled 的幂等跳过不重发奖励。
            const pactRec = state.varTree?.世界?.契约?.[fact.npc]?.[key];
            if (pactRec?.breachTurn != null) {
              logs.push({ t: "sys", text: `  ${fact.npc}的约已违约在先，履约拒落` });
              continue;
            }
            if (pactRec?.settled) {
              logs.push({ t: "sys", text: `  ${fact.npc}的约已了结，重复履约幂等跳过` });
              continue;
            }
            patches.push({
              op: "merge",
              path: ["varTree", "世界", "契约", fact.npc, key, "settled"],
              value: { turn, note: fact.note || "" },
              factId: fact.id,
            });
            // WO-22B-P3 履约奖励机械物化（系统发，非 AI 直写）：
            // ① 酬谢银两——rewardHint 明文「N 两」才发，写不出数额的不发不编；
            // ② 酬谢实物——rewardHint 含对方身上实物名（≥2 字）才转交，查无此物不发；
            // ③ 威望 +5（起步数额手册未定，clamp -100~100 与 breach 扣减同通道）；
            // ④ 恩账一笔「践行之约」。无 rewardHint 的空约只结账+威望+恩账。
            if (pactRec && typeof pactRec === "object") {
              // WO-22B-P3 初审裁决：只兑立约时结构化锁死的字段——rewardHint 自由文本
              // 绝不在此现场解析（防模型铸币）；旧档/无锁契约只有威望+恩账。
              if (Number.isFinite(pactRec.rewardSilver) && pactRec.rewardSilver > 0 && char) {
                const nextMoney = (char.money ?? 0) + pactRec.rewardSilver;
                logs.push({ t: "stat", text: `  履约酬谢：银两 ${char.money ?? 0}→${nextMoney}` });
                char.money = nextMoney;
                charDirty = true;
              }
              // 实物按锁定 rewardItemId 走 TRANSFER_ITEM 同款 locateItem/三池原子转移——
              // 只在 npc 池且未 dropped 才兑付；查无此物/已在玩家手里不兑付不编造。
              if (pactRec.rewardItemId) {
                const loc = locateItem({ ...state, inv, room }, pactRec.rewardItemId, null);
                // 持有者必须是立约人本人——锁定物若已转给别的在场 NPC，
                // 从错的人身上扒下来当酬谢等于系统抢劫（复审裁决）。
                if (loc && loc.pool === "npc" && room.npcs[loc.npcIndex]?.name === fact.npc && !(loc.item && loc.item.dropped)) {
                  const moving = typeof loc.item === "string" ? { name: loc.item } : { ...loc.item };
                  room.npcs[loc.npcIndex].carriedItems[loc.index] = { ...moving, dropped: true };
                  if (!inv.some((e) => e && e.id && e.id === moving.id)) {
                    inv.push({ ...moving, dropped: undefined, equipped: false });
                  }
                  invDirty = true; roomDirty = true;
                  logs.push({ t: "item", text: `  履约酬谢：${fact.npc}把${moving.name}交到你手上` });
                } else {
                  logs.push({ t: "sys", text: `  履约酬谢实物 ${pactRec.rewardItemName || pactRec.rewardItemId} 已不在对方身上，不兑付` });
                }
              }
              patches.push({
                op: "merge", path: ["varTree", "世界", "威望"],
                value: (prev) => Math.max(-100, Math.min(100, (Number(prev) || 0) + 5)),
                factId: fact.id,
              });
              const entry = createHeartLedgerEntry({
                tag: "恩", summary: `践行「${String(pactRec.promise || "").slice(0, 20)}」之约`, turn,
                place: state.room?.name || "", witnesses: ["主角", fact.npc],
              });
              if (entry) {
                patches.push({
                  op: "merge", path: ["varTree", "角色", fact.npc, "心账"],
                  value: (prev) => capHeartLedgerEntries([...(Array.isArray(prev) ? prev : []), dedupeHeartLedgerId(entry, prev)]),
                  factId: fact.id,
                });
              }
              logs.push({ t: "narrator", text: `  你践行了与${fact.npc}的约定——江湖上说话算数的人，路会越走越宽。` });
            }
          }
        } else {
          // 立约回执（WO-22B-P4b 复审）： EffectReceiptCard 的「阅契」按钮消费
          // kind:"pact"——此前从不签发，面板入口成了死按钮通路。
          receipts.push({ kind: "pact", factId: fact.id || "", npc: fact.npc, promise: fact.promise || "" });
          patches.push({
            op: "merge",
            path: ["varTree", "世界", "契约", fact.npc, pactKey],
            value: {
              npc: fact.npc,
              promise: fact.promise || "",
              deadlineHours: fact.deadlineHours ?? null,
              rewardHint: fact.rewardHint || "",
              // WO-22B-P3 立诺锁奖：结构化奖励字段（sealVerifier 立约时已按 state
              // 核验+cap 锁定）随约入账——履约只兑这些字段，绝不回 rewardHint 现场解析。
              ...(Number.isFinite(fact.rewardSilver) ? { rewardSilver: fact.rewardSilver } : {}),
              ...(fact.rewardItemId ? { rewardItemId: fact.rewardItemId, rewardItemName: fact.rewardItemName || "" } : {}),
              bindTurn: turn,
              place: state.room?.name || "", // 立约地点（WO-22B-P4a 复审）：逾期催问信要写「在何处说定」，不记就只能拿玩家当前所在房间冒充
              witnesses: fact.witnesses || [],
            },
            factId: fact.id,
          });
        }
        break;
      }

      // ── 11. MUTATE_COMPANION：伙伴状态 → applyPatches 指令 ──
      case "MUTATE_COMPANION": {
        // 保守深写：按事实给定字段原样 merge 进 companionState.<companionId>，
        // 未指名字段的取 fact.updates/fields 全集
        const id = fact.companionId || fact.id?.split("_")?.[0] || "companion";
        const updates = fact.updates || fact.fields || {};
        for (const [k, v] of Object.entries(updates)) {
          // 对象值浅并一层：applyMergePatch 是整体替换，直写会丢弃未提及的嵌套字段
          const merged = v && typeof v === "object" && !Array.isArray(v)
            ? (prev) => (prev && typeof prev === "object" && !Array.isArray(prev) ? { ...prev, ...v } : v)
            : v;
          patches.push({ op: "merge", path: ["companionState", id, k], value: merged, factId: fact.id });
        }
        if (!Object.keys(updates).length && fact.note) {
          patches.push({
            op: "merge",
            path: ["companionState", id, "notes"],
            value: (prev) => [...(Array.isArray(prev) ? prev : []), { turn, text: fact.note }],
            factId: fact.id,
          });
        }
        break;
      }

      // ── 11b. COLLAPSE_CONTAINER：容器坍缩记账（WO-22A）──
      // varTree.世界.容器[place][name] = { collapsed:true, turn }——懒初始化：
      // merge 自动建中间层，旧档无容器字段不炸。坍缩是终态，重复事实幂等覆盖同值。
      case "COLLAPSE_CONTAINER": {
        const place = fact.place || "佚名之地";
        const name = fact.containerName || "";
        if (!name) { logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：坍缩无容器名` }); break; }
        patches.push({
          op: "merge", path: ["varTree", "世界", "容器", place, name],
          value: (prev) => ({ ...(prev && typeof prev === "object" ? prev : {}), collapsed: true, turn }),
          factId: fact.id,
        });
        break;
      }

      // ── 12. ALTER_WORLD_SCENE：世界场景改写 → applyPatches 指令 ──
      case "ALTER_WORLD_SCENE": {
        const sceneKey = fact.sceneKey || fact.place || "佚名之地";
        const updates = { ...(fact.updates || (fact.key ? { [fact.key]: fact.value } : {})) }; // 拷贝：写 desc 不得突变入参 fact
        if (!Object.keys(updates).length && fact.note) updates.desc = fact.note;
        for (const [k, v] of Object.entries(updates)) {
          const merged = v && typeof v === "object" && !Array.isArray(v)
            ? (prev) => (prev && typeof prev === "object" && !Array.isArray(prev) ? { ...prev, ...v } : v)
            : v;
          patches.push({ op: "merge", path: ["varTree", "世界", "场景", sceneKey, k], value: merged, factId: fact.id });
        }
        if (!Object.keys(updates).length) {
          logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：场景改写无内容` });
        }
        break;
      }

      // ── 13. FACTION_REP：势力声誉 → applyFactionRep（路遇 WO-25P）──
      // merge 更新器在提交时对当前 varTree 求值——同回合多条 rep 事实串行叠加不互相覆盖；
      // ±10 单回合限幅与对头联动扣分全在 applyFactionRep 内部（边界钳制走既有口径）。
      case "FACTION_REP": {
        if (!fact.faction || !Number.isFinite(fact.delta) || !fact.delta) {
          logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：声誉无势力或无增量` }); break;
        }
        patches.push({
          op: "merge", path: ["varTree"],
          value: (prev) => applyFactionRep(prev, { [fact.faction]: fact.delta }),
          factId: fact.id,
        });
        receipts.push({ kind: "faction_rep", faction: fact.faction, delta: fact.delta, factId: fact.id });
        break;
      }

      // ── 14. FACTION_TENSION：势力张力 → adjustTension（0-100 钳制、回基线即删）──
      case "FACTION_TENSION": {
        if (!fact.a || !fact.b || !Number.isFinite(fact.delta) || !fact.delta) {
          logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：张力无对子或无增量` }); break;
        }
        patches.push({
          op: "merge", path: ["varTree", "世界", "tension"],
          value: (prev) => adjustTension(prev, fact.a, fact.b, fact.delta),
          factId: fact.id,
        });
        receipts.push({ kind: "faction_tension", a: fact.a, b: fact.b, delta: fact.delta, factId: fact.id });
        break;
      }

      // ── 15. ADD_SITUATION / CLEAR_SITUATION：据点局势卡增删 ──
      // 卡形状与 worldPulse 同款 { id, sinceDay, expireDay, sourceEventId }；默认 3 天期
      // （worldPulse 挂载时同口径）。同卡已在不重复挂——幂等。
      case "ADD_SITUATION": {
        if (!fact.situation || !fact.district) {
          logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：局势无 id 或无据点` }); break;
        }
        const day = Math.floor(turn / 24) + 1;
        const duration = Number.isFinite(fact.durationDays) ? fact.durationDays : (situationDecl(fact.situation)?.durationDays || 3);
        patches.push({
          op: "merge", path: ["varTree", "世界", "据点局势"],
          value: (prev) => {
            const boards = { ...(prev || {}) };
            const cards = [...(boards[fact.district] || [])];
            if (cards.some((c) => c?.id === fact.situation)) return boards;
            cards.push({ id: fact.situation, sinceDay: day, expireDay: day + duration, sourceEventId: fact.sourceEventId || null });
            boards[fact.district] = cards;
            return boards;
          },
          factId: fact.id,
        });
        receipts.push({ kind: "add_situation", situation: fact.situation, district: fact.district, factId: fact.id });
        break;
      }
      case "CLEAR_SITUATION": {
        if (!fact.situation || !fact.district) {
          logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：局势无 id 或无据点` }); break;
        }
        patches.push({
          op: "merge", path: ["varTree", "世界", "据点局势"],
          value: (prev) => {
            const boards = { ...(prev || {}) };
            const cards = (boards[fact.district] || []).filter((c) => c?.id !== fact.situation);
            if (cards.length) boards[fact.district] = cards;
            else delete boards[fact.district];
            return boards;
          },
          factId: fact.id,
        });
        receipts.push({ kind: "clear_situation", situation: fact.situation, district: fact.district, factId: fact.id });
        break;
      }

      // ── 16. SITUATION_TRIGGER：化解触发词 ──
      // 商队到站=山道封锁打通（商队既然能到，封锁即破）；药品到埠额外化解伤药紧俏。
      // 映射表数据驱动，新触发词只扩表。无卡可化解时静默幂等。
      case "SITUATION_TRIGGER": {
        if (!fact.trigger || !fact.district) {
          logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：触发词或据点缺失` }); break;
        }
        patches.push({
          op: "merge", path: ["varTree", "世界", "据点局势"],
          value: (prev) => {
            const boards = { ...(prev || {}) };
            const cards = (boards[fact.district] || []).filter((c) => !triggerMatches(situationDecl(c?.id), fact.trigger));
            if (cards.length) boards[fact.district] = cards;
            else delete boards[fact.district];
            return boards;
          },
          factId: fact.id,
        });
        receipts.push({ kind: "situation_trigger", trigger: fact.trigger, district: fact.district, factId: fact.id });
        break;
      }

      // ── 17. COMPANION_CANDIDATE：合法冒险者 imported 入房 + 钉初始好感 ──
      // 人已在房不重复注入（幂等）；初始好感只在无既有好感账时钉——已有交情不覆盖。
      case "COMPANION_CANDIDATE": {
        if (!fact.npc) { logs.push({ t: "err", dev: true, text: `  ⛔ 事实 ${fact.id}：候选无名字` }); break; }
        const exists = (room?.npcs || []).some((n) => n?.name === fact.npc);
        if (!exists && room) {
          const cast = fact.cast && typeof fact.cast === "object" ? fact.cast : {};
          const npc = {
            name: fact.npc,
            brief: cast.brief || (fact.beast ? `${fact.role || "兽伴"}，愿意跟随` : "愿意同行的江湖人"),
            title: cast.title || "",
            imported: true,
            companionCandidate: true,
            ...(fact.beast ? { beast: true, role: fact.role || "兽伴" } : {}),
            ...(fact.romance ? { romance: true } : {}),
          };
          room = { ...room, npcs: [...(room.npcs || []), npc] };
          roomDirty = true;
        }
        if (Number.isFinite(fact.affectionPin)) {
          patches.push({
            op: "merge", path: ["varTree", "角色", fact.npc, "好感度"],
            value: (prev) => (Number.isFinite(prev) ? prev : fact.affectionPin),
            factId: fact.id,
          });
        }
        receipts.push({ kind: "companion_candidate", npc: fact.npc, affectionPin: fact.affectionPin ?? null, factId: fact.id });
        break;
      }

      // ── 18. RUMOR_HOOK：传闻钩——本回合 SEAL 须有新具名人物才落传闻册 ──
      // 人名由调用方（结算通路）从 ---SEAL--- 尾章 mentionedNewNpcs 校出后挂在事实上传入；
      // 空则不落——说书人没写出新人物，传闻即未发生（图纸口径）。落册幂等：在册不覆盖。
      case "RUMOR_HOOK": {
        const names = (Array.isArray(fact.mentionedNewNpcs) ? fact.mentionedNewNpcs : [])
          .map((n) => (typeof n === "string" ? n.trim() : "")).filter(Boolean);
        // 路遇结算在叙事之前就落事实，此刻尾章还没写，人名通常为空——不是落空：
        // 结算叙事尾章里的 mentionedNewNpcs 照常经 judgeTail → postCommit/rumors 记进传闻册。
        // 原先这里报「传闻钩落空」，叙事里明明点了新人物（陆长亭）也照报，是假警。
        if (!names.length) break;
        patches.push({
          op: "merge", path: ["varTree", "世界", "传闻人物"],
          value: (prev) => {
            const rumors = { ...(prev || {}) };
            for (const name of names) {
              if (!rumors[name]) rumors[name] = { name, context: fact.npc ? `路遇${fact.npc}捎来的口风` : "路遇口风", mentionedAt: turn };
            }
            return rumors;
          },
          factId: fact.id,
        });
        receipts.push({ kind: "rumor_hook", names, factId: fact.id });
        break;
      }

      // ── SIGN_COPYRIGHT：私房菜山寨打假胜诉立契（KITCHEN-3 PR-C）──
      // 确定性取谱：按 privateRecipes 册序取第一道无约在身的菜；本据点无牌照酒楼或约满则降格记日志，不虚构契约。
      case "SIGN_COPYRIGHT": {
        const day = Math.floor((Number(state?.time) || 0) / 24);
        patches.push({
          op: "merge", path: ["varTree"],
          value: (prev) => signCopyrightFromFact(prev, fact.district, day),
          factId: fact.id,
        });
        receipts.push({ kind: "copyright_sign", district: fact.district, factId: fact.id });
        logs.push({ t: "sys", text: "  ✦ 版权账：山寨酒楼愿按约立契，分红日结（契满或此镇无牌照酒楼则只作口头赔罪）。" });
        break;
      }

      default:
        logs.push({ t: "err", text: `  ⛔ 未知事实码 ${fact.op}（${fact.id || "无编号"}），未落盘` });
    }
  }

  if (invDirty) changes.inv = inv;
  if (roomDirty) changes.room = room;
  if (charDirty) changes.char = char;
  if (skillsDirty) changes.skills = skills;
  if (flagsDirty) changes.flags = flags;
  if (daoDirty) changes.dao = dao;
  // 保持 Set：序列化成数组是 infra/saves 的职责，domain 输出不降级类型
  if (claimedDirty) changes.claimedMilestones = new Set(claimed);
  if (expDirty) changes.exp = exp;
  if (potDirty) changes.pot = pot;

  // WO-16E：配额账随统一边界落账——{ day, count } 整写，跨日由读取侧归零语义兜底。
  // S3：freeActGain 时辰幂等键同账本人另开——得财 fact 带 gainKey 时并入，
  // 两段合一写（set 整写防 clobber：任一单列更新都会把另一列抹掉）。
  const gainKeys = [...new Set((facts || []).filter((f) => f?.gainKey && (f.moneyDelta || 0) > 0).map((f) => f.gainKey))];
  if (warrantLootCount > 0 || gainKeys.length) {
    // 时辰键内嵌 turn 天然跨日唯一，无需随 day 归零；slice(-20) 防账本淤积
    const prevGain = state.varTree?.世界?.每日搜刮?.freeActGain || [];
    const gainList = [...new Set([...prevGain, ...gainKeys])].slice(-20);
    const value = { day: lootDay, count: lootBase + warrantLootCount };
    // freeActGain 键只在有幂等键时出现——无得财回合不落空数组，保持账本原形状
    if (gainList.length) value.freeActGain = gainList;
    patches.push({
      op: "set", path: ["varTree", "世界", "每日搜刮"],
      value, factId: "",
    });
  }

  void syncWorkState;
  return { changes, patches, receipts, logs };
}
