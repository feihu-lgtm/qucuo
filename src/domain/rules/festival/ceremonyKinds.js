// 盛事种类与显示名（纯函数，主干各层与地宫插件共用一个口径）。
// 盛事界面支持哪些仪程（切片 3）：主干入口与插件 ceremonyConfigOf 共用这一个谓词，两边口径一致又不需要主干静态引用插件。
// 厨艺大赛（cast.kind = cookoff）与跑马会期（kind = paomaFair）有各自的界面，不在此列。
// 种类表与插件 feastVariants.VARIANT_KINDS / funeralVariants.FUNERAL_KIND 由测试锁同步。
export const CEREMONY_VARIANT_KINDS = Object.freeze(["shou", "manyue", "kaiye", "baishi", "chushi", "biwu"]);
export const CEREMONY_FUNERAL_KIND = "funeral";

// 一场仪程是哪一类：无 cast.kind 且是成亲（wedding_ 前缀或有新人）为 wedding；白事与六种变体按 cast.kind；其余 null。
export function ceremonyKindOfState(id, cur) {
  const k = cur?.cast?.kind;
  if (k === CEREMONY_FUNERAL_KIND) return CEREMONY_FUNERAL_KIND;
  if (k) return CEREMONY_VARIANT_KINDS.includes(k) ? k : null;
  if (String(id).startsWith("wedding_") || Array.isArray(cur?.cast?.couple)) return "wedding";
  return null;
}

// 盛事界面能开的场次：ceremony 引擎状态、正在办、种类受支持。
export const isSupportedCeremony = (id, cur) => cur?.kind === "ceremony" && cur?.status === "running" && ceremonyKindOfState(id, cur) !== null;

const CEREMONY_LABEL = Object.freeze({
  wedding: "喜宴", funeral: "白事", shou: "寿宴", manyue: "满月酒",
  kaiye: "开业酒", baishi: "拜师礼", chushi: "出师礼", biwu: "比武招亲",
});

const names = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);

// 盛事的显示名：喜宴写新人，满月酒写哪家，白事写逝者，其余写主角，都没有就只写种类。
export function ceremonyTitle(id, cur) {
  const kind = ceremonyKindOfState(id, cur);
  const label = CEREMONY_LABEL[kind] || "盛事";
  const cast = cur?.cast || {};
  if (kind === "wedding" && names(cast.couple).length) return `${names(cast.couple).join("、")}的${label}`;
  if (kind === "manyue" && names(cast.coupleNames).length) return `${names(cast.coupleNames).join("、")}家的${label}`;
  if (kind === "funeral" && cast.deceased) return `${cast.deceased}的${label}`;
  if (cast.protagonist) return `${cast.protagonist}的${label}`;
  return label;
}

// 白事去吊唁，其余去赴宴
export const ceremonyVerb = (id, cur) => (ceremonyKindOfState(id, cur) === CEREMONY_FUNERAL_KIND ? "吊唁" : "赴宴");
