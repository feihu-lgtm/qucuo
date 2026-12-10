// Devin Review #989 回归：民间委托十处问题逐条一测（评论原文见 #989 行内评论）。
import { describe, expect, it } from "vitest";
import { acceptCommission, claimCommission, commissionBoardArgs, commissionItemIndex, commissionReady } from "./logic.js";
import { commissionBoard, commissionBoosts, liveCarryOf, rewardItemInstance, stableShelfOf, variantCandidates } from "../../domain/rules/quests/radiantCommission.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";
import { BUILDINGS_BY_LOCATION } from "../../domain/data/buildings/qucuoBuildings.js";
import { SHOP_PROFILE } from "../../domain/data/items/regionMap.js";
import { QUCUO_SHOPS } from "../../domain/data/shops/shopCatalog.js";
import { makeNamedItem } from "../../domain/data/items/catalog.js";
import { isFactionShop } from "../buildings/factionShop.js";
import { dynamicBountyCard } from "../../store/boardCardsView.js";

const BOARDS = ["鱼定土司", "锦官城", "打箭炉", "丹霞城"];
const base = (time, extra = {}) => ({ time, flags: [], questProgress: {}, char: { money: 0, special: { 气运: 5, 智谋: 5 } }, inv: [], varTree: {}, npcState: {}, ...extra });
const residentByName = (name) => Object.values(RESIDENT_NPCS).flat().find((n) => n.name === name);
const firstGiftJob = () => {
  for (let w = 0; w < 60; w++) {
    for (const district of BOARDS) {
      const c = commissionBoard({ district, time: 72 * w }).find((x) => !x.quirk && x.reward.item?.carryId);
      if (c) return { c, time: 72 * w };
    }
  }
  return null;
};

describe("Devin Review #989：取物单只挂买得到的货", () => {
  it("四块榜六十个窗口：要的货都在固定货架上，不出自势力铺或每日轮换的铺子，也没有声望门槛与限购", () => {
    for (const district of BOARDS) {
      for (let w = 0; w < 60; w++) {
        for (const c of commissionBoard({ district, time: 72 * w }).filter((x) => x.kind === "fetch")) {
          const b = (BUILDINGS_BY_LOCATION[c.item.district] || []).find((x) => x.name === c.item.shopName);
          expect(isFactionShop(b.shopKey), `${c.item.shopName}`).toBe(false);
          expect(!QUCUO_SHOPS[b.shopKey].fixedShelf && SHOP_PROFILE[b.shopKey], `${c.item.shopName} 是轮换货架`).toBeFalsy();
          const it = stableShelfOf(b.shopKey).find((x) => x.name === c.item.name);
          const raw = QUCUO_SHOPS[b.shopKey].items.find((x) => x.name === c.item.name);
          expect(raw.nightOnly || raw.notForSale || raw.minRep != null || raw.member || raw.limit || raw.limitOnce, `${c.item.name} 有门槛`).toBeFalsy();
          expect(it, `${c.item.name}@${c.item.shopName}`).toBeTruthy();
          expect(c.item.quality).toBe(it.quality || "白");
        }
      }
    }
  });

  it("评论里点名的两件（永丰粮行的压缩干粮包、鱼定商号的三曲炒面干粮袋）不再挂出来", () => {
    for (const district of BOARDS) {
      for (let w = 0; w < 60; w++) {
        const names = commissionBoard({ district, time: 72 * w }).filter((x) => x.kind === "fetch").map((x) => x.item.name);
        expect(names).not.toContain("压缩干粮包");
        expect(names).not.toContain("三曲炒面干粮袋");
      }
    }
  });
});

describe("Devin Review #989：报酬是委托人身上的原物，不复制", () => {
  it("接单把那件押进随身交易台账；交差拿到的是同一件；委托人身上从此没有它", () => {
    const { c, time } = firstGiftJob();
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const snapItem = accepted.changes.questProgress[c.id].snapshot.reward.item;
    expect(snapItem.id).toBe(c.reward.item.carryId);
    const giver = { ...residentByName(c.giver), district: c.giverDistrict };
    expect(liveCarryOf(giver, accepted.changes.npcState).some((it) => it.carryId === c.reward.item.carryId)).toBe(false);
    // 另一块榜（或下一窗口）再列这个人的单子时，许不出同一件
    for (let w = 0; w < 10; w++) {
      for (const district of BOARDS) {
        const again = commissionBoard({ district, time: 72 * w, npcState: accepted.changes.npcState }).filter((x) => x.giver === c.giver);
        for (const x of again) expect(x.reward.item?.carryId).not.toBe(c.reward.item.carryId);
      }
    }
    const s1 = { ...st, ...accepted.changes };
    const ready = c.kind === "fetch"
      ? { ...s1, inv: [{ name: c.item.name, quality: c.item.quality, equipped: false }] }
      : { ...s1, questProgress: { ...s1.questProgress, [c.id]: { ...s1.questProgress[c.id], count: 1 } } };
    const done = claimCommission(ready, c);
    expect(done.changes.inv.at(-1)).toMatchObject({ id: c.reward.item.carryId, name: c.reward.item.name });
  });

  it("委托人已经卖掉的那件不再许出去", () => {
    const { c, time } = firstGiftJob();
    const giverId = c.reward.item.carryId.replace(/_ci\d+$/, "");
    const npcState = { [giverId]: { name: c.giver, trade: { sold: { [c.reward.item.carryId]: { name: c.reward.item.name } }, bought: [] } } };
    const again = commissionBoard({ district: c.boardDistrict, time, npcState }).find((x) => x.id === c.id);
    if (again) expect(again.reward.item?.carryId).not.toBe(c.reward.item.carryId);
  });

  it("委托人正站在眼前：接单时房间名单里他身上的那件也一并拿掉", () => {
    const { c, time } = firstGiftJob();
    const room = { name: c.boardDistrict, npcs: [{ name: c.giver, carriedItems: [{ id: c.reward.item.carryId, name: c.reward.item.name }, { id: "x", name: "别的" }] }] };
    const accepted = acceptCommission(base(time, { room }), c, { district: c.boardDistrict });
    expect(accepted.changes.room.npcs[0].carriedItems.map((it) => it.id)).toEqual(["x"]);
  });
});

describe("Devin Review #989：报酬装备保留具名数值", () => {
  it("阮曼殊的玄纱罗刹衣按 catalog 出：防御 34、身法 +1", () => {
    const named = makeNamedItem("玄纱罗刹衣");
    const got = rewardItemInstance({ name: "玄纱罗刹衣", category: "armor", quality: "紫", carryId: "pool_x_ci1" });
    expect(got).toMatchObject({ id: "pool_x_ci1", def: named.def, sixDim: named.sixDim, quality: "紫" });
  });

  it("气运抬档：按新品阶重算防御，七维加成照留，防御不低于原件", () => {
    const named = makeNamedItem("玄纱罗刹衣");
    const up = rewardItemInstance({ name: "玄纱罗刹衣", category: "armor", quality: "紫" }, "橙");
    expect(up.quality).toBe("橙");
    expect(up.sixDim).toEqual(named.sixDim);
    expect(up.def).toBeGreaterThan(named.def);
  });
});

describe("Devin Review #989：取物交差不吞掉更好的一件", () => {
  const snap = { active: true, snapshot: { radiant: true, kind: "fetch", item: { name: "藏红花活血丸", quality: "绿" } } };
  it("包里有绿、蓝两件时交绿的；只有白的不算数；只有更好的一件时交那件", () => {
    const inv = [{ id: "b", name: "藏红花活血丸", quality: "蓝" }, { id: "g", name: "藏红花活血丸", quality: "绿" }];
    expect(inv[commissionItemIndex(inv, snap.snapshot.item)].id).toBe("g");
    expect(commissionReady(snap, [{ name: "藏红花活血丸", quality: "白" }])).toBe(false);
    expect(commissionReady(snap, [{ name: "藏红花活血丸", quality: "绿", equipped: true }])).toBe(false);
    expect(commissionItemIndex([{ id: "b", name: "藏红花活血丸", quality: "蓝" }], snap.snapshot.item)).toBe(0);
    const st = { ...base(0), inv, questProgress: { rc: snap } };
    expect(claimCommission(st, { id: "rc" }).changes.inv.map((i) => i.id)).toEqual(["b"]);
  });
});

describe("Devin Review #989：交掉反差单不动另外两张", () => {
  it("四块榜二十个窗口：交掉反差单前后，两张程序化委托编号与内容都不变", () => {
    let checked = 0;
    for (const district of BOARDS) {
      for (let w = 0; w < 20; w++) {
        const before = commissionBoard({ district, time: 72 * w });
        const q = before.find((c) => c.quirk);
        if (!q) continue;
        const after = commissionBoard({ district, time: 72 * w, flags: [`quest_done_${q.id}`] });
        const fixed = (b) => b.filter((c) => !c.quirk).slice(0, 2);
        expect(fixed(after), `${district}#${w}`).toEqual(fixed(before));
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("手头已接的程序化单子，交掉反差单后照样在榜上认得、对得上", () => {
    const before = commissionBoard({ district: "打箭炉", time: 0 });
    const job = before.find((c) => !c.quirk);
    const q = before.find((c) => c.quirk);
    const st = base(0);
    const accepted = acceptCommission(st, job, { district: "打箭炉" });
    const after = commissionBoard({ ...commissionBoardArgs({ ...st, ...accepted.changes, flags: [`quest_done_${q.id}`] }, "打箭炉") });
    expect(after.find((c) => c.id === job.id)).toMatchObject({ kind: job.kind, giver: job.giver });
  });

  it("单子编号按内容取：同一编号背后不会换成另一件事", () => {
    for (const district of BOARDS) {
      for (let w = 0; w < 20; w++) {
        for (const c of commissionBoard({ district, time: 72 * w }).filter((x) => !x.quirk)) {
          expect(c.id).toContain(c.giver);
          const anchor = c.kind === "fetch" ? c.item.name : c.kind === "cook" ? c.cookReq.minTier : c.kind === "craft" ? c.craftReq.category : c.target.name;
          expect(c.id).toContain(anchor);
        }
      }
    }
  });
});

describe("Devin Review #989：箱底报酬的气运加成能抬到红", () => {
  it("橙品箱底报酬在气运 8 抬到红；寻常报酬仍封顶在橙", () => {
    const heir = { reward: { money: 40, heirloom: true, item: { name: "金飞轮", category: "weapon", quality: "橙" } } };
    const got = commissionBoosts(heir, { 气运: 8 });
    expect(got.reward.item.quality).toBe("红");
    expect(got.tags).toContain("气运 8：成色看涨");
    const plain = { reward: { money: 40, item: { name: "x", category: "weapon", quality: "橙" } } };
    expect(commissionBoosts(plain, { 气运: 8 }).reward.item.quality).toBe("橙");
  });

  it("接单锁进快照的也是红品", () => {
    let c = null; let time = 0;
    for (let w = 0; w < 120 && !c; w++) {
      for (const district of BOARDS) {
        c = commissionBoard({ district, time: 72 * w }).find((x) => x.quirk && x.reward.item.quality === "橙");
        if (c) { time = 72 * w; break; }
      }
    }
    expect(c).toBeTruthy();
    const snap = acceptCommission(base(time, { char: { money: 0, special: { 气运: 8 } } }), c, { district: c.boardDistrict }).changes.questProgress[c.id].snapshot;
    expect(snap.reward.item.quality).toBe("红");
  });
});

describe("Devin Review #989：对手住在没解锁的内室就不出单", () => {
  it("打箭炉 1224 时：地窖没解锁时不出找阿芷切磋的单子，解锁后才出", () => {
    const pick = (flags) => variantCandidates({ district: "打箭炉", time: 1224, flags }).map((x) => x.entry).filter((e) => e.target?.name === "阿芷");
    expect(pick([])).toEqual([]);
    expect(pick(["baihua_cellar_unlocked"]).length).toBeGreaterThan(0);
    for (let w = 0; w < 30; w++) {
      for (const c of commissionBoard({ district: "打箭炉", time: 72 * w })) expect(c.target?.name).not.toBe("阿芷");
    }
  });

  it("接单按同一判定：没解锁时递上那张单子也接不下", () => {
    const entry = variantCandidates({ district: "打箭炉", time: 1224, flags: ["baihua_cellar_unlocked"] }).map((x) => x.entry).find((e) => e.target?.name === "阿芷");
    expect(acceptCommission(base(1224), entry, { district: "打箭炉" }).changes).toBeUndefined();
  });
});

describe("Devin Review #989：动态悬赏随目击处换写", () => {
  it("马匪挪窝：现写文字的编号跟着目击处变，进度与领赏仍认原悬赏编号", () => {
    const a = dynamicBountyCard({ id: "raid_hf", title: "黑风马匪", origin: "有人在玉泉寨见到黑风骑手", reward: 80 });
    const b = dynamicBountyCard({ id: "raid_hf", title: "黑风马匪", origin: "有人在大草甸见到黑风骑手", reward: 80 });
    expect(a.id).not.toBe(b.id);
    expect(a.questId).toBe("raid_hf");
    expect(b.questId).toBe("raid_hf");
    expect(dynamicBountyCard({ id: "raid_hf", origin: "有人在玉泉寨见到黑风骑手", reward: 80 }).id).toBe(a.id);
  });
});

describe("Devin Review #989 复审：远地缓存 NPC 押金与箱底重名不串品类", () => {
  it("委托人在曾到访过的远地 roomCache 中：接单同步从 roomCache 划走该随身物，回头进城不再上货架", () => {
    const { c, time } = firstGiftJob();
    const otherDistrict = c.giverDistrict || "雅江";
    const roomCache = {
      [otherDistrict]: {
        npcs: [{ name: c.giver, carriedItems: [{ id: c.reward.item.carryId, name: c.reward.item.name }, { id: "keep_1", name: "留着的物件" }] }],
      },
    };
    const accepted = acceptCommission(base(time, { room: { name: c.boardDistrict, npcs: [] }, roomCache }), c, { district: c.boardDistrict });
    expect(typeof accepted.changes.roomCache).toBe("function");
    const nextCache = accepted.changes.roomCache(roomCache);
    expect(nextCache[otherDistrict].npcs[0].carriedItems.map((it) => it.id)).toEqual(["keep_1"]);
  });

  it("箱底报酬说书人起名与 catalog 别品类道具重名（如饰品起名红缨枪）：仍按系统品类造饰品，不变成兵器", () => {
    const got = rewardItemInstance({ name: "红缨枪", category: "accessory", quality: "橙", desc: "老掌柜压箱底的玉佩" }, "橙", { heirloom: true });
    expect(got.category).toBe("accessory");
    expect(got.name).toBe("红缨枪");
    expect(got.quality).toBe("橙");
    // 走 acceptCommission 全链路同样守住品类
    let c = null; let time = 0;
    for (let w = 0; w < 60 && !c; w++) {
      for (const district of BOARDS) {
        c = commissionBoard({ district, time: 72 * w }).find((x) => x.quirk && x.reward?.heirloom && x.reward?.item?.category !== "weapon");
        if (c) { time = 72 * w; break; }
      }
    }
    expect(c).toBeTruthy();
    const accepted = acceptCommission(base(time), { ...c, text: { title: "试单", rewardName: "红缨枪", rewardDesc: "家传旧物" } }, { district: c.boardDistrict });
    const snapItem = accepted.changes.questProgress[c.id].snapshot.reward.item;
    expect(snapItem.category).toBe(c.reward.item.category);
    expect(snapItem.name).toBe("红缨枪");
  });
});
