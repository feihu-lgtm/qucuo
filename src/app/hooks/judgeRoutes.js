// WO-16F-F2a 装备/用物/拾取最小确定性路由（app 层执行器）。
// 架构红线：engine 不得反向 import features 写状态——runTurn 只调注入的
// executeJudgeRoutes 函数句柄，本模块在 app 层复用 stepEffect/applyResult
// 现有确定性实现（与点按钮同一套账），所有写账走 applyResult 统一边界。
import { gameStore } from "../../store/gameStore.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { applyResult } from "../../features/run.js";
import { stepEffect } from "../../features/intent/logic.js";
import { ACTION_KINDS, UNEQUIP_RE } from "../../domain/rules/intent/actionKinds.js";
import { innerMove, outerArrival } from "../../features/map/logic.js";
import { consumeItem } from "../../features/items/logic.js";
import { findInvItem } from "../../features/intent/logic.js";
import { itemNameOf } from "../../domain/rules/intent/actionKinds.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { consumableOfItem } from "../../domain/data/items/catalogOps.js";
import { QUCUO_MAP, resolveExit, isNodeUnlocked } from "../../domain/data/map/qucuoMap.js";
import { visibleInnerExits, getDistrictAnchor, hasInnerMap, resolveInnerExit } from "../../domain/rules/map/innerMap.js";
import { serializeSquares } from "../../domain/rules/map/mapSquares.js";
import { completedQuestIdSet, matchPlaceName, mentionsPlaceName, resolveBuildingIntent } from "../../domain/rules/map/placeIntent.js";
import { setActiveBuilding } from "../../store/sessionUiStore.js";

// 地名匹配纯函数已下沉到 domain/rules/map/placeIntent.js（#670 两条回合链共用），此处转出保持旧引用。
export { matchPlaceName, mentionsPlaceName };

// S7 move 路由：intake.direction（n/s/e/w）直接消费，不从长文本重猜。
const VALID_DIRS = new Set(["n", "s", "e", "w"]);
const DIR_LABEL = { n: "北", s: "南", e: "东", w: "西" };

// A0/评审 blocker：判官路由只是「本 AI 回合内的前置结算」——commitRound 回合末
// 统一 setTime+1 并 append 主叙事 convo，因此一切 feature 自造的 time+1/convo
// 都不能提前落账：innerMove 如此，consumeItem 亦如此（自由打字用物曾双倍扣时辰）。
// 剥 time/convo 键（clone 不改原对象），其余确定性结果保留。
function stripTurnSpan(res) {
  if (!res?.changes) return res;
  const { time: _t, convo: _c, ...restChanges } = res.changes;
  return { ...res, changes: restChanges };
}

// D4 目的地名解析纯函数：move 复用 target 填地名（不加 schema 键）。
// 返回{type} 分派：
//   inner       同据点内层相邻房间（含「回村/出去/去村口」命中内层出口）→ dir 走 innerMove
//   outer       相邻已解锁外层据点 → dir+dest 走 outerArrival
//   noexit      direction 有效但当前据点该方向无外层出口
//   unknown     名字不在 QUCUO_MAP 也不在本区 INNER_MAP（或根本说不出地名/方向）
//   unreachable 名字在 QUCUO_MAP 但不在当前相邻 exits——隔站单步不直通
//   locked      相邻但 !isNodeUnlocked——前路未开启
// 地名匹配（Review 修）：先精确，再唯一子串——玩家/模型常写短名（「饭馆」→「老孙饭馆」、
// 「草甸」→「大草甸」），精确不等就拒太硬；但子串命中多个候选（如「庙」）时宁可 unknown 不猜。
export function resolveMoveTarget(state, action) {
  const text = String(action?.text || "");
  const targetRaw = String(action?.target || "").trim();
  const target = targetRaw && targetRaw !== "无" ? targetRaw : "";
  const dir = String(action?.direction || "").trim().toLowerCase();
  const dirValid = VALID_DIRS.has(dir) ? dir : "";
  const roomName = state?.room?.name || "";
  const innerNow = state?.innerRoomName ?? null;
  const unlockCtx = { completedQuests: completedQuestIdSet(state?.questProgress), flags: state?.flags || [] };

  // #670：原话点名本据点的建筑（「进断鞍古驿」）——进门优先于同名内层房与地名核验。
  // 只说「去/到」某建筑所在的相邻房时维持原内层移动，不开门。
  const buildingIntent = resolveBuildingIntent(state, text || (target ? `进${target}` : ""));
  if (buildingIntent?.type === "approach" && !buildingIntent.wantsEnter) return { type: "inner", dir: buildingIntent.dir };
  if (buildingIntent) return { type: "building", intent: buildingIntent };

  // V2 出村防劫持：原话明确点名某个外层据点（非当前据点）时，外层据点第一优先——
  // 即使 intake 把 target 填成同方向内层房（「离开鱼定村去大草甸」target 被写成
  // 鱼定商号）也直接出村。内层小房间名不会撞外层据点名（两套命名空间），不误伤。
  if (innerNow) {
    // Review修：最长优先+后缀字护栏——「大草甸营地」里的「大草甸」不是点名据点
    // （后紧跟营/寨/馆等建物后缀字的整词是另一地名）， incidental 提及不算数。
    const outerNamed = Object.keys(QUCUO_MAP)
      .filter((nm) => nm !== roomName)
      .sort((a, b) => b.length - a.length)
      .find((nm) => mentionsPlaceName(text, nm));
    if (outerNamed) {
      const exits0 = QUCUO_MAP[roomName]?.exits || {};
      const hitDir0 = Object.entries(exits0).find(([, d]) => d === outerNamed)?.[0] || "";
      if (!hitDir0) return { type: "unreachable", target: outerNamed };
      if (!isNodeUnlocked(outerNamed, unlockCtx)) return { type: "locked", dir: hitDir0, dest: outerNamed };
      return { type: "outer", dir: hitDir0, dest: outerNamed };
    }
  }

  // 1. 内层：在据点内层房间时，target/口话命中同据点内层相邻房间 → 反查 visibleInnerExits
  if (innerNow && hasInnerMap(roomName)) {
    const visExits = visibleInnerExits(roomName, innerNow, {
      questProgress: state?.questProgress, flags: state?.flags || [],
      inv: state?.inv || [], char: state?.char || {}, varTree: state?.varTree || {},
    });
    // Review 修：target 填了地名时只做地名反查——「从村口出发去忘忧谷」这类
    // 以村口为【出发点】的句子，不能让村口捷径抢在地名核验前面把人送进内层。
    if (target) {
      // Review 三轮修：内层房常被据点前缀限定——「喇嘛庙大殿」就是本区「大殿」，
      // 剥掉当前据点名前缀再匹配，别让玩家在门口原地踏步。
      const stripped = target.startsWith(roomName) && target.length > roomName.length
        ? target.slice(roomName.length).replace(/^[·・\s\/—-]/, "")
        : target;
      // Review 四轮修：剥前缀后的限定名只认精确——「鱼定村·村口」就是村口，
      // 不许子串猜进「村口·广场」；未限定原样名才走短名子串。
      const hit = matchPlaceName(target, Object.values(visExits))
        || (stripped !== target ? matchPlaceName(stripped, Object.values(visExits), { exactOnly: true }) : "");
      if (hit) {
        const d = Object.entries(visExits).find(([, destRoom]) => destRoom === hit)?.[0];
        if (d) return { type: "inner", dir: d };
      }
    } else if (/回村|出去|去村口|出门|往外走|向外走|外出/.test(text)) {
      for (const [d, destRoom] of Object.entries(visExits)) {
        if ((/村口/.test(text) && /村口/.test(destRoom)) || (/出去|回村|出门|往外走|向外走|外出/.test(text) && destRoom)) {
          // 「出去/回村」无具体名时取第一个可见出口（多为出门方向）
          if (/村口/.test(destRoom) || /出去|回村|出门|往外走|向外走|外出/.test(text)) return { type: "inner", dir: d };
        }
      }
    }
    // 方向型移动按内层【拓扑】判（resolveInnerExit 含锁房）——锁房不在可见出口里，
    // 但 innerMove 自己产锁因拦阻回执；拓扑没这个方向才落外层解析。
    // F3-T13 修：target 填了地名时绝不走裸方向内层——否则「往南边忘忧谷」会被
    // 方向词「南」接管走进鱼定商号，虚构地名就此漏网。
    if (!target && dirValid && resolveInnerExit(roomName, innerNow, dirValid)) return { type: "inner", dir: dirValid };
  }

  // 2. target 地名核验优先于方向词（F3-T13）：填了地名先按地名裁——
  // 真实据点名走邻接/解锁裁决；查无此地一律 unknown 拦截，方向词救不回来。
  if (target) {
    // Review 修：短名/别写唯一子串匹配（「饭馆」「草甸」），多义或查无此地才 unknown。
    const matched = matchPlaceName(target, Object.keys(QUCUO_MAP));
    if (matched && matched !== roomName) {
      const exits = QUCUO_MAP[roomName]?.exits || {};
      const hitDir = Object.entries(exits).find(([, d]) => d === matched)?.[0] || "";
      if (!hitDir) return { type: "unreachable", target };
      if (!isNodeUnlocked(matched, unlockCtx)) return { type: "locked", dir: hitDir, dest: matched };
      return { type: "outer", dir: hitDir, dest: matched };
    }
    return { type: "unknown", target };
  }

  // 3. 外层：direction 优先（target 为空时方向词才作数）
  if (dirValid) {
    const dest = resolveExit(roomName, dirValid);
    if (!dest) return { type: "noexit", dir: dirValid };
    if (!isNodeUnlocked(dest, unlockCtx)) return { type: "locked", dir: dirValid, dest };
    return { type: "outer", dir: dirValid, dest };
  }

  // 4. direction=none 且 target 空：从原文提取据点名；「回村」在鱼定周边映射鱼定村
  let destName = target;
  if (!destName) {
    for (const name of Object.keys(QUCUO_MAP).sort((a, b) => b.length - a.length)) {
      if (name !== roomName && mentionsPlaceName(text, name)) { destName = name; break; }
    }
  }
  if (!destName && /回村/.test(text) && roomName !== "鱼定村") destName = "鱼定村";
  if (!destName) return { type: "unknown", target: target || "" };
  if (destName === roomName) return { type: "unknown", target: destName };
  if (!QUCUO_MAP[destName]) return { type: "unknown", target: destName };

  // 反查当前据点 exits 找直通方向
  const exits = QUCUO_MAP[roomName]?.exits || {};
  const hitDir = Object.entries(exits).find(([, d]) => d === destName)?.[0] || "";
  if (!hitDir) return { type: "unreachable", target: destName };
  if (!isNodeUnlocked(destName, unlockCtx)) return { type: "locked", dir: hitDir, dest: destName };
  return { type: "outer", dir: hitDir, dest: destName };
}

// #670 进建筑：在眼前就开门；隔一间房先按 innerMove 同一套账走到门前再开门；
// 更远只回执所在位置，不编位移。开门只是打开建筑界面，不写任何状态账。
function runBuildingEntry(state, intent, action) {
  const b = intent.building;
  const opened = { ...b, district: intent.district };
  if (intent.type === "enter") {
    setActiveBuilding(opened);
    return { kind: "move", ok: true, text: `玩家已走进「${b.name}」，系统已打开该处界面；正文只写走到门前、入内的一两句，不写里面的交易、战斗或事件。` };
  }
  if (intent.type === "approach") {
    const result = innerMove(state, { direction: intent.dir, command: action?.text || intent.dir, includeCommand: false });
    if (result?.changes?.innerRoomName) {
      applyResult(featureCtx(), stripTurnSpan(result), { feature: "judgeRoute.move" });
      setActiveBuilding(opened);
      return { kind: "move", ok: true, text: `你已走到${result.changes.innerRoomName}并进入「${b.name}」——系统已结算位置并打开该处界面；正文只写走过去、入内的几句。` };
    }
    return { kind: "move", ok: false, text: `去不了「${b.name}」（通往${intent.innerRoom}的路走不通），系统未移动，叙事不得写成已进入。` };
  }
  const where = intent.innerRoom ? `${intent.district}的「${intent.innerRoom}」` : intent.district;
  return { kind: "move", ok: false, text: `「${b.name}」在${where}，离此处还隔着几间房，系统未移动；正文可写玩家望见方向、尚未走到，严禁写成已进入。` };
}

// 移动确定性路由：内层复用 features/map innerMove（锁门/无出口/新人物/lastSeen 同一套账），
// 外层复用 outerArrival（格子缓存/路遇/拾取同一套账）——写账都走 applyResult 单边界，
// 都 stripTurnSpan 剥 time/convo 防与 commitRound 双跑。系统移动回合由 judgePhase
// 上游滤掉 move（lockedDestName/movingDir 已锁），本路由绝不双跑。
function runMove(action) {
  const state = gameStore.getState();
  const res = resolveMoveTarget(state, action);

  if (res.type === "building") return runBuildingEntry(state, res.intent, action);
  if (res.type === "unknown") {
    return { kind: "move", ok: false, text: `去不了「${res.target || "彼处"}」（曲措乡并无此去处或方向不明），系统未移动，严禁编造新地名或写成已离开原地。` };
  }
  if (res.type === "unreachable") {
    return { kind: "move", ok: false, text: `去不了「${res.target}」（从「${state.room?.name}」没有直通「${res.target}」的道路，须先经相邻出口分段赶路），系统未移动，正文须写明路途遥远尚未动身或只看清方向，严禁写成已抵达。` };
  }
  if (res.type === "locked") {
    return { kind: "move", ok: false, text: `去不了「${res.dest}」（前路尚未开启，机缘或信物未足），系统未移动，正文须写明受阻折返，严禁写成已进入「${res.dest}」。` };
  }
  if (res.type === "noexit") {
    return { kind: "move", ok: false, text: `向${DIR_LABEL[res.dir]}走不通（此方向没有去处）——系统未结算移动，叙事不得写成已移动。` };
  }

  if (res.type === "outer") {
    // F3-T11 修：roomCache 只是「到访过」的快照（MudRPG 按当前 room 写），首访必未命中——
    // 之前按「格子未就绪」硬判负，相邻首访目的地永远到不了（真机 T11：大草甸相邻却原地不动）。
    // 首访合成空条目 {npcs:[],items:[]} 复用 outerArrival 全账：desc/exits 取自固定地图节点、
    // 格子预埋奖励照发、驻场 NPC 由 npc.residents 世界规则在 room 变更后确定性注入——
    // 与 legacy writeRoom 首访（destNode 骨架+规则人口）同一血统，只是不再信 AI 报名单。
    const firstVisit = !state.roomCache?.[res.dest];
    const roomMap = firstVisit
      ? { ...(state.roomCache || {}), [res.dest]: { npcs: [], items: [] } }
      : state.roomCache || {};
    const arrival = outerArrival(state, {
      direction: res.dir, destName: res.dest,
      // 必传真实格子（Review 修）：否则格子预埋拾取/路遇永不发放，
      // squareOps 却照消耗——重访玩家永远错失当批奖励。
      roomMap, squares: serializeSquares(),
      command: action.text || res.dest,
    });
    if (arrival?.cached && arrival.changes) {
      // innerRoomName 落到目标据点锚点（外层到达后站在锚点房）
      const anchor = getDistrictAnchor(res.dest);
      const changes = { ...arrival.changes };
      if (anchor) changes.innerRoomName = anchor;
      applyResult(featureCtx(), stripTurnSpan({ ...arrival, changes }), { feature: "judgeRoute.move" });
      return { kind: "move", ok: true, text: `你已沿${DIR_LABEL[res.dir]}路赶至「${res.dest}」${anchor ? `（落脚于${anchor}）` : ""}，系统已结算位置变更，正文须描写途中风物与初抵「${res.dest}」的景象。` };
    }
    // 格子未就绪（cached:false）或 null：目的地合法但无缓存——按未结算处理，不编位移
    return { kind: "move", ok: false, text: `去不了「${res.dest}」（路途格子尚未就绪），系统未移动，正文不得写成已抵达。` };
  }

  // inner：沿用原 innerMove 路径
  const result = innerMove(state, { direction: res.dir, command: action.text || res.dir, includeCommand: false });
  if (result?.changes?.innerRoomName) {
    applyResult(featureCtx(), stripTurnSpan(result), { feature: "judgeRoute.move" });
    return { kind: "move", ok: true, text: `你已进入${result.changes.innerRoomName}——系统已结算，叙事须照此写。` };
  }
  if (result?.logs?.length) {
    applyResult(featureCtx(), stripTurnSpan(result), { feature: "judgeRoute.move" });
    const why = result.logs.map((l) => l.text?.trim()).filter((t) => t && !t.startsWith(">")).pop();
    return { kind: "move", ok: false, text: `向${DIR_LABEL[res.dir]}走不通（${why || "此方向没有去处"}）——系统未结算移动，叙事不得写成已移动。` };
  }
  return { kind: "move", ok: false, text: "移动方向不明——系统未结算，叙事不得写成已移动。" };
}

// D1 用物分流纯函数：耗材服用 / 兵刃衣饰演练端详 / 凭帖钥匙信物出示。
// consumable 口径与 consumeItem 完全一致：item.consumable 或未带 noCatalog 盾
// 且命中 CATALOG_INDEX 药效——判官条件券新铸物撞图鉴名也不吃图鉴药效。
// 返回 "consumable" | "wield" | "present"。
// Review 修：use_item 同时承载「吃」与「出示」两种意图（intake 不细分）——
// 文本明示出示/亮出/展示且无吞服动词时，食物也不进 consumable 旁路。
// 动词表权衡（Review 四轮）：入口/下咽 在剥名 artifact（塞入[干粮]口袋）与
// 日常语境碰撞率高而真服用场景几乎不用——删；抹/敷/涂/擦 是外敷药真消耗——补。
// 单字动词只留吃/喝/服/吞/嚼/饮/啃/咬/咽/尝/品这些物件名剥除后歧义可控的。
const EAT_VERB_RE = /吃|喝|服|吞|嚼|饮|啃|咬|下肚|入喉|咽|尝|品|干杯|抹|敷|涂|擦/;
const SHOW_VERB_RE = /出示|亮出|展示|举起|过目|验看|给.{0,4}看/;
export function classifyUseItem(state, itemObjOrName, actionText = "") {
  const item = typeof itemObjOrName === "string"
    ? (state?.inv || []).find((entry) => itemNameOf(entry) === itemObjOrName) || null
    : itemObjOrName;
  if (!item || typeof item !== "object") return "present";
  const shielded = item.noCatalog;
  const consumable = consumableOfItem(item);
  // Review 三轮修：动词匹配前先剥掉物件名——「极品金创香膏」的「品」
  // 「蛇咬草」的「咬」都是名字用字不是动词，不剥干净必然误判 intent。
  const itemNameStr = itemNameOf(item) || "";
  const textRaw = String(actionText || "");
  const text = itemNameStr ? textRaw.split(itemNameStr).join("") : textRaw;
  const showOnly = SHOW_VERB_RE.test(text) && !EAT_VERB_RE.test(text);
  if (consumable && !showOnly) return "consumable";
  // Review 修：accessory 里混着凭帖信物（赌石邀帖/私印等纸面物）——它们不带任何
  // 数值加持（sixDim/effect/atk/def 皆无），不是拿来穿戴佩挂的装备，走出示而非演练。
  // 真饰品（旧护身符/虎乳牙/红线等带 sixDim 或 effect）仍为 wield。
  if (item.category === "weapon" || item.category === "armor") return "wield";
  if (item.category === "accessory") {
    // 饰品如今都带字段（赌石邀帖也有），不能再靠「有没有加成」区分信物：明说出示/亮出就走出示
    if (showOnly) return "present";
    // Review 四轮修：加成判定实例与图鉴双源——buildShopInventory 会丢实例加成
    // （离堆水则牌等），图鉴有词条即真饰品；无任何加成（含图鉴）的纸面名目
    // （帖/牌/书信/印/钥/令等）才是凭帖信物走出示。黑风寨木牌图鉴带 sixDim，
    // 是可佩挂装备（佩戴有魅力/气运），按 wield——出示意图属工单 escalate 的
    // 意图识别范畴，不由物类分流承担。
    const bonusOf = (x) => !!(x && typeof x === "object" && (
      (x.sixDim && Object.keys(x.sixDim).length)
      || (x.effect && Object.keys(x.effect).length)
      || Number.isFinite(x.atk) || Number.isFinite(x.def)
      || (x.sixDimTemp && Object.keys(x.sixDimTemp).length)
    ));
    const catEntry = shielded ? null : CATALOG_INDEX[itemNameOf(item)];
    if (bonusOf(item) || bonusOf(catEntry)) return "wield";
    return /帖|牌|书信|信物|私印|印信|凭证|钥匙|令牌|路引|文书|残页/.test(itemNameOf(item)) ? "present" : "wield";
  }
  return "present";
}

// D1 用物分流路由：先按 id 优先/mismatch 拒动寻址背包目标物，再按物类分流。
// 演练/出示零状态改动——不消耗、不加 costPaid、不豁免 inv/vitals（影子口径同步）。
function runUseItem(action, itemLabel) {
  const state = gameStore.getState();
  const found = findInvItem(state, itemLabel, action?.itemId || "");
  const failText = (why) => ({ kind: action?.kind, ok: false, text: `「${itemLabel}」未能如愿（${why}）——系统未结算，叙事不得写成成功。` });
  if (found.mismatch) return failText("名/号矛盾，未动他物");
  if (!found.item) return failText("背包里没有对应物件");
  const itemName = itemNameOf(found.item);
  // D7：intake useKind 子类优先——前哨已判意（consume/present/practice），
  // 系统正则降级为 useKind 缺失/不可信时的兜底。前哨判 consume 但物件实非
  // 耗材（玩家想吃不能吃的）按实情失败回执，不假充成功。
  const useKind = ["consume", "present", "practice"].includes(action?.useKind) ? action.useKind : "";
  if (useKind === "present") {
    return { kind: action.kind, ok: true, text: `玩家取出了「${itemName}」当场出示或查验，物件未消耗、未易主，判官未签发任何额外得失事实，正文只写出示查验与在场者反应。` };
  }
  if (useKind === "practice") {
    return {
      kind: action.kind, ok: true,
      text: found.item.equipped
        ? `玩家正在端详或演练随身已佩的「${itemName}」，并非吞服消耗，物件不损耗、属性无增减，正文只写演练或端详之态。`
        : `玩家正在端详手中的「${itemName}」（当前尚未穿戴佩挂，可在叙事末顺带提一句随时可佩挂上身），并非吞服消耗，物件不损耗、属性无增减。`,
    };
  }
  if (useKind === "consume" && !consumableOfItem(found.item)) {
    return failText("此物并非可服用之物");
  }
  const cls = useKind === "consume" ? "consumable" : classifyUseItem(state, found.item, action?.text || "");
  if (cls === "consumable") {
    const result = consumeItem(state, found.item);
    const hasChanges = !!(result && result.changes && Object.keys(result.changes).length > 0);
    if (result && (result.changes || result.logs?.length)) {
      applyResult(featureCtx(), stripTurnSpan(result), { feature: "judgeRoute.use_item" });
    }
    if (hasChanges) {
      const logLine = (result.logs || []).map((l) => l.text?.trim()).filter(Boolean)[0];
      return { kind: action.kind, ok: true, text: `「${itemName}」已服用生效（${logLine || "药力入喉"}），系统已结算，正文须照此描写药力或酒意，不得写物件仍在囊中。` };
    }
    const errLine = (result?.logs || []).map((l) => l.text?.trim()).filter(Boolean)[0];
    return failText(errLine || "服用未成");
  }
  if (cls === "wield") {
    return {
      kind: action.kind, ok: true,
      text: found.item.equipped
        ? `玩家正在端详或演练随身已佩的「${itemName}」，并非吞服消耗，物件不损耗、属性无增减，正文只写演练或端详之态。`
        : `玩家正在端详手中的「${itemName}」（当前尚未穿戴佩挂，可在叙事末顺带提一句随时可佩挂上身），并非吞服消耗，物件不损耗、属性无增减。`,
    };
  }
  return { kind: action.kind, ok: true, text: `玩家取出了「${itemName}」当场出示或查验，物件未消耗、未易主，判官未签发任何额外得失事实，正文只写出示查验与在场者反应。` };
}

// intake 12 字段 kind（英文枚举）→ stepEffect 的 ACTION_KINDS（中文封闭集）
export const ROUTE_KIND = {
  equip: ACTION_KINDS.EQUIP,
  use_item: ACTION_KINDS.USE_ITEM,
  take: ACTION_KINDS.PICKUP,
  invite: ACTION_KINDS.INVITE,
  brew_down: ACTION_KINDS.BREW_DOWN,
  brew_up: ACTION_KINDS.BREW_UP,
  compost: ACTION_KINDS.COMPOST,
};

// 单条路由结算：复用 stepEffect 对应分支，不造第二套账。
// 成功判定统一为「result.changes 非空」——consumeItem/pickGroundItem/equip 三路的
// 失败形状都是只有 logs 没有 changes（pickup 找不到物件甚至返回 {}）。
// 返回 receipt 供主叙事注入：成功照系统日志原句，失败绝不静默签成功。
function runOne(action) {
  if (action?.kind === "move") return runMove(action);
  const kind = ROUTE_KIND[action?.kind];
  // invite 按人寻址（target），其余按物寻址（item）
  const isInvite = action?.kind === "invite";
  const itemLabel = isInvite
    ? (action?.target && action.target !== "无" ? action.target : "")
    : (action?.item && action.item !== "无" ? action.item : "");
  // brew_down/brew_up 豁免 itemLabel 必填：stepEffect 里有原话成品名唯一命中兜底扫描——
  // 「下坛酿米酒」intake 给不出 item 时不该在路由层就堵死（Review 0002）。
  const brewScanFallback = action?.kind === "brew_down" || action?.kind === "brew_up";
  if (!kind || (!itemLabel && !brewScanFallback)) {
    return { kind: action?.kind, ok: false, text: `「${itemLabel || (isInvite ? "未名之人" : "未名之物")}」未能如愿：行动缺少明确的${isInvite ? "对象" : "物件"}，系统未结算。` };
  }
  // D1：use_item 按物类分流（耗材服用/兵刃衣饰演练端详/凭帖钥匙信物出示），
  // 非耗材零状态改动——不进 stepEffect/consumeItem 老路。
  if (action?.kind === "use_item") return runUseItem(action, itemLabel);
  const state = gameStore.getState();
  // itemId 随步骤传递——stepEffect 按 id 优先寻址，同名两件不错副本
  const step = { kind, item: isInvite ? "" : itemLabel, itemId: action.itemId || "", target: isInvite ? itemLabel : action.target, text: action.text || "" };
  const result = stepEffect(state, step);
  // 防递归 settle（返修 blocker）：inviteCompanion 成功结果自带 settle/settleOptions
  // （companion_invite 结算回合），生气 NPC 的 appeaseAngryNpc 岔路同样带 settle——
  // 按钮老路需要它们进交互，但判官路由只落地 deterministic changes/logs，
  // 绝不能在叙事前再派生新 settle 回合/额外叙事。clone 剥离，不改 features 本体。
  const inviteSettled = isInvite && result?.settleOptions?.settleKind === "companion_invite";
  const settled = result ? { ...result } : result;
  if (settled) { delete settled.settle; delete settled.settleOptions; }
  const hasChanges = !!(settled && settled.changes && Object.keys(settled.changes).length > 0);
  // invite 成功口径收窄：只有 companion_invite 结算形状且 changes 非空才算邀成；
  // 生气 appease 岔路即使有 changes（记录尝试）也按未邀成处理。
  const ok = isInvite ? (inviteSettled && hasChanges) : hasChanges;
  if (settled && (settled.changes || settled.logs?.length)) {
    // A0：use_item/consumeItem 同样自造 time+1——applyResult 前统一剥回合账，
    // 否则自由打字用物一次扣 2 时辰（commitRound 还会再加）。
    applyResult(featureCtx(), stripTurnSpan(settled), { feature: `judgeRoute.${action.kind}` });
  }
  if (ok) {
    if (action.kind === "equip") {
      const off = UNEQUIP_RE.test(action.text || "");
      return { kind: action.kind, ok, text: `你已${off ? "卸下" : "装备"}「${itemLabel}」——系统已结算，叙事须照此写。` };
    }
    if (isInvite) {
      const tf = result?.settleOptions?.firstTransform && result?.settleOptions?.humanName
        ? `且当场褪去兽身化为成年女子「${result.settleOptions.humanName}」`
        : "";
      return { kind: action.kind, ok, text: `${itemLabel}已应允同行${tf}——系统已结算，叙事须照此写。` };
    }
    const logLine = (settled.logs || []).map((l) => l.text?.trim()).filter(Boolean)[0];
    return { kind: action.kind, ok, text: `${logLine || `「${itemLabel}」已结算`}——系统已结算，叙事须照此写。` };
  }
  const errLine = (settled?.logs || []).map((l) => l.text?.trim()).filter(Boolean)[0];
  return {
    kind: action.kind, ok: false,
    text: `「${itemLabel}」未能如愿（${errLine || (isInvite ? "对方未应允" : "找不到对应物件")}）——系统未结算，叙事不得写成成功。`,
  };
}

// 路由执行入口（注入 runTurn）：按 intake 顺序逐条确定性结算，返回回执摘要。
// 全部同步——zustand 写读同 tick，后续 stepEffect 读到的是前一步结算后的最新状态。
export function executeJudgeRoutes(routes) {
  const receipts = [];
  for (const action of routes || []) {
    try {
      receipts.push(runOne(action));
    } catch (error) {
      receipts.push({ kind: action?.kind, ok: false, text: `「${action?.item || action?.target || (action?.kind === "invite" ? "未名之人" : "未名之物")}」结算异常（${error?.message || error}）——系统未结算，叙事不得写成成功。` });
    }
  }
  return { receipts };
}
