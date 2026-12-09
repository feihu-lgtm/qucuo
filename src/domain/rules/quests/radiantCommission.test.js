// 民间委托引擎：全从真实活世界抽（委托人在世、对手是恶人、东西铺子里有卖、报酬是委托人自己的随身物），
// 同一窗口重放一致，七维修正只做看得见的两处。
import { describe, expect, it } from "vitest";
import { COMMISSIONS_PER_BOARD, QUIRKY_COMMISSIONS, commissionBoard, commissionBoosts, districtsAround } from "./radiantCommission.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { BUILDINGS_BY_LOCATION } from "../../data/buildings/qucuoBuildings.js";
import { QUCUO_SHOPS } from "../../data/shops/shopCatalog.js";

const BOARDS = ["鱼定土司", "锦官城", "打箭炉", "丹霞城"];
const QUALITY = ["白", "绿", "蓝", "紫", "橙", "红"];
const residentOf = (name, districts) => districts.flatMap((d) => RESIDENT_NPCS[d] || []).find((n) => n.name === name);

describe("commissionBoard", () => {
  it("同一块榜同一个三日窗口重放一致；换窗口换一批", () => {
    const a = commissionBoard({ district: "打箭炉", time: 24 * 3 });
    expect(commissionBoard({ district: "打箭炉", time: 24 * 5 + 7 })).toEqual(a);
    const next = commissionBoard({ district: "打箭炉", time: 24 * 6 });
    expect(next.map((c) => c.id)).not.toEqual(a.map((c) => c.id));
    expect(a).toHaveLength(COMMISSIONS_PER_BOARD);
  });

  it("四块榜六十个窗口里：委托人都是在世驻场，报酬取自他随身且不过身家上限；对手都是恶人且一榜不重复；东西都买得到", () => {
    let punish = 0;
    for (const district of BOARDS) {
      const around = districtsAround(district);
      for (let w = 0; w < 60; w++) {
        const board = commissionBoard({ district, time: 24 * 3 * w });
        const targets = board.filter((c) => c.kind === "punish").map((c) => c.target.name);
        expect(new Set(targets).size, `${district}#${w}`).toBe(targets.length);
        for (const c of board) {
          const giver = residentOf(c.giver, around);
          expect(giver, c.giver).toBeTruthy();
          expect(giver.beast).toBeFalsy();
          if (c.reward.item && !c.quirk) {
            expect((giver.carry || []).some((it) => it.name === c.reward.item.name), c.reward.item.name).toBe(true);
            expect(QUALITY.indexOf(c.reward.item.quality)).toBeLessThanOrEqual(Math.min(4, Math.max(1, giver.levelCap || 1)));
          }
          if (c.quirk) continue; // 手写反差委托另有逐条核对
          if (c.kind === "punish") {
            punish++;
            const t = residentOf(c.target.name, around);
            expect(["opportunist", "lustful"]).toContain(t.archetype);
            expect(t.levelCap || 1).toBeLessThanOrEqual(3);
            expect(t.name).not.toBe(c.giver);
          } else {
            const shopKey = (BUILDINGS_BY_LOCATION[c.item.district] || []).find((b) => b.name === c.item.shopName)?.shopKey;
            expect(QUCUO_SHOPS[shopKey].items.some((it) => it.name === c.item.name)).toBe(true);
          }
        }
      }
    }
    expect(punish).toBeGreaterThan(0);
  });

  it("阵亡的人不再托事", () => {
    const board = commissionBoard({ district: "鱼定土司", time: 0 });
    const giver = board[0].giver;
    const after = commissionBoard({ district: "鱼定土司", time: 0, varTree: { 世界: { 生死: { [giver]: { status: "dead" } } } } });
    expect(after.map((c) => c.giver)).not.toContain(giver);
  });
});

describe("commissionBoosts", () => {
  const c = { reward: { money: 50, item: { name: "x", category: "misc", quality: "绿" } } };
  it("气运 8 起成色抬一档、智谋 7 起赏钱多两成，都写成卡片上的标签", () => {
    expect(commissionBoosts(c, { 气运: 8, 智谋: 7 })).toEqual({
      reward: { money: 60, item: { name: "x", category: "misc", quality: "蓝" } },
      tags: ["气运 8：成色看涨", "智谋 7：多抠两成"],
    });
    expect(commissionBoosts(c, { 气运: 5, 智谋: 5 })).toEqual({ reward: c.reward, tags: [] });
  });
});

describe("手写反差委托", () => {
  const residentAt = (name, d) => (RESIDENT_NPCS[d] || []).find((n) => n.name === name);
  it("每一条的委托人、对手都在名册上写的那个据点；要买的东西确实在那家铺子；报酬都破格到紫品以上并写了来历", () => {
    expect(QUIRKY_COMMISSIONS.length).toBeGreaterThanOrEqual(12);
    for (const q of QUIRKY_COMMISSIONS) {
      expect(residentAt(q.giver, q.giverDistrict), `${q.key} 委托人`).toBeTruthy();
      expect(["punish", "spar", "fetch"]).toContain(q.kind);
      if (q.kind === "fetch") {
        const shopKey = (BUILDINGS_BY_LOCATION[q.item.district] || []).find((b) => b.name === q.item.shopName)?.shopKey;
        expect(QUCUO_SHOPS[shopKey]?.items.some((it) => it.name === q.item.name), `${q.key} 货源`).toBe(true);
      } else {
        const t = residentAt(q.target.name, q.target.district);
        expect(t, `${q.key} 对手`).toBeTruthy();
        expect(t.beast).toBeFalsy();
      }
      expect(QUALITY.indexOf(q.reward.item.quality), q.key).toBeGreaterThanOrEqual(3);
      expect(q.reward.item.desc.length, q.key).toBeGreaterThan(10);
      expect(q.reason.length, q.key).toBeGreaterThan(20);
      expect(q.reason + q.reward.item.desc, q.key).not.toMatch(/\d+\s*岁|岁数|年方/);
    }
  });

  it("四块榜每个窗口三张里都至少有一张手写反差委托，报酬带「箱底」标记", () => {
    for (const district of BOARDS) {
      for (let w = 0; w < 30; w++) {
        const board = commissionBoard({ district, time: 24 * 3 * w });
        const quirks = board.filter((c) => c.quirk);
        expect(quirks.length, `${district}#${w}`).toBeGreaterThanOrEqual(1);
        expect(quirks[0].reward.heirloom).toBe(true);
        expect(quirks[0].reason).toBeTruthy();
      }
    }
  });

  it("交过差的不再出；对手阵亡的不再出；接着但没交的不让整块榜重排", () => {
    const board = commissionBoard({ district: "锦官城", time: 0 });
    const q = board.find((c) => c.quirk);
    const after = commissionBoard({ district: "锦官城", time: 0, flags: [`quest_done_${q.id}`] });
    expect(after.map((c) => c.id)).not.toContain(q.id);
    const spar = QUIRKY_COMMISSIONS.find((x) => x.key === "qingxuan_48th");
    const slain = { 世界: { 生死: { [spar.target.name]: { status: "dead" } } } };
    for (let w = 0; w < 30; w++) {
      expect(commissionBoard({ district: "锦官城", time: 24 * 3 * w, varTree: slain }).map((c) => c.id)).not.toContain(`rq_${spar.key}`);
    }
  });
});

