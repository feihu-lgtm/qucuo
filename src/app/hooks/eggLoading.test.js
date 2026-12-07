// PR-4 元朵朵金蛋：点下即在主栏挂「正在砸开金蛋…」，开奖链结束（成功 / 落空 / 换档）自动撤下。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beginBeatLoading, sessionUiStore } from "../../store/sessionUiStore.js";

describe("主栏叙事加载提示", () => {
  it("开始挂文字、结束撤下；只撤自己那条", () => {
    const end = beginBeatLoading("正在砸开金蛋…");
    expect(sessionUiStore.getState().beatLoadingLabel).toBe("正在砸开金蛋…");
    end();
    expect(sessionUiStore.getState().beatLoadingLabel).toBeNull();
    const endA = beginBeatLoading("甲");
    const endB = beginBeatLoading("乙");
    endA();
    expect(sessionUiStore.getState().beatLoadingLabel).toBe("乙");
    endB();
    expect(sessionUiStore.getState().beatLoadingLabel).toBeNull();
  });
  it("金蛋处理器：过闸后开奖前挂提示，开奖链 finally 里撤下（失败、落空、换档都撤）", () => {
    const src = readFileSync("src/app/hooks/useScreenHandlers.js", "utf8");
    const body = src.slice(src.indexOf("const handleGoldenEgg = useCallback("), src.indexOf("}, { feature: \"npc.goldenEgg\" })"));
    expect(body).toMatch(/const endLoading = beginBeatLoading\(EGG_LOADING_LABEL\);\s*narrateEggPrize\(/);
    expect(body).toMatch(/\.finally\(\(\) => \{ clearEggPrizeOpen\(\); endLoading\(\); \}\)/);
    expect(body.indexOf("gate.pass")).toBeLessThan(body.indexOf("beginBeatLoading"));
  });
});
