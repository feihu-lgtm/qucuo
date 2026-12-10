// 告示栏、镖局的事实卡：数据里已没有预制的 desc，事由交说书人现写；事实行就是写不出时显示的那一行。
import { describe, expect, it } from "vitest";
import { dynamicBountyCard, escortCard, officialBountyCard } from "./boardCardsView.js";
import { BOUNTY_QUESTS } from "../domain/data/quests/bountyQuests.js";
import { ESCORT_QUESTS } from "../domain/data/quests/escortQuests.js";
import { getPromptDef } from "../domain/rules/prompt/registry.js";
import "../domain/rules/prompt/calls/commissionCalls.js";

describe("事实卡", () => {
  it("官府悬赏与镖局差事的数据只剩事实字段，没有预制的 desc 正文", () => {
    for (const q of [...BOUNTY_QUESTS, ...ESCORT_QUESTS]) expect(q, q.id).not.toHaveProperty("desc");
    expect(BOUNTY_QUESTS.every((q) => q.area)).toBe(true);
    expect(ESCORT_QUESTS.every((q) => q.cargo)).toBe(true);
  });

  it("事实行与交给说书人的事实：目标、一带、数目、赏格；押送的货、起止与交给谁", () => {
    const wolves = officialBountyCard(BOUNTY_QUESTS.find((q) => q.id === "bounty_wolves3"));
    expect(wolves.factLine).toBe("击败「野狼」 3 个 · 出没在大草甸一带");
    expect(wolves.factLines).toContain("目标：「野狼」，要击败 3 个");
    const cloth = escortCard(ESCORT_QUESTS[0]);
    expect(cloth.factLine).toBe("一批布料 · 送到玉泉寨·玉泉小栈交给张商人");
    const dyn = dynamicBountyCard({ id: "dynb_x", title: "缉拿某队", origin: "来由：某队在大草甸一带出没", reward: 60, karmaBonus: 4, faction: "黑风寨" });
    expect(dyn.factLine).toBe("来由：某队在大草甸一带出没");
  });

  it("交给说书人的卡片里写明照抄差事名、事由写成告示或镖单口吻", () => {
    const user = getPromptDef("block", "commission.board.user").text({ district: "鱼定土司", cards: [officialBountyCard(BOUNTY_QUESTS[0])] });
    expect(user).toContain("【bounty_daluma】官府悬赏「缉拿大路马」");
    expect(user).toContain("出没一带：大草甸");
    expect(user).toContain("title 照抄差事名；reason 写成告示或镖单上的口吻");
  });
});
