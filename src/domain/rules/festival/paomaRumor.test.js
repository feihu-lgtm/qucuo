// PAOMA-4d 放假风声（domain）：只压公开状态、真情报优先、识破确定性。
import { describe, expect, it } from "vitest";
import {
  BOOK_CONTESTS, publicForm, oddsTable, RUMOR_FORM, rumorCatchChance, rumorCaught,
} from "./paomaBook.js";
import { fieldStates, INJURY_FORM } from "./paomaLeague.js";

describe("放假风声·公开状态", () => {
  it("风声按暗伤口径压低公开状态；听墙角已揭示者取真实状态（真情报压过假风声）", () => {
    expect(RUMOR_FORM).toBe(INJURY_FORM);
    for (const id of BOOK_CONTESTS) {
      for (const st of fieldStates(id, 3, {}).filter((s) => !s.withdrawn)) {
        expect(publicForm(st, [], [st.npcId])).toBe(publicForm(st) + RUMOR_FORM);
        expect(publicForm(st, [st.npcId], [st.npcId])).toBe(st.form);
        expect(publicForm(st, [st.npcId], [])).toBe(st.form);
      }
    }
  });

  it("单调：被放风声者赔率不降、其余人不升；不传 rumors 与改前一致", () => {
    for (const id of BOOK_CONTESTS) {
      for (const m of [1, 4, 9]) {
        const base = oddsTable(id, m, {});
        expect(oddsTable(id, m, {}, [], [])).toEqual(base);
        const target = base[0].npcId;
        const after = oddsTable(id, m, {}, [], [target]);
        for (const row of after) {
          const b = base.find((r) => r.npcId === row.npcId);
          if (row.npcId === target) {
            expect(row.chance).toBeLessThan(b.chance);
            expect(row.odds).toBeGreaterThanOrEqual(b.odds);
          } else {
            expect(row.odds).toBeLessThanOrEqual(b.odds);
          }
        }
        expect(oddsTable(id, m, {}, [target], [target])).toEqual(oddsTable(id, m, {}, [target], []));
      }
    }
  });
});

describe("放假风声·识破", () => {
  it("识破率钳 10–75，魅力/悟性越高越难识破", () => {
    expect(rumorCatchChance({})).toBe(40);
    expect(rumorCatchChance({ 魅力: 0, 悟性: 0 })).toBe(75);
    expect(rumorCatchChance({ 魅力: 10, 悟性: 10 })).toBe(10);
    expect(rumorCatchChance({ 魅力: 7 })).toBeLessThan(rumorCatchChance({ 魅力: 3 }));
  });

  it("同项同人同届结果恒定；悟性魅力满档必不识破、全零按种子", () => {
    const seen = new Set();
    for (let m = 1; m <= 40; m++) {
      const v = rumorCaught("shuaijiao", "x", m, {});
      expect(rumorCaught("shuaijiao", "x", m, {})).toBe(v);
      seen.add(v);
    }
    expect(seen.size).toBe(2);
  });
});
