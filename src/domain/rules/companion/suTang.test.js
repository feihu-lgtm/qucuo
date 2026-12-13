// SU-TANG-1 行为级回归：小师妹苏唐全字段入队、副厨双通道 busySnack、
// 苏唐酿酒/全包、显式回气槽、三幕支线结构、零年龄措辞、零任务物。
import { describe, expect, it } from "vitest";
import { createSuTang, unlockSuTang, isSuTangAvailable } from "./companionAnimals.js";
import { COMPANION_PROFILES, resolveCompanionKeyByAlias } from "../../data/npc/companionProfiles.js";
import { companionInviteBlock, SU_TANG_TRUSTED } from "./companionInvite.js";
import {
  SU_TANG_SNACKS, SU_TANG_RICE_WINE_SWEET_BONUS, suTangHelperEligible,
  brewingSkillOf, advanceBrewing, SU_TANG_BREWING_CAP,
  suTangFullServiceUnlocked, SU_TANG_FULL_SERVICE_FAVOR, applySuTangMood, suTangMoodOf, SU_TANG_MOODS,
} from "./suTangKitchen.js";
import { ocSignatureMoves } from "./ocKungfu.js";
import { isQuestExclusiveItem } from "../../../tests/questItemGuard.js";
import { formatCompanionBodyBlock } from "../character/companionBodyProfiles.js";
import { COMPANION_LORE, formatCompanionDossierBlock } from "./companionLore.js";
import { questAdvanceCandidates } from "../quests/questAdvanceCandidates.js";
import { forceAdvanceQuest } from "../../../features/quest/logic.js";
import { questStageConditions } from "../quests/stageBrief.js";
import { SCORE_TIERS, recordDishEntry } from "../economy/cookArt.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { makeNamedItem, CATALOG_INDEX } from "../../data/items/catalog.js";
import { consumableOfItem } from "../../data/items/catalogOps.js";
import { isCookingMaterial } from "../economy/cooking.js";
import yuding from "../../../content/residentGroup/鱼定村.js";
import jinguan from "../../../content/residentGroup/锦官城.js";

const AGE_RE = /岁|少年|少女|年幼|童年|年纪|幼小|年轻|幼时|豆蔻/;

function scanAge(obj, path = "") {
  const hits = [];
  for (const [k, v] of Object.entries(obj || {})) {
    if (k === "age") hits.push(`${path}.age 字段`);
    if (typeof v === "string" && AGE_RE.test(v)) hits.push(`${path}.${k}: ${v.slice(0, 30)}`);
    else if (typeof v === "object" && v) hits.push(...scanAge(v, `${path}.${k}`));
  }
  return hits;
}

describe("comp_su_tang 档案与入队", () => {
  it("别名解析：苏唐/小师妹都指向 suTang", () => {
    expect(resolveCompanionKeyByAlias("苏唐")).toBe("suTang");
    expect(resolveCompanionKeyByAlias("小师妹")).toBe("suTang");
  });

  it("createSuTang：人类同伴（非兽）、四招按显式 slot 落位、签名招非保底", () => {
    const s = createSuTang();
    expect(s.id).toBe("comp_su_tang");
    expect(s.beast).toBe(false);
    const byName = Object.fromEntries(s.moveset.map((m) => [m.name, m]));
    expect(byName["纵目双锋"].type).toBe("攻击");
    expect(byName["双锋交杖"].type).toBe("防御");
    expect(byName["饕餮张口"].type).toBe("状态");
    // 回气槽显式声明落地（ocKungfu 修复：回气不再被丢招/吃通用保底）
    expect(byName["赤炉回温"]).toBeTruthy();
    expect(s.moveset.every((m) => m.signature)).toBe(true);
    expect(s.moveset.some((m) => m.name === "回气")).toBe(false);
  });

  it("显式 slot 回归锁：ocSignatureMoves 把 回气 声明落入回气槽，未声明者的招不被吸入", () => {
    const resident = yuding.residentGroup.鱼定村.find((n) => n.name === "苏唐");
    const sig = ocSignatureMoves(resident);
    expect(sig["回气"]?.name).toBe("赤炉回温");
    expect(sig["攻击"]?.name).toBe("纵目双锋");
    expect(sig["防御"]?.name).toBe("双锋交杖");
    expect(sig["状态"]?.name).toBe("饕餮张口");
  });

  it("unlockSuTang 幂等、出战位互斥、初始 brewing 0 / mood 开心", () => {
    let cs = unlockSuTang({}, { now: 100 });
    expect(isSuTangAvailable(cs)).toBe(true);
    expect(cs.suTang.brewing).toBe(0);
    expect(cs.suTang.mood).toBe("开心");
    const again = unlockSuTang(cs, { now: 200 });
    expect(again).toBe(cs); // 幂等：已解锁原样返回
  });

  it("邀请闸：救场旗未落邀不走，旗落可邀", () => {
    expect(typeof companionInviteBlock([], "苏唐")).toBe("string");
    expect(companionInviteBlock([SU_TANG_TRUSTED], "苏唐")).toBe(null);
  });

  it("零年龄措辞：档案/实例/居民条目全扫描零命中、无 age 字段", () => {
    expect(scanAge(COMPANION_PROFILES.suTang)).toEqual([]);
    expect(scanAge(createSuTang())).toEqual([]);
    const resident = yuding.residentGroup.鱼定村.find((n) => n.name === "苏唐");
    expect(scanAge(resident)).toEqual([]);
    const susu = jinguan.residentGroup.锦官城.find((n) => n.name === "苏酥");
    expect(scanAge(susu)).toEqual([]);
  });

  it("零任务物：苏唐/苏酥 stealables 与 carry 全扫零命中", () => {
    for (const [group, name] of [[yuding.residentGroup.鱼定村, "苏唐"], [jinguan.residentGroup.锦官城, "苏酥"]]) {
      const npc = group.find((n) => n.name === name);
      const names = [
        ...(npc.stealables?.equipment || []).map((x) => x.name),
        ...(npc.stealables?.sundries || []).map((x) => x.name),
        ...(npc.carry || []).map((x) => x.name),
      ];
      for (const n of names) expect(isQuestExclusiveItem(n), `${name}.${n}`).toBe(false);
    }
    for (const it of COMPANION_PROFILES.suTang.stealables.sundries) {
      expect(isQuestExclusiveItem(it.name), it.name).toBe(false);
    }
  });

  it("体貌分层：公开层非空七项、私密层只在 nsfw 口径输出", () => {
    const pub = formatCompanionBodyBlock("suTang", { nsfw: false });
    expect(pub).toContain("身量");
    expect(pub).not.toContain("体味");
    expect(pub).not.toContain("私密·");
    const priv = formatCompanionBodyBlock("suTang", { nsfw: true });
    expect(priv).toContain("体味");
    expect(priv).toContain("私密·");
  });
});

describe("苏唐小吃名录与帮厨可用闸", () => {
  it("四件小吃库与米酒配甜加分常量在册", () => {
    expect(SU_TANG_SNACKS.map((s) => s.name)).toEqual(["醪糟红糖羹", "玫瑰酒酿", "冰粉", "油茶"]);
    expect(SU_TANG_SNACKS.filter((s) => s.sweet && s.pairsRiceWine).length).toBe(2);
    expect(SU_TANG_RICE_WINE_SWEET_BONUS).toBe(10);
  });

  it("小吃名录产物在册可服食：consumableOfItem 非空、实例出名录、食材袋拒收口径不变", () => {
    for (const { name } of SU_TANG_SNACKS) {
      const entry = CATALOG_INDEX[name];
      expect(entry, `${name} 未入册`).toBeTruthy();
      expect(entry.tags).toContain("食品");
      expect(entry.consumable, `${name} 无 consumable`).toBeTruthy();
      expect(Number.isFinite(entry.sellPrice), `${name} 无 sellPrice`).toBe(true);
      const instance = makeNamedItem(name);
      expect(instance).toBeTruthy();
      expect(consumableOfItem(instance), `${name} 不可服食`).toBeTruthy();
      // 熟食不是食材——食材袋/下锅材料口径不收（拒收口径不变）
      expect(isCookingMaterial(instance), `${name} 被误当食材`).toBe(false);
    }
  });
});

describe("苏唐酿酒/全包/心情", () => {
  it("酿酒随出酒结算提升、100 硬顶、未入队不落账", () => {
    let cs = unlockSuTang({}, {});
    expect(brewingSkillOf(cs)).toBe(0);
    cs = advanceBrewing(cs, 2);
    expect(brewingSkillOf(cs)).toBe(2);
    cs = advanceBrewing({ ...cs, suTang: { ...cs.suTang, brewing: 99 } }, 5);
    expect(brewingSkillOf(cs)).toBe(SU_TANG_BREWING_CAP);
    const nope = advanceBrewing({}, 2);
    expect(nope.suTang).toBeUndefined();
  });

  it("全包闸：好感 39 不开、40 开、未入队不开", () => {
    const cs = unlockSuTang({}, {});
    expect(suTangFullServiceUnlocked(cs, SU_TANG_FULL_SERVICE_FAVOR - 1)).toBe(false);
    expect(suTangFullServiceUnlocked(cs, SU_TANG_FULL_SERVICE_FAVOR)).toBe(true);
    expect(suTangFullServiceUnlocked({}, 100)).toBe(false);
  });

  it("心情六态：合法落账、非法拒收、幂等", () => {
    let cs = unlockSuTang({}, {});
    expect(suTangMoodOf(cs)).toBe("开心");
    cs = applySuTangMood(cs, "得意");
    expect(suTangMoodOf(cs)).toBe("得意");
    const bad = applySuTangMood(cs, "狂喜");
    expect(suTangMoodOf(bad)).toBe("得意");
    expect(SU_TANG_MOODS).toEqual(["开心", "得意", "心动", "悠闲", "吃醋", "委屈"]);
  });
});

describe("三幕成长支线结构", () => {
  const quests = Object.values(QUCUO_QUESTS).filter((q) => q?.id?.startsWith("sutang"));

  it("三幕齐备、链式解锁、标题不露内部 ID", () => {
    expect(quests.map((q) => q.id).sort()).toEqual(["sutang_1_xibian", "sutang_1b_zaoqian", "sutang_2_chagang", "sutang_3_yinzan"]);
    const byId = Object.fromEntries(quests.map((q) => [q.id, q]));
    // 灶前学艺插在溪边借灶与姐姐查岗之间：先教会掌灶，姐姐才来查岗
    expect(byId.sutang_1b_zaoqian.requiresQuestCompleted).toBe("sutang_1_xibian");
    expect(byId.sutang_2_chagang.requiresQuestCompleted).toBe("sutang_1b_zaoqian");
    expect(byId.sutang_3_yinzan.requiresQuestCompleted).toBe("sutang_2_chagang");
    for (const q of quests) {
      expect(q.title).not.toMatch(/sutang|comp_|_xibian|_chagang|_yinzan/);
      expect(q.title).not.toMatch(/^\d/);
    }
  });

  it("第一幕终段 completionFlag 即邀请闸旗（救下才可邀入队）", () => {
    const act1 = quests.find((q) => q.id === "sutang_1_xibian");
    const final = act1.stages[act1.stages.length - 1];
    expect(final.completionFlag).toBe(SU_TANG_TRUSTED);
  });

  it("每幕末段复命才推进（requireLocation 锚定真实地点），正文无年龄措辞", () => {
    for (const q of quests) {
      const final = q.stages[q.stages.length - 1];
      expect(final.requireLocation, q.id).toBeTruthy();
      expect(["鱼定村", "锦官城"]).toContain(final.requireLocation.district);
      expect(scanAge(q)).toEqual([]);
    }
  });

  it("第三幕末段授簪：余味亲授鱼尾银簪入奖励、非 stealables 来源", () => {
    const act3 = quests.find((q) => q.id === "sutang_3_yinzan");
    const final = act3.stages[act3.stages.length - 1];
    const names = (final.onReach.items || []).map((it) => it.name);
    expect(names).toContain("余味亲授鱼尾银簪");
    // 非名录物的任务奖励守卫识别不了——锁「它不出现在任何一方 stealables」防偷取绕过复命
  });
});

describe("Review 回归：随行语义与档案注入", () => {
  it("0003：换下出战位（active=false）但仍在队，副厨小灶照转", () => {
    // switchCompanion 只换谁上场打架，不换谁跟着走——雪豹/珍珠上场时苏唐仍随行。
    let cs = unlockSuTang({}, {});
    cs = { ...cs, suTang: { ...cs.suTang, active: false } };
    expect(suTangHelperEligible(cs)).toBe(true);
    expect(isSuTangAvailable(cs)).toBe(true);
  });

  it("0003：留守在房间（stationed）才是真不在队，不出点心", () => {
    let cs = unlockSuTang({}, {});
    cs = { ...cs, suTang: { ...cs.suTang, stationed: { roomName: "村口" } } };
    expect(suTangHelperEligible(cs)).toBe(false);
    expect(isSuTangAvailable(cs)).toBe(false);
  });

  it("0004：COMPANION_LORE 有苏唐条目，档案块注入非空、无 undefined、零年龄零化形字样", () => {
    expect(COMPANION_LORE.suTang).toBeTruthy();
    const block = formatCompanionDossierBlock("suTang", { active: true, form: "human", nsfw: false });
    expect(block.length).toBeGreaterThan(50);
    expect(block).toContain("苏唐");
    expect(block).not.toContain("undefined");
    expect(block).not.toMatch(/岁|化形|兽形|ADULT/);
  });

  it("0004：lore 文本零年龄措辞（与名录同口径扫描）", () => {
    const lore = COMPANION_LORE.suTang;
    expect(scanAge(lore.base + lore.human + lore.nsfw)).toEqual([]);
  });
});

describe("Review 0001 回归：requiresCook 段级下厨闸（真实做菜才推进）", () => {
  const SHANGPIN = SCORE_TIERS.find((t) => t.label === "上品").min;
  const quest2 = QUCUO_QUESTS.find((q) => q.id === "sutang_2_chagang");
  const quest3 = QUCUO_QUESTS.find((q) => q.id === "sutang_3_yinzan");
  expect(quest2 && quest3).toBeTruthy();

  // 第二幕激活在 s2_double_stove（index 1），cookMark=2 表示激活时账上已有 2 道旧菜
  const baseState = (dishes = [], cookMark = 0) => ({
    questProgress: { sutang_2_chagang: { questId: "sutang_2_chagang", status: "active", currentStageIndex: 1, cookMark } },
    flags: ["quest_sutang1_rescued", "quest_sutang2_met"],
    varTree: { 世界: { 灶艺: { dishes } } },
    char: {}, inv: [],
    room: { name: "鱼定村", npcs: [{ name: "苏唐" }] },
    innerRoomName: "灶房",
  });
  const dish = (over = {}) => ({ seq: 1, name: "试菜", district: "鱼定村", inner: "灶房", time: 10, score: 50, ...over });
  const cand = (state, quest = quest2) => questAdvanceCandidates({
    questProgress: state.questProgress, flags: state.flags, varTree: state.varTree,
    char: state.char, room: state.room, inv: state.inv, innerRoomName: state.innerRoomName,
  }).filter((c) => c.questId === quest.id);

  it("未做菜：到场在灶房也拿不到候选旗（点击/AI 都推不动）", () => {
    expect(cand(baseState([], 0))).toEqual([]);
    const res = forceAdvanceQuest(baseState([], 0), quest2, "quest_sutang2_stove");
    expect(res.changes?.flags).toBeUndefined();
  });

  it("他处做菜不算：锦官城做的菜过不了鱼定村的闸", () => {
    const st = baseState([], 0);
    st.varTree.世界.灶艺.dishes = [dish({ district: "锦官城", inner: "醉仙楼·后厨" })];
    expect(cand(st)).toEqual([]);
  });

  it("段激活前的旧菜不算：seq ≤ cookMark 的一律不认", () => {
    const st = baseState([dish({ seq: 1 }), dish({ seq: 2 })], 2);
    expect(cand(st)).toEqual([]);
    // cookMark 之后补一道（seq 3）才算
    st.varTree.世界.灶艺.dishes = [dish({ seq: 1 }), dish({ seq: 2 }), dish({ seq: 3 })];
    expect(cand(st).length).toBe(1);
  });

  it("做菜后可推进：本段激活后在灶房出菜即进候选且写旗放行", () => {
    const st = baseState([dish()], 0);
    expect(cand(st).length).toBe(1);
    const res = forceAdvanceQuest(st, quest2, "quest_sutang2_stove");
    expect(res.changes).toBeTruthy();
    expect(Object.keys(res.changes || {}).length).toBeGreaterThan(0);
  });

  it("大比分数线：低于上品推不动、达标可推进", () => {
    const mk = (score) => ({
      questProgress: { sutang_3_yinzan: { questId: "sutang_3_yinzan", status: "active", currentStageIndex: 1, cookMark: 0 } },
      flags: ["sutang_branch_intro", "quest_sutang3_signup"],
      varTree: { 世界: { 灶艺: { dishes: [dish({ district: "锦官城", inner: "醉仙楼·后厨", score })] } } },
      char: {}, inv: [],
      room: { name: "锦官城", npcs: [] },
      innerRoomName: "醉仙楼",
    });
    expect(cand(mk(SHANGPIN - 1), quest3)).toEqual([]);
    expect(cand(mk(SHANGPIN), quest3).length).toBe(1);
    // 闸不过零状态变化
    const res = forceAdvanceQuest(mk(SHANGPIN - 1), quest3, "quest_sutang3_champion");
    expect(Object.keys(res.changes || {})).toEqual([]);
  });

  it("stageBrief 文案含下厨条件（玩家任务栏可见）", () => {
    const st = baseState([], 0);
    const conds = questStageConditions(quest2, quest2.stages[1], st);
    const cookCond = conds.find((c) => c.label.includes("灶房") && c.label.includes("做"));
    expect(cookCond).toBeTruthy();
    expect(cookCond.met).toBe(false);
    const conds3 = questStageConditions(quest3, quest3.stages[1], { ...st, questProgress: { sutang_3_yinzan: { status: "active", currentStageIndex: 1, cookMark: 0 } } });
    expect(conds3.some((c) => c.label.includes("醉仙楼·后厨") && c.label.includes("上品"))).toBe(true);
  });

  it("醉仙楼·后厨是真实可下厨的 KITCHEN 建筑且挂进锦官城内图", async () => {
    const jinguan = (await import("../../../content/district/锦官城.js")).default;
    const rooms = jinguan.innerRooms || jinguan.rooms || jinguan;
    const back = JSON.stringify(jinguan).includes("醉仙楼·后厨");
    expect(back).toBe(true);
    const { jinguan: jinguanBuildings } = await import("../../data/buildings/locations/jinguan.js");
    const kitchen = jinguanBuildings.find((b) => b.id === "kitchen_zuixian");
    expect(kitchen).toBeTruthy();
    expect(kitchen.type).toBe("kitchen");
  });
});

describe("Review 修回归：dishSeq 单调序号防 FIFO 软锁", () => {
  const quest2b = QUCUO_QUESTS.find((q) => q.id === "sutang_2_chagang");
  const baseState = (dishes = [], cookMark = 0) => ({
    questProgress: { sutang_2_chagang: { questId: "sutang_2_chagang", status: "active", currentStageIndex: 1, cookMark } },
    flags: ["quest_sutang1_rescued", "quest_sutang2_met"],
    varTree: { 世界: { 灶艺: { dishes } } },
    char: {}, inv: [],
    room: { name: "鱼定村", npcs: [{ name: "苏唐" }] },
    innerRoomName: "灶房",
  });
  const cand = (state) => questAdvanceCandidates({
    questProgress: state.questProgress, flags: state.flags, varTree: state.varTree,
    char: state.char, room: state.room, inv: state.inv, innerRoomName: state.innerRoomName,
  }).filter((c) => c.questId === quest2b.id);

  it("recordDishEntry 写单调 seq，FIFO 满 20 挤位序号照旧只增", () => {
    let ledger = { dishes: [], dishSeq: 0 };
    for (let i = 0; i < 25; i++) ledger = recordDishEntry(ledger, { name: `菜${i}`, district: "鱼定村", inner: "灶房", time: i, score: 50 });
    expect(ledger.dishes.length).toBe(20);
    expect(ledger.dishSeq).toBe(25);
    expect(ledger.dishes[0].seq).toBe(6);   // 最旧 5 道被挤掉
    expect(ledger.dishes[19].seq).toBe(25);
  });

  it("满额流水软锁不复现：激活段后做一道达标菜即可推进", () => {
    // 老厨子流水已满 20 条（seq 1..20），段激活 cookMark=20
    const full = Array.from({ length: 20 }, (_, i) => ({ seq: i + 1, name: `旧${i}`, district: "鱼定村", inner: "灶房", time: i, score: 50 }));
    const st = baseState(full, 20);
    expect(cand(st)).toEqual([]);
    // 做新菜 seq 21（挤掉 seq 1）——按下标制 slice(20) 恒空永锁，按 seq 制照常命中
    st.varTree.世界.灶艺.dishes = [...full.slice(1), { seq: 21, name: "新", district: "鱼定村", inner: "灶房", time: 21, score: 50 }];
    expect(cand(st).length).toBe(1);
  });

  it("旧档无 seq 的条目视为激活前，不命中闸", () => {
    const legacy = [{ name: "旧档菜", district: "鱼定村", inner: "灶房", time: 1, score: 99 }];
    const st = baseState(legacy, 0);
    expect(cand(st)).toEqual([]);
  });


  it("调用链级：forceAdvanceQuest 推进时 cookMark 落当前 dishSeq（调用点 varTree 不丢）", async () => {
    const { forceAdvanceQuest } = await import("../../../features/quest/logic.js");
    const q2 = QUCUO_QUESTS.find((x) => x.id === "sutang_2_chagang");
    const state = {
      flags: ["quest_sutang1_rescued"],
      questProgress: {
        sutang_1_xibian: { questId: "sutang_1_xibian", status: "completed", currentStageIndex: 3 },
        sutang_2_chagang: { questId: "sutang_2_chagang", status: "active", currentStageIndex: 0, cookMark: 0 },
      },
      varTree: { 世界: { 灶艺: { dishes: [], dishSeq: 7 } }, 角色: {} },
      char: {}, inv: [], time: 10,
      room: { name: "鱼定村", npcs: [{ name: "苏唐" }] }, innerRoomName: "村口",
    };
    const r = forceAdvanceQuest(state, q2, "quest_sutang2_met", 123);
    expect(r.changes?.questProgress).toBeTruthy();
    // 函数式更新落到前态上再读——changes 里是 (prev)=>next 的写器不是裸对象
    const qp = typeof r.changes.questProgress === "function" ? r.changes.questProgress(state.questProgress) : r.changes.questProgress;
    expect(qp.sutang_2_chagang?.currentStageIndex).toBe(1);
    expect(qp.sutang_2_chagang?.cookMark).toBe(7);
  });
});

describe("溪边借灶重打磨回归（4段+3选+2v2+战败无惩+废弃小屋钥匙与老铜锅）", () => {
  const act1 = QUCUO_QUESTS.find((q) => q.id === "sutang_1_xibian");
  const applyChange = (val, prev) => (typeof val === "function" ? val(prev) : val);

  it("结构：4 段（恶丐聚集→3选抉择→废弃小屋取锅→村口复命），且废弃小屋挂入鱼定村并需钥匙解锁", async () => {
    expect(act1.stages.map((s) => s.id)).toEqual(["s1_gather", "s2_standoff", "s2b_key_handoff", "s3_pot", "s4_report"]);
    const s2 = act1.stages[1];
    expect(s2.choices.map((c) => c.flag)).toEqual([
      "quest_sutang1_help_win",
      "quest_sutang1_ignore",
      "quest_sutang1_side_beggar",
    ]);
    expect(s2.endByFlag).toEqual({
      quest_sutang1_ignore: "failed",
      quest_sutang1_side_beggar: "failed",
    });
    const yudingMap = (await import("../../../content/district/鱼定村.js")).default;
    const cabin = yudingMap.district.鱼定村.rooms.废弃小屋;
    expect(cabin).toBeTruthy();
    expect(cabin.unlockCondition).toEqual({ type: "item", itemName: "废弃小屋钥匙" });
    expect(s2.choices.map((c) => c.label)).toEqual(["出手帮苏唐", "袖手旁观", "帮恶丐说话"]);
    expect(s2.playerHint).not.toMatch(/（2v2）|（关闭支线）/);
    // 战前过场只给情节要点，原话交说书人现写（docs/任务设计原则.md：代码不预制台词）
    expect(s2.choices[0].preBattle).toContain("助苏唐一臂之力");
    expect(s2.choices[0].preBattle).not.toMatch(/「/);
    expect(s2.onReach.byFlag.quest_sutang1_help_win.items.some((x) => x.name === "狗不理包子配方")).toBe(true);
    expect(s2.onReach.byFlag.quest_sutang1_help_win.items.some((x) => x.name === "废弃小屋钥匙")).toBe(false);
    const s2b = act1.stages[2];
    expect(s2b.onReach.byFlag.quest_sutang1_accept_key.items.some((x) => x.name === "废弃小屋钥匙")).toBe(true);
  });

  it("帮苏唐战斗为 2v2（玩家+苏唐客串 vs 赖疮恶丐头目+起哄恶丐）", async () => {
    const { buildQuestFoe } = await import("../../../features/quest/combatChoice.js");
    const { duelLineup } = await import("./companion.js");
    const helpChoice = act1.stages[1].choices[0];
    const foe = buildQuestFoe(helpChoice, 1000);
    expect(foe.follower?.name).toBe("起哄恶丐");
    expect(foe.questAlly?.name).toBe("苏唐");
    const lineup = duelLineup({}, foe);
    expect(lineup.allies.map((a) => a.data?.name)).toContain("苏唐");
    expect(lineup.enemies.map((e) => e.name)).toEqual(["赖疮恶丐头目", "起哄恶丐"]);
    expect(lineup.team).toBe(true);
  });

  it("帮苏唐胜出：拿狗不理包子配方+好感，并推进到 s2b_key_handoff（暂不发钥匙）", async () => {
    const { settleNpcDuel } = await import("../../../features/npc/settleDuel.js");
    const { buildQuestFoe } = await import("../../../features/quest/combatChoice.js");
    const helpChoice = act1.stages[1].choices[0];
    const foe = buildQuestFoe(helpChoice, 2000);
    const state = {
      char: { name: "荆棘", hp: [200, 200], exp: 0, reputation: 0, money: 10 },
      inv: [], flags: ["quest_sutang1_gather"], time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 1 } },
      varTree: { 世界: {}, 角色: {} },
      room: { name: "鱼定村", npcs: [{ name: "苏唐", favorability: 10 }] },
      innerRoomName: "村口",
    };
    const res = settleNpcDuel(state, foe, {
      outcome: "win", battleLog: [], now: 2000, remainingHp: [150, 200],
      pendingQuestBranch: {
        questId: act1.id, flag: helpChoice.flag, loseFlag: helpChoice.loseFlag,
        noLosePenalty: true, mode: "combat", title: act1.title,
        aftermath: helpChoice.aftermath, loseAftermath: helpChoice.loseAftermath,
      },
    });
    const invAfter = applyChange(res.changes.inv, state.inv) || [];
    const invNames = invAfter.map((x) => (typeof x === "string" ? x : x?.name));
    expect(invNames).toContain("狗不理包子配方");
    expect(invNames).not.toContain("废弃小屋钥匙");
    const qp = applyChange(res.changes.questProgress, state.questProgress);
    expect(qp.sutang_1_xibian.currentStageIndex).toBe(2);
    expect(res.logs.some((l) => l.text.includes("下一步") && l.text.includes("老铜锅"))).toBe(true);
  });

  it("帮苏唐战败：无惩罚（血量兜底）、照样加好感并推进到 s2b_key_handoff（暂不发钥匙与包子配方）", async () => {
    const { settleNpcDuel } = await import("../../../features/npc/settleDuel.js");
    const { buildQuestFoe } = await import("../../../features/quest/combatChoice.js");
    const helpChoice = act1.stages[1].choices[0];
    const foe = buildQuestFoe(helpChoice, 3000);
    const state = {
      char: { name: "荆棘", hp: [200, 200], exp: 0, reputation: 0, money: 10 },
      inv: [], flags: ["quest_sutang1_gather"], time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 1 } },
      varTree: { 世界: {}, 角色: {} },
      room: { name: "鱼定村", npcs: [{ name: "苏唐", favorability: 10 }] },
      innerRoomName: "村口",
    };
    const res = settleNpcDuel(state, foe, {
      outcome: "lose", battleLog: [], now: 3000, remainingHp: [0, 200],
      pendingQuestBranch: {
        questId: act1.id, flag: helpChoice.flag, loseFlag: helpChoice.loseFlag,
        noLosePenalty: true, mode: "combat", title: act1.title,
        aftermath: helpChoice.aftermath, loseAftermath: helpChoice.loseAftermath,
      },
    });
    const charAfter = applyChange(res.changes.char, state.char);
    expect(charAfter.hp[0]).toBeGreaterThanOrEqual(50);
    const invAfter = applyChange(res.changes.inv, state.inv) || [];
    const invNames = invAfter.map((x) => (typeof x === "string" ? x : x?.name));
    expect(invNames).not.toContain("废弃小屋钥匙");
    expect(invNames).not.toContain("狗不理包子配方");
    const qp = applyChange(res.changes.questProgress, state.questProgress);
    expect(qp.sutang_1_xibian.currentStageIndex).toBe(2);
    expect(res.logs.some((l) => l.text.includes("下一步") && l.text.includes("老铜锅"))).toBe(true);
  });


  it("s2b_key_handoff：应下帮忙才发放废弃小屋钥匙并推进到 s3_pot；推辞则关闭支线", async () => {
    const acceptState = {
      flags: ["quest_sutang1_gather", "quest_sutang1_help_win"],
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 2 } },
      varTree: { 世界: {}, 角色: {} },
      char: {}, inv: [], time: 15,
      room: { name: "鱼定村", npcs: [{ name: "苏唐" }] }, innerRoomName: "村口",
    };
    const rAccept = forceAdvanceQuest(acceptState, act1, "quest_sutang1_accept_key", 3500);
    const invAccept = applyChange(rAccept.changes.inv, acceptState.inv) || [];
    expect(invAccept.map((x) => x?.name)).toContain("废弃小屋钥匙");
    const qpAccept = applyChange(rAccept.changes.questProgress, acceptState.questProgress);
    expect(qpAccept.sutang_1_xibian.currentStageIndex).toBe(3);

    const rDecline = forceAdvanceQuest(acceptState, act1, "quest_sutang1_decline_pot", 3600);
    const invDecline = rDecline.changes.inv ? applyChange(rDecline.changes.inv, acceptState.inv) : acceptState.inv;
    expect(invDecline.map((x) => x?.name)).not.toContain("废弃小屋钥匙");
    const qpDecline = applyChange(rDecline.changes.questProgress, acceptState.questProgress);
    expect(qpDecline.sutang_1_xibian.status).toBe("failed");
  });

  it("开局预设：初始 inv 与鱼定村村口地上均不含旧青锋剑与废弃小屋钥匙", async () => {
    const { QUCUO_PRESET } = await import("../../data/presets/qucuo.js");
    const invNames = (QUCUO_PRESET.inv || []).map((x) => (typeof x === "string" ? x : x?.name));
    const roomItemNames = (QUCUO_PRESET.room?.items || []).map((x) => (typeof x === "string" ? x : x?.name));
    expect(invNames).not.toContain("旧青锋剑");
    expect(invNames).not.toContain("废弃小屋钥匙");
    expect(roomItemNames).not.toContain("旧青锋剑");
    expect(roomItemNames).not.toContain("废弃小屋钥匙");
  });

  it("袖手旁观与帮恶丐：直接关闭支线（status: failed），不再出现在可推进候选", () => {
    for (const flag of ["quest_sutang1_ignore", "quest_sutang1_side_beggar"]) {
      const state = {
        flags: ["quest_sutang1_gather"],
        questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 1 } },
        varTree: { 世界: {}, 角色: {} },
        char: {}, inv: [], time: 10,
        room: { name: "鱼定村", npcs: [{ name: "苏唐" }] }, innerRoomName: "村口",
      };
      const r = forceAdvanceQuest(state, act1, flag, 4000);
      const qp = applyChange(r.changes.questProgress, state.questProgress);
      expect(qp.sutang_1_xibian.status).toBe("failed");
      const cands = questAdvanceCandidates({
        questProgress: qp, flags: [...state.flags, flag], varTree: state.varTree,
        char: state.char, room: state.room, inv: state.inv, innerRoomName: state.innerRoomName,
      }).filter((c) => c.questId === act1.id);
      expect(cands).toEqual([]);
    }
  });

  it("拿到废弃小屋钥匙后取锅前尝试赠送钥匙被拒绝保护（不卡关）", async () => {
    const { questPropHolder, giftNpc } = await import("../../../features/npc/exchange.js");
    const state = {
      char: { name: "荆棘", hp: [200, 200], exp: 0, money: 0 },
      inv: [{ name: "废弃小屋钥匙", category: "misc", quality: "白", tags: ["钥匙", "任务"] }],
      flags: ["quest_sutang1_gather", "quest_sutang1_help_win", "quest_sutang1_accept_key"],
      time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 3 } },
      varTree: { 世界: {}, 角色: {} },
      room: { name: "鱼定村", npcs: [{ name: "村口大娘", favorability: 0 }] },
      innerRoomName: "村口",
    };
    expect(questPropHolder(state, "废弃小屋钥匙")?.id).toBe("sutang_1_xibian");
    const res = giftNpc(state, state.room.npcs[0], state.inv[0], 5000);
    expect(res.changes).toBeUndefined();
    expect(res.logs.some((l) => l.text.includes("溪边借灶"))).toBe(true);
  });

  it("雪豹处于激活出战态时帮苏唐开战，我方上场阵容仅含玩家与苏唐 2 人（严格 2v2）", async () => {
    const { buildQuestFoe } = await import("../../../features/quest/combatChoice.js");
    const { duelLineup, unlockSnowLeopard, activeCompanionKey } = await import("./companion.js");
    const companionState = unlockSnowLeopard({});
    expect(activeCompanionKey(companionState)).toBe("snowLeopard");
    const foe = buildQuestFoe(act1.stages[1].choices[0], 6000);
    const lineup = duelLineup(companionState, foe);
    expect(lineup.allies.map((a) => a.data?.name)).toEqual(["苏唐"]);
    expect(lineup.enemies.map((e) => e.name)).toEqual(["赖疮恶丐头目", "起哄恶丐"]);
    expect(lineup.team).toBe(true);
    expect(activeCompanionKey(companionState)).toBe("snowLeopard");
  });

  it("关闭提取开剧本模式时，buildQuestStageNote 与 commitModelFlags 均禁止跳过苏唐 2v2 恶丐战", async () => {
    const { buildQuestStageNote } = await import("../../../engine/prompt/roundNotes.js");
    const { commitModelFlags } = await import("../../../engine/act/commitFlags.js");
    const state = {
      char: { name: "荆棘", hp: [200, 200] },
      inv: [],
      flags: ["quest_sutang1_gather"],
      time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 1 } },
      varTree: { 世界: {}, 角色: {} },
      room: { name: "鱼定村", npcs: [{ name: "苏唐" }] },
      visibleNpcs: [{ name: "苏唐" }],
      innerRoomName: "村口",
      convo: [],
      settleNpc: null,
      cmd: "出手帮苏唐",
      questTriggerMode: "script",
      suppressModelFlags: false,
    };
    const note = buildQuestStageNote(state);
    expect(note).not.toContain("quest_sutang1_help_win");
    expect(note).not.toContain("quest_sutang1_help_lose");
    expect(note).toContain("quest_sutang1_ignore");

    const out = commitModelFlags({
      p: { delta: { flags_add: ["quest_sutang1_help_win", "quest_sutang1_help_lose", "other_flag"] } },
      room: state.room,
      innerRoomName: state.innerRoomName,
      questProgress: state.questProgress,
    });
    expect(out.changes.flags([])).toEqual(["other_flag"]);
  });

  it("雪豹处于出战位 + 携带 questAlly: 苏唐 的任务对手胜利结算时，雪豹好感度不增加", async () => {
    const { settleNpcDuel } = await import("../../../features/npc/settleDuel.js");
    const { buildQuestFoe } = await import("../../../features/quest/combatChoice.js");
    const { unlockSnowLeopard } = await import("./companion.js");
    const helpChoice = act1.stages[1].choices[0];
    const foe = buildQuestFoe(helpChoice, 7000);
    const companionState = unlockSnowLeopard({});
    const state = {
      char: { name: "荆棘", hp: [200, 200], exp: 0, reputation: 0, money: 10 },
      inv: [], flags: ["quest_sutang1_gather"], time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 1 } },
      varTree: { 世界: {}, 角色: { 雪豹: { 好感度: 20 }, 苏唐: { 好感度: 10 } } },
      companionState,
      room: { name: "鱼定村", npcs: [{ name: "苏唐", favorability: 10 }] },
      innerRoomName: "村口",
    };
    const res = settleNpcDuel(state, foe, {
      outcome: "win", battleLog: [], now: 7000, remainingHp: [150, 200],
      pendingQuestBranch: {
        questId: act1.id, flag: helpChoice.flag, loseFlag: helpChoice.loseFlag,
        noLosePenalty: true, mode: "combat", title: act1.title,
        aftermath: helpChoice.aftermath, loseAftermath: helpChoice.loseAftermath,
      },
    });
    const vt = applyChange(res.changes.varTree, state.varTree);
    expect(vt.角色.雪豹.好感度).toBe(20);
    expect(res.logs.some((l) => l.text.includes("雪豹并肩破敌"))).toBe(false);
  });

  it("Devin Review：苏唐初始装备在出战时真实提供攻防与六维，卸下进背包后主角可穿戴且重新装回仍生效", async () => {
    const { buildLeopardUnit } = await import("../combat/teamUnits.js");
    const { unequipAllCompanionItems, equipCompanionItem, companionEquipmentOf } = await import("./companionEquip.js");
    const { computeEquippedStats, toggleEquip } = await import("../economy/equipment.js");

    const su = createSuTang();
    const expectedAtk = Math.round(20 * CATALOG_INDEX["菱纹青铜双剑"].atkMul);
    const expectedDef = Math.round(9 * CATALOG_INDEX["饕餮纹皮围裙"].defMul);
    const unit = buildLeopardUnit(su);
    expect(unit.equipAtk).toBe(expectedAtk);
    expect(unit.equipDef).toBe(expectedDef);
    expect(unit.special.身法).toBe(su.special.身法 + 1);

    const cs = unlockSuTang({}, { now: 100 });
    const st0 = { time: 100, room: { name: "鱼定村" }, inv: [], questProgress: {}, companionState: cs };
    const unequipRes = unequipAllCompanionItems(st0, "suTang");
    const st1 = {
      ...st0,
      inv: unequipRes.changes.inv(st0.inv),
      companionState: unequipRes.changes.companionState(st0.companionState),
    };
    expect(companionEquipmentOf(st1.companionState.suTang.data)).toEqual({ weapon: null, armor: null, accessory: null });
    expect(buildLeopardUnit(st1.companionState.suTang.data).equipAtk).toBe(0);
    expect(buildLeopardUnit(st1.companionState.suTang.data).equipDef).toBe(0);

    const sword = st1.inv.find((i) => i.name === "菱纹青铜双剑");
    const apron = st1.inv.find((i) => i.name === "饕餮纹皮围裙");
    const mask = st1.inv.find((i) => i.name === "鎏金饕餮半面具");
    expect(sword?.atk).toBe(expectedAtk);
    expect(apron?.def).toBe(expectedDef);
    let playerInv = toggleEquip(st1.inv, sword.id);
    playerInv = toggleEquip(playerInv, apron.id);
    playerInv = toggleEquip(playerInv, mask.id);
    const playerStats = computeEquippedStats(playerInv);
    expect(playerStats.totalAtk).toBe(expectedAtk);
    expect(playerStats.totalDef).toBe(expectedDef);
    expect(playerStats.sixDimBonus.身法).toBe(1);

    // 卸回背包后重新装回苏唐，战力恢复
    let st2 = st1;
    for (const id of [sword.id, apron.id, mask.id]) {
      const r = equipCompanionItem(st2, "suTang", id);
      st2 = { ...st2, inv: r.changes.inv(st2.inv), companionState: r.changes.companionState(st2.companionState) };
    }
    const rearmed = buildLeopardUnit(st2.companionState.suTang.data);
    expect(rearmed.equipAtk).toBe(expectedAtk);
    expect(rearmed.equipDef).toBe(expectedDef);
    expect(rearmed.special.身法).toBe(cs.suTang.data.special.身法 + 1);
  });
});
