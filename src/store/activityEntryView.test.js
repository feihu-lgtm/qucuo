// 右栏顶「此地可入」入口条视图：只认本据点的地宫类建筑与正在本地办的盛事，插件禁用时零条。
import { describe, expect, it } from "vitest";
import { activityEntriesAt, ceremonyTitle } from "./activityEntryView.js";

const running = (cast) => ({ kind: "ceremony", status: "running", cast });

describe("activityEntriesAt", () => {
  it("白塔：地宫在「白塔地宫」内层房——站在门前可一键进，别处只写在哪", () => {
    const [atDoor] = activityEntriesAt({ room: { name: "白塔" }, innerRoomName: "白塔地宫" });
    expect(atDoor).toMatchObject({
      key: "dungeon:white_pagoda_crypt", kind: "dungeon", name: "白塔地宫", sub: "封闭探险", atHand: true, where: "",
    });
    expect(atDoor.building).toMatchObject({ id: "baita_crypt_entrance", district: "白塔" });
    const [away] = activityEntriesAt({ room: { name: "白塔" }, innerRoomName: "塔基石柱前院" });
    expect(away).toMatchObject({ atHand: false, where: "白塔地宫" });
  });

  it("村口大集算开放会场；锦官城两座地宫按建筑表顺序都列出，不在眼前的写明内层房", () => {
    const [fair] = activityEntriesAt({ room: { name: "鱼定村" }, innerRoomName: "大集彩旗牌坊" });
    expect(fair).toMatchObject({ kind: "fair", sub: "开放会场 · 集市", atHand: true });
    const jin = activityEntriesAt({ room: { name: "锦官城" }, innerRoomName: "锦官鬼市入口" });
    expect(jin.map((e) => [e.name, e.atHand, e.where])).toEqual([["锦官鬼市", true, ""], ["蜀王府地宫", false, "王府枯井"]]);
  });

  it("盛事只列本据点正在办、界面支持的场次，排在地宫前面；厨艺大赛有了会场外壳，列在盛事之后", () => {
    const varTree = { 世界: { 盛事: {
      wedding_1: running({ couple: ["阿甲", "阿乙"], district: "鱼定村" }),
      funeral_1: running({ kind: "funeral", deceased: "丹增", district: "天都镇" }),
      shou_1: { kind: "ceremony", status: "done", cast: { kind: "shou", district: "鱼定村" } },
      cook_1: running({ kind: "cookoff", district: "鱼定村" }),
    } } };
    const list = activityEntriesAt({ room: { name: "鱼定村" }, innerRoomName: "村口", varTree });
    expect(list.map((e) => e.key)).toEqual(["ceremony:wedding_1", "venue:cook_1", "dungeon:yuding_market_fair"]);
    expect(list[1]).toMatchObject({ kind: "venue", name: "厨艺大赛", venue: { kind: "cookoff", id: "cook_1" } });
    expect(list[0]).toMatchObject({ kind: "ceremony", name: "阿甲、阿乙的喜宴", sub: "开放会场 · 盛事", atHand: true, ceremonyId: "wedding_1" });
  });

  it("盛事会场设在主家那间房：人在家里只写在哪，走到门前才能进（不把人一键「传」进席）", () => {
    const varTree = { 世界: { 盛事: { shou_鱼定村_5: running({ kind: "shou", protagonist: "鱼定大娘", district: "鱼定村" }) } } };
    const [home] = activityEntriesAt({ room: { name: "鱼定村" }, innerRoomName: "溪边小屋", varTree });
    expect(home).toMatchObject({ kind: "ceremony", ceremonyId: "shou_鱼定村_5", atHand: false, where: "大娘家" });
    const [door] = activityEntriesAt({ room: { name: "鱼定村" }, innerRoomName: "大娘家", varTree });
    expect(door).toMatchObject({ atHand: true, where: "" });
  });

  it("插件禁用、没有据点、据点没有副本：一条都不给（入口条零占位）", () => {
    expect(activityEntriesAt({ room: { name: "白塔" }, dungeonEnabled: false })).toEqual([]);
    expect(activityEntriesAt({ room: null })).toEqual([]);
    expect(activityEntriesAt({ room: { name: "无此地" } })).toEqual([]);
  });
});

describe("ceremonyTitle", () => {
  it("喜宴写新人、白事写逝者、其余写主角，都没有就只写种类", () => {
    expect(ceremonyTitle("x", running({ kind: "funeral", deceased: "丹增" }))).toBe("丹增的白事");
    expect(ceremonyTitle("x", running({ kind: "biwu", protagonist: "卓玛" }))).toBe("卓玛的比武招亲");
    expect(ceremonyTitle("x", running({ kind: "shou" }))).toBe("寿宴");
  });
});

describe("跑马会期入口", () => {
  it("后山平台有正在办的一届会期才列；别处、已散都不列", () => {
    const pf = (status) => ({ fair: { 3: { status } } });
    expect(activityEntriesAt({ room: { name: "后山平台" }, paomaFestival: pf("running") }).map((e) => e.key)).toContain("venue:paoma");
    expect(activityEntriesAt({ room: { name: "后山平台" }, paomaFestival: pf("ended") }).map((e) => e.key)).not.toContain("venue:paoma");
    expect(activityEntriesAt({ room: { name: "鱼定村" }, paomaFestival: pf("running") }).map((e) => e.key)).not.toContain("venue:paoma");
  });
});

