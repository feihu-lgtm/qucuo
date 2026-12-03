// B17 战利品结算卡合并：settleId 落组 / lootSlot 回填 / prompt 白描同批 / 渲染分组。
import { describe, it, expect } from "vitest";
import { settleNpcDuel } from "./settleDuel.js";
import { buildDuelNarrationPrompt, parseDuelNarration, duelNarrationSlots, DUEL_LOOT_SLOT, DUEL_END_SLOT } from "../../domain/rules/combat/duelBrief.js";
import { insertBackfill } from "../../domain/rules/log/backfill.js";

const baseState = () => ({
  char: { name: "陈虎方", hp: [100, 100], special: { 气运: 5 } },
  room: { name: "打箭炉", npcs: [{ name: "素商" }] },
  inv: [], skills: [], flags: [], questProgress: {}, varTree: {}, pot: 0, time: 100,
});
// B16 起普通切磋不夺物——本文件的结算卡用例都以敌对局为前提，foe 标 hostile。
const foe = { name: "素商", id: "npc_sushang", levelCap: 4, hostile: true };
const loot = {
  droppedItem: { id: "it_x1", name: "神鸟金纹剑", quality: "橙", category: "weapon" },
  droppedMoney: 143,
  guaranteedLoot: [{ id: "it_g1", name: "虎胆", quality: "绿", category: "misc" }],
};

describe("B17 settleId 落组", () => {
  it("标题/潜能/交情/银两/战利品同组，末条战利品行带 lootSlot", () => {
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", loot, battleLog: [] });
    const grouped = result.logs.filter((l) => l.settleId);
    expect(grouped.length).toBeGreaterThan(0);
    // 全组同一个 settleId
    expect(new Set(grouped.map((l) => l.settleId)).size).toBe(1);
    const parts = grouped.map((l) => l.settlePart).filter(Boolean);
    expect(parts).toContain("title");
    expect(parts).toContain("pot");
    expect(parts).toContain("loot");
    expect(parts).toContain("money");
    // lootSlot 落在战利品/银两行，且唯一
    const slotLines = result.logs.filter((l) => l.lootSlot);
    expect(slotLines).toHaveLength(1);
  });

  it("无战利品时无 lootSlot，组仍在（潜能交情照归一卡）", () => {
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", battleLog: [] });
    expect(result.logs.filter((l) => l.lootSlot)).toHaveLength(0);
    expect(result.logs.filter((l) => l.settleId).length).toBeGreaterThan(0);
  });


});

describe("B17 候补战利品三通道（必掉单件/气运掉落/闪避顺摸）", () => {
  it("必掉单件：settlePart loot + grantedLoot 收名", () => {
    const richFoe = { ...foe, guaranteedDrop: { name: "雪山灵芝", quality: "橙", category: "misc" } };
    const result = settleNpcDuel(baseState(), richFoe, { outcome: "win", battleLog: [] });
    const row = result.logs.find((l) => (l.text || "").includes("雪山灵芝"));
    expect(row?.settlePart).toBe("loot");
    expect(row?.settleId).toBeTruthy();
    expect(result.grantedLoot).toEqual([{ name: "雪山灵芝", quality: "橙" }]);
  });

  it("气运掉落：rng 命中时入组入册", () => {
    const carrier = { ...foe, carriedItems: [{ id: "c1", name: "镶金匕首", quality: "红", category: "weapon" }] };
    const result = settleNpcDuel(baseState(), carrier, { outcome: "win", battleLog: [], rng: () => 0 });
    const row = result.logs.find((l) => (l.text || "").includes("镶金匕首"));
    expect(row?.settlePart).toBe("loot");
    expect(result.grantedLoot).toEqual([{ name: "镶金匕首", quality: "红" }]);
  });

  it("闪避顺摸：行入结算组", () => {
    const stolen = [{ id: "s1", name: "丝帕", quality: "白", category: "misc" }];
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", battleLog: [], dodgeStolenItems: stolen });
    const row = result.logs.find((l) => (l.text || "").includes("丝帕"));
    expect(row?.settlePart).toBe("loot");
    expect(row?.settleId).toBeTruthy();
  });

  it("无内部开奖时 grantedLoot 为空册", () => {
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", battleLog: [] });
    expect(result.grantedLoot).toEqual([]);
  });
});

describe("B17 交接白描同批回填", () => {
  it("prompt 带战利品清单与 loot 键契约", () => {
    const { sys, user } = buildDuelNarrationPrompt([], {
      outcomeText: "你技高一筹",
      lootFacts: { items: [{ name: "神鸟金纹剑", quality: "橙" }], money: 143 },
    });
    expect(sys).toContain("loot");
    expect(user).toContain("神鸟金纹剑");
    expect(user).toContain("143");
    // 无战利品不带 loot 契约
    const bare = buildDuelNarrationPrompt([], { outcomeText: "x" });
    expect(bare.user).not.toContain("战利品");
  });

  it("parse/slots 往返：loot 键进 DUEL_LOOT_SLOT", () => {
    const narration = parseDuelNarration('{"rounds":[],"ending":"完","loot":"她抹抹袖口，把剑双手递了过来。"}', 0);
    expect(narration.loot).toContain("递");
    const slots = duelNarrationSlots(narration);
    expect(slots[DUEL_LOOT_SLOT]).toContain("递");
    expect(slots[DUEL_END_SLOT]).toBe("完");
  });

  it("insertBackfill 回填行随账行落同一 settleId", () => {
    const log = [
      { t: "item", text: "⚔ 战利品", settleId: "s1", fillKey: "k1", fillSlot: DUEL_LOOT_SLOT },
    ];
    const next = insertBackfill(log, "k1", { [DUEL_LOOT_SLOT]: "她双手递了过来。" });
    const prose = next.find((e) => e.fillProse);
    expect(prose).toBeTruthy();
    expect(prose.settleId).toBe("s1");
    expect(prose.t).toBe("desc");
  });
});
