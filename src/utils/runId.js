// 每局一个局号（varTree.世界.局号）：新开一局时生成，跟着存档走。
// 浏览器里的「已看」红点账按局号分开，换一局重新算，不继承上一局看过的东西。老存档没有局号，按无号处理（行为同旧版）。
export const newRunId = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

/** 给一棵 varTree 换上新局号（新开局用）；不改原对象 */
export function withNewRunId(varTree) {
  return { ...(varTree || {}), 世界: { ...(varTree?.世界 || {}), 局号: newRunId() } };
}
