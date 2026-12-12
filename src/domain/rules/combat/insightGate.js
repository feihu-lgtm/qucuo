// PR D3：武学「参悟」门槛（如独孤剑冢 60 / 独孤九剑 80）。十八功开启后外功门槛改读该武学对口的单路外功，
// 不再读兼容摘要 waigong；开关关或旧档照旧读 char[stat]。
import { martialV2On, isV2Dims } from "./martialScale.js";
import { artsOfSkill, TWELVE_ARTS } from "../../data/kungfu/martialMapping.js";

export function insightGateOf(char, item) {
  const ins = item?.insight;
  if (!ins) return null;
  if (martialV2On() && isV2Dims(char?.martialDims) && ins.stat === "waigong") {
    const art = artsOfSkill(item).arts.find((k) => TWELVE_ARTS.includes(k));
    if (art) return { label: art, value: Number(char.martialDims.arts[art]) || 0, threshold: ins.threshold };
  }
  return { label: ins.label, value: Number(char?.[ins.stat]) || 0, threshold: ins.threshold };
}
