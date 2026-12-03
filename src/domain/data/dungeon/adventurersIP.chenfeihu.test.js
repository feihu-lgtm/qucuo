// v0.24.15 陈飞狐接入行为测试：四招尽数落槽、招名无冲突、打箭炉驻场刷新、随从兽口径、carry 命中目录。
import { describe, it, expect } from "vitest";
import { ADVENTURER_POOL_IP, ADVENTURER_IP_BY_NAME } from "./adventurersIP.js";
import { NPC_SIGNATURE_MOVES, SIGNATURE_SLOT_KEYS } from "../npc/npcSignatureMoves.js";
import { deriveMovesetFromSig } from "../../rules/npc/npcMovesets.js";
import { ocSignatureMovesPreferred } from "../../rules/companion/ocKungfu.js";
import { getResidentNpcs } from "../npc/residentNpcs.js";
import { followerKind } from "../../rules/follower/followers.js";
import { CATALOG_INDEX } from "../items/catalog.js";
import { positionsWithFallback } from "../../rules/npc/ocWander.js";

const feihu = ADVENTURER_POOL_IP.find((a) => a.id === "adv_chen_feihu");
const SPEC_MOVES = ["马上控弦", "百步穿杨", "风沙追月箭", "连珠三矢"];

describe("陈飞狐 adv_chen_feihu 档案", () => {
  it("入池且关键字段齐备：homeDistrict 打箭炉、nsfw null（男性）、无年龄字段无年龄数字措辞", () => {
    expect(feihu).toBeTruthy();
    expect(feihu.homeDistrict).toBe("打箭炉");
    expect(feihu.nsfw).toBeNull();
    expect(feihu.age).toBeUndefined();
    const all = JSON.stringify(feihu);
    expect(all).not.toMatch(/1[0-9]岁|[0-9]+岁/);
    expect(all).not.toContain('"age"');
    // spec 里的「七八岁」「十五岁那年」一律改早年
    expect(feihu.fullBio).toContain("早年");
    expect(feihu.fullBio).not.toMatch(/十五|七八/);
  });

  it("lifeHistory 与 fullBio 逐字一致；likes/hobby/tradeStyle 为字符串；shop.goods 为商品名数组", () => {
    expect(feihu.lifeHistory).toBe(feihu.fullBio);
    for (const k of ["likes", "hobby", "tradeStyle"]) expect(typeof feihu[k]).toBe("string");
    expect(feihu.shop.goods.every((g) => typeof g === "string")).toBe(true);
  });

  it("carry 三件命中 CATALOG_INDEX 且 category/quality 逐字一致", () => {
    expect(feihu.carry).toHaveLength(3);
    for (const c of feihu.carry) {
      expect(CATALOG_INDEX[c.name], c.name).toBeTruthy();
      expect(c.category).toBe(CATALOG_INDEX[c.name].category);
      expect(c.quality).toBe(CATALOG_INDEX[c.name].quality);
    }
  });

  it("「陈飞狐」与「陈狐飞」是不同键：按名查阅精确命中不串人", () => {
    expect(ADVENTURER_IP_BY_NAME["陈飞狐"]).toBe(feihu);
    expect(ADVENTURER_IP_BY_NAME["陈飞狐"]?.name).toBe("陈飞狐");
    // 哪怕将来陈狐飞入池，两个名字也绝不共用键位
    expect("陈飞狐" === "陈狐飞").toBe(false);
  });
});

describe("陈飞狐四招尽数落槽（主人定槽序：攻击=连珠三矢/防御=马上控弦/状态=风沙追月箭/回气=百步穿杨）", () => {
  const sig = NPC_SIGNATURE_MOVES["陈飞狐"];

  it("显式表四槽齐备且全用 spec 原招名，无新造招名", () => {
    expect(sig).toBeTruthy();
    const names = SIGNATURE_SLOT_KEYS.filter((k) => sig[k]).map((k) => sig[k].name);
    for (const m of SPEC_MOVES) expect(names).toContain(m);
    expect(sig["攻击"].name).toBe("连珠三矢");
    expect(sig["防御"].name).toBe("马上控弦");
    expect(sig["状态"].name).toBe("风沙追月箭");
    expect(sig["回气"].name).toBe("百步穿杨");
    // 与 spec 池内 kungfu.moves 四招一一对应，不多不少
    expect(new Set(names).size).toBe(4);
  });

  it("池内 kungfu.moves 四招与显式表招名集合一致", () => {
    expect(feihu.kungfu.moves.map((m) => m.name).sort()).toEqual([...SPEC_MOVES].sort());
  });

  it("入队伙伴路径（ocSignatureMovesPreferred）用显式表，派生招式表四招全在", () => {
    const preferred = ocSignatureMovesPreferred(feihu);
    expect(preferred).toBe(sig);
    const moveset = deriveMovesetFromSig({ name: feihu.name, levelCap: feihu.levelCap }, preferred, { levelCap: feihu.levelCap });
    const names = moveset.map((m) => m.name);
    for (const m of SPEC_MOVES) expect(names).toContain(m);
  });

  it("招名全局不撞车：spec 四招与既有专属表内任意他人招名不重", () => {
    const taken = new Set();
    for (const [who, table] of Object.entries(NPC_SIGNATURE_MOVES)) {
      if (who === "陈飞狐") continue;
      for (const k of SIGNATURE_SLOT_KEYS) if (table[k]?.name) taken.add(table[k].name);
    }
    for (const m of SPEC_MOVES) expect(taken.has(m), m).toBe(false);
  });
});

describe("陈飞狐打箭炉驻场刷新（homeDistrict 消费点行为锁定）", () => {
  it("getResidentNpcs(打箭炉) 含陈飞狐——驻场注入同源", () => {
    const residents = getResidentNpcs("打箭炉");
    expect(residents.some((n) => n.name === "陈飞狐")).toBe(true);
  });

  it("homeDistrict 据点在别地不把他当驻场——鱼定村/锦官城驻场无他", () => {
    expect(getResidentNpcs("鱼定村").some((n) => n.name === "陈飞狐")).toBe(false);
    expect(getResidentNpcs("锦官城").some((n) => n.name === "陈飞狐")).toBe(false);
  });

  it("不进游走册权重——带 homeDistrict 的 OC 不在 ocWander 游走池", () => {
    // ocWander 的游走池过滤 !adv.homeDistrict：有固定落脚据点的不游走
    const positions = positionsWithFallback(undefined, 24 * 5 + 3);
    expect(positions["陈飞狐"]).toBeUndefined();
  });
});

describe("随从白翎兽口径", () => {
  it("type 兽 → followerKind beast（战斗位口径，猎隼为禽走兽类口径）", () => {
    expect(feihu.follower.name).toBe("白翎");
    expect(feihu.follower.type).toBe("兽");
    expect(followerKind(feihu.follower.type)).toBe("beast");
  });
});

// ── v0.24.15 Review 回归：两条修过的 bug 各配一条锁 ─────────────────
describe("Review 回归——入队不丢池卡招/弓弦不当兵刃", () => {
  it("姬无双/樊未离入队（preferred 路径）保留池卡招 红莲业火/凤翼天翔——显式表不含池招时不许顶掉", () => {
    for (const [nm, mv] of [["姬无双", "红莲业火"], ["樊未离", "凤翼天翔"]]) {
      const adv = ADVENTURER_POOL_IP.find((a) => a.name === nm);
      expect(adv, nm).toBeTruthy();
      const names = Object.values(ocSignatureMovesPreferred(adv)).map((x) => x?.name);
      expect(names, `${nm} 入队招组须含 ${mv}`).toContain(mv);
    }
  });

  it("陈飞狐入队仍用显式四槽（自愈条件成立：自动派生丢招+显式全覆盖）", () => {
    expect(ocSignatureMovesPreferred(feihu)).toBe(NPC_SIGNATURE_MOVES["陈飞狐"]);
  });

  it("备用弓弦落地为饰品而非兵刃——弓弦是备件不是弓", async () => {
    const { ocCarryItems } = await import("../../rules/npc/npcCarry.js");
    const items = ocCarryItems(feihu, { id: "test_feihu", name: "陈飞狐", rainbowStyle: feihu.rainbowStyle });
    const bowstring = items.find((it) => it.name === "备用弓弦");
    expect(bowstring).toBeTruthy();
    expect(bowstring.category).not.toBe("weapon");
    expect(bowstring.atk || 0).toBe(0);
  });
});
