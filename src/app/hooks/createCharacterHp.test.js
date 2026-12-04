// Devin Review #813：新建手动角色的开局气血必须走 starterHp（当前值含内功被动补满，hp[1] 只记基础上限）。
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("handleCreateCharacter 开局气血", () => {
  it("手动建角走 starterHp，不再写 [maxHp, maxHp]", () => {
    const src = readFileSync(new URL("./useCardImportHandlers.js", import.meta.url), "utf8");
    const body = src.slice(src.indexOf("} else if (special && initialSkills) {"), src.indexOf("next.moveset = deriveMovesetFromSkills(initialSkills);"));
    expect(body).toContain("next.hp = starterHp(hpFromNeigong(next.neigong ?? 5, special.体魄), initialSkills);");
    expect(body).not.toContain("next.hp = [maxHp, maxHp]");
  });
});
