// 不可变树写叶子（无依赖）：applyWrite/系统好感账/风月裁决共用同一份，
// 防循环依赖的下沉点——只读纯树操作引这里，不要引 applyWrite。
export function writePath(node, [key, ...rest], value) {
  const child = rest.length ? writePath(node?.[key], rest, value) : value;
  if (!Array.isArray(node)) return { ...(node && typeof node === "object" ? node : {}), [key]: child };
  const copy = node.slice();
  if (key === "length") copy.length = child;
  else Object.defineProperty(copy, key, { value: child, configurable: true, writable: true, enumerable: true });
  return copy;
}
