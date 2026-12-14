import { describe, it, expect } from "vitest";
import { ADVENTURER_POOL_IP, ADVENTURER_IP_BY_NAME } from "./adventurersIP.js";
import { NPC_SIGNATURE_MOVES, SIGNATURE_SLOT_KEYS } from "../npc/npcSignatureMoves.js";
import { deriveMovesetFromSig } from "../../rules/npc/npcMovesets.js";
import { ocSignatureMovesPreferred } from "../../rules/companion/ocKungfu.js";
import { CATALOG_INDEX } from "../items/catalog.js";
import { WANDERING_OCS } from "../../rules/npc/ocWander.js";

const maoer = ADVENTURER_POOL_IP.find((a) => a.id === "adv_maoer_guniang");
const SPEC_MOVES = ["折梅锁骨", "拈花夺刃", "错骨拿脉", "蜷身养息"];

describe("猫儿姑娘 adv_maoer_guniang 档案", () => {
  it("入池且关键字段齐备：红袍 levelCap=5、老家锚点天都镇（游走不占鱼定村）、女性私房段非空", () => {
    expect(maoer).toBeTruthy();
    expect(ADVENTURER_IP_BY_NAME["猫儿姑娘"]).toBe(maoer);
    expect(maoer.levelCap).toBe(5);
    expect(maoer.homeDistrict).toBe("天都镇");
    expect(maoer.homeResident).toBeFalsy();
    expect(maoer.gender).toBe("女");
    expect(maoer.nsfw).toBeTruthy();
    expect(maoer.fullBio).toBe(maoer.lifeHistory);
    expect(WANDERING_OCS.some((a) => a.name === "猫儿姑娘")).toBe(true);
  });

  it("carry 全部命中 CATALOG_INDEX 且 category/quality 逐字一致", () => {
    expect(maoer.carry.length).toBeGreaterThanOrEqual(3);
    for (const c of maoer.carry) {
      const entry = CATALOG_INDEX[c.name];
      expect(entry, `carry ${c.name}`).toBeTruthy();
      expect(c.category).toBe(entry.category);
      expect(c.quality).toBe(entry.quality);
    }
  });
});

describe("猫儿姑娘绝顶擒拿外功四槽显式接线", () => {
  const sig = NPC_SIGNATURE_MOVES["猫儿姑娘"];

  it("显式表四槽齐备且与池内 kungfu.moves 招名集合一致", () => {
    expect(sig).toBeTruthy();
    for (const slot of ["攻击", "防御", "状态", "回气"]) {
      expect(SIGNATURE_SLOT_KEYS).toContain(slot);
      expect(sig[slot]?.name).toBeTruthy();
    }
    expect(maoer.kungfu.moves.map((m) => m.name).sort()).toEqual([...SPEC_MOVES].sort());
    expect([sig.攻击.name, sig.防御.name, sig.状态.name, sig.回气.name].sort()).toEqual([...SPEC_MOVES].sort());
  });

  it("入队伙伴路径与派生招式表四招尽数落槽", () => {
    const preferred = ocSignatureMovesPreferred(maoer);
    expect(preferred).toBe(sig);
    const moveset = deriveMovesetFromSig({ name: maoer.name, levelCap: maoer.levelCap }, preferred, { levelCap: maoer.levelCap });
    const names = moveset.map((m) => m.name);
    for (const m of SPEC_MOVES) expect(names).toContain(m);
  });

  it("招名全局不撞车：四招与既有专属表内任意他人招名不重", () => {
    const others = new Set();
    for (const [npcName, rec] of Object.entries(NPC_SIGNATURE_MOVES)) {
      if (npcName === "猫儿姑娘") continue;
      for (const slot of SIGNATURE_SLOT_KEYS) {
        if (rec?.[slot]?.name) others.add(rec[slot].name);
      }
    }
    for (const m of SPEC_MOVES) expect(others.has(m), `collision ${m}`).toBe(false);
  });
});
