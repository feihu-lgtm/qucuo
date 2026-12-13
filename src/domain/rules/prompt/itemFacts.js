// 物件事实行：拾物叙事与书信赴约共用的一份排版（只喂真实字段，不喂数值，不替模型猜材质功效）。
// itemFactBeat 把背包/货架上的物件实例映射成事实形状；itemFactLines 只排版，不加任何正文。
import { itemTierFact } from "../../data/items/tierNames.js";

const KIND_LABEL = { weapon: "兵器", armor: "护具", accessory: "饰物", misc: "杂物" };

export function itemFactBeat(item) {
  return {
    name: item?.name || "",
    category: item?.category || "",
    tierFact: item?.quality ? itemTierFact(item) : "",
    desc: item?.desc || "",
    sixDim: item?.sixDim || null,
    hasEffect: Boolean(item?.effect && Object.keys(item.effect).length),
  };
}

export function itemFactLines(beat = {}) {
  const gains = Object.keys(beat.sixDim || {});
  return [
    `物件：${beat.name || ""}`,
    `类别：${KIND_LABEL[beat.category] || "物件"}`,
    beat.tierFact ? `成色：${beat.tierFact}` : "",
    beat.desc ? `描述：${beat.desc}` : "",
    gains.length ? `佩用之后长：${gains.join("、")}（只点到为止，不写数值）` : "",
    beat.hasEffect ? "另有特别的妙处（只可暗示，不可点破或编造）" : "",
  ].filter(Boolean);
}
