import { describe, expect, it } from "vitest";
import { CORE_COMPANIONS } from "../../data/companion/coreCompanions.js";
import { SPECIAL_KEYS } from "../../data/character/specialKeys.js";
import { MOVE_ARCHETYPES, resolveArchetype } from "../combat/moveArchetypes.js";
import { FIELD_MAX } from "../combat/gauntlet.js";
import {
  ROSTER_STATE,
  companionRosterState,
  createFollowerCompanion,
  duelAllies,
  duelAllyQueue,
  duelLineup,
  reserveCompanion,
  setActiveCompanion,
  setReserveCompanion,
  stationCompanion,
  unlockFollowerCompanion,
  unlockImportedCompanion,
  unlockSnowLeopard,
  unlockSuTang,
} from "./companion.js";
import {
  adjustTrust,
  enforceAllyFieldMax,
  getCoreCompanion,
  readTrust,
  resolveCoreMoveset,
  validateCoreCompanions,
} from "./coreCompanions.js";
import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";

const ALL_OC = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP];
const byName = (name) => ALL_OC.find((a) => a.name === name);
const LEGAL_ARCHETYPES = new Set(Object.keys(MOVE_ARCHETYPES));
const AGE_WORD_RE = /\d+\s*岁|未成年|少女|萝莉|童颜|幼女/;

describe("COMP-1 十二核心随从强断言验收守卫", () => {
  it("强断言①：12 人全字段自检零错误，48 槽招式 100% 属于 9 种合法 MOVE_ARCHETYPES", () => {
    expect(CORE_COMPANIONS).toHaveLength(12);
    expect(validateCoreCompanions()).toEqual([]);

    let totalMoves = 0;
    for (const c of CORE_COMPANIONS) {
      const moves = resolveCoreMoveset(c.id);
      expect(moves, c.name).toHaveLength(4);
      for (const m of moves) {
        totalMoves += 1;
        expect(LEGAL_ARCHETYPES.has(m.archetype), `${c.name}.${m.name}:${m.archetype}`).toBe(true);
        expect(resolveArchetype(m.archetype, c.levelCap), `${c.name}.${m.name}`).toBeTruthy();
      }
      expect(Object.keys(c.sevenDims).sort()).toEqual([...SPECIAL_KEYS].sort());
    }
    expect(totalMoves).toBe(48);
  });

  it("Canon 核对：朵朵/铁伯招式彻底去重、白栖雪防御/状态不倒置、余味保留峨眉品馔双筷与苗沧溟", () => {
    const duoduo = getCoreCompanion("元朵朵");
    const tiebo = createFollowerCompanion(byName("元朵朵"));
    const duoduoMoves = Object.values(duoduo.kungfu.moves).map((m) => m.name);
    const tieboMoves = tiebo.moveset.map((m) => m.name);
    expect(duoduoMoves).toEqual(["漫天花雨撒金钱", "抱头蹲防", "撒币引哄抢", "拆核桃糕"]);
    for (const name of tieboMoves) {
      expect(duoduoMoves).not.toContain(name);
    }
    expect(duoduo.duelProxyFollower).toBe("铁伯");

    const bai = getCoreCompanion("白栖雪");
    expect(bai.kungfu.moves.防御).toMatchObject({ name: "融雪", archetype: "防守反击" });
    expect(bai.kungfu.moves.状态).toMatchObject({ name: "冰川步", archetype: "蓄势" });

    const yuwei = getCoreCompanion("余味");
    expect(yuwei.kungfu.school).toBe("峨眉品馔双筷");
    expect(yuwei.follower?.name).toBe("苗沧溟");
  });

  it("零年龄词守卫：12 核心随从招式描述与风味字段不含违规年龄词", () => {
    for (const c of CORE_COMPANIONS) {
      const texts = [
        c.tradeStyle || "",
        c.intimacy?.style || "",
        ...Object.values(c.kungfu.moves).map((m) => `${m.name} ${m.desc}`),
      ];
      for (const t of texts) {
        expect(AGE_WORD_RE.test(t), `${c.name}: ${t}`).toBe(false);
      }
    }
  });

  it("四态编制：active=1、reserve<=1、stationed 与 home 严格互斥，切磋场上永不超 FIELD_MAX=2", () => {
    let cs = unlockSuTang(unlockSnowLeopard({}));
    const duoduo = byName("元朵朵");
    const yuwei = byName("余味");
    cs = unlockFollowerCompanion(unlockImportedCompanion(cs, { name: duoduo.name, levelCap: duoduo.levelCap ?? 1 }), duoduo);
    cs = unlockFollowerCompanion(unlockImportedCompanion(cs, { name: yuwei.name, levelCap: yuwei.levelCap ?? 3 }), yuwei);

    // 设余味出战、苏唐替补、白栖雪托管
    cs = setActiveCompanion(cs, "imported_余味");
    cs = setReserveCompanion(cs, "suTang");
    cs = stationCompanion(cs, "snowLeopard", { district: "天都镇", roomId: "inn", roomName: "客栈" });

    expect(companionRosterState(cs, "imported_余味")).toBe(ROSTER_STATE.ACTIVE);
    expect(companionRosterState(cs, "suTang")).toBe(ROSTER_STATE.RESERVE);
    expect(companionRosterState(cs, "snowLeopard")).toBe(ROSTER_STATE.STATIONED);
    expect(companionRosterState(cs, "imported_元朵朵")).toBe(ROSTER_STATE.HOME);
    expect(reserveCompanion(cs)?.key).toBe("suTang");

    // 切换替补为元朵朵时，原替补苏唐自动回到 home（reserve <= 1）
    cs = setReserveCompanion(cs, "imported_元朵朵");
    expect(companionRosterState(cs, "imported_元朵朵")).toBe(ROSTER_STATE.RESERVE);
    expect(companionRosterState(cs, "suTang")).toBe(ROSTER_STATE.HOME);

    // 切磋：active 占第 2 格，reserve 排进 allyQueue，场上总计严格 ≤ FIELD_MAX(2)
    const lineup = duelLineup(cs, { name: "山贼头目" });
    expect(duelAllies(cs, { name: "山贼头目" })).toHaveLength(1);
    expect(duelAllyQueue(cs, { name: "山贼头目" }).map((a) => a.key)).toEqual(["imported_元朵朵"]);
    const guarded = enforceAllyFieldMax({ id: "player" }, [...lineup.allies, ...lineup.allyQueue]);
    expect(guarded.field).toHaveLength(FIELD_MAX);
    expect(guarded.queue).toHaveLength(1);
  });

  it("新增 trust 信任轨：独立于 intimacy，支持读写与 [0, 100] 夹紧", () => {
    let cs = unlockSuTang({});
    expect(readTrust(cs, "suTang").score).toBe(30);
    cs = adjustTrust(cs, "suTang", 35);
    expect(readTrust(cs, "suTang")).toMatchObject({ score: 65, tier: { id: "trusted", label: "交心" } });
    cs = adjustTrust(cs, "suTang", 200);
    expect(readTrust(cs, "suTang")).toMatchObject({ score: 100, tier: { id: "sworn", label: "托命" } });
    cs = adjustTrust(cs, "suTang", -500);
    expect(readTrust(cs, "suTang")).toMatchObject({ score: 0, tier: { id: "wary", label: "戒心" } });
  });
});
