import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// 依赖链检查器的自动化入口
// ============================================================================
// 【为什么要有这个文件】scripts/ 下那两个检查器专抓构建与测试都抓不到的断链，
// 但它们是独立脚本——不进 CI 就没人记得跑，跟不存在没多少区别。propsCheck 写完
// 之后就一直是手动跑的状态，而这几轮真正栽的几次（onImportWorld 静默短路、
// portrait 与 neigong 被白名单剥掉）它本来有机会提前报出来。
//
// 【为什么不直接加进 npm run verify】repoGuards.test.js 里有一条守卫钉着「verify
// 跑的就是 CI 那两步」（vitest + pages build），往那条命令里塞东西会撞它。
// 从 vitest 里调用等效：verify 的第一步就是 vitest，于是它们照样进了 CI。
//
// 两个检查器覆盖 props 传递链的两个方向，缺一个都是半瞎：
//   propsCheck ——子组件用了作用域里没有的名字（父没传子却用）→ 运行时 ReferenceError
//   propsFlow  ——父传了子却没解构（传了没人收）→ 什么都不发生，静默失效
const run = (script) => {
  try {
    return { ok: true, out: execFileSync("node", [script], { encoding: "utf-8" }) };
  } catch (e) {
    return { ok: false, out: (e.stdout || "") + (e.stderr || "") };
  }
};

describe("props 传递链的两个方向都不能断", () => {
  it("propsCheck：没有「子组件用了但没传进来」的 props", () => {
    const r = run("scripts/propsCheck.mjs");
    expect(r.ok, `\n${r.out}`).toBe(true);
  }, 30000);

  it("propsFlow：没有「父组件传了但子没解构」的 props", () => {
    const r = run("scripts/propsFlow.mjs");
    expect(r.ok, `\n${r.out}`).toBe(true);
  }, 30000);
});

// 零入度守卫：src 下不该存在「没人 import 它」的源码文件。
// ============================================================================
// 【为什么要有这条】activityLog.js / memoryWrite.js / questHarness.js /
// PresetEditor.jsx / BuildingPanel.jsx 五个死文件堆积了一个多月没人发现——
// 它们不进构建（构建只从入口可达）、vitest 也不跑（没有测试 import 它们），
// 唯一发现途径是手工对依赖图。这条守卫把「死文件」从"没人知道"变成"测试红"。
//
// 【入口白名单】main.jsx / debug-*.jsx 由各 .html 的 <script type="module">
// 直接加载，不走 import 图，天然零入度——不算死文件。
const SRC_DIR = "src";
const ENTRY_WHITELIST = new Set([
  // COMP-2 Perk 引擎、COMP-3 核心随从个人支线状态机、NEGOT-2 L1/L2 AI 预算调度：纯后端引擎随 PR #952 先落库
  // （各有单测覆盖），前端 Perk 面板 / 随从支线派发 / 交涉 AI 回合接线时从此名单摘掉。
  "domain/rules/character/perks.js",
  "domain/rules/quests/coreCompanionQuests.js",
  "domain/rules/checks/negotiationBudget.js",
  // COOK-7A 酒窖最小视图：先落库不接 UI（工单明确禁改 src/ui，HomesteadPanel 为前端跟进项），
  // UI 接线后从此名单摘掉。
  "store/cellarView.js",
  // ARC-5 走廊局势枢纽大地图徽章视图：纯后端视图模型先落库（工单明确禁改 JSX/CSS，前端大地图徽章接力单接线后从此名单摘掉）。
  "store/worldHubView.js",
  // 起灶统一 QZ-0.1 契约：上菜、工坊两个门面先落库，由上菜线（QZ-3.1）、工坊线（QZ-8.1）接线后从此名单摘掉
  // （借灶门面已由老孙教学线 QZ-6.4 的灶前帖接线摘掉）。
  "store/kitchen/serveView.js",
  "store/kitchen/workshopView.js",
  // 起灶统一 W1-D 营业线纯规则（营业状态机/来客/离场/苏唐守灶）：先落库不接交互入口（工单明确只交纯规则与单测），
  // 线 4 交互接线（useKitchenLineHandlers 登记）后从此名单摘掉。
  "domain/rules/kitchen/stoveService.js",
  // 起灶统一 W1-B 做菜线：统一 cookDish 纯规则先落库（工单明确只改纯规则与单测、不碰 UI/其他轨道），
  // 由做菜线主厨面板/上菜线接线后从此名单摘掉。
  "domain/rules/kitchen/cookDish.js",
  "main.jsx",
  "debug/debug-main.jsx",
  "debug/debug-gamble.jsx",
  "debug/debug-item.jsx",
  "tests/mockRef.js",
  // 任务物守卫纯函数 helper：仅供三批常驻对齐测试静态 import（vitest 专用，扫盘型不进运行时），
  // 测试文件在零入度图里不算消费方，故入白名单。
  "tests/questItemGuard.js",
  // 地宫 v2 具名房间图生成器/十宫环境机制（设计稿 §A）：库模块先于消费方落库，
  // 等十宫内层地图接线后从此名单摘掉。
  "plugins/dungeon/rules/genMap.js",
  "plugins/dungeon/rules/envTags.js",
  // WO-24A 备料调度决策：纯函数模块先于 AI 生成链落库（工单明确不接 UI 不调 AI），
  // 后续备料生成工单接线后从此名单摘掉。
  "engine/turn/prepScheduler.js",
  // 地宫内层地图房间面板：独立 UI 件先落库，等路由接线后从此名单摘掉。
  "plugins/dungeon/ui/components/DungeonMapPanel.jsx",
  // WO-17 原文段落库：增量层先落库不接主链路（调度批准），WO-18 写挂检索接线后摘掉。
  "domain/rules/memory/proseChunker.js",
  "infra/proseStore.js",
  // 势力冲突/NPC 自动对战纯领域规则（原由 cli/npc-conflict.mjs 调用），CLI 退役后保留领域实现待 web 接线。
  "domain/rules/conflict/npcAutoBattle.js",
  "domain/rules/conflict/tension.js",
  // WO-25C 活世界五表底座：注册内核与扩展包聚合入口先落库不接运行时（工单明确），
  // WO-25D/E 内核消费与 WO-25G 首批数据包接线后从此名单摘掉。
  "domain/rules/livingWorld/worldRegistry.js",
  // COOK-8B 四页签数据层：store 视图先落库（工单明确零 UI），前端页签接线后从此名单摘掉。
  "store/culinaryCompendiumView.js",
  // WO-25N 前半截路遇 400 件数据入库：纯数据先落库不接线（工单明确机制归后半截），
  // WO-25N 后半截/WO-25O 机制迁入与 encounter 接线后从此名单摘掉。
  // WO-27A 风月黑市基座：双修提示词引擎与表里双轨工具先落库（拆分清单明确前置基座），
  // WO-27B/C/D/E 服务面板与商店接线后从此名单摘掉。
  "domain/rules/prompt/companionDualPrompt.js",
  // FEAST-6 PR-A 十九家风俗包总入口：纯数据/校验层先落库（拆单认可：PR-B 请帖/事件录、
  // PR-C 大赛副本接线消费后从此名单摘掉）。
  "domain/rules/world/dualCopy.js",
  "domain/data/roadEvents/index.js",
  // 连续性动效首波：anchor/viewTransition 原语先落库（工单 A/B/C 明确首批不接消费方），
  // 后续波次接线后从此名单摘掉。
  "ui/motion/anchor.js",
  "ui/motion/viewTransition.js",
  "domain/data/livingWorld/index.js",
  // WO-25D 世界状态求值与覆写裁决：纯函数先落库，WO-25E/F 脉冲与投影接线后从此名单摘掉。
  "domain/rules/livingWorld/evalWorld.js",
  // WO-25N 路遇系统侧纯函数已迁入（数据/投影/谓词齐备），WO-25O encounter 分流接线后从此名单摘掉。
  "domain/rules/livingWorld/roadEvents.js",
]);

function walkSource(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkSource(p, out);
    else if (/\.(?:js|jsx|mjs|cjs)$/.test(name) && !/\.test\./.test(name)) out.push(p);
  }
  return out;
}

function localImports(source) {
  const imports = /from\s+["'](\.[^"']+)["']|\bimport\s*["'](\.[^"']+)["']|\bimport\s*\(\s*(["'])(\.[^"'\r\n]+)\3\s*(?=[,)])/g;
  return [...source.matchAll(imports)].map(([, fromPath, sideEffectPath, , dynamicPath]) => fromPath ?? sideEffectPath ?? dynamicPath);
}

// Vite 的 import.meta.glob 字面量模式：构建期展开成静态 import，同样算作接线（起灶统一 W3-5 自动发现改造）。
// 只认字符串或字符串数组字面量；以 ! 开头的是排除模式。返回 { include, exclude } 两组相对模式。
function globImports(source) {
  const out = [];
  const re = /import\.meta\.glob\(\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g;
  for (const [, arg] of source.matchAll(re)) {
    const patterns = [...arg.matchAll(/["']([^"']+)["']/g)].map(([, p]) => p);
    out.push({
      include: patterns.filter((p) => !p.startsWith("!") && p.startsWith(".")),
      exclude: patterns.filter((p) => p.startsWith("!")).map((p) => p.slice(1)),
    });
  }
  return out;
}

function globToRegExp(absPattern) {
  const escaped = absPattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped.replace(/\*\*\/?/g, "\u0000").replace(/\*/g, "[^/\\\\]*").replace(/\u0000/g, "(?:.*[/\\\\])?")}$`);
}

/** 把一个文件里的 glob 模式在给定文件集合里展开成命中的绝对路径 */
function expandGlobImports(file, source, files) {
  const dir = join(file, "..");
  const hits = new Set();
  for (const { include, exclude } of globImports(source)) {
    const inc = include.map((p) => globToRegExp(resolve(dir, p)));
    const exc = exclude.map((p) => globToRegExp(resolve(dir, p)));
    for (const f of files) {
      if (f !== file && inc.some((r) => r.test(f)) && !exc.some((r) => r.test(f))) hits.add(f);
    }
  }
  return [...hits];
}

describe("import.meta.glob 自动发现算接线", () => {
  it("抽出包含与排除模式", () => {
    const src = 'const m = import.meta.glob(["./use*LineHandlers.js", "!./useKitchenLineHandlers.js", "!./*.test.*"], { eager: true });';
    expect(globImports(src)).toEqual([{ include: ["./use*LineHandlers.js"], exclude: ["./useKitchenLineHandlers.js", "./*.test.*"] }]);
    expect(globImports('import.meta.glob("./*.txt", { eager: true })')).toEqual([{ include: ["./*.txt"], exclude: [] }]);
  });

  it("按目录展开，排除自身与排除模式", () => {
    const base = resolve("src/app/hooks/kitchen");
    const files = ["useKitchenLineHandlers.js", "useCookLineHandlers.js", "useCookLineHandlers.test.js", "lineHandlers.js"].map((f) => join(base, f));
    const src = 'import.meta.glob(["./use*LineHandlers.js", "!./useKitchenLineHandlers.js", "!./*.test.*"])';
    expect(expandGlobImports(files[0], src, files)).toEqual([join(base, "useCookLineHandlers.js")]);
    const panelBase = resolve("src/ui/panels/kitchen");
    const panels = [join(panelBase, "stove/StoveShell.jsx"), join(panelBase, "ServePanel.jsx"), join(panelBase, "cook/CookPanel.jsx"), join(panelBase, "KitchenParts.jsx")];
    const shell = 'import.meta.glob(["./*Entries.jsx", "../*Panel.jsx", "../*/*Panel.jsx", "!../**/*.test.jsx"])';
    expect(expandGlobImports(panels[0], shell, panels).sort()).toEqual([panels[2], panels[1]].sort());
  });
});

describe("src 下没有零入度的死文件", () => {
  it.each([
    ["import Screen from './Screen.jsx';", ["./Screen.jsx"]],
    ['import "./sideEffect.js";', ["./sideEffect.js"]],
    ['const Screen = lazy(() => import("./Screen.jsx"));', ["./Screen.jsx"]],
    ["export { value } from './data.js';", ["./data.js"]],
    ["const empty = {};", []],
    ["import(name);", []],
  ])("recognizes static and literal dynamic dependencies: %s", (source, expected) => {
    expect(localImports(source)).toEqual(expected);
  });

  it("识别静态和字符串字面量动态导入，不把拼接路径当成依赖", () => {
    const source = [
      'import { read } from "./static.js";',
      'import("./dynamic.js");',
      "import ( '../other.jsx' );",
      'import("./prefix" + name);',
      'import("external");',
      'import(path);',
    ].join("\n");
    expect(localImports(source)).toEqual(["./static.js", "./dynamic.js", "../other.jsx"]);
  });

  it("import 图零入度且不在入口白名单 → 报出来", () => {
    const files = walkSource(SRC_DIR).map((f) => resolve(f));
    const srcFiles = new Set(files);
    const importers = files;
    const rel = (f) => relative(resolve(SRC_DIR), f);
    const deps = new Map(importers.map((f) => [f, new Set()]));
    for (const f of importers) {
      const source = readFileSync(f, "utf-8");
      for (const path of localImports(source)) {
        let p = join(f, "..", path);
        if (!/\.(?:js|jsx|mjs|cjs)$/.test(p)) p += ".js";
        const r = resolve(p);
        if (srcFiles.has(r)) deps.get(f).add(r);
      }
      for (const r of expandGlobImports(f, source, files)) deps.get(f).add(r);
    }

    const indeg = new Map(files.map((f) => [f, 0]));
    for (const targets of deps.values()) for (const t of targets) indeg.set(t, indeg.get(t) + 1);

    const dead = files
      .map(rel)
      .filter((f) => !ENTRY_WHITELIST.has(f))
      .filter((f) => (indeg.get(resolve(SRC_DIR, f)) || 0) === 0);

    expect(dead, `以下文件无人 import（零入度死代码），删除或接线：\n  ${dead.join("\n  ")}`).toEqual([]);
  });
});
