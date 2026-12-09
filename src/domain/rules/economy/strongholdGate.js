// 势力据点的声誉门禁（合稿「不共戴天」档）：本势力声誉 ≤ -60 时，据点内层只剩锚点能站，
// 往里走就被守卫截回；据点里所有建筑闭门。建筑另可挂 faction + minRep 单独设门槛。
import { factionRepOf } from "./factionRep.js";

export const STRONGHOLD_BAN_REP = -60;

const STRONGHOLDS = {
  鱼定土司: {
    faction: "鱼定土司府",
    anchor: "府门",
  },
};

// 闭门与截回只给事实行（谁、因为什么门槛），不写守卫的台词——人物说什么一律由说书人现写。
export function closureFactLine(entry, placeName = "") {
  const prestige = entry?.orPrestige != null ? `，或江湖威望 ≤ ${entry.orPrestige}` : "";
  return `${placeName ? `${placeName}不开门` : `${entry.faction}闭门不纳`}：${entry.faction}声誉已到不共戴天（≤ ${STRONGHOLD_BAN_REP}）${prestige}。`;
}

export function interceptFactLine(hold) {
  return `${hold.faction}的人拦住去路：${hold.faction}声誉已到不共戴天（≤ ${STRONGHOLD_BAN_REP}），内层只能站在${hold.anchor}。`;
}

export function strongholdBan(district, varTree) {
  const hold = STRONGHOLDS[district];
  if (!hold || factionRepOf(varTree, hold.faction) > STRONGHOLD_BAN_REP) return null;
  return { ...hold, closed: closureFactLine(hold), intercept: interceptFactLine(hold) };
}

// 合稿各势力「不共戴天」档写明要闭门的建筑：本势力声誉 ≤ -60 时这些建筑关门，打开时给一句事实原因（closureFactLine）。
// 只收合稿点了名（或写了「所有建筑」「禁止进入内层建筑」）的；orPrestige：全局威望 ≤ 该值也关（峨眉）。
export const HOSTILE_CLOSURES = [
  {
    faction: "鱼定村",
    buildings: ["shop_yiding", "grocery_yiding", "restaurant_yiding", "inn_yiding", "wuguan_shaiguchang"],
  },
  {
    faction: "雪山派",
    buildings: ["wuguan_xueshan", "sectshop_xueshan", "sectentry_xueshan", "kitchen_bieyuan", "chest_bieyuan", "inn_xueshan", "hospital_xueshan_wenquan", "library_xueshan"],
  },
  {
    faction: "喇嘛庙",
    buildings: ["medicine_lama"],
  },
  {
    faction: "玉泉寨",
    buildings: ["shop_yuquan", "inn_yuquan", "hospital_yuquan"],
  },
  {
    faction: "黑风寨",
    buildings: ["sect_entry_heifeng", "wuguan_heifeng", "sectshop_heifeng", "kitchen_heifeng"],
  },
  {
    faction: "百花门",
    buildings: ["rest_baihualou", "tea_baihua_tingfeng", "med_baihua_ange", "hosp_baihua_qudu", "wuguan_baihua_huapeng", "pigeon_baihua_caique"],
  },
  {
    faction: "欢喜教",
    buildings: ["grocery_tiandu", "teahouse_pinxiangya", "wuguan_huanxitang", "sect_entry_huanxi", "temple_huanxifo", "chest_xianghangkufang"],
  },
  {
    faction: "锦官城",
    // 合稿「城北府衙/军需库/锦官驿站全面拒客」：府衙即都事府值房，军需库即城东营房的都事府兵备库。
    buildings: ["sect_entry_guan", "sectshop_guan", "transport_jingguan"],
  },
  {
    faction: "青城派",
    buildings: ["wuguan_yajiang", "hospital_qingcheng_yaopu", "sectshop_yajiang", "sect_entry_yajiang"],
  },
  {
    faction: "峨眉派",
    orPrestige: -60,
    buildings: ["sect_entry_emei", "sectshop_emei", "hospital_emei_fotang", "library_emei_jingge", "wuguan_emei"],
  },
  {
    faction: "唐门",
    buildings: ["tangmen_shop", "wuguan_tangmen", "sectshop_tangmen", "hospital_tangmen", "sect_entry_tangmen"],
  },
  {
    faction: "丐帮三星分舵",
    buildings: ["teahouse_gaibang_chashi", "wuguan_gaibang_zhuping", "sectshop_gaibang", "pigeon_gaibang", "kitchen_gaibang_zhoupeng", "inn_gaibang_xiedian", "sect_gaibang_entry"],
  },
  {
    faction: "五仙教",
    buildings: ["inn_wuyinzhai", "sect_entry_wuxian", "wuguan_wuxian", "medicine_wuxian", "sectshop_wuxian", "temple_wuxian", "teahouse_wuxian", "kitchen_wuxian"],
  },
  {
    faction: "天龙教",
    buildings: ["sectshop_tianlong"],
  },
  {
    faction: "三星派",
    buildings: ["sanxing_sect_shop"],
  },
  {
    faction: "萨迦世家",
    buildings: ["sect_entry_sajia", "wuguan_sajia", "sectshop_sajia", "bounty_sajia", "temple_sajia"],
  },
  {
    faction: "噶举山人",
    buildings: ["sect_entry_gaju", "wuguan_gaju", "sectshop_gaju", "hospital_gaju", "temple_gaju"],
  },
  {
    faction: "古象雄苯门",
    buildings: ["sect_entry_benmen", "wuguan_benmen", "sectshop_benmen", "library_benmen", "hospital_benmen", "temple_benmen"],
  },
];

export function hostileClosureOf(buildingId, varTree) {
  if (!buildingId) return null;
  const prestige = Number(varTree?.世界?.威望) || 0;
  const hit = HOSTILE_CLOSURES.find((entry) => entry.buildings.includes(buildingId)
    && (factionRepOf(varTree, entry.faction) <= STRONGHOLD_BAN_REP
      || (entry.orPrestige != null && prestige <= entry.orPrestige)));
  return hit ? { ...hit, closed: closureFactLine(hit) } : null;
}

export function buildingClosedReason(building, district, varTree) {
  const ban = strongholdBan(district, varTree);
  if (ban) return closureFactLine(ban, building?.name);
  const closure = hostileClosureOf(building?.id, varTree);
  if (closure) return closureFactLine(closure, building?.name);
  if (building?.minRep != null && factionRepOf(varTree, building.faction) < building.minRep) {
    return building.repLocked || `须${building.faction}声誉 ≥ ${building.minRep}。`;
  }
  return null;
}
