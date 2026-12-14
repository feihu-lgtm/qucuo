import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { makeNamedItem } from "../../data/items/catalog.js";
import { migrateCompanionState } from "../companion/companion.js";
import { artifactFollowerIdentities, findAdventurerByName } from "../follower/followers.js";
import { ocSignatureMovesByName } from "../companion/ocKungfu.js";
import { deriveSignatureMoveset, resolveBurdenMoves } from "./npcMovesets.js";
import { scrubLogEntries } from "../log/logTypes.js";
import { isOutlawName } from "../../data/livingWorld/outlawGroups.js";
import { COMPANION_PROFILES } from "../../data/npc/companionProfiles.js";
import { isBeast } from "../../data/npc/beastNames.js";
import { migrateSuTangRework } from "./legacySuTang.js";

// 历史版本人物改名迁移表：同一个 NPC 在旧版本里叫别的名字/用别的 id 时，
// 老存档里按旧名/旧 id 记下的数据（角色面板键、在场 NPC、roomMap、日志文本等）
// 读档时统一迁到新名，老档不断档。
// 只登记「同人改名」；新增/删除人物不走这里（PR274 天龙教改回原作名后的迁移表）。

// 显示名 → 新显示名（人物名、房间/roomMap npcs[].name、varTree.角色 键、日志文本）
export const LEGACY_NPC_RENAMES = {
  石重岳: "厉苍龙", // 龙王·天龙教现任教主
  安世衡: "厉苍天", // 天王·前教主，被废软禁
  // AI娘四位冒险者改用诗经二字名（id 不变）
  "Claude娘": "秩秩",
  "Gemini猫娘": "参昴",
  "Grok娘": "笑敖",
  "大肥鱼": "鱼丽",
};

// npc id → 新 npc id（resident_ 前缀的常驻人物 id，act 指令按它找人）
export const LEGACY_NPC_ID_RENAMES = {
  resident_shizhongyue: "resident_licanglong",
  resident_anshiheng: "resident_licangtian",
};

const ALL_RENAMES = { ...LEGACY_NPC_RENAMES, ...LEGACY_NPC_ID_RENAMES };
const OLD_TOKENS = Object.keys(ALL_RENAMES);

function renameText(s) {
  let out = s;
  for (const old of OLD_TOKENS) out = out.split(old).join(ALL_RENAMES[old]);
  return out;
}

// 同伴槽键迁名：只认 imported_<旧名> 精确撞名；玩家昵称只是含旧名 token 的不迁。
function renameSlotKey(k) {
  return k.startsWith("imported_") && Object.hasOwn(ALL_RENAMES, k.slice("imported_".length))
    ? `imported_${ALL_RENAMES[k.slice("imported_".length)]}` : k;
}

function migrateValue(v) {
  if (typeof v === "string") return renameText(v);
  if (Array.isArray(v)) return v.map(migrateValue);
  if (v && typeof v === "object") {
    // 导入人物卡（玩家自己导的角色）不是游戏内 NPC：name/id/label/data 原样保留，
    // 卡还在 importedRegistry 单独册子里，迁名会让它和注册表里的本尊分身。
    // 其余字段照常迁——卡里引用了游戏内旧名的文本（如「石重岳的徒弟」）仍要改。
    // 名字精确撞上迁名表旧名的 imported 条目（如在局内招募的正典 OC 大肥鱼）是游戏内
    // 人物本人——必须随世界一起迁新名，否则同伴名册与世界记录分裂（旧名在场/新名缺席）。
    // 玩家自定义昵称（如「小石重岳」）只是含 token 不是精确撞名，仍走豁免保留。
        // 仅同伴槽（unlocked+data 形状）才按正典随迁——玩家导的人物卡即使精确撞旧名也保留，
    // 卡与注册表本尊分身的豁免语义不变（既有测试锁定）。
    const isCanonCompanionSlot = v.unlocked === true && v.data
      && typeof (v.name ?? v.label) === "string" && Object.hasOwn(ALL_RENAMES, v.name ?? v.label);
    if (v.imported === true && !isCanonCompanionSlot) {
      const out = {};
      for (const [k, val] of Object.entries(v)) {
        // servantOf 是主人的槽键，跟槽键同一套迁名规则，否则主人槽保留昵称而随从链接被改字、读档断链。
        out[k] = (k === "name" || k === "id" || k === "label" || k === "data") ? val
          : (k === "servantOf" && typeof val === "string") ? renameSlotKey(val) : migrateValue(val);
      }
      return out;
    }
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      // 只认自有键——继承属性（toString 之类）不是迁名条目，否则键名被拼成函数源码。
      const nk = (Object.hasOwn(ALL_RENAMES, k) ? ALL_RENAMES[k] : null) ?? renameSlotKey(k);
      const mv = migrateValue(val);
      // 老存档里新旧名并存（同名人物两边各有一条记录）时以新名为准，
      // 另一边的条目只补缺失字段，不丢数据。两个方向都要兜：旧键先到、
      // 新键后到（新键覆盖旧键值但保留旧键独有字段），或新键先到、旧键后到。
      if (nk in out) {
        const cur = out[nk];
        if (mv && typeof mv === "object" && !Array.isArray(mv)
          && cur && typeof cur === "object" && !Array.isArray(cur)) {
          out[nk] = nk === k ? { ...cur, ...mv } : { ...mv, ...cur };
        } else if (typeof mv === "number" && typeof cur === "number") {
          // 数值冲突（好感日增计数、回合戳之类）：取大者——同一人的计数往保守合。
          out[nk] = Math.max(mv, cur);
        } else {
          // 其余标量冲突一律新名条目优先：新键后到（nk===k）mv 即新值；
          // 旧键后到（nk!==k）保留已在的 cur（新值），旧值弃之。
          out[nk] = nk === k ? mv : cur;
        }
      } else {
        out[nk] = mv;
      }
    }
    return out;
  }
  return v;
}

// 迁移整个存档快照：深遍历所有字段，命中旧名/旧 id 一律改写。
// 旧名是新名字的子串、且互不重叠，逐 token 替换不会误伤；旧档物品描述、
// 日志、私聊记录里提到旧名的文本也一并迁过去。
// 玩家自己取的名字（snap.char.name）除外——那是玩家输入，不动。
export function migrateLegacySnapshot(snap) {
  if (!snap || typeof snap !== "object") return snap;
  const migrated = migrateValue(snap);
  if (migrated.char && snap.char && snap.char.name != null) migrated.char.name = snap.char.name;
  if (Array.isArray(migrated.log)) migrated.log = scrubLogEntries(migrated.log);
  return migrateSuTangRework(cleanLegacyWorldArtifacts(migrateOcContent(backfillQuestEvidence(realignQuestStages(migrated)))));
}

// 跑腿化补证迁移（幂等）：新版给任务段加了 requiresItems/deliver 实物闸，
// 证物由前段 onReach 发放——而旧存档里玩家早已走过发物那段，包里根本没有，
// 复命段从此永远打不开（寺1 禀报须霉米样本+密条，旧档截完车却两手空空）。
// 修法：扫每个进行中任务的当前段，其 requiresItems/deliver 所需的物若在背包缺失、
// 且某个已完成段的 onReach（含 byFlag）恰好发放同名物，就把那份物补进背包。
// 只补「发过」的物，不凭空造——collect 采集物地上可再采，不在此列。
function stageGrantItems(stage) {
  const out = [];
  for (const entry of [].concat(stage?.onReach?.items || [])) if (entry?.name) out.push(entry);
  for (const reward of Object.values(stage?.onReach?.byFlag || {})) {
    for (const entry of [].concat(reward?.items || [])) if (entry?.name) out.push(entry);
  }
  return out;
}

function backfillQuestEvidence(snap) {
  // 一次性迁移：跑过就留戳不再跑——否则玩家把补来的证物典当/变卖后，
  // 每次读档都再补一份，当铺银两循环再造（ pawn 押在包外，包内永远缺）。
  if (snap.questEvidenceBackfilled) return snap;
  const questProgress = snap.questProgress;
  // 凡跑过必落戳（含一无所获的早退）——迁移是为旧档一次性补齐设计的，
  // 新版本里证物由 onReach 正常发放，再跑只会给卖证物的人开循环套现的门。
  if (!questProgress || typeof questProgress !== "object") return { ...snap, questEvidenceBackfilled: true };
  const inv = Array.isArray(snap.inv) ? snap.inv : [];
  const invNames = new Set(inv.map((i) => (typeof i === "string" ? i : i?.name)).filter(Boolean));
  // 典当在押的证物视同持有——物还在世上（随时可赎），再补一份就成了
  // 「赎一份+补一份」的双持漏洞（白塔护法铜牌实证）。变卖掉的另当别论：
  // 世上已无此物，一次性补发正是迁移的本职，而重复套现由一次性戳闸死。
  for (const pledge of snap.pledgedItems || []) {
    const n = typeof pledge?.item === "string" ? pledge.item : pledge?.item?.name;
    if (n) invNames.add(n);
  }
  const grants = [];
  for (const [id, progress] of Object.entries(questProgress)) {
    if (progress?.status !== "active") continue;
    const quest = QUCUO_QUESTS.find((entry) => entry.id === id);
    if (!quest?.stages?.length) continue;
    const index = progress.currentStageIndex ?? 0;
    const stage = quest.stages[index];
    if (!stage) continue;
    // 扫描当前及未来各段的证物需求——不扫未来段，神鸟三残片这类
    // 「早段发放、末段焊合才用」的证物在旧档里永远补不回来（焊合锁死实证）。
    const needed = [];
    for (const st of quest.stages.slice(index)) {
      needed.push(...[].concat(st.requiresItems || []));
      if (st.deliver?.item) needed.push(st.deliver.item);
    }
    if (!needed.length) continue;
    const awarded = quest.stages.slice(0, index).flatMap(stageGrantItems);
    for (const name of needed) {
      if (invNames.has(name) || grants.some((g) => g.name === name)) continue;
      const source = awarded.find((entry) => entry.name === name);
      if (!source) continue;
      // fromCatalog 只是引用桩——补进背包的必须是图鉴实例化后的真物，
      // 否则没有 category/装备位，白塔护法铜牌这类饰品补了也戴不上。
      const real = source.fromCatalog ? makeNamedItem(source.name) : null;
      grants.push({ ...(real || source), ...(real ? {} : { category: source.category || "misc" }), id: `mig_${id}_${name}` });
      invNames.add(name);
    }
  }
  // 戳必须无条件落下——包括零补发：若玩家迁移后才走到要证物的段，
  // 证物是新版本正常发给他的，卖掉后读档再补就成了循环套现（Review 实证链延伸）。
  if (!grants.length) return { ...snap, questEvidenceBackfilled: true };
  return { ...snap, inv: [...inv, ...grants], questEvidenceBackfilled: true };
}

// OC 内容迁移（幂等）：
//  ① companionState：已入队 OC 的招式按 kungfu 重建、补建缺失的随从槽（铁伯）。
//  ② 房间里的 OC：出生固化时用的是通用随机招（moveset 里没有任何 signature 标记），
//     按 OC 卡的 kungfu.moves 重派生。「没有 signature 标记」就是干净的判据——专属招/OC 招
//     派生出来的每一招都带 signature:true；博弈层招（burdenMoveIds）单独重解析后接在尾部，不丢。
function rederiveOcMoveset(npc) {
  if (!npc || !Array.isArray(npc.moveset) || !npc.moveset.length) return npc;
  if (npc.moveset.some((m) => m?.signature)) return npc;
  if (!ocSignatureMovesByName(npc.name)) return npc;
  const base = deriveSignatureMoveset(npc, { levelCap: npc.levelCap });
  if (!base) return npc;
  return { ...npc, moveset: [...base, ...resolveBurdenMoves(npc.burdenMoveIds)] };
}

function rederiveNpcList(list) {
  if (!Array.isArray(list)) return list;
  const next = list.map(rederiveOcMoveset).map(refreshFollowerCarry);
  return next.some((n, i) => n !== list[i]) ? next : list;
}

// Review 修（v0.24.14 银鱼符→苗沧溟）：存档房间/缓存里的主人 NPC 随身物带着旧随从的
// mount 条目——货架展示与对白语境都读这份账。换角后按现行 follower 数据刷新名/类/描，
// 其余字段（stolen/cherish/id）原样保留，幂等。
function refreshFollowerCarry(npc) {
  if (!npc?.name || !Array.isArray(npc.carriedItems)) return npc;
  const owner = findAdventurerByName(npc.name);
  const f = owner?.follower;
  if (!f?.name) return npc;
  let changed = false;
  const carriedItems = npc.carriedItems.map((item) => {
    if (item?.slot !== "mount") return item;
    if (item.name === f.name && item.type === f.type && item.desc === f.desc) return item;
    changed = true;
    return { ...item, name: f.name, type: f.type, desc: f.desc };
  });
  return changed ? { ...npc, carriedItems } : npc;
}

// B03 读档归一：旧版把器物随从当人塑进房间（人声/七维/橙袍）——这类物件
// 依附主人存在，从来不是独立 NPC，房间与房间缓存里的副本一律清出（幂等）。
function scrubArtifactFollowers(list) {
  if (!Array.isArray(list)) return list;
  const artifacts = artifactFollowerIdentities();
  if (!artifacts.length) return list;
  const names = new Set(artifacts.map((a) => a.name));
  const keys = new Set(artifacts.map((a) => a.key));
  // 玩家自己导入的人物卡（imported:true）哪怕与器物随从同名同 id 也不是污染——
  // 那是玩家的资产，清掉等于读档毁卡。器物随从的污染投影走 companionNpcEntry，
  // 永不带 imported 标记，两边不会混淆。
  const next = list.filter((npc) => !npc || npc.imported === true || (!names.has(npc.name) && !keys.has(npc.id)));
  return next.length === list.length ? list : next;
}

function migrateOcContent(snap) {
  let out = snap;
  const companionState = migrateCompanionState(snap.companionState);
  if (companionState !== snap.companionState) out = { ...out, companionState };
  const roomNpcs = scrubArtifactFollowers(rederiveNpcList(snap.room?.npcs));
  if (roomNpcs !== snap.room?.npcs) out = { ...out, room: { ...out.room, npcs: roomNpcs } };
  if (snap.roomMap && typeof snap.roomMap === "object") {
    let roomMap = snap.roomMap;
    for (const [name, entry] of Object.entries(snap.roomMap)) {
      const npcs = scrubArtifactFollowers(rederiveNpcList(entry?.npcs));
      if (npcs !== entry?.npcs) roomMap = { ...roomMap, [name]: { ...entry, npcs } };
    }
    if (roomMap !== snap.roomMap) out = { ...out, roomMap };
  }
  return out;
}

// 中间插了新阶段的任务（香2 比武招贤由 3 步扩成 6 步）：老档存的阶段序号对不上新阶段表，
// 按已持有的 flag 重新定位到第一个还没过的阶段。新档的序号本来就等于这个位置，原样不变。
export const LEGACY_RESTAGED_QUESTS = ["huanxijiao_2_biwuzhaoxian", "tangmen_s3_qingchengjiuzhen", "village1_lubujianbuping"];

function realignQuestStages(snap) {
  const flags = [...(snap.flags || [])];
  let questProgress = snap.questProgress;
  for (const id of LEGACY_RESTAGED_QUESTS) {
    const progress = questProgress?.[id];
    const quest = QUCUO_QUESTS.find((entry) => entry.id === id);
    if (progress?.status !== "active" || !quest?.stages?.length) continue;
    // 首段插入型重排（唐支3 s0_fetch 领药段）的补旗：旧档持有后续段任一 flag
    // 说明已领过药，补 quest_tangs3_fetch 再按「第一个未过段」重定位——否则旧档
    // 永远缺新首段的旗，全被拉回领药段重跑腿（调度实证）。中段插入型（香2）
    // 不补旗：插进来的擂台必须回打，「第一个未过段」口径原样保留。
    if (id === "tangmen_s3_qingchengjiuzhen"
      && !flags.includes("quest_tangs3_fetch")
      && ["quest_tangs3_cure", "quest_tangs3_traitor", "quest_tangs3_a", "quest_tangs3_b"].some((flag) => flags.includes(flag))) {
      flags.push("quest_tangs3_fetch");
      snap = { ...snap, flags };
    }
    // 路见不平首段插入型重排（进门撞见伤者 s0_enter 在前，「这事我管了」沿用旧 quest_village1_s1）：
    // 旧档已立 s1 或后续段任一旗，说明早就听过、应下了，补上新首段的 quest_village1_ask。
    if (id === "village1_lubujianbuping"
      && !flags.includes("quest_village1_ask")
      && ["quest_village1_s1", "quest_village1_s2_a", "quest_village1_s2_b", "quest_village1_s2_c", "quest_village1_s3"].some((flag) => flags.includes(flag))) {
      flags.push("quest_village1_ask");
      snap = { ...snap, flags };
    }
    const index = quest.stages.findIndex((stage) => ![].concat(stage.completionFlag).some((flag) => flags.includes(flag)));
    if (index < 0 || index === progress.currentStageIndex) continue;
    questProgress = { ...questProgress, [id]: { ...progress, currentStageIndex: index } };
  }
  return questProgress === snap.questProgress ? snap : { ...snap, questProgress };
}


// 老存档脏数据清洗（幂等，不碰装备穿戴）：
//   1. 仍在办的恶徒白事与禽畜白事（funeral_<恶徒或禽畜>）收口为 ended；
//   2. 未结束的禽畜/兽名来信约定，或恶徒、禽畜丧讯吊唁约定收口为 declined；
//   3. 市井恶行 grudges 里涉及已死/垂死 NPC 的「死人结仇」记录清掉。
const LEGACY_BEAST_NAMES = (() => {
  const s = new Set(["大公鸡"]);
  for (const prof of Object.values(COMPANION_PROFILES || {})) {
    if (prof?.beastName) s.add(prof.beastName);
  }
  return s;
})();
const TERMINAL_RDV_STATUS = new Set(["done", "declined", "missed", "expired", "cancelled", "closed", "fulfilled"]);

function isSlainRecord(rec) {
  return !!rec && !rec.returnedAt && (rec.status === "dead" || rec.status === "dying" || rec.fakeDead);
}

// 不该办丧的死者：恶徒伏诛，或禽畜横死
const noFuneralFor = (name, rec) => Boolean(rec?.villain || rec?.beast || isOutlawName(name) || isBeast(name));

function mentionsNoFuneralText(text, deathBook) {
  const s = String(text || "");
  if (!s) return false;
  for (const [name, rec] of Object.entries(deathBook || {})) {
    if (noFuneralFor(name, rec) && s.includes(name)) return true;
  }
  return false;
}

function cleanLegacyWorldArtifacts(snap) {
  const world = snap?.varTree?.世界;
  if (!world || typeof world !== "object") return snap;
  const deathBook = world.生死 || {};
  let nextWorld = world;

  // 1. 进行中的恶徒白事与禽畜白事 → ended
  if (world.盛事 && typeof world.盛事 === "object") {
    let nextCeremonies = world.盛事;
    for (const [id, c] of Object.entries(world.盛事)) {
      if (!c || c.status !== "running") continue;
      if (!String(id).startsWith("funeral_") && c?.cast?.kind !== "funeral") continue;
      const deceased = c?.cast?.deceased || String(id).replace(/^funeral_/, "");
      if (noFuneralFor(deceased, deathBook[deceased])) {
        nextCeremonies = { ...nextCeremonies, [id]: { ...c, status: "ended" } };
      }
    }
    if (nextCeremonies !== world.盛事) nextWorld = { ...nextWorld, 盛事: nextCeremonies };
  }

  // 2. 未结束的兽类来信约定 / 恶徒与禽畜吊唁约定 → declined
  if (Array.isArray(world.约会)) {
    let changed = false;
    const nextRdv = world.约会.map((r) => {
      if (!r || typeof r !== "object" || TERMINAL_RDV_STATUS.has(r.status)) return r;
      const isBeast = LEGACY_BEAST_NAMES.has(r.npcName);
      const isOutlawObit = (r.origin === "obituary" || r.kind === "funeral")
        && (mentionsNoFuneralText(r.note, deathBook) || mentionsNoFuneralText(r.matter, deathBook));
      if (!isBeast && !isOutlawObit) return r;
      changed = true;
      return { ...r, status: "declined" };
    });
    if (changed) nextWorld = { ...nextWorld, 约会: nextRdv };
  }

  // 3. 死人结仇记录清理
  const crimeLedger = world.市井恶行;
  if (crimeLedger && Array.isArray(crimeLedger.grudges) && crimeLedger.grudges.length) {
    const nextGrudges = crimeLedger.grudges.filter((g) => !isSlainRecord(deathBook[g?.a]) && !isSlainRecord(deathBook[g?.b]));
    if (nextGrudges.length !== crimeLedger.grudges.length) {
      nextWorld = { ...nextWorld, 市井恶行: { ...crimeLedger, grudges: nextGrudges } };
    }
  }

  if (nextWorld === world) return snap;
  return { ...snap, varTree: { ...snap.varTree, 世界: nextWorld } };
}
