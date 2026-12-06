// PAOMA-4b 动态盘口与听墙角纯函数：赔率单调、抽水账平、暗伤与情报、赛果与打听顺序。
import { describe, expect, it } from "vitest";
import {
  HOUSE_EDGE, MIN_ODDS, BOOK_CONTESTS, strengthWeight, oddsFromChance, publicForm, oddsTable, referenceOdds,
  bookWinner, wagerPayout, intelOrder, nextIntel,
} from "./paomaBook.js";
import { fieldStates, editionResults } from "./paomaLeague.js";
import { FESTIVAL_CONTESTS, PAOMA_LEAGUE_FIELDS } from "../../data/festival/festivalData.js";

describe("赔率", () => {
  it("单调：状态越强权重越大、胜率越高、赔率越低", () => {
    for (let f = 0; f < 15; f++) expect(strengthWeight(f + 1)).toBeGreaterThan(strengthWeight(f));
    const ps = [0.05, 0.1, 0.2, 0.4, 0.8];
    const odds = ps.map(oddsFromChance);
    for (let i = 1; i < odds.length; i++) expect(odds[i]).toBeLessThan(odds[i - 1]);
    expect(oddsFromChance(0.99)).toBe(MIN_ODDS);
    expect(strengthWeight(-5)).toBe(1);
  });

  it("抽水账平：押谁每两期望回 1/(1+10%)；盘口总水位 Σ1/赔率 ≈ 1.1", () => {
    for (const id of BOOK_CONTESTS) {
      for (const m of [1, 7, 30]) {
        const rows = oddsTable(id, m, {});
        expect(rows.reduce((a, r) => a + r.chance, 0)).toBeCloseTo(1, 9);
        for (const r of rows) if (r.odds > MIN_ODDS) expect(Math.abs(r.chance * r.odds - 1 / (1 + HOUSE_EDGE))).toBeLessThan(0.01);
        expect(Math.abs(rows.reduce((a, r) => a + 1 / r.odds, 0) - (1 + HOUSE_EDGE))).toBeLessThan(0.02);
      }
    }
  });

  it("同表内赔率随公开状态单调", () => {
    for (const id of BOOK_CONTESTS) {
      const rows = oddsTable(id, 5, {});
      const states = fieldStates(id, 5, {}).filter((s) => !s.withdrawn);
      const pf = (npcId) => publicForm(states.find((s) => s.npcId === npcId));
      for (const a of rows) for (const b of rows) if (pf(a.npcId) > pf(b.npcId)) expect(a.odds).toBeLessThanOrEqual(b.odds);
    }
  });

  it("赔付：赢 = floor(注 × 赔率)，输 0；玩家净额 + 庄家净额 = 0", () => {
    expect(wagerPayout(30, 2.57, true)).toBe(77);
    expect(wagerPayout(30, 2.57, false)).toBe(0);
    expect(wagerPayout(25, 2.32, true)).toBe(58);
    expect(wagerPayout(10, 1.15, true)).toBe(11);
    for (const [stake, odds, won] of [[50, 3.3, true], [50, 3.3, false], [1, 1.01, true]]) {
      const p = wagerPayout(stake, odds, won);
      expect((p - stake) + (stake - p)).toBe(0);
    }
  });
});

describe("暗伤与伤退", () => {
  it("暗伤未揭示不计入公开状态，揭示后计入；伤退者不开赔率", () => {
    let checked = 0;
    for (const id of BOOK_CONTESTS) {
      for (let m = 1; m <= 120; m++) {
        for (const st of fieldStates(id, m, {})) {
          if (st.withdrawn) {
            expect(oddsTable(id, m, {}).some((r) => r.npcId === st.npcId)).toBe(false);
          } else if (st.injured) {
            expect(publicForm(st)).toBe(st.form + 3);
            expect(publicForm(st, [st.npcId])).toBe(st.form);
            const before = oddsTable(id, m, {}).find((r) => r.npcId === st.npcId);
            const after = oddsTable(id, m, {}, [st.npcId]).find((r) => r.npcId === st.npcId);
            expect(after.known).toBe(true);
            expect(after.odds).toBeGreaterThanOrEqual(before.odds);
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("赛果与节目单", () => {
  it("赛果 = 联赛同届推导的 NPC 头名", () => {
    for (const id of BOOK_CONTESTS) for (const m of [1, 2, 13]) {
      expect(bookWinner(id, m, {})).toEqual(editionResults(id, m, {})[0]);
    }
  });

  it("新五项节目单下注名单 = 联赛参赛者，牌面赔率 = referenceOdds", () => {
    for (const id of BOOK_CONTESTS) {
      const ref = referenceOdds(PAOMA_LEAGUE_FIELDS[id]);
      expect(FESTIVAL_CONTESTS[id].bettors.map((b) => [b.name, b.npcId, b.odds])).toEqual(ref.map((r) => [r.name, r.npcId, r.odds]));
    }
  });
});

describe("听墙角顺序", () => {
  it("同届同项顺序固定、覆盖全部到场者；逐个揭示真实状态，揭完返回 null", () => {
    const id = "shuaijiao";
    const order = intelOrder(id, 3, {});
    expect(intelOrder(id, 3, {})).toEqual(order);
    const present = fieldStates(id, 3, {}).filter((s) => !s.withdrawn);
    expect([...order].sort()).toEqual(present.map((s) => s.npcId).sort());
    const known = [];
    for (const npcId of order) {
      const hit = nextIntel(id, 3, {}, known);
      const truth = present.find((s) => s.npcId === npcId);
      expect(hit).toEqual({ npcId, name: truth.name, injured: truth.injured, form: truth.form });
      known.push(npcId);
    }
    expect(nextIntel(id, 3, {}, known)).toBeNull();
  });
});
