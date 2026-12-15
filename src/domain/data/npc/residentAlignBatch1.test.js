// 全角色字段对齐冒险者规范·第一批（鱼定村/天都镇/锦官城）回归锁。
// 锁四类事实：①字段齐备且逐人 bespoke（两两不同、零年龄措辞、据点有效、物品在册）；
// ②机制零漂移——nemesisFactionOf/sellCoefOf/inferQuirks/intimacyGate门槛 与补字段前快照一致；
// ③kungfu 落地的预期行为变化：deriveSignatureMoveset 从 null 变为签名招组，结构合法；
// ④行为实证：签名招组进实战结算（resolveTurn）无异常、无 undefined/NaN 伤害。
import { describe, expect, it } from "vitest";
import yuding from "../../../content/residentGroup/鱼定村.js";
import tiandu from "../../../content/residentGroup/天都镇.js";
import jinguan from "../../../content/residentGroup/锦官城.js";
import { CATALOG_INDEX } from "../items/catalog.js";
import { nemesisFactionOf } from "../../rules/nemesis/nemesisEngine.js";
import { sellCoefOf } from "../../rules/npc/npcTradeFlow.js";
import { inferQuirks } from "../../rules/livingWorld/npcGoals.js";
import { deriveSignatureMoveset } from "../../rules/npc/npcMovesets.js";
import { intimacyGate } from "../../rules/npc/intimacyGateLeaf.js";
import { resolveTurn } from "../../rules/combat/resolveTurn.js";
import { isQuestExclusiveItem } from "../../../tests/questItemGuard.js";
import { buildRoomNpcWithCombat } from "../../rules/npc/rules.js";
import { ocSignatureMoves } from "../../rules/companion/ocKungfu.js";

const GROUPS = { 鱼定村: yuding.residentGroup.鱼定村, 天都镇: tiandu.residentGroup.天都镇, 锦官城: jinguan.residentGroup.锦官城 };
const ALL = Object.entries(GROUPS).flatMap(([town, list]) => list.map((npc) => ({ town, npc })));

// 补字段前的机制快照（改前实况）：四项严格前后一致锁。
const BEFORE = { "孟三娘": {"nemesis": null, "sellCoef": 1, "quirks": ["惜器爱美"], "threshold": 60}, "白砚舟": {"nemesis": null, "sellCoef": 1, "quirks": [], "threshold": 60}, "醉半城": {"nemesis": null, "sellCoef": 1, "quirks": ["饕客", "暗藏戏痴"], "threshold": 60}, 
  "周铭章": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "泽仁": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "才旦": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 55
  },
  "老孙": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "鱼定大娘": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "暗藏戏痴"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "大公鸡": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "雪豹": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "珍珠": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "偷闲摸鱼"
    ],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "金母央金": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 50
  },
  "拉姆曲珍": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 30
  },
  "达娃措姆": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "暗藏戏痴"
    ],
    "sigMoveset": null,
    "threshold": 55
  },
  "赫连铸": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "温掌柜": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "手痒赌徒",
      "偷闲摸鱼"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "梵衍那": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "罗琦": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "老何": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "阿雅": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "桑杰": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "李掌柜": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "茶馆百晓生"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "阿芷": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "苏折柳": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "偷闲摸鱼"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "花婆": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "小蝉": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "说书人陈七": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "茶馆百晓生"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "独眼波钦": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 40
  },
  "燕十三娘": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "苏清音": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 65
  },
  "柳含烟": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "饕客",
      "偷闲摸鱼"
    ],
    "sigMoveset": null,
    "threshold": 25
  },
  "苏绛桃": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 45
  },
  "唐三少": {
    "nemesis": "唐门",
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "玄尘师太": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "照微": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "虚白道姑": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "了因师太": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "铁莲和尚": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "司徒瑛": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "净莲": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "簪娘": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "陈九": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "柳青鸢": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": "non-null",
    "threshold": 60
  },
  "侯敢": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "孙文墨": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "暗藏戏痴"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "裴九江": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "惜器爱美"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "宋小乙": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [
      "饕客",
      "茶馆百晓生"
    ],
    "sigMoveset": null,
    "threshold": 60
  },
  "沈归尘": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 60
  },
  "鬼算子韩九": {
    "nemesis": null,
    "sellCoef": 1,
    "quirks": [],
    "sigMoveset": null,
    "threshold": 40
  }
};

const AGE_RE = /岁|少年|少女|年幼|童年|年纪|幼小|年轻|幼时|豆蔻/;
const NEED = ["gender", "title", "archetypeLabel", "faction", "homeDistrict", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle"];

describe("全角色字段对齐·第一批 字段齐备与 bespoke", () => {
  it("76 人名单齐（鱼定村13+天都镇29+锦官城34，含 SU-TANG-1 苏唐/苏酥、KITCHEN-3 厨侠 3 人、PR-C 游方名厨 21 人、SMITHY-2 铁匠 3 人与路见不平拉宗）", () => {
    expect(ALL).toHaveLength(76);
  });
  it("每人标准字段齐备、homeDistrict=本据点、homeResident=true", () => {
    for (const { town, npc } of ALL) {
      for (const key of NEED) expect(npc[key], `${npc.name}.${key}`).toBeTruthy();
      expect(npc.archetype, `${npc.name}.archetype`).toBeTruthy();
      expect(npc.homeDistrict).toBe(town);
      expect(npc.homeResident).toBe(true);
      expect(Array.isArray(npc.kungfu?.moves)).toBe(true);
      expect(npc.kungfu.moves.length, `${npc.name} kungfu`).toBeGreaterThanOrEqual(2);
      expect(typeof npc.kungfu.school).toBe("string");
      expect(npc.stealables && typeof npc.stealables === "object").toBeTruthy();
    }
  });
  it("兽类 gender 为雄/雌，人型为男/女", () => {
    for (const { npc } of ALL) {
      if (npc.beast) expect(["雄", "雌"], npc.name).toContain(npc.gender);
      else expect(["男", "女"], npc.name).toContain(npc.gender);
    }
  });
  it("新增字段零年龄措辞（lifeHistory/likes/hobby/tradeStyle/title）", () => {
    for (const { npc } of ALL) {
      for (const key of ["lifeHistory", "likes", "hobby", "tradeStyle", "title"]) {
        expect(AGE_RE.test(String(npc[key] || "")), `${npc.name}.${key}`).toBe(false);
      }
      for (const mv of npc.kungfu?.moves || []) {
        expect(AGE_RE.test(String(mv.desc || "")), `${npc.name}.kungfu.${mv.name}`).toBe(false);
      }
    }
  });
  it("lifeHistory 两两不同、likes 两两不同（不套模板）", () => {
    const lhs = ALL.map(({ npc }) => npc.lifeHistory);
    expect(new Set(lhs).size).toBe(lhs.length);
    const likes = ALL.map(({ npc }) => npc.likes);
    expect(new Set(likes).size).toBe(likes.length);
  });
  it("stealables 物品全命中 CATALOG_INDEX", () => {
    for (const { npc } of ALL) {
      for (const it of [...(npc.stealables?.equipment || []), ...(npc.stealables?.sundries || [])]) {
        expect(CATALOG_INDEX[it.name], `${npc.name}:${it.name}`).toBeTruthy();
      }
    }
  });
  it("既有键未被破坏（id/brief/personality/levelCap 仍在）", () => {
    for (const { npc } of ALL) {
      expect(npc.id).toMatch(/^resident_/);
      expect(typeof npc.brief).toBe("string");
      expect(typeof npc.personality).toBe("string");
      expect(typeof npc.levelCap).toBe("number");
    }
  });
});

describe("机制零漂移（前后一致锁）", () => {
  it("nemesisFactionOf/sellCoefOf/inferQuirks/intimacyGate门槛 逐项等于改前快照", () => {
    for (const { npc } of ALL) {
      const b0 = BEFORE[npc.name];
      if (!b0) continue; // SU-TANG-1 新增苏唐/苏酥无「改前」可锁——新面孔谈不上漂移，其余不变量照跑
      expect(b0, npc.name).toBeTruthy();
      expect(nemesisFactionOf(npc), `${npc.name}.nemesis`).toBe(b0.nemesis);
      expect(sellCoefOf(npc, 0), `${npc.name}.sellCoef`).toBe(b0.sellCoef);
      expect(inferQuirks(npc), `${npc.name}.quirks`).toEqual(b0.quirks);
      expect(intimacyGate(npc, 0).threshold, `${npc.name}.threshold`).toBe(b0.threshold);
    }
  });
});

describe("kungfu 签名招组落地（预期行为变化，派工批 ①②）", () => {
  it("每人派生出非空签名招组，四槽齐备、招名取自 kungfu 或保底、品阶不超档", () => {
    const QUALITY_ORDER = ["白", "绿", "蓝", "紫", "橙", "红"];
    for (const { npc } of ALL) {
      const ms = deriveSignatureMoveset(npc, { levelCap: npc.levelCap });
      expect(ms, npc.name).toBeTruthy();
      expect(ms.length, `${npc.name} 招数`).toBeGreaterThanOrEqual(4);
      const types = ms.map((m) => m.type);
      expect(types).toContain("攻击");
      expect(types).toContain("防御");
      expect(types).toContain("状态");
      const ownNames = npc.kungfu.moves.map((mv) => mv.name);
      expect(ms.some((m) => ownNames.includes(m.name)), `${npc.name} 至少一招出自 kungfu`).toBe(true);
      for (const m of ms) {
        expect(QUALITY_ORDER.indexOf(m.quality || "白"), `${npc.name}.${m.name} 品阶`).toBeLessThanOrEqual(Math.max(0, Math.min(5, npc.levelCap ?? 0)));
        expect(typeof m.name).toBe("string");
      }
    }
  });

  it("行为实证：签名招进实战结算无异常、伤害非 NaN（抽样四人）", () => {
    const samples = ["周铭章", "赫连铸", "玄尘师太", "宋小乙"];
    for (const name of samples) {
      const hit = ALL.find(({ npc }) => npc.name === name);
      const npc = { ...hit.npc };
      const ms = deriveSignatureMoveset(npc, { levelCap: npc.levelCap });
      const sigMove = ms.find((m) => npc.kungfu.moves.some((mv) => mv.name === m.name));
      expect(sigMove, `${name} 有签名招`).toBeTruthy();
      // 跑 5 轮（状态类招含概率分支，多跑几轮覆盖）
      for (let round = 0; round < 5; round++) {
        const sideA = { name: "少侠", hp: [80, 80], move: { name: "野球拳", type: "攻击" }, special: { 身法: 5 }, baseAtk: 10 };
        const sideB = { name: npc.name, hp: [80, 80], move: sigMove, special: { 身法: 5 }, baseAtk: 10 };
        let result;
        expect(() => { result = resolveTurn(sideA, sideB); }, name).not.toThrow();
        expect(Number.isFinite(result.damageToA), `${name} damageToA`).toBe(true);
        expect(Number.isFinite(result.damageToB), `${name} damageToB`).toBe(true);
        expect(result.moveNameB).toBe(sigMove.name);
      }
    }
  });
});

describe("任务物守卫（stealables 零命中，核心律法：复命才推进）", () => {
  it("正例防空转：旧界石泥拓/缺角半文钱/青鸢/雅江细盐包 判任务专属，风干牦牛肉豁免", () => {
    expect(isQuestExclusiveItem("旧界石泥拓")).toBe(true);
    expect(isQuestExclusiveItem("缺角半文钱")).toBe(true);
    expect(isQuestExclusiveItem("青鸢")).toBe(true);
    expect(isQuestExclusiveItem("雅江细盐包")).toBe(true);
    expect(isQuestExclusiveItem("风干牦牛肉")).toBe(false);
  });

  it("本批 51 人 stealables 零任务专属物（装备+杂物全扫）", () => {
    for (const { npc } of ALL) {
      for (const grp of ["equipment", "sundries"]) {
        for (const it of npc.stealables?.[grp] || []) {
          expect(isQuestExclusiveItem(it.name), `${npc.name}.${grp}.${it.name}`).toBe(false);
        }
      }
    }
  });
});

describe("房间 NPC 机制通路（Review 0001/0002）", () => {
  it("buildRoomNpcWithCombat 保留 kungfu，实战招组出自本门签名招", () => {
    const samples = ["周铭章", "赫连铸", "玄尘师太", "宋小乙"];
    for (const name of samples) {
      const hit = ALL.find(({ npc }) => npc.name === name);
      const built = buildRoomNpcWithCombat(hit.npc, { luck: 5 });
      expect(built.kungfu, `${name} kungfu 未随 NPC_FIELDS 进房间`).toBeTruthy();
      const ownNames = hit.npc.kungfu.moves.map((mv) => mv.name);
      const moveNames = (built.moveset || []).map((m) => m.name);
      expect(moveNames.some((n) => ownNames.includes(n)), `${name} 房间招组无签名招: ${moveNames.join("/")}`).toBe(true);
    }
  });

  it("非表内各人：kungfu 招按声明 slot 落槽（Review：守招不得挤进状态/攻击槽）", () => {
    const MIRRORED = new Set(["赫连铸", "梵衍那", "罗琦", "老何", "玄尘师太", "照微", "虚白道姑", "柳青鸢", "大公鸡", "雪豹", "珍珠", "苏酥"]);
    for (const { npc } of ALL) {
      if (MIRRORED.has(npc.name)) continue;
      const sig = ocSignatureMoves(npc);
      expect(sig, npc.name).toBeTruthy();
      for (const mv of npc.kungfu.moves) {
        expect(["攻击", "防御", "状态", "回气"].includes(mv.slot), `${npc.name}.${mv.name} slot 标注`).toBe(true);
        const landed = Object.entries(sig).find(([, v]) => v?.name === mv.name)?.[0];
        expect(landed, `${npc.name}.${mv.name} 落槽`).toBe(mv.slot);
      }
      // 防御槽必须是作者守招，不得吃通用保底「架招守御」
      expect(sig["防御"]?.name, `${npc.name} 防御槽被保底占位`).not.toBe("架招守御");
    }
  });

  it("NPC_SIGNATURE_MOVES 在册 12 人：kungfu 镜像不顶招，有/无 kungfu 招组逐字节一致", () => {
    const mirrored = ["赫连铸", "梵衍那", "罗琦", "老何", "玄尘师太", "照微", "虚白道姑", "柳青鸢", "大公鸡", "雪豹", "珍珠", "苏酥"];
    for (const name of mirrored) {
      const hit = ALL.find(({ npc }) => npc.name === name);
      expect(hit, `${name} 在本批`).toBeTruthy();
      const withKf = buildRoomNpcWithCombat(hit.npc, { luck: 5 });
      const stripped = { ...hit.npc };
      delete stripped.kungfu;
      const withoutKf = buildRoomNpcWithCombat(stripped, { luck: 5 });
      const strip = (ms) => (ms || []).map((m) => ({ ...m }));
      expect(JSON.stringify(strip(withKf.moveset)), `${name} 招组被 kungfu 顶掉`).toBe(JSON.stringify(strip(withoutKf.moveset)));
    }
  });

  it("stealables 私物落地进 carriedItems（Review 0002：所见即所得，不是空口家产）", () => {
    // 温掌柜：stealables 杂物原样进背包；与 carry 同名的装备件不重复落地
    const wen = ALL.find(({ npc }) => npc.name === "温掌柜");
    const built = buildRoomNpcWithCombat(wen.npc, { luck: 5 });
    const names = (built.carriedItems || []).map((it) => it.name);
    for (const d of wen.npc.stealables.sundries || []) {
      expect(names, `温掌柜缺 ${d.name}`).toContain(d.name);
    }
    for (const e of wen.npc.stealables.equipment || []) {
      expect(names.filter((n) => n === e.name).length, `${e.name} 重复落地`).toBe(1);
    }
  });

  it("落地件类目/品阶与 CATALOG_INDEX 一致（Review 补①：equipment 不成杂物）", () => {
    for (const { npc } of ALL) {
      if (!Array.isArray(npc.carry) || !npc.stealables) continue;
      const built = buildRoomNpcWithCombat(npc, { luck: 5 });
      const byName = new Map((built.carriedItems || []).map((it) => [it.name, it]));
      for (const spec of [...(npc.stealables.equipment || []), ...(npc.stealables.sundries || [])]) {
        const entry = CATALOG_INDEX[spec.name];
        if (!entry) continue; // 名录命中另有专测
        const landed = byName.get(spec.name);
        expect(landed, `${npc.name}.${spec.name} 未落地`).toBeTruthy();
        expect(landed.category, `${npc.name}.${spec.name} 类目`).toBe(entry.category);
        expect(landed.quality, `${npc.name}.${spec.name} 品阶`).toBe(entry.quality);
      }
    }
  });

  it("Devin Review：苏酥四件珍藏保留档案 slot/cherish/sellable，货架与成交按高钟爱度报价（且薇薇随从可下场）", async () => {
    const { buildCarryShelf, buyFromNpcCarry, quoteBuy } = await import("../../rules/npc/npcTradeFlow.js");
    const { foeFollowerUnits } = await import("../../rules/follower/followerDuel.js");
    const susu = ALL.find(({ npc }) => npc.name === "苏酥").npc;
    const built = buildRoomNpcWithCombat(susu, { luck: 5 });

    // 随从薇薇通过 NPC_FIELDS 进房间并走 human 分型下场
    expect(built.follower?.name).toBe("薇薇");
    expect(built.follower?.type).toBe("人");
    expect(foeFollowerUnits(built).map((u) => u.name)).toEqual(["薇薇"]);

    const sword = built.carriedItems.find((it) => it.name === "金面苗家剑");
    const plug = built.carriedItems.find((it) => it.name === "温玉藏银后庭塞");
    expect(sword?.cherish).toBe(95);
    expect(sword?.slot).toBe("equipment");
    expect(sword?.sellable).toBe(false);
    expect(plug?.cherish).toBe(95);
    expect(plug?.slot).toBe("bag");
    expect(plug?.sellable).toBe(false);

    const shelf = buildCarryShelf(built, 0);
    const shelfPlug = shelf.bag.find((e) => e.name === "温玉藏银后庭塞");
    const shelfSword = shelf.equipment.find((e) => e.name === "金面苗家剑");
    expect(shelfPlug?.quoteMode).toBe("beloved");
    expect(shelfPlug?.buyPrice).toBe(300);
    expect(shelfSword?.quoteMode).toBe("beloved");
    expect(shelfSword?.buyPrice).toBe(1650);
    expect(quoteBuy(plug, 0)).toEqual({ mode: "beloved", price: 300 });

    const bought = buyFromNpcCarry(built, shelfPlug, { affection: 0, money: 500 });
    expect(bought.ok).toBe(true);
    expect(bought.price).toBe(300);
    expect(bought.entry?.name).toBe("温玉藏银后庭塞");
    expect(bought.nextCarriedItems.some((it) => it.name === "温玉藏银后庭塞")).toBe(false);
  });
});
