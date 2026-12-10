// 起灶统一 · 线 6（地图与借灶）：前屋兜底 frontRoomOf、22 处借灶门槛单、借灶账（世界.借灶 borrowed/pending）纯规则。
// 纯函数、不碰 UI、不读写除 世界.借灶（与付炭火费时的 char.money）以外的任何账本字段。
import { BUILDINGS_BY_LOCATION } from "../../data/buildings/locations/index.js";
import { dayOfTime } from "../economy/pouch.js";
import { factionRepOf } from "../economy/factionRep.js";
import { INNER_MAP, getDistrictAnchor } from "../map/innerMap.js";
import { invHasItemNamed } from "../map/safeHouse.js";
import { BORROW_PATH, readBorrow } from "./qizaoLedger.js";

const FREEZE = (entry) => Object.freeze({
  keyItem: null,
  host: null,
  fee: 0,
  favor: null,
  faction: null,
  errand: null,
  ...entry,
});

// 22 处灶台借灶门槛单（与 BUILDINGS_BY_LOCATION 中全部 BUILDING_TYPE.KITCHEN 一一对应）：
//   own     — 自有家园 4 处，持屋钥即可开火，不走借灶账
//   free    — 野灶/公共灶 4 处，生火即用，不收门槛
//   fee     — 酒楼/客栈/茶馆/铜锅肆 6 处，付炭火费或凭主人交情免钱借下
//   favor   — 匠铺/名楼/大锅庄 3 处，凭主人好感/当地声誉或接门槛差事（pending）借下
//   faction — 门派/寨中大灶 5 处，凭势力声誉或掌勺交情/门槛差事借下
export const BORROW_RULES = Object.freeze({
  // ── 自有家园（4 处）──
  kitchen_xibian: FREEZE({
    id: "kitchen_xibian", district: "鱼定村", name: "溪边小屋·灶房", kind: "own",
    keyItem: "溪边小屋钥匙", hint: "自家溪边小屋灶房，持屋钥即可起灶",
  }),
  kitchen_shanbie: FREEZE({
    id: "kitchen_shanbie", district: "天都镇", name: "山间别墅·大厨房", kind: "own",
    keyItem: "银灰色钥匙", hint: "自家山间别墅大厨房，持屋钥即可起灶",
  }),
  kitchen_bieyuan: FREEZE({
    id: "kitchen_bieyuan", district: "雪山派", name: "弟子别院·灶房", kind: "own",
    keyItem: "雪山派令牌钥匙", hint: "弟子别院小灶，持令牌钥匙即可起灶",
  }),
  kitchen_shuwang: FREEZE({
    id: "kitchen_shuwang", district: "锦官城", name: "蜀王庄·大厨房", kind: "own",
    keyItem: "衔尾蛇门环", hint: "自家蜀王庄大厨房，持门环即可起灶",
  }),

  // ── 野灶 / 公共灶（4 处）──
  kitchen_yuquan: FREEZE({
    id: "kitchen_yuquan", district: "玉泉寨", name: "狼曲篝火灶台", kind: "free",
    host: "江半渡", hint: "河边公共篝火灶台，生火即用",
  }),
  kitchen_gongcuo: FREEZE({
    id: "kitchen_gongcuo", district: "贡措海", name: "湖畔渔火灶棚", kind: "free",
    host: "贡布桑", hint: "湖畔避风灶棚，路过行客皆可借火",
  }),
  kitchen_duanan: FREEZE({
    id: "kitchen_duanan", district: "大草甸", name: "古驿炙棚", kind: "free",
    host: "巴特尔", hint: "古驿旁露天炙棚，商旅共用",
  }),
  kitchen_xiongshankou: FREEZE({
    id: "kitchen_xiongshankou", district: "大草甸", name: "熊山口·陶罐灶", kind: "free",
    host: "阿姆曲珍", hint: "熊山口石垒灶棚，行客皆可借罐炖汤",
  }),

  // ── 付炭火费 / 交情免（6 处）──
  kitchen_laosun: FREEZE({
    id: "kitchen_laosun", district: "鱼定村", name: "老孙饭馆·灶房", kind: "fee",
    host: "老孙", fee: 10, favor: Object.freeze({ npc: "老孙", min: 10 }),
    hint: "付 10 两炭火钱，或与老孙交情够深即可借灶",
  }),
  kitchen_xingjiao: FREEZE({
    id: "kitchen_xingjiao", district: "天都镇", name: "行脚楼·灶房", kind: "fee",
    host: "白砚舟", fee: 20, favor: Object.freeze({ npc: "白砚舟", min: 15 }),
    hint: "付 20 两炭火钱，或与白砚舟交情够深即可借灶",
  }),
  kitchen_dache: FREEZE({
    id: "kitchen_dache", district: "锦官城", name: "大车店·灶房", kind: "fee",
    host: "醉半城", fee: 25, favor: Object.freeze({ npc: "醉半城", min: 15 }),
    hint: "付 25 两炭火钱，或与醉半城相熟即可借灶",
  }),
  kitchen_qingyilou: FREEZE({
    id: "kitchen_qingyilou", district: "雅江", name: "青衣楼·灶房", kind: "fee",
    host: "谢竹溪", fee: 30, favor: Object.freeze({ npc: "谢竹溪", min: 20 }),
    hint: "付 30 两炭火钱，或与谢竹溪交情够深即可借灶",
  }),
  kitchen_changqing: FREEZE({
    id: "kitchen_changqing", district: "打箭炉", name: "长青春茶馆·灶房", kind: "fee",
    host: "格桑旺姆", fee: 30, favor: Object.freeze({ npc: "格桑旺姆", min: 20 }),
    hint: "付 30 两炭火钱，或与格桑旺姆相熟即可借灶",
  }),
  kitchen_liehuo: FREEZE({
    id: "kitchen_liehuo", district: "焚风渡", name: "烈火铜锅肆·灶房", kind: "fee",
    host: "阿卜杜", fee: 30, favor: Object.freeze({ npc: "阿卜杜", min: 20 }),
    hint: "付 30 两炭火钱，或与阿卜杜交情够深即可借灶",
  }),

  // ── 交情 / 门槛差事（3 处）──
  kitchen_mengji: FREEZE({
    id: "kitchen_mengji", district: "天都镇", name: "孟记铁铺·炉火间", kind: "favor",
    host: "孟三娘", favor: Object.freeze({ npc: "孟三娘", min: 20 }),
    errand: Object.freeze({ id: "borrow_mengji", label: "替孟三娘试火熬汤", summary: "在炉火间帮孟三娘看一轮炭火、试一锅新铸铁锅的火候" }),
    hint: "孟三娘好感 ≥20，或接下试火差事办成后即可借灶",
  }),
  kitchen_zuixian: FREEZE({
    id: "kitchen_zuixian", district: "锦官城", name: "醉仙楼·后厨", kind: "favor",
    host: "柳含烟", favor: Object.freeze({ npc: "柳含烟", min: 25 }),
    faction: Object.freeze({ name: "锦官城", min: 20 }),
    errand: Object.freeze({ id: "borrow_zuixian", label: "替醉仙楼备一席试菜", summary: "按柳含烟的要求交出一道拿手试菜，过眼便准进后厨" }),
    hint: "柳含烟好感 ≥25、锦官城声誉 ≥20，或办成试菜差事即可借灶",
  }),
  kitchen_guozhuang: FREEZE({
    id: "kitchen_guozhuang", district: "打箭炉", name: "大锅庄总号·灶房", kind: "favor",
    host: "扎西铁肩", favor: Object.freeze({ npc: "扎西铁肩", min: 20 }),
    errand: Object.freeze({ id: "borrow_guozhuang", label: "帮马帮备茶与干粮", summary: "帮扎西铁肩赶出一锅酥油茶与青稞干粮，换大灶借火" }),
    hint: "扎西铁肩好感 ≥20，或办成马帮备粮差事即可借灶",
  }),

  // ── 门派 / 势力声誉（5 处）──
  kitchen_gaibang_zhoupeng: FREEZE({
    id: "kitchen_gaibang_zhoupeng", district: "广汉", name: "破庙大灶", kind: "faction",
    host: "白婶", faction: Object.freeze({ name: "丐帮三星分舵", min: 10 }),
    favor: Object.freeze({ npc: "白婶", min: 15 }),
    errand: Object.freeze({ id: "borrow_gaibang", label: "替粥棚劈柴生火", summary: "帮白婶拾柴烧开三口大锅，从此破庙大灶任你借用" }),
    hint: "丐帮三星分舵声誉 ≥10、白婶好感 ≥15，或办成粥棚差事即可借灶",
  }),
  kitchen_heifeng: FREEZE({
    id: "kitchen_heifeng", district: "黑风寨", name: "伙房大灶", kind: "faction",
    host: "鲁大碗", faction: Object.freeze({ name: "黑风寨", min: 15 }),
    favor: Object.freeze({ npc: "鲁大碗", min: 20 }),
    errand: Object.freeze({ id: "borrow_heifeng", label: "帮伙房备一顿出征饭", summary: "给老阿雅婶和鲁大碗搭手熬一锅牦牛汤，换伙房大灶借火" }),
    hint: "黑风寨声誉 ≥15、鲁大碗好感 ≥20，或办成伙房差事即可借灶",
  }),
  kitchen_wuxian: FREEZE({
    id: "kitchen_wuxian", district: "雾隐寨", name: "酸汤竹灶", kind: "faction",
    host: "龙阿婆", faction: Object.freeze({ name: "五仙教", min: 15 }),
    favor: Object.freeze({ npc: "龙阿婆", min: 20 }),
    errand: Object.freeze({ id: "borrow_wuxian", label: "替寨中采山椒醒酸汤", summary: "帮龙阿婆备齐山椒与野菌续一坛酸汤，换酸汤竹灶借火" }),
    hint: "五仙教声誉 ≥15、龙阿婆好感 ≥20，或办成酸汤差事即可借灶",
  }),
  kitchen_shidu: FREEZE({
    id: "kitchen_shidu", district: "蜀南唐堡", name: "试毒灶房", kind: "faction",
    host: "唐无味", faction: Object.freeze({ name: "唐门", min: 20 }),
    favor: Object.freeze({ npc: "唐无味", min: 20 }),
    errand: Object.freeze({ id: "borrow_shidu", label: "替试毒暗阁验一轮药膳", summary: "按唐无味的规矩过完银针试毒，换试毒灶房借火" }),
    hint: "唐门声誉 ≥20、唐无味好感 ≥20，或办成试毒差事即可借灶",
  }),
  kitchen_benmen: FREEZE({
    id: "kitchen_benmen", district: "琼隆古墟", name: "青稞朵玛庄房", kind: "faction",
    host: "洛桑丹巴", faction: Object.freeze({ name: "古象雄苯门", min: 20 }),
    favor: Object.freeze({ npc: "洛桑丹巴", min: 20 }),
    errand: Object.freeze({ id: "borrow_benmen", label: "帮庄房揉制一批青稞干粮", summary: "协助庄户揉制酥油青稞朵玛，换庄房灶台借火" }),
    hint: "古象雄苯门声誉 ≥20、洛桑丹巴好感 ≥20，或办成庄房差事即可借灶",
  }),
});

export function borrowRuleOf(kitchenId) {
  return typeof kitchenId === "string" ? (BORROW_RULES[kitchenId] || null) : null;
}

// 按建筑 id 在全据点建筑表中反查 { building, district }；若传了 districtName 优先查该据点。
function findBuilding(kitchenId, districtName = null) {
  if (typeof kitchenId !== "string" || !kitchenId) return null;
  if (districtName && Array.isArray(BUILDINGS_BY_LOCATION[districtName])) {
    const hit = BUILDINGS_BY_LOCATION[districtName].find((b) => b?.id === kitchenId);
    if (hit) return { building: hit, district: districtName };
  }
  for (const [loc, list] of Object.entries(BUILDINGS_BY_LOCATION)) {
    const hit = (list || []).find((b) => b?.id === kitchenId);
    if (hit) return { building: hit, district: loc };
  }
  return null;
}

/**
 * 灶台对应的前屋名：
 * 1. 优先读建筑定义上的显式 frontRoom 字段（18 处非自有灶台均已补齐）；
 * 2. 缺省兜底（如 4 处自有家园灶台或未标 frontRoom 的建筑）：从 INNER_MAP 按 buildingId 找到灶房，
 *    优先取 exits.u（后厨→前厅标准出口），其次取首个有效出口目标房，再兜底据点锚点。
 */
export function frontRoomOf(buildingOrId, districtName = null) {
  if (!buildingOrId) return null;
  let building = null;
  let district = districtName || null;
  if (typeof buildingOrId === "object") {
    building = buildingOrId;
    district = district || building.district || null;
  } else if (typeof buildingOrId === "string") {
    const found = findBuilding(buildingOrId, district);
    building = found?.building || null;
    district = district || found?.district || null;
  }
  if (typeof building?.frontRoom === "string" && building.frontRoom) {
    return building.frontRoom;
  }
  const id = typeof buildingOrId === "string" ? buildingOrId : building?.id;
  if (!district && id) district = findBuilding(id)?.district || null;
  if (!district) return null;

  const rooms = INNER_MAP[district]?.rooms || null;
  if (rooms && id) {
    const matched = Object.values(rooms).find((r) => r?.buildingId === id);
    const exits = matched?.exits || null;
    if (exits) {
      if (typeof exits.u === "string" && rooms[exits.u]) return exits.u;
      const firstValid = Object.values(exits).find((target) => typeof target === "string" && rooms[target]);
      if (firstValid) return firstValid;
    }
  }
  return getDistrictAnchor(district);
}

const favorOf = (varTree, npcName) => {
  const n = Number(varTree?.角色?.[npcName]?.好感度);
  return Number.isFinite(n) ? n : 0;
};

/** 试探这口灶此刻能不能直接用 / 能不能借下 / 还差什么门槛（纯函数、只读） */
export function probeBorrow(state, kitchenId) {
  const rule = borrowRuleOf(kitchenId);
  if (!rule) return { ok: false, status: "unknown", rule: null, reason: "找不到这口灶" };

  const borrow = readBorrow(state?.varTree);
  if (borrow.borrowed[kitchenId]) {
    return { ok: true, status: "borrowed", rule, via: "borrowed", cost: 0 };
  }
  if (rule.kind === "free") {
    return { ok: true, status: "free", rule, via: "free", cost: 0 };
  }
  if (rule.kind === "own") {
    if (invHasItemNamed(state?.inv, rule.keyItem)) {
      return { ok: true, status: "own", rule, via: "own", cost: 0 };
    }
    return {
      ok: false, status: "locked", rule, pending: false, canAcceptErrand: false,
      missing: { keyItem: rule.keyItem },
      reason: `须持「${rule.keyItem}」才进得自家灶房`,
    };
  }

  const pending = Boolean(borrow.pending[kitchenId]);
  if (rule.faction && factionRepOf(state?.varTree, rule.faction.name) >= rule.faction.min) {
    return { ok: true, status: "eligible", rule, via: "faction", cost: 0 };
  }
  if (rule.favor && favorOf(state?.varTree, rule.favor.npc) >= rule.favor.min) {
    return { ok: true, status: "eligible", rule, via: "favor", cost: 0 };
  }
  const money = Number(state?.char?.money) || 0;
  if (rule.fee > 0 && money >= rule.fee) {
    return { ok: true, status: "eligible", rule, via: "fee", cost: rule.fee };
  }

  return {
    ok: false,
    status: pending ? "pending" : "blocked",
    rule,
    pending,
    canAcceptErrand: Boolean(rule.errand && !pending),
    reason: pending ? `门槛差事「${rule.errand?.label || "借灶差事"}」尚未办成` : rule.hint,
  };
}

// 只改 borrowed/pending 两键；借灶账里线 6 的其他键（如老孙教学线的 tutorial）原样保留
const writeBorrowTree = (varTree, nextBorrow) => {
  const [worldKey, borrowKey] = BORROW_PATH;
  const world = varTree?.[worldKey] && typeof varTree[worldKey] === "object" ? varTree[worldKey] : {};
  const cur = world[borrowKey] && typeof world[borrowKey] === "object" ? world[borrowKey] : {};
  return {
    ...(varTree && typeof varTree === "object" ? varTree : {}),
    [worldKey]: { ...world, [borrowKey]: { ...cur, ...nextBorrow } },
  };
};

/** 写入已借到账（世界.借灶.borrowed[kitchenId]），同时清掉该灶的 pending */
export function grantBorrow(varTree, kitchenId, { day = 0, via = "manual" } = {}) {
  if (typeof kitchenId !== "string" || !kitchenId) return varTree || {};
  const cur = readBorrow(varTree);
  const nextPending = { ...cur.pending };
  delete nextPending[kitchenId];
  const nextBorrowed = {
    ...cur.borrowed,
    [kitchenId]: { day: Number.isFinite(day) ? Math.floor(day) : 0, via: String(via || "manual") },
  };
  return writeBorrowTree(varTree, { borrowed: nextBorrowed, pending: nextPending });
}

/** 登记门槛差事为待办（世界.借灶.pending[kitchenId]）；已借到的灶不覆写 */
export function markBorrowPending(varTree, kitchenId, { day = 0, task = null } = {}) {
  if (typeof kitchenId !== "string" || !kitchenId) return varTree || {};
  const cur = readBorrow(varTree);
  if (cur.borrowed[kitchenId]) return varTree || {};
  const rule = borrowRuleOf(kitchenId);
  const nextPending = {
    ...cur.pending,
    [kitchenId]: {
      day: Number.isFinite(day) ? Math.floor(day) : 0,
      task: task || rule?.errand?.id || kitchenId,
    },
  };
  return writeBorrowTree(varTree, { borrowed: cur.borrowed, pending: nextPending });
}

/** 取消待办的门槛差事（世界.借灶.pending[kitchenId]） */
export function clearBorrowPending(varTree, kitchenId) {
  if (typeof kitchenId !== "string" || !kitchenId) return varTree || {};
  const cur = readBorrow(varTree);
  if (!cur.pending[kitchenId]) return varTree || {};
  const nextPending = { ...cur.pending };
  delete nextPending[kitchenId];
  return writeBorrowTree(varTree, { borrowed: cur.borrowed, pending: nextPending });
}

/** 结算借灶：达标则扣炭火费（若走 fee）并落 世界.借灶.borrowed；不达标零变更 */
export function settleBorrow(state, kitchenId) {
  const probe = probeBorrow(state, kitchenId);
  if (!probe.ok) {
    return { ok: false, status: probe.status, reason: probe.reason, pending: Boolean(probe.pending), canAcceptErrand: Boolean(probe.canAcceptErrand) };
  }
  if (probe.status === "borrowed" || probe.status === "free" || probe.status === "own") {
    return { ok: true, already: true, via: probe.via, cost: 0, varTree: state?.varTree || {}, char: state?.char };
  }
  const day = dayOfTime(state?.time);
  const varTree = grantBorrow(state?.varTree, kitchenId, { day, via: probe.via });
  const cost = probe.cost || 0;
  const char = cost > 0
    ? { ...(state?.char || {}), money: Math.max(0, (Number(state?.char?.money) || 0) - cost) }
    : state?.char;
  return { ok: true, already: false, via: probe.via, cost, varTree, char };
}

/** 接下借灶门槛差事：写进 世界.借灶.pending */
export function acceptBorrowErrand(state, kitchenId) {
  const rule = borrowRuleOf(kitchenId);
  if (!rule) return { ok: false, reason: "找不到这口灶" };
  if (!rule.errand) return { ok: false, reason: "这口灶不走门槛差事" };
  const cur = readBorrow(state?.varTree);
  if (cur.borrowed[kitchenId]) return { ok: false, reason: "这口灶已经借下了" };
  if (cur.pending[kitchenId]) return { ok: false, reason: "门槛差事已经接下了" };
  const day = dayOfTime(state?.time);
  const varTree = markBorrowPending(state?.varTree, kitchenId, { day, task: rule.errand.id });
  return { ok: true, errand: rule.errand, varTree };
}

/** 办成借灶门槛差事：从 pending 转正为 borrowed */
export function completeBorrowErrand(state, kitchenId) {
  const rule = borrowRuleOf(kitchenId);
  if (!rule) return { ok: false, reason: "找不到这口灶" };
  const cur = readBorrow(state?.varTree);
  if (cur.borrowed[kitchenId]) return { ok: false, reason: "这口灶已经借下了" };
  if (!cur.pending[kitchenId]) return { ok: false, reason: "还没接下这口灶的门槛差事" };
  const day = dayOfTime(state?.time);
  const varTree = grantBorrow(state?.varTree, kitchenId, { day, via: "errand" });
  return { ok: true, via: "errand", varTree };
}
