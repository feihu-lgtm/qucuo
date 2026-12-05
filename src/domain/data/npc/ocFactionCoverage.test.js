// FAC-1 侠客池势力标签全覆盖守卫：每个 faction 要么挂靠驻地势力，要么明确登记为散人。
import { describe, expect, it } from "vitest";
import { ADVENTURER_POOL } from "../adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../adventurers/adventurersIP.js";
import { FACTION } from "../factions/npcFactions.js";
import { OC_FACTION_NEAR, OC_SCATTERED_FACTIONS, ocNearFaction } from "./randomPassers.js";

const POOL = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP];
const CANON = new Set(Object.values(FACTION));

describe("FAC-1 侠客势力归属", () => {
  it("池内每个势力标签都已分类（挂靠或明确散人），且两表不重叠", () => {
    const scattered = new Set(OC_SCATTERED_FACTIONS);
    const unclassified = [...new Set(POOL.map((a) => a.faction))]
      .filter((f) => !(f in OC_FACTION_NEAR) && !scattered.has(f));
    expect(unclassified).toEqual([]);
    expect(OC_SCATTERED_FACTIONS.filter((f) => f in OC_FACTION_NEAR)).toEqual([]);
  });

  it("挂靠目标全部是 npcFactions.FACTION 的权威势力名", () => {
    expect(Object.values(OC_FACTION_NEAR).filter((v) => !CANON.has(v))).toEqual([]);
  });

  it("雪山派侠客挂靠雪山派，不再落成散人", () => {
    const xueshan = POOL.filter((a) => a.faction === "雪山派");
    expect(xueshan.length).toBeGreaterThan(0);
    for (const a of xueshan) expect(ocNearFaction(a)).toBe("雪山派");
  });

  it("拍板升格的四个本地势力是权威驻地势力，侠客按本名挂靠", () => {
    for (const name of ["打箭炉", "跑马山", "康巴马帮", "康巴武盟"]) {
      expect(CANON.has(name)).toBe(true);
      expect(OC_FACTION_NEAR[name]).toBe(name);
      expect(OC_SCATTERED_FACTIONS).not.toContain(name);
    }
  });
});
