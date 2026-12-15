import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// 存档实录：锦官城文渊书肆的地点描述是「欢喜教任务四核心场景」，开发备注直接上了玩家屏幕。
const DEV_NOTE = /核心场景|线索来源|任务[0-9一二三四五六七八九十]|刷新点|场景发生地|与狼曲无关|作为随从常驻/;

describe("地点描述不许写开发备注", () => {
  it("district 内容里的 desc 都是给玩家看的白描", () => {
    const dir = path.dirname(new URL(import.meta.url).pathname);
    const bad = [];
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js") && !x.endsWith(".test.js"))) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      for (const m of src.matchAll(/desc:\s*(["`])((?:\\.|(?!\1)[\s\S])*)\1/g)) {
        if (DEV_NOTE.test(m[2])) bad.push(`${f}: ${m[2].slice(0, 40)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
