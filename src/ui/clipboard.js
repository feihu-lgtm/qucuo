// 先干活再复制：文本要异步算出来（等日志落盘、从 IndexedDB 读提示词）时用。
// 先 await 再 writeText 会超出点击的用户激活期，剪贴板写入被浏览器拒绝（A3-Review 实证）。
// ClipboardItem 接受 promise——在激活期内同步创建、文本异步产出，是规范允许的延迟剪贴板写法；
// 不支持的浏览器退回 writeText。
export async function copyTextAfterWork(work) {
  const textPromise = (async () => await work())();
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      const item = new ClipboardItem({
        "text/plain": textPromise.then((t) => new Blob([t], { type: "text/plain" })),
      });
      await navigator.clipboard.write([item]);
      return;
    } catch { /* 退回 writeText */ }
  }
  await navigator.clipboard.writeText(await textPromise);
}
