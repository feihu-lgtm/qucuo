// ARC-5：狼曲与熊山口走走廊局势枢纽与第四野路子 o_player_broker 完备单测。
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry, createLivingWorldRegistry, registerWorldPack, validateWorldPacks } from "../../data/livingWorld/index.js";
import { langquCorridorPack, LANGQU_CORRIDOR_HUB_ID } from "../../data/livingWorld/langquCorridorPack.js";
import { FACTION_NAMES } from "../../data/map/factions.js";
import { tensionKey } from "../../data/factions/npcFactions.js";
import { QUCUO_MAP } from "../../data/map/qucuoMap.js";
import { evalWorldStates, resolveDistrictOverride } from "./evalWorld.js";
import { stepLivingWorld } from "./worldPulse.js";
import { getDistrictSnapshot, getWorldOverview } from "./projectWorld.js";
import { buildDramaEntries } from "./dramaLedger.js";
import {
  HUB_LEDGER_KEY,
  applyHubIntervention,
  computeCorridorMetrics,
  evaluateCorridorHub,
  evaluateHubOptions,
  inspectActorAvailability,
  projectHubState,
  resolveHubActors,
  stepHubsInWorld,
} from "./corridorHub.js";

function applyChanges(state, result) {
  if (!result?.changes) return state;
  const next = { ...state };
  if (typeof result.changes.varTree === "function") next.varTree = result.changes.varTree(state.varTree);
  if (typeof result.changes.char === "function") next.char = result.changes.char(state.char);
  if (typeof result.changes.flags === "function") next.flags = result.changes.flags(state.flags);
  return next;
}

const mkState = (overrides = {}) => ({
  time: 24,
  flags: [],
  char: { money: 100, special: { 根骨: 5, 悟性: 5, 体魄: 7, 魅力: 6, 智谋: 7, 身法: 5, 气运: 5 } },
  varTree: {
    世界: {
      势力声誉: { 鱼定土司府: 15, 黑风寨: 5, 玉泉寨: 10 },
      tension: {},
      据点局势: {},
      人物动态: {},
      生死: {},
      事件录: [],
    },
  },
  ...overrides,
});

describe("ARC-5 静态门禁与数据包校验", () => {
  it("默认注册表包含 langqu_corridor 且通过 validateWorldPacks 零报错", () => {
    const registry = buildDefaultRegistry();
    expect(registry.packs).toContain("langqu_corridor");
    expect(validateWorldPacks(registry)).toEqual([]);
    const hub = registry.situationHubs.find((h) => h.id === LANGQU_CORRIDOR_HUB_ID);
    expect(hub).toBeTruthy();
    expect(hub.name).toBe("狼曲与熊山口走走廊");
    expect(hub.options.map((o) => o.id)).toEqual([
      "o_tusi_enforce",
      "o_langqu_raid",
      "o_caravan_escort",
      "o_player_broker",
    ]);
    // 全部势力与据点严格对齐权威名册
    for (const f of hub.factions) expect(FACTION_NAMES).toContain(f);
    for (const d of hub.corridorDistricts) expect(Object.keys(QUCUO_MAP)).toContain(d);
  });

  it("静态门禁拦截伪造势力、伪造据点与缺失阶段/路线", () => {
    const badReg = createLivingWorldRegistry();
    registerWorldPack(badReg, {
      id: "bad_hub_pack",
      situationHubs: [
        {
          id: "hub_fake",
          name: "伪造走廊",
          anchorDistrict: "不存在的隘口",
          corridorDistricts: ["不存在的隘口"],
          factions: ["自造门派"],
          stages: [],
          options: [],
        },
      ],
    });
    const errs = validateWorldPacks(badReg);
    expect(errs.some((e) => e.includes("不存在的隘口"))).toBe(true);
    expect(errs.some((e) => e.includes("自造门派"))).toBe(true);
    expect(errs.some((e) => e.includes("缺 stages"))).toBe(true);
    expect(errs.some((e) => e.includes("缺 options"))).toBe(true);
  });
});

describe("ARC-5 阶段状态机、阈值切换与到期收敛", () => {
  const registry = buildDefaultRegistry();
  const hubDecl = langquCorridorPack.situationHubs[0];

  it("按张力与商路通阻确定性切换 dormant → friction → chokepoint → flashpoint", () => {
    // 极低张力无阻滞 → dormant
    const calm = mkState({
      varTree: { 世界: { tension: { [tensionKey("鱼定土司府", "黑风寨")]: 20, [tensionKey("鱼定土司府", "玉泉寨")]: 20, [tensionKey("鱼定土司府", "鱼定村")]: 10 } } },
    });
    expect(evaluateCorridorHub(calm, hubDecl).hubState.stage).toBe("dormant");

    // 基线张力 60（无额外封锁卡）→ friction
    const base = mkState();
    const mBase = computeCorridorMetrics(base, hubDecl);
    expect(mBase.tensionScore).toBe(60);
    expect(evaluateCorridorHub(base, hubDecl).hubState.stage).toBe("friction");

    // 叠加封锁卡 sit_road_blockade + 张力 70 → chokepoint
    const choked = mkState({
      varTree: {
        世界: {
          tension: { "鱼定土司府|黑风寨": 70 },
          据点局势: { 打箭炉: [{ id: "sit_road_blockade", sinceDay: 0, expireDay: 4 }] },
        },
      },
    });
    expect(evaluateCorridorHub(choked, hubDecl).hubState.stage).toBe("chokepoint");

    // 高张力 85 → flashpoint
    const flash = mkState({
      varTree: { 世界: { tension: { "鱼定土司府|黑风寨": 85 } } },
    });
    expect(evaluateCorridorHub(flash, hubDecl).hubState.stage).toBe("flashpoint");
  });

  it("到期未介入自动收敛为 resolved，写入事件录且冷静期内不震荡，冷静期满高张力可重开", () => {
    let state = mkState({ time: 0 });
    const step0 = stepHubsInWorld(state, registry);
    state = { ...state, varTree: { 世界: { ...state.varTree.世界, [HUB_LEDGER_KEY]: step0.hubBook } } };
    expect(state.varTree.世界[HUB_LEDGER_KEY][LANGQU_CORRIDOR_HUB_ID].stage).toBe("friction");
    expect(state.varTree.世界[HUB_LEDGER_KEY][LANGQU_CORRIDOR_HUB_ID].expireDay).toBe(10);

    // 第 10 日到期且黑风寨战力受损（土司府占优）→ auto_tusi_grip
    const expiredState = {
      ...state,
      time: 10 * 24,
      varTree: {
        世界: {
          ...state.varTree.世界,
          势力战力: { 黑风寨: 60 },
        },
      },
    };
    const res10 = evaluateCorridorHub(expiredState, hubDecl);
    expect(res10.hubState.stage).toBe("resolved");
    expect(res10.hubState.resolutionId).toBe("auto_tusi_grip");
    expect(res10.autoEvent?.kind).toBe("局势枢纽");
    expect(res10.hubState.cooldownUntilDay).toBe(15);

    // 第 12 日处于冷静期内，即便张力拉满仍保持 resolved
    const inCool = {
      ...expiredState,
      time: 12 * 24,
      varTree: {
        世界: {
          ...expiredState.varTree.世界,
          tension: { "鱼定土司府|黑风寨": 95 },
          [HUB_LEDGER_KEY]: { [LANGQU_CORRIDOR_HUB_ID]: res10.hubState },
        },
      },
    };
    expect(evaluateCorridorHub(inCool, hubDecl).hubState.stage).toBe("resolved");

    // 第 15 日冷静期满且张力仍高 → 重开新周期 friction
    const afterCool = { ...inCool, time: 15 * 24 };
    const reopened = evaluateCorridorHub(afterCool, hubDecl).hubState;
    expect(reopened.stage).toBe("friction");
    expect(reopened.resolutionId).toBeNull();
  });

  it("接入 worldPulse 20 天连续推演确定性可复现", () => {
    const run20 = (seedState) => {
      let cur = seedState;
      for (let t = 0; t < 20 * 24; t += 2) {
        const res = stepLivingWorld({ ...cur, time: t }, registry);
        if (res) cur = applyChanges({ ...cur, time: t }, res);
      }
      return cur;
    };
    const seed = { time: 0, varTree: { 世界: {} } };
    const a = run20(seed);
    const b = run20(seed);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.varTree.世界[HUB_LEDGER_KEY]?.[LANGQU_CORRIDOR_HUB_ID]).toBeTruthy();
  });
});

describe("ARC-5 四条玩家介入路线与第四野路子 o_player_broker", () => {
  const registry = buildDefaultRegistry();

  it("三条常规路线（押卡/夜掀/护驮）各自按门槛生效并落账", () => {
    // 1. 势力线：替土司府押卡立威
    const s1 = mkState();
    const r1 = applyHubIntervention(s1, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_tusi_enforce" });
    expect(r1.ok).toBe(true);
    expect(r1.idempotent).toBe(false);
    const after1 = applyChanges(s1, r1);
    expect(after1.varTree.世界.势力声誉.鱼定土司府).toBe(29);
    expect(after1.varTree.世界.势力声誉.黑风寨).toBe(-7);
    expect(after1.char.money).toBe(120);

    // 2. 武解线：随狼曲好汉夜掀熊山卡
    const s2 = mkState();
    const r2 = applyHubIntervention(s2, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_langqu_raid" });
    expect(r2.ok).toBe(true);
    const after2 = applyChanges(s2, r2);
    expect(after2.varTree.世界.势力声誉.黑风寨).toBe(20);
    expect(after2.varTree.世界.势力声誉.鱼定土司府).toBe(-1);

    // 3. 商路线：携康巴马帮与武盟强开茶马道（扣 60 两、涨三方声誉）
    const s3 = mkState();
    const r3 = applyHubIntervention(s3, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_caravan_escort" });
    expect(r3.ok).toBe(true);
    const after3 = applyChanges(s3, r3);
    expect(after3.char.money).toBe(40);
    expect(after3.varTree.世界.势力声誉.康巴马帮).toBe(14);
    expect(after3.varTree.世界.势力声誉.康巴武盟).toBe(12);
    expect(after3.varTree.世界.势力声誉.跑马山).toBe(10);
  });

  it("第四野路子 o_player_broker：两头搭桥暗吃抽水、激活世界状态与大草甸覆写、写直陈戏台亮账", () => {
    const s0 = mkState({
      room: { name: "大草甸" },
      varTree: {
        世界: {
          势力声誉: { 鱼定土司府: 0, 黑风寨: 0 },
          据点局势: {
            打箭炉: [{ id: "sit_road_blockade", sinceDay: 0, expireDay: 4 }],
            大草甸: [{ id: "sit_corridor_toll", sinceDay: 0, expireDay: 4 }],
          },
          tension: { "鱼定土司府|黑风寨": 72 },
          事件录: [],
        },
      },
    });
    const res = applyHubIntervention(s0, registry, {
      hubId: LANGQU_CORRIDOR_HUB_ID,
      optionId: "o_player_broker",
      brokerMode: "dual_cut",
    });
    expect(res.ok).toBe(true);
    expect(res.idempotent).toBe(false);
    // base 45 + 3 位存活可选保人（宗喀/兰措/丹增）各 +10 = 75 两
    expect(res.silverDelta).toBe(75);
    expect(res.brokerMode).toBe("dual_cut");

    const s1 = applyChanges(s0, res);
    expect(s1.char.money).toBe(175);
    expect(s1.varTree.世界[HUB_LEDGER_KEY][LANGQU_CORRIDOR_HUB_ID].stage).toBe("resolved");
    expect(s1.varTree.世界[HUB_LEDGER_KEY][LANGQU_CORRIDOR_HUB_ID].resolutionId).toBe("o_player_broker");
    expect(s1.varTree.世界[HUB_LEDGER_KEY][LANGQU_CORRIDOR_HUB_ID].brokerCutSilver).toBe(75);
    // 清理封锁与私税卡，挂上暗契通行卡
    expect(s1.varTree.世界.据点局势.打箭炉).toBeUndefined();
    expect(s1.varTree.世界.据点局势.大草甸.map((c) => c.id)).toEqual(["sit_broker_truce"]);
    // 世界状态 ws_langqu_brokered 激活 + 大草甸覆写 ovr_dacaodian_corridor_brokered 胜出
    const activeWs = evalWorldStates(registry, s1);
    expect(activeWs.has("ws_langqu_brokered")).toBe(true);
    const ovr = resolveDistrictOverride("大草甸", activeWs, registry);
    expect(ovr?.overrideId).toBe("ovr_dacaodian_corridor_brokered");
    // 戏台亮账以直陈口吻记录，不套「听说」
    const drama = buildDramaEntries(s1, registry);
    expect(drama.some((d) => d.tone === "direct" && d.text.includes("阴阳暗账"))).toBe(true);
  });

  it("幂等与防重复触发：同周期复点 o_player_broker 不重复发钱、不重复加声誉、不重复写事件", () => {
    const s0 = mkState();
    const r1 = applyHubIntervention(s0, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_player_broker" });
    const s1 = applyChanges(s0, r1);
    const moneyAfterFirst = s1.char.money;
    const eventsAfterFirst = s1.varTree.世界.事件录.length;

    // 第二次同路线调用 → 幂等无变更
    const r2 = applyHubIntervention(s1, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_player_broker" });
    expect(r2.ok).toBe(true);
    expect(r2.idempotent).toBe(true);
    expect(r2.changes).toBeNull();
    expect(r2.silverDelta).toBe(0);
    const s2 = applyChanges(s1, r2);
    expect(s2.char.money).toBe(moneyAfterFirst);
    expect(s2.varTree.世界.事件录.length).toBe(eventsAfterFirst);

    // 换另一条路线强行再点 → 拒绝（已定局）
    const r3 = applyHubIntervention(s1, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_langqu_raid" });
    expect(r3.ok).toBe(false);
    expect(r3.reason).toBe("hub_already_resolved");
  });

  it("dormant 阶段拒绝强行介入", () => {
    const calm = mkState({
      varTree: { 世界: { tension: { [tensionKey("鱼定土司府", "黑风寨")]: 15, [tensionKey("鱼定土司府", "玉泉寨")]: 15, [tensionKey("鱼定土司府", "鱼定村")]: 10 } } },
    });
    const res = applyHubIntervention(calm, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_player_broker" });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("hub_dormant");
  });
});

describe("ARC-5 死亡 / 离线 / 不在籍 NPC 过滤与空档边界兼容", () => {
  const registry = buildDefaultRegistry();
  const hubDecl = langquCorridorPack.situationHubs[0];

  it("关键人物身故（生死簿/人物动态）或离线时，依赖该人物的路线被阻断且死人不入事件录", () => {
    // 巴桑列入生死簿
    const deadBasang = mkState({
      varTree: {
        世界: {
          生死: { 巴桑: { status: "dead", turn: 10, place: "黑风寨" } },
          势力声誉: { 鱼定土司府: 15, 黑风寨: 5 },
        },
      },
    });
    const rBroker = applyHubIntervention(deadBasang, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_player_broker" });
    expect(rBroker.ok).toBe(false);
    expect(rBroker.reason).toBe("actor_unavailable");
    expect(rBroker.unavailableActors.map((a) => a.npcId)).toContain("resident_basang");

    const rRaid = applyHubIntervention(deadBasang, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_langqu_raid" });
    expect(rRaid.ok).toBe(false);
    expect(rRaid.reason).toBe("actor_unavailable");

    // 陆福生在人物动态中离线/不在籍
    const offlineLuo = mkState({
      varTree: {
        世界: {
          人物动态: { resident_luofusheng: { status: "offline" } },
          势力声誉: { 鱼定土司府: 15, 黑风寨: 5 },
        },
      },
    });
    const rTusi = applyHubIntervention(offlineLuo, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_tusi_enforce" });
    expect(rTusi.ok).toBe(false);
    expect(rTusi.reason).toBe("actor_unavailable");

    // 可选保人（调停客宗喀）离线时：o_player_broker 仍可行，但抽水减 10 且宗喀不出现在 brokerParties 与事件 npcs
    const offlineZongka = mkState({
      varTree: {
        世界: {
          不在籍: { resident_zongka: true },
          势力声誉: { 鱼定土司府: 5, 黑风寨: 5 },
        },
      },
    });
    const rBrokerAlive = applyHubIntervention(offlineZongka, registry, { hubId: LANGQU_CORRIDOR_HUB_ID, optionId: "o_player_broker" });
    expect(rBrokerAlive.ok).toBe(true);
    expect(rBrokerAlive.silverDelta).toBe(65); // 45 + 2*10（少了宗喀）
    expect(rBrokerAlive.brokerParties.map((p) => p.npcId)).not.toContain("resident_zongka");
    expect(rBrokerAlive.worldEvent.npcs).not.toContain("调停客宗喀");
  });

  it("不在曲措名册的虚构 NPC 编号被识别为 out_of_roster", () => {
    const check = inspectActorAvailability(mkState(), { npcId: "resident_ghost_fake", name: "无名幽灵" });
    expect(check.available).toBe(false);
    expect(check.reason).toBe("out_of_roster");
  });

  it("空档与缺字段安全降级零抛错，且 projectWorld 正常吐出 hubs 投影", () => {
    for (const empty of [null, undefined, {}, { varTree: {} }, { time: 0, varTree: { 世界: {} } }]) {
      expect(() => evaluateCorridorHub(empty, hubDecl)).not.toThrow();
      expect(() => resolveHubActors(empty, hubDecl)).not.toThrow();
      expect(() => evaluateHubOptions(empty, hubDecl)).not.toThrow();
      expect(() => projectHubState(empty, hubDecl, registry)).not.toThrow();
      expect(() => getDistrictSnapshot(empty, "大草甸", registry)).not.toThrow();
      expect(() => getWorldOverview(empty, registry)).not.toThrow();
    }
    const snap = getDistrictSnapshot({}, "大草甸", registry);
    expect(snap.hubs).toHaveLength(1);
    expect(snap.hubs[0].id).toBe(LANGQU_CORRIDOR_HUB_ID);
    const snapOutside = getDistrictSnapshot({}, "锦官城", registry);
    expect(snapOutside.hubs).toHaveLength(0);
  });
});
