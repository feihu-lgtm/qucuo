// PAOMA-5b 主审必修：子夜 resolve 选项经 handleFestivalMidnight 分派 midnightResolve 链，不走避让、不开决斗。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { MIDNIGHT_EVENTS } from "../../domain/data/festival/festivalData.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useState: (value) => [value, vi.fn()],
  useRef: (current) => ({ current }),
  useEffect: vi.fn(),
}));

const beats = [];
vi.mock("./festivalBeat.js", async (importOriginal) => ({
  ...await importOriginal(),
  narrateFestivalBeat: vi.fn((args) => { beats.push(args); return Promise.resolve(); }),
  isFestivalKindInFlight: () => false,
}));

const { useBuildingHandlers } = await import("./useBuildingHandlers.js");
const t = (day, hour) => (day - 1) * 24 + hour;

describe("子夜 resolve 选项分派", () => {
  it("六路每个 resolve 选项都走 midnightResolve(mode)，不拉决斗、不落避让", () => {
    const ctx = { captureUndo: () => {}, setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn(), addLog: () => {} };
    const h = useBuildingHandlers(ctx);
    for (const ev of Object.values(MIDNIGHT_EVENTS)) {
      for (const choice of ev.choices.filter((c) => c.kind === "resolve")) {
        gameStore.setState({ time: t(30, 23), flags: [], questProgress: {}, paomaFestival: { authorityScore: 60, contests: {}, midnight: {} }, room: { name: "后山平台", npcs: [] } });
        beats.length = 0;
        h.handleFestivalMidnight(ev, choice);
        expect(beats.map((b) => [b.kind, b.payload]), `${ev.id}/${choice.mode}`).toEqual([["midnightResolve", { mode: choice.mode }]]);
        expect(ctx.setDuelingNpc).not.toHaveBeenCalled();
        expect(ctx.setPendingQuestBranch).not.toHaveBeenCalled();
        expect(gameStore.getState().flags).toEqual([]);
        expect(gameStore.getState().paomaFestival.midnight).toEqual({});
      }
    }
  });
});
