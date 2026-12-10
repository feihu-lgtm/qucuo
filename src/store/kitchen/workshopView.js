// 工坊线门面（起灶统一·契约）：小屋五坊的槽位。只读，空档给默认值。
import { readWorkshop } from "../../domain/rules/kitchen/qizaoLedger.js";
import { WORKSHOPS } from "../../domain/rules/kitchen/workshopCatalog.js";
import { slotBeatStatus } from "../../domain/rules/kitchen/workshopRules.js";

export function workshopSlotsView(state) {
  return { slots: readWorkshop(state?.varTree).slots };
}

export function workshopSummaryView(state) {
  const slots = readWorkshop(state?.varTree).slots;
  const byWorkshop = Object.fromEntries(WORKSHOPS.map((ws) => {
    const mine = slots.filter((s) => s.workshopId === ws.id);
    const enriched = mine.map((s) => ({ ...s, beatStatus: slotBeatStatus(s) }));
    const readyCount = enriched.filter((s) => s.beatStatus.ready).length;
    return [ws.id, {
      id: ws.id,
      name: ws.name,
      cap: ws.slotCap,
      count: enriched.length,
      readyCount,
      activeCount: enriched.length - readyCount,
      full: enriched.length >= ws.slotCap,
      slots: enriched,
    }];
  }));
  const readyTotal = Object.values(byWorkshop).reduce((n, w) => n + w.readyCount, 0);
  return { totalSlots: slots.length, readyTotal, byWorkshop };
}
