// 厨房处理器总装（起灶统一·契约）：GameLayout 只调这一个 hook 拿 kitchenHandlers。
// 各线的处理器 hook 由 Vite 的 import.meta.glob 在构建期自动发现，本文件此后不再因新线改动：
//   发现规则：同目录下的 use*LineHandlers.js（排除本文件与测试），
//   每个文件导出与文件名同名的 hook（如 useCookLineHandlers.js 导出 useCookLineHandlers），或默认导出该 hook；
//   hook 统一收到 buildingHandlers，返回自己那一份处理器表，交给 mergeKitchenLineHandlers 合并，重名直接报错。
// 调用顺序在模块顶层按路径排序后冻结，每次渲染调用的 hook 个数与先后都不变，守住 React Hooks 的调用顺序。
import { useMemo } from "react";
import { mergeKitchenLineHandlers } from "./lineHandlers.js";

const LINE_MODULES = import.meta.glob(
  ["./use*LineHandlers.js", "!./useKitchenLineHandlers.js", "!./*.test.*"],
  { eager: true },
);

const stemOf = (path) => String(path).replace(/^.*\//, "").replace(/\.[^.]+$/, "");

/** 从一个线模块里取出它的处理器 hook：先认与文件同名的导出，再认默认导出；都没有就报错，免得一条线静默掉线 */
export function lineHookOf(path, mod) {
  const name = stemOf(path);
  const named = mod?.[name];
  if (typeof named === "function") return named;
  if (typeof mod?.default === "function") return mod.default;
  throw new Error(`厨房处理器文件 ${path} 没有导出 ${name}（或默认导出）`);
}

/** 把发现到的模块表排成确定顺序的 hook 列表（纯函数，单测直接喂假模块表） */
export function collectKitchenLineHooks(modules) {
  return Object.keys(modules || {})
    .filter((path) => /^use\w+LineHandlers$/.test(stemOf(path)) && stemOf(path) !== "useKitchenLineHandlers")
    .sort()
    .map((path) => Object.freeze({ path, name: stemOf(path), call: lineHookOf(path, modules[path]) }));
}

export const KITCHEN_LINE_HOOKS = Object.freeze(collectKitchenLineHooks(LINE_MODULES));

export function useKitchenLineHandlers(buildingHandlers) {
  const parts = [buildingHandlers];
  // 列表在模块加载时已冻结：个数与顺序每次渲染都一样，等价于逐行手写调用
  for (const line of KITCHEN_LINE_HOOKS) parts.push(line.call(buildingHandlers));
  // 依赖数组长度同样固定：buildingHandlers 加各线处理器表，任一换新才重合并
  return useMemo(() => mergeKitchenLineHandlers(...parts), parts);
}
