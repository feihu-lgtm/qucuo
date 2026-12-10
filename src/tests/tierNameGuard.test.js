// 品阶显示名守卫（档位改名后加）：玩家看得见的文字里，不许再把品阶字（白绿蓝紫橙红）直接拼成
// 「紫品」「紫档」「紫袍」「（紫）」「·紫·」这类旧显示——一律经 domain/data/items/tierNames.js 换成四字档位名
// （物品用 itemTier(item).name，武学用 tierNameOf("martial", …)，菜品用 dishTierName）。
// 代码内部照旧用品阶字记档、作键、比大小，这些写法不在本守卫的拦截形状里。
// 例外只收「品阶字本身就是给 AI 的数据契约」的地方，逐条写明理由。
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ALLOW = new Map([
  // 金蛋：把系统掷定的品阶字连同「白绿蓝紫橙红由低到高」的次序交给 AI 定物件分量，是数据契约，不进正文
  ["domain/rules/npc/goldenEgg.js", "AI 数据契约：系统掷定的品阶字"],
]);

// 拼显示的几种形状：${x.quality}品/档/袍、（${x.quality}… / (${x.quality}) / ·${x.quality}、JSX 里 {x.quality} 紧跟闭合标签、「品质：${x.quality}」
const SHAPES = [
  /\$?\{[^{}\n]*\bquality\}\s*[品档袍]/,
  /[（(·]\s*\$?\{[^{}\n]*\bquality\}/,
  /\{[\w.?]*\bquality\}\s*<\//,
  /品[质阶][：:]\s*\$\{[^{}\n]*\bquality\}/,
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(js|jsx|mjs)$/.test(name) && !/\.test\./.test(name)) out.push(p);
  }
  return out;
}

describe("品阶显示名守卫", () => {
  it("玩家可见文字不直接拼品阶字，一律走四字档位名", () => {
    const hits = [];
    for (const file of walk("src")) {
      const rel = relative("src", file).replace(/\\/g, "/");
      if (ALLOW.has(rel)) continue;
      readFileSync(file, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*(\/\/|\*)/.test(line)) return;
        if (SHAPES.some((re) => re.test(line))) hits.push(`${rel}:${i + 1}  ${line.trim().slice(0, 100)}`);
      });
    }
    expect(hits, `以下位置把品阶字直接拼进了显示文字，请改用 tierNames.js 的四字档位名：\n${hits.join("\n")}`).toEqual([]);
  });

  it("例外名单里的文件还在、且确实还有品阶字拼写（过时的例外要摘掉）", () => {
    for (const [rel] of ALLOW) {
      const text = readFileSync(join("src", rel), "utf8");
      expect(SHAPES.some((re) => re.test(text)), rel).toBe(true);
    }
  });
});
