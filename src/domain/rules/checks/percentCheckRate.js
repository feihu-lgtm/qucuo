// 百分制属性检定率（DUNGEON-1 自地宫内部上提到主干）：clamp(35 + (属性 − DC) × 12, 15, 95)。
// 路遇事件与地宫共用这一口径；主干只认本文件，地宫经 dungeon/internal.js 的同名别名继续调用。
export function calcPercentCheckRate(statValue, dc = 5) {
  const val = Number(statValue) || 5;
  return Math.min(95, Math.max(15, Math.round(35 + (val - dc) * 12)));
}
