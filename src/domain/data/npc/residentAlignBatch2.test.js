// 全角色字段对齐冒险者规范 · 第二批（六大势力据点）行为级守卫
// 覆盖：雪山派/鱼定土司/玉泉寨/黑风寨/喇嘛庙/蜀南唐堡 40 名常驻 NPC。
// 锁三类事：①字段契约齐备且逐人撰写不套模板；②物品全命中 CATALOG、homeDistrict 为有效据点；
// ③机制零漂移——补齐字段不得改变 nemesisFactionOf/sellCoefOf/inferQuirks/亲密门槛/既有签名招组。
import { describe, it, expect } from "vitest";
import { CATALOG_INDEX } from "../items/catalog.js";
import { nemesisFactionOf } from "../../rules/nemesis/nemesisEngine.js";
import { sellCoefOf } from "../../rules/npc/npcTradeFlow.js";
import { inferQuirks } from "../../rules/livingWorld/npcGoals.js";
import { intimacyGate } from "../../rules/npc/intimacyGateLeaf.js";
import { deriveSignatureMoveset } from "../../rules/npc/npcMovesets.js";
import { NPC_SIGNATURE_MOVES } from "./npcSignatureMoves.js";
import { decideNpcMove } from "../../rules/combat/aiDecision.js";
import { buildRoomNpcWithCombat } from "../../rules/npc/rules.js";
import { resolveTurn } from "../../rules/combat/resolveTurn.js";
import { collectShopItemNames, isQuestExclusiveItem } from "../../../tests/questItemGuard.js";
import xueshan from "../../../content/residentGroup/雪山派.js";
import tusi from "../../../content/residentGroup/鱼定土司.js";
import yuquan from "../../../content/residentGroup/玉泉寨.js";
import heifeng from "../../../content/residentGroup/黑风寨.js";
import lama from "../../../content/residentGroup/喇嘛庙.js";
import tangbao from "../../../content/residentGroup/蜀南唐堡.js";

const GROUPS = { 雪山派: xueshan, 鱼定土司: tusi, 玉泉寨: yuquan, 黑风寨: heifeng, 喇嘛庙: lama, 蜀南唐堡: tangbao };
const ALL = [];
for (const [dist, mod] of Object.entries(GROUPS)) {
  for (const npc of mod.residentGroup[dist]) ALL.push({ dist, npc });
}

// 补齐前机制基线（2026-12-04 快照）：本批补字段后逐项不得漂移
const BASELINE = {"resident_badeng_jiangguan": {"nemesis":"鱼定土司府","sellCoef":1,"quirks":[],"th":60}, "resident_luchen": {"nemesis":null,"sellCoef":1,"quirks":["惜器爱美"],"th":60}, "resident_tongjiang_ciren": {"nemesis":null,"sellCoef":1,"quirks":[],"th":60}, "resident_heifeng_gama": {"nemesis":null,"sellCoef":1,"quirks":["饕客","惜器爱美"],"th":60}, "resident_amu_tiejiang": {"nemesis":null,"sellCoef":1,"quirks":["惜器爱美"],"th":60}, "resident_tangjiuji": {"nemesis":null,"sellCoef":1,"quirks":[],"th":60}, "resident_huyanxue": {"nemesis": "雪山派", "sellCoef": 1, "quirks": [], "th": 65}, "resident_xuannu": {"nemesis": "雪山派", "sellCoef": 1, "quirks": [], "th": 65}, "resident_luhanzhi": {"nemesis": "雪山派", "sellCoef": 1, "quirks": ["惜器爱美"], "th": 60}, "resident_shenjibai": {"nemesis": "雪山派", "sellCoef": 1, "quirks": [], "th": 60}, "resident_qizhaoye": {"nemesis": null, "sellCoef": 1, "quirks": ["惜器爱美"], "th": 60}, "resident_muhuaiqing": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_guanwantang": {"nemesis": null, "sellCoef": 1, "quirks": ["惜器爱美"], "th": 65}, "resident_shiduner": {"nemesis": null, "sellCoef": 1, "quirks": ["饕客"], "th": 60}, "resident_heyuxie": {"nemesis": "雪山派", "sellCoef": 1, "quirks": [], "th": 60}, "resident_meiduo": {"nemesis": "鱼定土司府", "sellCoef": 1, "quirks": [], "th": 60}, "resident_sangjieduojie": {"nemesis": "鱼定土司府", "sellCoef": 1, "quirks": [], "th": 60}, "resident_luofusheng": {"nemesis": "鱼定土司府", "sellCoef": 1, "quirks": [], "th": 60}, "resident_gesangdunzhu": {"nemesis": "鱼定土司府", "sellCoef": 1, "quirks": [], "th": 60}, "resident_luosangpingcuo": {"nemesis": "鱼定土司府", "sellCoef": 1, "quirks": [], "th": 60}, "resident_baimaciren": {"nemesis": "鱼定土司府", "sellCoef": 1, "quirks": [], "th": 60}, "resident_danzeng": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_liruoyou": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_zhaxi": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_aso": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_badeng": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_suolang": {"nemesis": null, "sellCoef": 1, "quirks": ["惜器爱美"], "th": 60}, "resident_zhuoma": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_basang": {"nemesis": "黑风寨", "sellCoef": 1, "quirks": [], "th": 60}, "resident_zhuoyang": {"nemesis": "黑风寨", "sellCoef": 1, "quirks": [], "th": 60}, "resident_pengcuo": {"nemesis": "黑风寨", "sellCoef": 1, "quirks": ["惜器爱美"], "th": 60}, "resident_ayishen": {"nemesis": "黑风寨", "sellCoef": 1, "quirks": ["茶馆百晓生"], "th": 60}, "resident_gaze": {"nemesis": "黑风寨", "sellCoef": 1, "quirks": [], "th": 60}, "resident_gongbu": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_wangdui": {"nemesis": null, "sellCoef": 1, "quirks": ["茶馆百晓生"], "th": 60}, "resident_penglaosi": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_lama_abbot": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_yaotang_shifu": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_luosang": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_danba": {"nemesis": null, "sellCoef": 1, "quirks": ["饕客"], "th": 60}, "resident_ciren": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_tanglaotai": {"nemesis": "唐门", "sellCoef": 1, "quirks": [], "th": 60}, "resident_tangboyuan": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60}, "resident_tangtingzhu": {"nemesis": "唐门", "sellCoef": 1, "quirks": [], "th": 60}, "resident_tangzhongheng": {"nemesis": "唐门", "sellCoef": 1, "quirks": [], "th": 60}, "resident_chenmo": {"nemesis": null, "sellCoef": 1, "quirks": ["饕客"], "th": 60}, "resident_lu_dawan": {"nemesis": "黑风寨", "sellCoef": 1, "quirks": [], "th": 60}, "resident_jiang_bandu": {"nemesis": null, "sellCoef": 1, "quirks": ["暗藏戏痴"], "th": 60}, "resident_leng_shuanghua": {"nemesis": "雪山派", "sellCoef": 1, "quirks": ["饕客"], "th": 60}, "resident_tang_wuwei": {"nemesis": "唐门", "sellCoef": 1, "quirks": [], "th": 60}, "resident_rv_zhe1": {"nemesis": null, "sellCoef": 1, "quirks": ["饕客", "惜器爱美"], "th": 60}, "resident_rv_min1": {"nemesis": null, "sellCoef": 1, "quirks": [], "th": 60},};
// 本批中原有内置签名招组的 14 人——加 kungfu 后招组输出不许变
const IN_TABLE = ["呼延雪", "玄女", "何雨谢", "梅朵", "桑杰朵杰", "管家·陆福生", "格桑顿珠", "丹增", "扎西", "巴桑", "嘎则", "喇嘛庙住持", "达摩药堂师父", "唐老太"];

const REQUIRED = ["gender", "title", "archetype", "archetypeLabel", "faction", "homeDistrict",
  "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle"];

describe("第二批字段契约：40 人标准冒险者字段齐备", () => {
  it("覆盖六据点共 40 人", () => {
    expect(ALL.length).toBe(52); // 40+KITCHEN-3 厨侠 4 人+PR-C 游方名厨 2 人（杭小荷/郑海蛎）+SMITHY-2 铁匠 6 人
  });
  for (const { dist, npc } of ALL) {
    it(`${dist}/${npc.name}：必填字段齐备且结构合法`, () => {
      for (const k of REQUIRED) {
        expect(npc[k], `${npc.name} 缺 ${k}`).toBeTruthy();
      }
      expect(npc.homeResident).toBe(true);
      expect(npc.homeDistrict).toBe(dist);
      expect(["男", "女", "雄", "雌"]).toContain(npc.gender);
      expect(npc.fullBio).toBeTruthy();
      expect(npc.intimacy?.threshold).toBeTypeOf("number");
      expect(npc.fullBio).not.toMatch(/待后续补录|待补录/);
      expect(npc.kungfu?.school).toBeTruthy();
      expect(npc.kungfu.moves.length).toBeGreaterThanOrEqual(2);
      for (const mv of npc.kungfu.moves) {
        expect(mv.name).toBeTruthy();
        expect(mv.effect).toBeTruthy();
      }
      expect(npc.stealables.equipment.length).toBeGreaterThanOrEqual(1);
      expect(npc.stealables.sundries.length).toBeGreaterThanOrEqual(1);
    });
    it(`${dist}/${npc.name}：stealables 物品全命中 CATALOG_INDEX`, () => {
      for (const it of [...npc.stealables.equipment, ...npc.stealables.sundries]) {
        expect(CATALOG_INDEX[it.name], `${npc.name} 的「${it.name}」未命中目录`).toBeTruthy();
      }
    });
    it(`${dist}/${npc.name}：既有锚点键未破坏（id/name/brief/personality/levelCap/carry）`, () => {
      expect(npc.id).toMatch(/^resident_/);
      expect(npc.brief).toBeTruthy();
      expect(npc.personality).toBeTruthy();
      expect(npc.levelCap).toBeTypeOf("number");
      expect(Array.isArray(npc.carry)).toBe(true);
      expect(npc.carry.length).toBeGreaterThan(0);
    });
  }

  it("逐人撰写不套模板：lifeHistory/likes/hobby/tradeStyle 全表两两不同", () => {
    for (const field of ["lifeHistory", "likes", "hobby", "tradeStyle"]) {
      const seen = new Map();
      for (const { npc } of ALL) {
        const v = npc[field];
        expect(seen.has(v), `${field} 撞车：${npc.name} 与 ${seen.get(v)}`).toBe(false);
        seen.set(v, npc.name);
      }
    }
  });

  it("无年龄字样：新增字段不得出现年龄表述", () => {
    for (const { npc } of ALL) {
      const text = [npc.lifeHistory, npc.fullBio, npc.likes, npc.hobby, npc.tradeStyle, npc.title].join("");
      expect(text).not.toMatch(/年纪|岁(?!月)|年少|年幼|幼年|幼时|年轻|年迈|老迈|少年|童年|中年|晚年|年长|年过|年龄/);
    }
  });
});

describe("机制零漂移：补字段不改既有裁决", () => {
  for (const { dist, npc } of ALL) {
    it(`${dist}/${npc.name}：nemesis/sellCoef/quirks/门槛与基线一致`, () => {
      const b = BASELINE[npc.id];
      expect(b, `${npc.id} 缺基线`).toBeTruthy();
      expect(nemesisFactionOf(npc) ?? null).toBe(b.nemesis);
      expect(sellCoefOf(npc, 0)).toBe(b.sellCoef);
      expect(inferQuirks(npc) ?? []).toEqual(b.quirks);
      expect(intimacyGate(npc, 0).threshold).toBe(b.th);
    });
  }

  for (const name of IN_TABLE) {
    it(`${name}：内置表角色加 kungfu 后签名招组输出不变`, () => {
      const found = ALL.find((x) => x.npc.name === name);
      expect(found, `${name} 不在本批`).toBeTruthy();
      const bare = JSON.parse(JSON.stringify(found.npc));
      delete bare.kungfu;
      expect(JSON.stringify(deriveSignatureMoveset(found.npc))).toBe(JSON.stringify(deriveSignatureMoveset(bare)));
    });
  }

  it("原无签名招的角色：新招组结构合法且招名取自所撰 kungfu", () => {
    for (const { npc } of ALL) {
      if (NPC_SIGNATURE_MOVES[npc.name]) continue;
      const ms = deriveSignatureMoveset(npc);
      expect(ms, `${npc.name} 招组派生落空`).toBeTruthy();
      const arr = Array.isArray(ms) ? ms : ms.moves;
      expect(arr.length).toBeGreaterThanOrEqual(4);
      const written = npc.kungfu.moves.map((m) => m.name);
      const derived = arr.map((m) => m.name);
      expect(written.some((n) => derived.includes(n)), `${npc.name} 派生招组无一招取自所撰 kungfu`).toBe(true);
      for (const m of arr) {
        expect(m.name).toBeTruthy();
        expect(m.id).toBeTruthy();
      }
    }
  });

  it("签名招分槽语义正确：防御/闪避招落防御槽（Review BUG——effect 键曾不被读取）", async () => {
    const { ocSignatureMoves } = await import("../../rules/companion/ocKungfu.js");
    const cases = [
      ["玉泉寨", "卓玛", "闪身避让"],
      ["雪山派", "穆怀青", "巡山索敌步"],
      ["玉泉寨", "小牧童阿索", "满地乱滚"],
      ["黑风寨", "旺堆", "滑身脱战"],
    ];
    for (const [dist, name, move] of cases) {
      const npc = ALL.find((x) => x.dist === dist && x.npc.name === name).npc;
      const sig = ocSignatureMoves(npc);
      expect(sig["防御"]?.name, `${name} 的「${move}」应落防御槽`).toBe(move);
    }
  });

  it("实战行为：随机抽 6 人跑一轮战斗结算，无异常/undefined/NaN", () => {
    const picks = ["呼延雪", "格桑顿珠", "卓玛", "彭老四", "丹巴", "陈默"];
    for (const name of picks) {
      const found = ALL.find((x) => x.npc.name === name);
      // 经房间 NPC 构建链（BUG 回归：kungfu 须在 NPC_FIELDS 抄录清单，否则战斗永远拿不到签名招）
      const npc = buildRoomNpcWithCombat(found.npc, {});
      expect(npc.kungfu, `${name} 房间 NPC 丢了 kungfu`).toBeTruthy();
      const ms = deriveSignatureMoveset(npc);
      const arr = Array.isArray(ms) ? ms : ms.moves;
      const prof = { moveWeights: { 攻击: 0.5, 防御: 0.25, 状态: 0.25 }, riskAppetite: 0.5, avoidRepeat: 0.2 };
      const mv = decideNpcMove(prof, arr, { npcEnergy: 10, energy: [10, 10], npcHistory: [] });
      expect(mv, `${name} 选招落空`).toBeTruthy();
      const side = (move) => ({
        move, hp: [100, 100], energy: [10, 10], special: {}, waigong: 50, neigong: 50,
        baseAtk: 50, equipAtk: 0, equipDef: 0, statusSlots: {},
      });
      const playerMove = { id: "p1", name: "试招", type: "攻击", energyCost: 1, baseDamageMultiplier: 1 };
      let out = null;
      expect(() => {
        out = resolveTurn(side(mv), side(playerMove));
      }).not.toThrow();
      expect(JSON.stringify(out)).not.toMatch(/undefined|NaN/);
    }
  });
});

describe("stealables 不得含任务专属物（防绕过任务偷取）", () => {
  it("quest/** 递归扫（name/c()/「」三口径）减在售豁免：本批 stealables 零命中", async () => {
    const shopItems = collectShopItemNames();
    expect(shopItems.size).toBeGreaterThan(50);
    // 正例锁（防守卫空转）：六件任务专属必判 true，在售通货必判 false
    for (const n of ["旧界石泥拓", "玄铁旧剑阁钥", "土司印信", "土司府云雷铜牌", "小牧童的口哨", "缺角半文钱"]) {
      expect(isQuestExclusiveItem(n, { shopItems }), `正例「${n}」应判任务专属`).toBe(true);
    }
    for (const n of ["青稞酒", "松子糖"]) {
      expect(isQuestExclusiveItem(n, { shopItems }), `负例「${n}」在售应豁免`).toBe(false);
    }
    for (const { dist, npc } of ALL) {
      for (const it of [...npc.stealables.equipment, ...npc.stealables.sundries]) {
        expect(isQuestExclusiveItem(it.name, { shopItems }), `${dist}/${npc.name} stealables 含任务专属物「${it.name}」`).toBe(false);
      }
    }
  });
});
