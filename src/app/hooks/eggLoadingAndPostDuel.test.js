// 元朵朵金蛋主栏加载态（点下即显示、结束或异常可靠清除）+ 战后第④段同伴搭话闸门
import { describe, expect, it, vi, afterEach } from "vitest";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { EGG_BUSY_LABEL, clearEggPrizeOpen, eggPrizePending, markEggPrizeOpen, narrateEggPrize } from "./eggBackfill.js";
import { afterDuel, flushAfterDuel, heldAfterDuelCount } from "./postDuelQueue.js";

afterEach(() => { clearEggPrizeOpen(); sessionUiStore.setState({ mainBusyLabel: null, duelingNpc: null, isMobile: false }); flushAfterDuel(); });

describe("金蛋主栏加载态", () => {
  it("点下（过闸后开闸）即显示加载提示，清闸时一并清掉", () => {
    markEggPrizeOpen();
    expect(eggPrizePending()).toBe(true);
    expect(sessionUiStore.getState().mainBusyLabel).toBe(EGG_BUSY_LABEL);
    clearEggPrizeOpen();
    expect(sessionUiStore.getState().mainBusyLabel).toBeNull();
  });

  it("开蛋叙事结束（没配 AI 落空）后经 finally 可靠清除", async () => {
    markEggPrizeOpen();
    await narrateEggPrize({ name: "元朵朵" }, { addLog: vi.fn(), captureUndo: vi.fn(), canAsk: () => false }).finally(clearEggPrizeOpen);
    expect(sessionUiStore.getState().mainBusyLabel).toBeNull();
    expect(eggPrizePending()).toBe(false);
  });

  it("叙事异常抛错也照样清除", async () => {
    markEggPrizeOpen();
    await Promise.reject(new Error("boom")).finally(clearEggPrizeOpen).catch(() => {});
    expect(sessionUiStore.getState().mainBusyLabel).toBeNull();
  });

  it("手机端有效开蛋同步切到中栏；桌面端不动栏位", () => {
    sessionUiStore.setState({ isMobile: true, mobileColumn: "left" });
    markEggPrizeOpen();
    expect(sessionUiStore.getState().mobileColumn).toBe("center");
    clearEggPrizeOpen();
    sessionUiStore.setState({ isMobile: false, mobileColumn: "left" });
    markEggPrizeOpen();
    expect(sessionUiStore.getState().mobileColumn).toBe("left");
  });

  it("被拒的领蛋不开闸，也就不会误切栏（只有过闸后才调 markEggPrizeOpen）", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/app/hooks/useScreenHandlers.js", "utf8");
    const gateAt = src.indexOf("if (!gate.pass)");
    expect(gateAt).toBeGreaterThan(-1);
    expect(src.indexOf("markEggPrizeOpen();")).toBeGreaterThan(gateAt);
  });

  it("加载行出现时日志流会自动滚动：滚到底的副作用依赖 busyLabel", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/ui/panels/center/NarrativeLogFeed.jsx", "utf8")).toMatch(/\}, \[log, hidden, logEnd, busyLabel\]\);/);
  });

  it("不误清别的忙碌提示", () => {
    sessionUiStore.setState({ mainBusyLabel: "别处忙碌中" });
    clearEggPrizeOpen();
    expect(sessionUiStore.getState().mainBusyLabel).toBe("别处忙碌中");
  });

  it("主栏接线：中栏把忙碌标签传给日志流，日志流按它显示加载行与骨架", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/ui/panels/CenterPanel.jsx", "utf8")).toContain("busyLabel={mainBusyLabel}");
    const feed = readFileSync("src/ui/panels/center/NarrativeLogFeed.jsx", "utf8");
    expect(feed).toContain("(inspecting || busyLabel) && (");
    expect(feed).toContain("inspecting || busyLabel) && !hasNarrative");
  });
});

describe("战后第④段：同伴搭话闸门", () => {
  it("切磋进行中回包的搭话先压住，收尾放闸后才落；不在切磋时即时落", () => {
    const out = [];
    sessionUiStore.setState({ duelingNpc: { name: "泼皮" } });
    afterDuel(() => out.push("夏明珠搭话"));
    expect(out).toEqual([]);
    expect(heldAfterDuelCount()).toBe(1);
    sessionUiStore.setState({ duelingNpc: null });
    out.push("结算与战果"); // 收尾先落 ①②③
    flushAfterDuel();
    expect(out).toEqual(["结算与战果", "夏明珠搭话"]);
    afterDuel(() => out.push("即时"));
    expect(out.at(-1)).toBe("即时");
  });

  it("收尾没放闸时，下一次落话前兜底先放出压住的，顺序不乱", () => {
    const out = [];
    sessionUiStore.setState({ duelingNpc: { name: "泼皮" } });
    afterDuel(() => out.push("压住的"));
    sessionUiStore.setState({ duelingNpc: null });
    afterDuel(() => out.push("新来的"));
    expect(out).toEqual(["压住的", "新来的"]);
  });

  it("接线：回合钩子的搭话经闸门落，切磋收尾在恶行收场之后放闸", async () => {
    const { readFileSync } = await import("node:fs");
    const turn = readFileSync("src/app/hooks/useTurn.js", "utf8");
    expect(turn).toContain("later(writeLines)");
    expect(turn).toContain("later(applyOutcome)");
    const duel = readFileSync("src/app/hooks/useDuel.js", "utf8");
    expect(duel.indexOf("flushAfterDuel();")).toBeGreaterThan(duel.indexOf("narrateCrimeInBackground(closed.crimeNarration"));
  });
});
