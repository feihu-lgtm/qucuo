// 核心律法：不许预制正文，只许预制提示词。任务的 narration / description
// 只能喂给 AI 当提示词，不得被功能层直接拼进日志正文（曾有 27 个本地任务直出 173 段）。
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/features", "src/app", "src/engine", "src/ui"];
const PREFAB_LOG_RE = /\btext:\s*[^,}\n]*\.(narration|description)\b/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(js|jsx)$/.test(name) && !/\.test\./.test(name)) out.push(path);
  }
  return out;
}

describe("不许预制正文", () => {
  it("功能层不得把任务 narration/description 直接写进日志", () => {
    const hits = ROOTS.flatMap((root) => walk(root)).flatMap((file) => readFileSync(file, "utf8")
      .split("\n")
      .map((line, index) => (PREFAB_LOG_RE.test(line) ? `${file}:${index + 1}` : null))
      .filter(Boolean));
    expect(hits).toEqual([]);
  });

  it("扫描式本身能抓到违规写法", () => {
    expect(PREFAB_LOG_RE.test('logs: [{ t: "quest", text: choice?.narration ?? stage.description }],')).toBe(true);
    expect(PREFAB_LOG_RE.test("forcedEvent: stage.description,")).toBe(false);
  });
});
