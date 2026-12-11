// 亲密回合里对门禁对象的情话不再另记「搭话投机 / 言语冲撞」：好感只由 intimate.js 按情愿档位签一条。
import { describe, expect, it } from "vitest";
import { handleTalk } from "./talk.js";

const mkJ = (intimateNpc) => {
  let n = 0;
  return { facts: [], nextFactId: () => `f${++n}`, envelope: { intimateCtx: intimateNpc ? { npc: intimateNpc } : null } };
};

describe("亲密回合的情话", () => {
  it("对门禁对象：强硬、敌意、讨巧都不出搭话事实", () => {
    for (const stance of ["forceful", "hostile", "clever"]) {
      const J = mkJ("元朵朵");
      handleTalk(J, { kind: "talk", stance }, { name: "元朵朵" });
      expect(J.facts).toHaveLength(0);
    }
  });
  it("对旁人、或不在亲密回合：照旧结算", () => {
    const J1 = mkJ("元朵朵");
    handleTalk(J1, { kind: "talk", stance: "hostile" }, { name: "铁伯" });
    expect(J1.facts[0]).toMatchObject({ npc: "铁伯", reason: "言语冲撞" });
    const J2 = mkJ(null);
    handleTalk(J2, { kind: "talk", stance: "forceful" }, { name: "元朵朵" });
    expect(J2.facts[0]).toMatchObject({ affectionDelta: -1 });
  });
});
