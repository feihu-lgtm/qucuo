import { describe, expect, it } from "vitest";
import { temperamentOf } from "./temperament.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/adventurers/adventurersIP.js";
import { borrowCandidates, borrowPersuadeSpec } from "./streetCrime.js";

describe("请人出手看性情", () => {
  it("荆棘嫉恶如仇", () => {
    expect(temperamentOf(ADVENTURER_IP_BY_NAME.荆棘).label).toBe("嫉恶如仇");
  });
  it("按性格、来历、类型归类；都不沾是寻常人", () => {
    expect(temperamentOf({ personality: "胆小怕事，见血就晕" }).label).toBe("胆小怕事");
    expect(temperamentOf({ personality: "锱铢必较的生意人" }).label).toBe("无利不起早");
    expect(temperamentOf({ archetype: "chivalrous" }).label).toBe("嫉恶如仇");
    expect(temperamentOf({ personality: "爱吃甜食" }).label).toBe("寻常人");
  });
  it("嫉恶如仇的更易请动，说服心结与突破口随性情走", () => {
    const active = { id: "c1", since: 1, perp: "恶徒", victim: "苏唐", district: "鱼定村", inner: null };
    const state = { char: { special: { 魅力: 5, 智谋: 5 } }, room: { name: "鱼定村", npcs: [
      { name: "恶徒", levelCap: 2 }, { name: "苏唐" },
      { name: "侠客甲", levelCap: 2, personality: "嫉恶如仇" }, { name: "胆小乙", levelCap: 2, personality: "胆小怕事" },
    ] }, varTree: {} };
    const list = borrowCandidates(state, active);
    const odds = Object.fromEntries(list.map((c) => [c.name, c.odds]));
    expect(odds.侠客甲).toBeGreaterThan(odds.胆小乙);
    expect(list.find((c) => c.name === "侠客甲").temper).toBe("嫉恶如仇");
    const spec = borrowPersuadeSpec(state, active, "侠客甲");
    expect(spec.knot).toContain("嫉恶如仇");
    expect(spec.resistance).toBe(1);
    expect(borrowPersuadeSpec(state, active, "胆小乙").knot).toContain("怕惹祸上身");
  });
});

describe("借刀事后与零预制台词", () => {
  const active = { id: "c2", since: 4, type: "oppress", perp: "恶徒", victim: "苏唐", district: "鱼定村", inner: null };
  const state = (over = {}) => ({ time: 5, char: { money: 100, special: {} }, room: { name: "鱼定村", npcs: [{ name: "恶徒", levelCap: 2 }, { name: "苏唐" }, { name: "侠客甲", levelCap: 3, personality: "嫉恶如仇" }] }, varTree: { 世界: { 市井恶行: { active } }, 角色: {} }, ...over });
  it("出手之人的那一句交说书人写：收场请求里带性情与胜负，日志里没有预制台词", async () => {
    const { closeCrime } = await import("./streetCrime.js");
    const res = closeCrime(state(), active, { outcome: "proxy_win", helper: "侠客甲" });
    expect(res.crimeNarration.request.user).toContain("出手之人：侠客甲，性情嫉恶如仇");
    expect(res.logs.some((l) => /「/.test(l.text))).toBe(false);
    const tree = res.changes.varTree(state().varTree);
    expect(tree.世界.市井恶行.aftermath.helper).toBe("侠客甲");
  });
  it("事后道谢：事实行挂回填槽、好感按性情加，回应交说书人写", async () => {
    const { aftermathScene, closeCrime, settleAftermath } = await import("./streetCrime.js");
    const tree = closeCrime(state(), active, { outcome: "proxy_win", helper: "侠客甲" }).changes.varTree(state().varTree);
    const st = state({ varTree: tree });
    expect(aftermathScene(st).temperLabel).toBe("嫉恶如仇");
    const res = settleAftermath(st, "thank");
    expect(res.logs[0].fillKey).toContain("after:thank");
    expect(res.logs.some((l) => /「/.test(l.text))).toBe(false);
    // 看他出手赢了已 +2，道谢按嫉恶如仇再 +4
    expect(res.changes.varTree(tree).角色.侠客甲.好感度).toBe(6);
    expect(res.crimeNarration.request.user).toContain("主角的表示：你向侠客甲道谢");
  });
  it("走到同城别的子房间后，事后条隐藏且拒绝酬谢扣钱", async () => {
    const { aftermathScene, closeCrime, settleAftermath } = await import("./streetCrime.js");
    const gateActive = { ...active, district: "锦官城", inner: "城门" };
    const helper = { name: "福贵", levelCap: 4, personality: "嫉恶如仇", innerRoom: "城门" };
    const base = state({
      room: { name: "锦官城", npcs: [{ name: "恶徒", levelCap: 2 }, { name: "苏唐" }, helper] },
      innerRoomName: "城门",
      varTree: { 世界: { 市井恶行: { active: gateActive } }, 角色: {} },
    });
    const tree = closeCrime(base, gateActive, { outcome: "proxy_win", helper: "福贵" }).changes.varTree(base.varTree);
    expect(aftermathScene({ ...base, varTree: tree })).not.toBeNull();
    const moved = { ...base, innerRoomName: "天下商行", varTree: tree };
    expect(aftermathScene(moved)).toBeNull();
    expect(settleAftermath(moved, "pay")).toBeNull();
  });
  it("带着跨地失效的事后抵达新地点时，既清掉旧事后也不吞掉新恶行", async () => {
    const { maybeStartCrime, streetCrimeRule } = await import("./streetCrime.js");
    const makeArrival = (time, aftermath = null) => ({
      time,
      room: { name: "锦官城", npcs: [{ name: "苏唐", gender: "女" }, { name: "林老板", gender: "男" }] },
      innerRoomName: "城门",
      char: { money: 100, special: {} },
      varTree: { 世界: { 市井恶行: { ...(aftermath ? { aftermath } : {}) } }, 角色: {} },
    });
    let hitTime = null;
    for (let t = 1; t <= 200; t += 1) {
      if (maybeStartCrime(makeArrival(t))) { hitTime = t; break; }
    }
    expect(hitTime).not.toBeNull();
    const stale = { crimeId: "c_old", helper: "福贵", win: true, temper: "嫉恶", district: "鱼定村", since: hitTime - 1, price: 30 };
    const arrival = makeArrival(hitTime, stale);
    const res = streetCrimeRule.run(arrival);
    expect(res).not.toBeNull();
    expect(res.logs?.length).toBeGreaterThan(0);
    expect(res.crimeNarration).toBeTruthy();
    expect(typeof res.changes?.room).toBe("function");
    const nextTree = res.changes.varTree(arrival.varTree);
    expect(nextTree.世界.市井恶行.aftermath).toBeNull();
    expect(nextTree.世界.市井恶行.active).toBeTruthy();
  });
});

describe("本系列新写的规则与视图不许预制台词", () => {
  it("日志与战报注记里没有直角引号包住的台词", async () => {
    const { readFileSync } = await import("node:fs");
    const files = ["src/domain/rules/livingWorld/streetCrime.js", "src/domain/rules/letters/rendezvousAgenda.js", "src/domain/rules/livingWorld/temperament.js", "src/store/battleGatesView.js", "src/store/teamGatesView.js"];
    const hits = files.flatMap((f) => readFileSync(f, "utf8").split("\\n").map((line, i) => [f, i + 1, line]))
      .filter(([, , line]) => /text:\\s*`[^`]*「[^」]*[，。！？…][^」]*」/.test(line) || /note:\\s*`[^`]*「[^」]*[，。！？…][^」]*」/.test(line));
    expect(hits.map(([f, i]) => `${f}:${i}`)).toEqual([]);
  });
});
