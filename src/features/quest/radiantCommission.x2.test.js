// X2 验收：新五类委托（捎信、做饭、收账、带打、造器）的接、办、交三段闭环、
// 目标阵亡不出单、以及告示栏 factLine / factTitle 零改 UI 兼容。
import { describe, expect, it } from "vitest";
import {
  acceptCommission,
  claimCommission,
  commissionCraftItemIndex,
  commissionReady,
  completeCommissionDebt,
  completeCommissionDeliver,
} from "./logic.js";
import { commissionBoard, factLine, factTitle } from "../../domain/rules/quests/radiantCommission.js";
import { commissionBoardView } from "../../store/commissionBoardView.js";
import { settleNpcDuel } from "../npc/settleDuel.js";
import { giftNpc } from "../npc/exchange.js";
import { talkToNpc } from "../npc/social.js";
import { BUILDINGS_BY_LOCATION } from "../../domain/data/buildings/qucuoBuildings.js";

const BOARDS = ["鱼定土司", "锦官城", "打箭炉", "丹霞城"];
const firstOfKind = (kind) => {
  for (let w = 0; w < 60; w++) {
    for (const district of BOARDS) {
      const c = commissionBoard({ district, time: 72 * w }).find((x) => !x.quirk && x.kind === kind);
      if (c) return { c, time: 72 * w };
    }
  }
  return null;
};

const base = (time, extra = {}) => ({
  time,
  flags: [],
  questProgress: {},
  char: { money: 0, special: { 气运: 5, 智谋: 5 } },
  inv: [],
  varTree: {},
  npcState: {},
  ...extra,
});

describe("X2 新五类民间委托：捎信、做饭、收账、带打、造器", () => {
  it("四块榜六十个窗口内五类新委托全都能抽到，且每张都带非空 factLine 与 factTitle", () => {
    for (const kind of ["deliver", "cook", "collect_debt", "brawl", "craft"]) {
      const hit = firstOfKind(kind);
      expect(hit, `应抽到 ${kind}`).toBeTruthy();
      expect(hit.c.factLine).toBeTruthy();
      expect(factLine(hit.c)).toBe(hit.c.factLine);
      expect(factTitle(hit.c)).toBeTruthy();
      // 零改 CommissionBoard.jsx 兼容：item 字段不为空
      expect(hit.c.item?.name).toBeTruthy();
    }
  });

  it("捎信（deliver）：接单发信件 → 收信人不在场不让交 → 当面交信扣信置就绪 → 交差领赏", () => {
    const { c, time } = firstOfKind("deliver");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const prog = accepted.changes.questProgress[c.id];
    expect(prog.snapshot.kind).toBe("deliver");
    expect(accepted.changes.inv.some((it) => it.commissionId === c.id)).toBe(true);
    expect(commissionReady(prog, accepted.changes.inv)).toBe(false);

    const s1 = { ...st, ...accepted.changes, room: { name: c.target.district, npcs: [] } };
    expect(completeCommissionDeliver(s1, c).changes).toBeUndefined();

    const sHere = { ...s1, room: { name: c.target.district, npcs: [{ name: c.target.name }] } };
    const delivered = completeCommissionDeliver(sHere, c);
    expect(delivered.changes.questProgress[c.id].count).toBe(1);
    expect(delivered.changes.inv.some((it) => it.commissionId === c.id)).toBe(false);

    const sReady = { ...sHere, ...delivered.changes };
    expect(commissionReady(sReady.questProgress[c.id], sReady.inv, sReady)).toBe(true);
    const done = claimCommission(sReady, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
    expect(done.changes.char.money).toBe(prog.snapshot.reward.money);
  });

  it("做饭（cook）：接单记 cookMark → 旧菜与低分菜不算 → 做出达标新菜经 questCookGate 放行 → 交差领赏", () => {
    const { c, time } = firstOfKind("cook");
    const oldDish = { seq: 3, district: c.cookReq.district, score: 90, name: "旧汤" };
    const st = base(time, { varTree: { 世界: { 灶艺: { dishes: [oldDish] } } } });
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const prog = accepted.changes.questProgress[c.id];
    expect(prog.cookMark).toBe(3);

    // 接单前的旧菜不算
    const s1 = { ...st, ...accepted.changes };
    expect(commissionReady(prog, [], s1)).toBe(false);
    expect(claimCommission(s1, c).changes).toBeUndefined();

    // 接单后做了低分菜（下品 20 分）仍不算
    const lowDish = { seq: 4, district: c.cookReq.district, score: 20, name: "糊锅面" };
    const sLow = { ...s1, varTree: { 世界: { 灶艺: { dishes: [oldDish, lowDish] } } } };
    expect(commissionReady(prog, [], sLow)).toBe(false);

    // 接单后在目标据点做出达标新菜（上品 75 分）即就绪
    const goodDish = { seq: 5, district: c.cookReq.district, score: 75, name: "清汤面" };
    const sGood = { ...s1, varTree: { 世界: { 灶艺: { dishes: [oldDish, lowDish, goodDish] } } } };
    expect(commissionReady(prog, [], sGood)).toBe(true);
    const view = commissionBoardView({ district: c.boardDistrict, time, varTree: sGood.varTree, questProgress: sGood.questProgress, flags: [] });
    expect(view.active.find((x) => x.id === c.id)?.ready).toBe(true);

    const done = claimCommission(sGood, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
    expect(done.changes.char.money).toBe(prog.snapshot.reward.money);
  });

  it("收账（collect_debt）：接单 → 当面催讨或打赢目标均置就绪 → 交差领赏", () => {
    const { c, time } = firstOfKind("collect_debt");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const s1 = { ...st, ...accepted.changes, room: { name: c.target.district, npcs: [] } };
    expect(commissionReady(s1.questProgress[c.id], [])).toBe(false);
    expect(completeCommissionDebt(s1, c).changes).toBeUndefined();

    // 路径 A：当面催讨成功
    const sHere = { ...s1, room: { name: c.target.district, npcs: [{ name: c.target.name }] } };
    const collected = completeCommissionDebt(sHere, c);
    expect(collected.changes.questProgress[c.id].count).toBe(1);
    const done = claimCommission({ ...sHere, ...collected.changes }, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
  });

  it("带打（brawl）：接单 → 切磋/决斗赢下目标自动置 count=1 → 交差领赏", () => {
    const { c, time } = firstOfKind("brawl");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const s1 = {
      ...st,
      ...accepted.changes,
      room: { name: c.target.district, npcs: [{ name: c.target.name, carriedItems: [] }] },
      battleLog: [],
    };
    expect(commissionReady(s1.questProgress[c.id], [])).toBe(false);

    const res = settleNpcDuel(s1, { name: c.target.name, title: c.target.title || "", district: c.target.district }, {
      outcome: "win",
      fightKind: "spar",
      battleLog: [],
    });
    const nextQp = typeof res.changes.questProgress === "function"
      ? res.changes.questProgress(s1.questProgress)
      : res.changes.questProgress;
    expect(nextQp[c.id].count).toBe(1);
    expect(commissionReady(nextQp[c.id], [])).toBe(true);

    const done = claimCommission({ ...s1, questProgress: nextQp }, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
  });

  it("造器（craft）：接单 → 穿戴中或低品不算 → 交最低达标品阶那件（不吞更好的）→ 交差领赏", () => {
    const { c, time } = firstOfKind("craft");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const s1 = { ...st, ...accepted.changes };
    expect(commissionReady(s1.questProgress[c.id], [])).toBe(false);

    const low = { name: "白品货", category: c.craftReq.category, quality: "白", equipped: false };
    const worn = { name: "穿着的紫品货", category: c.craftReq.category, quality: "紫", equipped: true };
    expect(commissionCraftItemIndex([low, worn], c.craftReq)).toBe(-1);

    const ok = { name: "达标打造的器物", category: c.craftReq.category, quality: c.craftReq.minQuality, equipped: false };
    const better = { name: "珍藏橙品器物", category: c.craftReq.category, quality: "橙", equipped: false };
    const sReady = { ...s1, inv: [better, ok] };
    expect(commissionReady(sReady.questProgress[c.id], sReady.inv)).toBe(true);

    const done = claimCommission(sReady, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
    // 交掉的是达标最低品阶那件，橙品珍藏原样保留
    expect(done.changes.inv.some((it) => it.name === "珍藏橙品器物")).toBe(true);
    expect(done.changes.inv.some((it) => it.name === "达标打造的器物")).toBe(false);
  });

  it("目标不在世时：捎信、收账、带打均不再把该人抽作目标", () => {
    for (const kind of ["deliver", "collect_debt", "brawl"]) {
      const { c, time } = firstOfKind(kind);
      const after = commissionBoard({
        district: c.boardDistrict,
        time,
        varTree: { 世界: { 生死: { [c.target.name]: { status: "dead" } } } },
      });
      expect(after.some((x) => x.target?.name === c.target.name), `${kind} 目标 ${c.target.name} 阵亡后不应再出单`).toBe(false);
    }
  });
});

describe("Devin Review #996：生产交互接线与做饭委托可达灶台", () => {
  it("捎信委托经生产送礼入口 giftNpc 交给收信人可推进至可交差，交错人时不吞信", () => {
    const { c, time } = firstOfKind("deliver");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const letter = accepted.changes.inv.find((it) => it.commissionId === c.id);
    const s1 = {
      ...st,
      ...accepted.changes,
      room: { name: c.target.district, npcs: [{ name: c.target.name, carriedItems: [] }, { name: "路人甲", carriedItems: [] }] },
    };
    const wrong = giftNpc(s1, { name: "路人甲" }, letter);
    expect(wrong.changes).toBeUndefined();
    const ok = giftNpc(s1, { name: c.target.name }, letter);
    expect(ok.changes.questProgress[c.id].count).toBe(1);
    expect(ok.changes.inv.some((it) => it.commissionId === c.id)).toBe(false);
    expect(commissionReady(ok.changes.questProgress[c.id], ok.changes.inv)).toBe(true);
    const done = claimCommission({ ...s1, ...ok.changes }, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
  });

  it("收账委托经生产对话入口 talkToNpc 当面催讨可推进至可交差", () => {
    const { c, time } = firstOfKind("collect_debt");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const s1 = {
      ...st,
      ...accepted.changes,
      room: { name: c.target.district, npcs: [{ name: c.target.name, carriedItems: [] }] },
    };
    const talked = talkToNpc(s1, { name: c.target.name });
    expect(talked.changes.questProgress[c.id].count).toBe(1);
    expect(commissionReady(talked.changes.questProgress[c.id], [])).toBe(true);
    const done = claimCommission({ ...s1, questProgress: talked.changes.questProgress }, c);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
  });

  it("丹霞城/鱼定土司/喇嘛庙等无灶台据点出做饭委托时，cookReq.district 必指向实际拥有可用灶台的据点", () => {
    for (const district of ["丹霞城", "鱼定土司", "喇嘛庙", "打箭炉", "锦官城"]) {
      for (let w = 0; w < 40; w++) {
        const board = commissionBoard({ district, time: 72 * w, flags: [] });
        for (const c of board.filter((x) => x.kind === "cook")) {
          const hasKitchen = (BUILDINGS_BY_LOCATION[c.cookReq.district] || []).some((b) => b.type === "kitchen");
          expect(hasKitchen, `${district}#${w} cookReq.district=${c.cookReq.district} 必须有灶台`).toBe(true);
          expect(c.item.district).toBe(c.cookReq.district);
          expect(c.factLine).toContain(c.cookReq.district);
        }
      }
    }
  });
});
