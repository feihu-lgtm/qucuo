// 厨房处理器登记点（起灶统一·契约）：各线把自己的处理器放在 app/hooks/kitchen/ 下一份文件里，
// 在这里与 buildingHandlers 合并成交给三栏的 kitchenHandlers。重名直接报错，免得两条线互相覆盖。
export function mergeKitchenLineHandlers(base, ...lines) {
  const out = { ...(base || {}) };
  for (const line of lines) {
    for (const [key, fn] of Object.entries(line || {})) {
      if (key in out) throw new Error(`厨房处理器重名：${key}`);
      out[key] = fn;
    }
  }
  return out;
}
