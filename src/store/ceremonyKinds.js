// 盛事界面支持哪些仪程（切片 3）：主干入口（江湖面「盛事 · N 场」）与地宫插件里的 ceremonyConfigOf 共用这一个谓词，
// 两边口径一致又不需要主干静态引用插件。厨艺大赛（cast.kind = cookoff）与跑马会期（kind = paomaFair）
// 有各自的界面，不在此列。种类表与插件 feastVariants.VARIANT_KINDS / funeralVariants.FUNERAL_KIND 由测试锁同步。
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
