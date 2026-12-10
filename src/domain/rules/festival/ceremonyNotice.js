// 盛事开张告示：世界规则在各据点开了喜事、白事或六种变体，主栏照实记一行，指向右栏「行程」看详情。
// 零 AI、只写事实行（谁家、什么事、在哪），不编正文；开张由地宫插件各规则负责，这里只读 varTree.世界.盛事。
// 首跑只锚游标（读档前已在办的不补告示，行程里照样列着）；同一场只在从无到有那一刻告示一次。
import { ceremonyTitle, ceremonyVerb, isSupportedCeremony } from "./ceremonyKinds.js";

export function runningCeremonyIds(varTree) {
  return Object.entries(varTree?.世界?.盛事 || {})
    .filter(([id, cur]) => isSupportedCeremony(id, cur) && cur?.cast?.district)
    .map(([id]) => id)
    .sort();
}

export function ceremonyNoticeLine(id, cur, { here = false } = {}) {
  const district = cur.cast.district;
  const where = here ? `就在${district}` : `在${district}`;
  return `  〔盛事〕${ceremonyTitle(id, cur)}${where}开办，可去${ceremonyVerb(id, cur)}。详见右栏「行程」。`;
}

export const ceremonyNoticeRule = {
  id: "festival.ceremony-notice",
  deps: (state) => [runningCeremonyIds(state?.varTree).join("|")],
  run(state, { firstRun, previousDeps } = {}) {
    if (firstRun) return null;
    const before = new Set(String(previousDeps?.[0] || "").split("|").filter(Boolean));
    const all = state?.varTree?.世界?.盛事 || {};
    const fresh = runningCeremonyIds(state?.varTree).filter((id) => !before.has(id));
    if (!fresh.length) return null;
    const room = state?.room?.name;
    return {
      logs: fresh.map((id) => ({ t: "sys", text: ceremonyNoticeLine(id, all[id], { here: all[id].cast.district === room }) })),
    };
  },
};
