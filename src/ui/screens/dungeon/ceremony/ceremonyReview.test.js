// 切片 3 Review 修：比武招亲登台→擂台、盛事种类谓词与插件口径同步（厨艺大赛不入盛事界面）。
import { describe, expect, it } from "vitest";
import { ceremonyView, runningCeremonies } from "./ceremonyView.js";
import { FEAST_BATTLE_HOURS, settleBiwuChallenge } from "../../../../features/dungeon/feastVariant.js";
import { CEREMONY_FUNERAL_KIND, CEREMONY_VARIANT_KINDS, isSupportedCeremony } from "../../../../store/ceremonyKinds.js";
import { VARIANT_KINDS } from "../../../../plugins/dungeon/rules/feastVariants.js";
import { FUNERAL_KIND } from "../../../../plugins/dungeon/rules/funeralVariants.js";
import { buildVariantConfig } from "../../../../plugins/dungeon/rules/feastVariants.js";
import { startCeremony } from "../../../../plugins/dungeon/rules/ceremony.js";

const biwu = (cast = {}) => {
  const cfg = buildVariantConfig("biwu", { id: "biwu_1", district: "鱼定村" });
  const cur = { ...startCeremony(cfg, "biwu_1|seed", { startHour: 0 }), cast: { kind: "biwu", district: "鱼定村", protagonist: "卓玛", guests: ["甲", "乙", "丙"], ...cast } };
  cur.clock = { ...cur.clock, stageIndex: 1, hour: 2, stageStartHour: 2 }; // 比武段
  return cur;
};
const st = (cer) => ({ time: 2, room: { name: "鱼定村" }, char: { money: 10, special: {}, hp: [100, 100], moveset: [{ id: "m" }] }, varTree: { 世界: { 盛事: cer } } });

describe("比武招亲：登台打赢车轮战才放开擂台仪程", () => {
  it("比武段未胜：登台可点、擂台仪程置灰写明须先打赢", () => {
    const v = ceremonyView(st({ biwu_1: biwu() }), "biwu_1");
    expect(v.stageLabel).toBe("比武");
    expect(v.actions.biwu).toEqual({ won: false, challenge: null });
    expect(v.actions.rites).toEqual([{ id: "擂台", done: false, block: "擂台未分胜负——须上台真实打赢车轮战" }]);
  });
  it("登台胜后（cast.gauntletWon）：不再给登台，擂台仪程放开", () => {
    const v = ceremonyView(st({ biwu_1: biwu({ gauntletWon: true }) }), "biwu_1");
    expect(v.actions.biwu).toEqual({ won: true, challenge: null });
    expect(v.actions.rites[0].block).toBeNull();
  });
  it("比武段余时边界（Review 修）：余 2 时辰拒登台（车轮战耗 2 时辰，打完已过段界）、余 3 时辰放行", () => {
    const at = (left) => {
      const cur = biwu();
      cur.clock = { ...cur.clock, hour: cur.clock.stageStartHour + 4 - left }; // 比武段共 4 时辰
      return ceremonyView(st({ biwu_1: cur }), "biwu_1").actions.biwu.challenge;
    };
    expect(FEAST_BATTLE_HOURS).toBe(2);
    expect(at(2)).toBe("比武段只剩 2 个时辰，车轮战要打 2 个时辰——打完已过擂台时辰");
    expect(at(1)).toBe("比武段只剩 1 个时辰，车轮战要打 2 个时辰——打完已过擂台时辰");
    expect(at(3)).toBeNull();
  });
  it("登台结算耗时与判门同一常量：落账 time 前进 FEAST_BATTLE_HOURS", () => {
    const cur = biwu();
    const s = { ...st({ biwu_1: cur }), time: cur.clock.hour, char: { money: 10, special: {}, hp: [100, 100], moveset: [{ id: "m", name: "拳", type: "attack", energyCost: 0 }] } };
    const out = settleBiwuChallenge(s, { id: "biwu_1" });
    expect(out.changes.time).toBe(s.time + FEAST_BATTLE_HOURS);
  });
  it("没到比武段：登台按后端写明原因", () => {
    const cur = biwu();
    cur.clock = { ...cur.clock, stageIndex: 0 };
    expect(ceremonyView(st({ biwu_1: cur }), "biwu_1").actions.biwu.challenge).toBe("眼下还没到比武阶段");
  });
});

describe("盛事种类谓词与插件同步", () => {
  it("变体与白事种类表与插件一致", () => {
    expect([...CEREMONY_VARIANT_KINDS].sort()).toEqual([...VARIANT_KINDS].sort());
    expect(CEREMONY_FUNERAL_KIND).toBe(FUNERAL_KIND);
  });
  it("厨艺大赛与跑马会期不入盛事界面", () => {
    const cookoff = { kind: "ceremony", status: "running", cast: { kind: "cookoff", district: "鱼定村" } };
    expect(isSupportedCeremony("cookoff_1", cookoff)).toBe(false);
    expect(isSupportedCeremony("paoma", { kind: "paomaFair", status: "running" })).toBe(false);
    expect(runningCeremonies(st({ cookoff_1: cookoff, biwu_1: biwu() })).map((c) => c.id)).toEqual(["biwu_1"]);
  });
});
