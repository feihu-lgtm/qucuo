// 委托卡片现写：一块榜一次请；只收提示里有的 id；寻常报酬不许改名；写不出什么也不落；同一块榜不重复请。
import { beforeEach, describe, expect, it, vi } from "vitest";
import { writeCommissionTexts } from "./commissionText.js";
import { commissionTextStore } from "../../store/commissionTextStore.js";
import { commissionBoard } from "../../domain/rules/quests/radiantCommission.js";
import { getPromptDef } from "../../domain/rules/prompt/registry.js";

const cards = commissionBoard({ district: "打箭炉", time: 0 });
const quirk = cards.find((c) => c.quirk);
const plain = cards.find((c) => !c.quirk);
const reply = (list) => ({ chat: vi.fn(async () => ({ text: JSON.stringify({ cards: list }) })) });

beforeEach(() => commissionTextStore.setState({ texts: {}, boards: {} }));

describe("writeCommissionTexts", () => {
  it("提示词只带事实与变体写法方案；回来的文字过闸入缓存，寻常报酬的名字不收", async () => {
    const user = getPromptDef("block", "commission.board.user").text({ district: "打箭炉", cards });
    expect(user).toContain(`【${quirk.id}】`);
    expect(user).toContain(`反差变体「${quirk.variantLabel}」写法：${quirk.cue}`);
    expect(user).toContain(`委托人：${quirk.giver}`);
    const ai = reply([
      { id: quirk.id, title: "「看清那一剑」", reason: "他输了好多回。", rewardName: "刻满正字的木剑", rewardDesc: "每摔一回刻一笔。" },
      { id: plain.id, title: "捎点磨刀石", reason: "刀钝了。", rewardName: "乱改的名字", rewardDesc: "x" },
      { id: "不存在的", title: "混进来的", reason: "", rewardName: "", rewardDesc: "" },
    ]);
    const r = await writeCommissionTexts({ district: "打箭炉", cards, ai, apiCfg: { apiKey: "k" } });
    expect(r.ok).toBe(true);
    const t = commissionTextStore.getState().texts;
    expect(t[quirk.id]).toEqual({ id: quirk.id, title: "看清那一剑", reason: "他输了好多回。", rewardName: "刻满正字的木剑", rewardDesc: "每摔一回刻一笔。" });
    expect(t[plain.id]).toEqual({ id: plain.id, title: "捎点磨刀石", reason: "刀钝了。" });
    expect(t["不存在的"]).toBeUndefined();
    expect(ai.chat).toHaveBeenCalledTimes(1);
    expect((await writeCommissionTexts({ district: "打箭炉", cards, ai, apiCfg: { apiKey: "k" } })).skip).toBe(true);
  });

  it("AI 失败：什么也不落（卡片照旧显示事实行），同一块榜不反复请", async () => {
    const ai = { chat: vi.fn(async () => { throw new Error("offline"); }) };
    const r = await writeCommissionTexts({ district: "打箭炉", cards, ai, apiCfg: { apiKey: "k" } });
    expect(r.ok).toBe(false);
    expect(commissionTextStore.getState().texts).toEqual({});
    await writeCommissionTexts({ district: "打箭炉", cards, ai, apiCfg: { apiKey: "k" } });
    expect(ai.chat).toHaveBeenCalledTimes(1);
  });
});
