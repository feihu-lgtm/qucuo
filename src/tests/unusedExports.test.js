// 守卫：不留「谁都不引用」的导出。
// 一个导出在别的源码文件和测试里都搜不到、本文件里也只出现在定义处，就算死代码。
// 确实要留的（写好了还没接线、等产品决定的），登记在 KEEP 里并写明原因。
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ROOTS = [SRC];
const EXPORT = /export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/g;

const KEEP = {
  // KITCHEN-2 驻灶营业：本批只出数据/规则层（调度明令 UI 归 Claude Web），
  // 中栏驻灶界面接线消费后摘出 KEEP。
  "store/kitchenView.js:kitchenPanelView": "KITCHEN-2 驻灶 UI（Claude Web）接线后引用",
  "plugins/kitchen/features/serve.js:serveDishToGuest": "KITCHEN-2 驻灶 UI 呈菜按钮接线后引用",
  "plugins/kitchen/features/serve.js:SERVE_PAY": "KITCHEN-2 驻灶 UI 结算展示接线后引用",
  "plugins/kitchen/features/serve.js:SERVE_FAVOR": "KITCHEN-2 驻灶 UI 结算展示接线后引用",
  // WO-25N 前半截：id 索引表现有消费方在 scripts/roadEvents staging（不入扫描），
  // 机制迁入 src 后即被引用，届时摘出 KEEP。
  "domain/data/roadEvents/index.js:ROAD_EVENT_BY_ID": "WO-25N 后半截机制迁入后由 resolveRoadEvent 引用",
  // 连续性动效首波：原位缓动原语随首批落库，工单明确首批只接墨线/通知，后续波次接线后摘出 KEEP。
  "ui/motion/prefs.js:EASE_INPLACE": "连续性动效后续波次消费",
  // LIFE-1 落账路径常量与拜师灶名录：KITCHEN-1/COOK-6/FEAST 批次的读写消费方，本批骨架先立。
  "domain/rules/life/favorLedger.js:FAVOR_PATH": "COOK-6 人情赠礼记账接线后引用",
  "domain/rules/life/livelihood.js:LIVELIHOOD_PATH": "KITCHEN-1 营生读写接线后引用",
  "domain/rules/life/livelihood.js:LIVELIHOOD_MASTER_KITCHENS": "KITCHEN-1 拜师仪程接线后引用",
  "domain/rules/life/renown.js:RENOWN_PATH": "名号加分事件源（后续批次）接线后引用",
  "domain/rules/companion/suTangKitchen.js:suTangTendsCellar": "酒窖跨日结算接线（COOK 批次）后引用——看坛防错期闸",
};

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : listFiles(path);
    return /\.(js|jsx|mjs)$/.test(entry.name) ? [path] : [];
  });
}

it("has no export that nothing references", () => {
  const files = ROOTS.flatMap(listFiles);
  const text = new Map(files.map((file) => [file, readFileSync(file, "utf8")]));
  const unused = [];
  for (const file of files) {
    if (/\.test\./.test(file) || !file.startsWith(SRC)) continue;
    for (const [, name] of text.get(file).matchAll(EXPORT)) {
      const word = new RegExp(`\\b${name.replace(/\$/g, "\\$")}\\b`, "g");
      if ((text.get(file).match(word) || []).length > 1) continue;
      if (files.some((other) => other !== file && word.test(text.get(other)))) continue;
      const key = `${file.slice(SRC.length + 1)}:${name}`;
      if (!KEEP[key]) unused.push(key);
    }
  }
  expect(unused).toEqual([]);
  // 全仓文本扫描单跑约 3 秒；verify 四条 lane 并行争 CPU 时会越过默认 5 秒超时，
  // 以超时假失败盖住真报错（P0 fix-main-verify-ci 实测）。放宽到 30 秒，断言不变。
}, 30000);

it("every KEEP entry still exists", () => {
  for (const key of Object.keys(KEEP)) {
    const [file, name] = key.split(":");
    expect(readFileSync(join(SRC, file), "utf8")).toMatch(new RegExp(`export\\s+(?:async\\s+)?(?:function\\*?|const|let|class)\\s+${name}\\b`));
  }
});
