import { describe, expect, it } from "vitest";
import { checkCapEscalation, loadCapExemptions, checkLayerRedLines, checkUiStructure, collectRatchetMetrics, extractImportSpecifiers, formatStats, KNOWN_LAYER_DEBT, KNOWN_UI_STRUCTURE_CAP, layerFor, PLUGIN_SUBLAYER } from "./ratchet.mjs";

describe("extractImportSpecifiers", () => {
  it("ignores line and block comments without treating comment markers in strings as comments", () => {
    const source = [
      'const url = "https://example.test/path/*literal*/";',
      '// import("../ui/line-comment.js")',
      '/* import("../app/block-comment.js") */',
      'import "../domain/actual.js"; // import("../ui/trailing-comment.js")',
    ].join("\n");

    expect(extractImportSpecifiers(source)).toEqual(["../domain/actual.js"]);
  });

  it("counts static template-literal imports and skips interpolated specifiers", () => {
    const source = "import(`../ui/static.js`); import(`../features/${name}.js`);";

    expect(extractImportSpecifiers(source)).toEqual(["../ui/static.js"]);
  });

  it("counts every re-export form as a dependency", () => {
    // 整文件再导出（export * / export { x } from）在 import 图上是一条真实依赖边，
    // 分层越界检查不许漏。domain/memory/tally.js 就是一条 `export *`。
    const source = [
      'export * from "../features/star.js";',
      'export { a, b as c } from "../features/named.js";',
      'export * as ns from "../features/namespace.js";',
      'export { d } from \'../features/single-quote.js\';',
      "export { local };",
    ].join("\n");

    expect(extractImportSpecifiers(source)).toEqual([
      "../features/star.js",
      "../features/named.js",
      "../features/namespace.js",
      "../features/single-quote.js",
    ]);
  });

  it("counts a multiline re-export with members on their own lines", () => {
    const source = [
      "export {",
      "  first,",
      "  second,",
      '} from "../features/multiline.js";',
    ].join("\n");

    expect(extractImportSpecifiers(source)).toEqual(["../features/multiline.js"]);
  });
});

describe("checkLayerRedLines（硬红线：跨层逆向依赖 0 容忍）", () => {
  it("没有逆向依赖时通过", () => {
    expect(checkLayerRedLines({ layerViolations: {} })).toMatchObject({ ok: true, failures: [] });
  });

  it("欠账目录已清零：任何层间规则出现一条即失败（0 容忍）", () => {
    expect(Object.keys(KNOWN_LAYER_DEBT)).toHaveLength(0);
    const over = checkLayerRedLines({ layerViolations: { "app->ui": 1 } });
    expect(over.ok).toBe(false);
    expect(over.failures[0]).toContain("app->ui");
  });

  it("已清零的层间规则只要出现一条就失败（0 容忍）", () => {
    const result = checkLayerRedLines({ layerViolations: { "infra->core": 1, "domain->engine": 2 } });
    expect(result.ok).toBe(false);
    expect(result.failures).toHaveLength(2);
  });
});

describe("formatStats（软指标只打印不阻断）", () => {
  it("打印全部指标行且不含通过/失败判定", () => {
    const lines = formatStats({
      layerViolations: { "app->ui": 16 },
      externalInfraImports: { app: 19 },
      distinctHexColors: 399,
      totalHexOccurrences: 1396,
      largeFiles: { "ui/x.jsx": 500 },
      mainJsGzipBytes: 1000,
      featureCtxRefCount: 199,
      mudRpgHookArgs: 304,
    });
    expect(lines.join("\n")).toContain("app->ui=16");
    expect(lines.join("\n")).toContain("distinctHexColors: 399");
    expect(lines.join("\n")).toContain("ui/x.jsx=500");
    expect(lines.join("\n")).toContain("featureCtxRefCount: 199");
    expect(lines.join("\n")).toContain("mudRpgHookArgs: 304");
  });
});

describe("checkUiStructure（前端结构统一棘轮：只减不增，降了必须同步改上限）", () => {
  const caps = { overlayFiles: 3, inlineStyles: 10 };

  it("与上限持平时通过", () => {
    const { failures, warnings } = checkUiStructure({ overlayFiles: ["a", "b", "c"], inlineStyles: 10 }, caps);
    expect(failures).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it("超过上限即失败", () => {
    const { failures } = checkUiStructure({ overlayFiles: ["a", "b", "c", "d"], inlineStyles: 10 }, caps);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain("超过上限 3");
  });

  it("低于上限只告警不失败，并提示跑 ratchet:tighten 收紧", () => {
    const { failures, warnings } = checkUiStructure({ overlayFiles: ["a", "b", "c"], inlineStyles: 7 }, caps);
    expect(failures).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("ratchet:tighten");
    expect(warnings[0]).toContain("inlineStyles");
  });

  it("当前仓库的五个数不超过登记的上限（低于只告警）", () => {
    const { metrics } = collectRatchetMetrics();
    const { failures } = checkUiStructure(metrics.uiStructure);
    expect(failures).toEqual([]);
    expect(Object.keys(KNOWN_UI_STRUCTURE_CAP).sort()).toEqual(
      ["inlineStyles", "overlayFiles", "portsImporters", "rulesImporters", "zoneThemeFiles"],
    );
  });
});

describe("U0 Review 修：caps 抬升拦截", () => {
  // checkCapEscalation(baseMod)：把「当前模块 caps」与传入基线比对——
  // 基线值比当前小 = 当前被抬升 = 拦截；基线值比当前大 = 当前只减不增 = 放行。
  it("基线更低=同 PR 抬升被拦截", () => {
    const fails = checkCapEscalation({ KNOWN_UI_STRUCTURE_CAP: { inlineStyles: 1 } });
    expect(fails.some((f) => f.includes("inlineStyles") && f.includes("抬升拦截"))).toBe(true);
  });
  it("基线更高=只减不增放行", () => {
    const fails = checkCapEscalation({ KNOWN_UI_STRUCTURE_CAP: { inlineStyles: 999999 } });
    expect(fails.filter((f) => f.includes("inlineStyles"))).toHaveLength(0);
  });
  it("豁免按值绑定：登记值>=抬起值放行，超过登记值仍拦（防终身通行证）", () => {
    const cur = KNOWN_UI_STRUCTURE_CAP.inlineStyles;
    const exempt = new Map([["KNOWN_UI_STRUCTURE_CAP.inlineStyles", { value: cur, reason: "评审已过目" }]]);
    expect(checkCapEscalation({ KNOWN_UI_STRUCTURE_CAP: { inlineStyles: 1 } }, exempt)
      .filter((f) => f.includes("inlineStyles"))).toHaveLength(0);
    // 登记值低于抬起值→不放行
    const short = new Map([["KNOWN_UI_STRUCTURE_CAP.inlineStyles", { value: cur - 1, reason: "评审已过目" }]]);
    expect(checkCapEscalation({ KNOWN_UI_STRUCTURE_CAP: { inlineStyles: 1 } }, short)
      .some((f) => f.includes("inlineStyles"))).toBe(true);
  });
  it("豁免无理由不放行（裸键防蒙混）", () => {
    const cur = KNOWN_UI_STRUCTURE_CAP.inlineStyles;
    const bare = new Map([["KNOWN_UI_STRUCTURE_CAP.inlineStyles", { value: cur, reason: "" }]]);
    expect(checkCapEscalation({ KNOWN_UI_STRUCTURE_CAP: { inlineStyles: 1 } }, bare)
      .some((f) => f.includes("inlineStyles"))).toBe(true);
  });
  it("基线没有的新键/新对象不受限；基线模块缺失零拦截", () => {
    expect(checkCapEscalation({})).toHaveLength(0);
    expect(checkCapEscalation(null)).toHaveLength(0);
  });
});

describe("DUNGEON-2 插件根目录分层", () => {
  it("plugins/<插件>/<子层>/ 按主干同名层计；未登记子层归 plugins", () => {
    expect(PLUGIN_SUBLAYER).toMatchObject({ data: "domain", rules: "domain", features: "features", ui: "ui", app: "app", store: "store" });
    expect(layerFor("/r/src", "/r/src/plugins/dungeon/data/marketFair.js")).toBe("domain");
    expect(layerFor("/r/src", "/r/src/plugins/dungeon/ui/X.jsx")).toBe("ui");
    expect(layerFor("/r/src", "/r/src/plugins/dungeon/misc/x.js")).toBe("plugins");
    expect(layerFor("/r/src", "/r/src/domain/rules/a.js")).toBe("domain");
  });

  it("插件文件落在未登记子层时红线失败；现仓库为零", () => {
    const failed = checkLayerRedLines({ layerViolations: {}, pluginLayerGaps: ["plugins/dungeon/misc/x.js"] });
    expect(failed.ok).toBe(false);
    expect(failed.failures[0]).toContain("plugins/dungeon/misc/x.js");
    expect(collectRatchetMetrics().metrics.pluginLayerGaps).toEqual([]);
  });
});
