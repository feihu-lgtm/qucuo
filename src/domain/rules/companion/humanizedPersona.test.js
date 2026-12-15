import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { humanizedAllyPersonas } from "./companion.js";

// 存档实录：pearl_humanized 已置，珍珠以夏明珠人形随行，战报却写她扬鬃长嘶、四蹄翻飞、嚼草调息。
const save = JSON.parse(fs.readFileSync(new URL("./__fixtures__/pearlCompanionState.json", import.meta.url), "utf8"));

describe("化形伙伴的战报人设", () => {
  it("已化形且上场：给出夏明珠人形人设", () => {
    const out = humanizedAllyPersonas(save, ["pearl_humanized"], { name: "冬至·琉璃灯" });
    expect(out).toHaveLength(1);
    expect(out[0]).toContain("夏明珠");
    expect(out[0]).toContain("不写四蹄");
  });
  it("没化形不给", () => {
    expect(humanizedAllyPersonas(save, [], { name: "冬至·琉璃灯" })).toEqual([]);
  });
});
