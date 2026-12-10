// 告示栏、镖局一块牌子上的所有卡片一次交说书人现写（标题、事由、箱底报酬名与来历），返回已写成的文字。
// 写成之前与写不出时，调用方显示事实行，不落任何预制正文。
import { useEffect } from "react";
import { useCommissionTexts } from "../../store/commissionTextStore.js";
import { writeCommissionTexts } from "../../app/calls/commissionText.js";

export function useBoardTexts(district, cards) {
  const texts = useCommissionTexts((s) => s.texts);
  const ids = (cards || []).map((c) => c.id).join(",");
  useEffect(() => {
    if (cards?.length) void writeCommissionTexts({ district, cards });
  }, [district, ids]); // cards 随 ids 变
  return texts;
}
