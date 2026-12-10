// FEAST-5a 白事送终行为级回归：六阶段/14 葬俗/生死簿触发/选角/推钟/仪程闸
import { describe, it, expect, beforeAll } from "vitest";
import {
  FUNERAL_STAGES, BURIAL_CUSTOMS, burialCustomOf, buildFuneralConfig, castFuneral, FUNERAL_KIND,
} from "./funeralVariants.js";
import { deathsNeedingFuneral, districtOfDeceased, funeralLifeEventRule } from "./funeralLifeEvent.js";
import { validateCeremonyLayout, ceremonyMap } from "./ceremony.js";

describe("葬俗数据包", () => {
  it("14 家齐备、六种葬法真实分布、只作种子不含正文标记", () => {
    expect(Object.keys(BURIAL_CUSTOMS).length).toBe(15); // 14 家+青城峨眉分行
    const rites = new Set(Object.values(BURIAL_CUSTOMS).map((c) => c.rite));
    expect(rites.has("土葬")).toBe(true);
    expect(rites.has("天葬")).toBe(true);
    expect(rites.has("水葬")).toBe(true);
    expect(rites.has("塔葬")).toBe(true);
    expect(rites.has("冰葬")).toBe(true);
    expect(rites.has("火葬")).toBe(true);
    expect(burialCustomOf("喇嘛庙").rite).toBe("塔葬");
    expect(burialCustomOf("康巴马帮").rite).toBe("天葬");
    expect(burialCustomOf("无名角落")).toBeTruthy(); // 兜底不炸
  });
  it("六阶段表合规且过 ceremony 同一把校验", () => {
    expect(FUNERAL_STAGES.map((s) => s.label)).toEqual(["报丧", "守灵", "出殡", "下葬", "头七", "分家"]);
    const config = buildFuneralConfig({ id: "funeral_x", district: "鱼定村" });
    expect(validateCeremonyLayout(config, ceremonyMap("t1", config))).toBeTruthy();
    expect(config.meters[0].key).toBe("礼数");
    expect(config.meters[1].key).toBe("哀荣");
    expect(config.bossRoom).toBe("灵堂");
  });
});

describe("生死簿触发（绝不制造死亡）", () => {
  it("只认生死簿在册真实死亡；假死未归也办丧；已归/无簿不出", () => {
    expect(deathsNeedingFuneral({ 世界: {} })).toEqual([]);
    const tree = { 世界: { 生死: {
      张三: { status: "dead", turn: 10, place: "鱼定村" },
      李四: { status: "dead", turn: 9, returnedAt: 20 },
      王五: { status: "dying", fakeDead: true, turn: 8 },
    } } };
    const out = deathsNeedingFuneral(tree);
    expect(out.map((d) => d.name).sort()).toEqual(["张三", "王五"]);
  });

  it("恶徒与暗流匪众伏诛不触发白事", () => {
    const tree = { 世界: { 生死: {
      "乌拉鬼·阿旺疯狗": { status: "dead", turn: 10, place: "鱼定村" },
      "无名恶霸": { status: "dead", turn: 10, place: "鱼定村", villain: true },
      "老孙": { status: "dead", turn: 10, place: "鱼定村" },
    } } };
    expect(deathsNeedingFuneral(tree).map((d) => d.name)).toEqual(["老孙"]);
  });
});

describe("开办生成与推钟", () => {
  beforeAll(async () => { await import("../../../domain/rules/content/loadDefaultContent.js"); });
  const deadState = (over = {}) => ({
    time: 48, room: { name: "天都镇" }, flags: [], companionState: {},
    varTree: { 世界: { 生死: {}, 盛事: {} }, 角色: {} },
    ...over,
  });
  it("名册真实死者→确定性办丧入 cap、id 幂等只办一次", () => {
    const residents = Object.entries(({}));
    // 找一个真实名册 NPC 当死者
    return import("../../../domain/data/npc/residentNpcs.js").then(({ RESIDENT_NPCS }) => {
      const district = Object.keys(RESIDENT_NPCS)[0];
      const victim = RESIDENT_NPCS[district][0].name;
      const st = deadState({ varTree: { 世界: { 生死: { [victim]: { status: "dead", turn: 10 } }, 盛事: {} }, 角色: {} } });
      const r = funeralLifeEventRule.run(st, { firstRun: false, previousDeps: [24, 0] });
      expect(r).toBeTruthy();
      const tree = r.changes.varTree(st.varTree);
      const ev = tree.世界.盛事[`funeral_${victim}`];
      expect(ev).toBeTruthy();
      expect(ev.cast.kind).toBe(FUNERAL_KIND);
      expect(ev.cast.deceased).toBe(victim);
      expect(ev.cast.mourner).toBeTruthy();
      expect(ev.cast.burial).toBeTruthy();
      // 幂等：再跑不重复开
      const st2 = { ...st, varTree: tree };
      const r2 = funeralLifeEventRule.run(st2, { firstRun: false, previousDeps: [47, 1] });
      const tree2 = r2 ? r2.changes.varTree(st2.varTree) : st2.varTree;
      expect(Object.keys(tree2.世界.盛事).filter((k) => k.startsWith("funeral_")).length).toBe(1);
    });
  });
  it("世界规则不为办丧制造死亡——生死簿空则无丧事", () => {
    const st = deadState();
    const r = funeralLifeEventRule.run(st, { firstRun: false, previousDeps: [24, 0] });
    if (r) {
      const tree = r.changes.varTree(st.varTree);
      expect(Object.keys(tree.世界.盛事 || {}).filter((k) => k.startsWith("funeral_"))).toEqual([]);
    }
    expect(Object.keys(st.varTree.世界.生死)).toEqual([]); // 簿子零新增
  });
  it("选角：家属宾客真实名册在世、死者不上宾客席、确定性", () => {
    return import("../../../domain/data/npc/residentNpcs.js").then(({ RESIDENT_NPCS }) => {
      const district = Object.keys(RESIDENT_NPCS)[0];
      const victim = RESIDENT_NPCS[district][0].name;
      const cast = castFuneral({ residents: RESIDENT_NPCS[district], seedStr: "t1", deceasedName: victim });
      expect(cast.deceased).toBe(victim);
      expect(cast.guests).not.toContain(victim);
      expect(cast.guests).not.toContain(cast.mourner);
      expect(JSON.stringify(cast)).toBe(JSON.stringify(castFuneral({ residents: RESIDENT_NPCS[district], seedStr: "t1", deceasedName: victim })));
      expect(castFuneral({ residents: [], seedStr: "t1", deceasedName: victim })).toBeNull();
    });
  });
});

describe("主审必修回归", () => {
  it("①人选口径：同据点另有死者/入队同伴不入 mourner/guests", () => {
    return import("../../../domain/data/npc/residentNpcs.js").then(({ RESIDENT_NPCS }) => {
      const district = Object.keys(RESIDENT_NPCS)[0];
      const pool = RESIDENT_NPCS[district];
      const victim = pool[0].name;
      const other = pool[1].name;
      const comp = pool[2]?.name;
      const state = {
        varTree: { 世界: { 生死: { [other]: { status: "dead" } } } },
        companionState: comp ? { [`imported_${comp}`]: { unlocked: true, data: { name: comp } } } : {},
        flags: [],
      };
      const cast = castFuneral({ residents: pool, seedStr: "t1", deceasedName: victim, state });
      if (cast) {
        expect(cast.mourner).not.toBe(other);
        expect(cast.guests).not.toContain(other);
        if (comp) {
          expect(cast.mourner).not.toBe(comp);
          expect(cast.guests).not.toContain(comp);
        }
      }
      // 全灭只剩死者 → 取不到人不出
      const allDead = {
        varTree: { 世界: { 生死: Object.fromEntries(pool.filter((n) => n.name !== victim).map((n) => [n.name, { status: "dead" }])) } },
        companionState: {}, flags: [],
      };
      expect(castFuneral({ residents: pool, seedStr: "t1", deceasedName: victim, state: allDead })).toBeNull();
    });
  });
  it("②cap 投影：本 tick 内钟走完的白事不占额", async () => {
    const { projectedRunningFeasts } = await import("./feastCap.js");
    const funeral = {
      status: "running", clock: { stageIndex: 0, hour: 0, stageStartHour: 0 }, doneRites: [], meters: {}, meterLog: [],
      cast: { kind: "funeral", district: "鱼定村" },
    };
    const tree = { 世界: { 盛事: { funeral_x: funeral } } };
    expect(projectedRunningFeasts(tree, 0)).toBe(1);   // 不推钟占额
    expect(projectedRunningFeasts(tree, 500)).toBe(0); // 500 时辰后必散席不占额
  });
});

describe("Review 回归", () => {
  it("0001 双投影锁：红事已推钟的 tick，cap 按现态计不开第四场", async () => {
    const { funeralLifeEventRule } = await import("./funeralLifeEvent.js");
    const { RESIDENT_NPCS } = await import("../../../domain/data/npc/residentNpcs.js");
    const district = Object.keys(RESIDENT_NPCS)[0];
    const victim = RESIDENT_NPCS[district][0].name;
    // 三场红事已占满 cap（running 状态）
    const running = Object.fromEntries([1, 2, 3].map((i) => [`shou_x${i}_1`, {
      status: "running", clock: { stageIndex: 0, hour: 40, stageStartHour: 40 }, doneRites: [], meters: {}, meterLog: [],
      cast: { kind: "shou", district },
    }]));
    const st = {
      time: 48, room: { name: district }, flags: [], companionState: {},
      varTree: { 世界: { 生死: { [victim]: { status: "dead", turn: 10 } }, 盛事: running }, 角色: {} },
    };
    const r = funeralLifeEventRule.run(st, { firstRun: false, previousDeps: [40, 0] });
    if (r) {
      const tree = r.changes.varTree(st.varTree);
      expect(Object.keys(tree.世界.盛事).filter((k) => k.startsWith("funeral_"))).toEqual([]); // cap 满绝不开第四场
    }
  });
  it("0002 驻地别名：琼隆古墟天葬、丹霞城塔葬", () => {
    expect(burialCustomOf("琼隆古墟").rite).toBe("天葬");
    expect(burialCustomOf("丹霞城").rite).toBe("塔葬");
  });
});
