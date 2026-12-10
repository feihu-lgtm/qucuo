// KITCHEN-2 驻灶插件边界守卫（仿 dungeonPluginBoundary 同口径）：
//   A. 主干生产代码 → 驻灶插件：只许经声明门面位 store/kitchenView.js。
//   B. 驻灶插件 → 主干：冻结 PLUGIN_CORE_DEPS 白名单，只减不增。
//   C. 插件严禁 import ui/app/engine/store（纯数据与规则层）。
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = normalize(join(import.meta.dirname, ".."));
const KITCHEN_PLUGIN_PATHS = ["plugins/kitchen/"];
const FACADE = "store/kitchenView.js"; // 声明门面位：主干读插件的唯一入口

const PLUGIN_CORE_DEPS = [
  // KITCHEN-2 首版依赖清单（冻结，只减不增）。起灶统一 W4-1 撤掉旧呈菜 serve.js 后，
  // venue.js、npcAwareness.js、serveRules.js 三项随之摘掉，插件只剩 sessionCore 的纯规则依赖。
  "domain/rules/economy/cookArt.js", "domain/rules/economy/cooking.js", "domain/rules/economy/pouch.js",
  "domain/rules/state/applyWrite.js",
];

const isPlugin = (rel) => KITCHEN_PLUGIN_PATHS.some((p) => rel === p || rel.startsWith(p));
const isTest = (rel) => /\.test\.jsx?$/.test(rel);
const FORBIDDEN_PREFIX = ["ui/", "app/", "engine/", "store/"];

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : listFiles(p);
    return /\.(js|jsx)$/.test(e.name) ? [p] : [];
  });
}

const SPEC_RE = /(?:from\s*|import\(\s*|import\s+)["'](\.{1,2}\/[^"']+)["']/g;
function buildEdges() {
  const files = listFiles(SRC);
  const known = new Set(files);
  const resolve = (from, spec) => {
    const base = normalize(join(dirname(from), spec));
    return [base, `${base}.js`, `${base}.jsx`, join(base, "index.js")].find((c) => known.has(c)) || null;
  };
  const edges = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(SPEC_RE)) {
      const target = resolve(file, m[1]);
      if (target) edges.push([relative(SRC, file), relative(SRC, target)]);
    }
  }
  return edges;
}

describe("KITCHEN-2 驻灶插件边界", () => {
  const edges = buildEdges();

  it("A：主干生产代码只经 store/kitchenView.js 门面位读驻灶插件", () => {
    const crossing = edges.filter(([from, to]) => !isPlugin(from) && !isTest(from) && from !== FACADE && isPlugin(to));
    expect(crossing).toEqual([]);
  });

  it("B：驻灶插件生产代码的主干依赖冻结，只减不增", () => {
    const deps = edges.filter(([from, to]) => isPlugin(from) && !isTest(from) && !isPlugin(to)).map(([, to]) => to);
    const extra = [...new Set(deps)].filter((t) => !PLUGIN_CORE_DEPS.includes(t));
    expect(extra).toEqual([]);
    expect([...new Set(deps)].sort()).toEqual([...PLUGIN_CORE_DEPS].sort());
  });

  it("C：插件严禁 import ui/app/engine/store", () => {
    const bad = edges.filter(([from, to]) => isPlugin(from) && FORBIDDEN_PREFIX.some((p) => to.startsWith(p)));
    expect(bad).toEqual([]);
  });
});
