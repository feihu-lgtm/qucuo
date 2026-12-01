// 表里双轨文字工具（WO-27A）：表里同物同效——同一件物品的数值属性两态共享一份，
// 只有展示文字随世界档位（nsfwOn）换层。里层字段命名约定 inner{Field} 首字母大写，
// 无里层字段时回退表层字段（即非双轨物品在里世界原样显示）。

// 取单件物品的某字段按世界档位分层：nsfwOn 且存在 innerXxx 时用里层，否则表层。
export function pickLayerText(item, field, nsfwOn) {
  if (!item || typeof item !== "object") return undefined;
  const innerKey = `inner${String(field).charAt(0).toUpperCase()}${String(field).slice(1)}`;
  if (nsfwOn && item[innerKey] != null) return item[innerKey];
  return item[field];
}

// 批量映射货单：每件产出按档位分层后的展示副本（name/desc 换层，数值原样共享）。
export function mapDualShopItems(items, nsfwOn) {
  if (!Array.isArray(items)) return [];
  return items.map((it) => {
    if (!it || typeof it !== "object") return it;
    const name = pickLayerText(it, "name", nsfwOn);
    const desc = pickLayerText(it, "desc", nsfwOn);
    if (name === it.name && desc === it.desc) return it;
    return { ...it, name: name ?? it.name, desc: desc ?? it.desc };
  });
}
