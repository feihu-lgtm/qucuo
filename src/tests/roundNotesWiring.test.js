// 批语链接线守卫（工单 1/2 条）：快照随档走有上限、undo/读档/回滚同事务。
import { describe, expect, test } from "vitest";
import fs from "node:fs";

describe("roundNotes 事务与持久化接线", () => {
  test("roundNotes 入 GAME_KEYS——存档/读档/撤销快照（snapshotFromStore）都带它", async () => {
    const { GAME_KEYS } = await import("../store/gameStore.js");
    expect(GAME_KEYS).toContain("roundNotes");
  });

  test("roundNotes 入 ROLLBACK_KEYS——空输出回滚/中途失败随事务复原", async () => {
    const { ROLLBACK_KEYS } = await import("../engine/playTurn.js");
    expect(ROLLBACK_KEYS).toContain("roundNotes");
  });

  test("gameStore 有 setRoundNotes 写入口（restoreSnapshot setterForKey 寻址得到）", async () => {
    const { gameActions } = await import("../store/gameStore.js");
    expect(typeof gameActions.setRoundNotes).toBe("function");
  });

  test("撤销链路 snapshotFromStore 走 GAME_KEYS（Undo 口径 #773/#784 不残留）", () => {
    const src = fs.readFileSync("src/store/persist.js", "utf8");
    expect(src).toContain("GAME_KEYS");
    const undo = fs.readFileSync("src/app/hooks/useAutosave.js", "utf8");
    expect(undo).toContain("snapshotFromStore");
  });

  test("isStale 丢弃路径：commitRound 不进 finalize 即无 roundNote 写入（源码守卫）", () => {
    const fin = fs.readFileSync("src/engine/turn/finalizeTurn.js", "utf8");
    // finalize 只在 narrated 非 stale 后调用（playTurn 早返），commitRound 是唯一写口
    const play = fs.readFileSync("src/engine/playTurn.js", "utf8");
    expect(play.indexOf("if (narrated.stale)")).toBeLessThan(play.indexOf("await finalizeTurn"));
    expect(fin).toContain("commitRound");
  });

  test("批语栏样式走 CSS 类不留内联 style（AnnoteBlock）", () => {
    const src = fs.readFileSync("src/ui/panels/center/AnnoteBlock.jsx", "utf8");
    expect(src).not.toMatch(/style=\{/);
  });
});
