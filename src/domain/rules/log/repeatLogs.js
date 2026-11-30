// 连续重复的本地动作（眼下只有打坐）合并成一行：第二回起不再追加「> 打坐运功 / 你盘膝调息 / 气血」三行，
// 只把上一回那条气血行的终值改掉、次数 count 加一——主栏据此在行尾叠一个「+1」「+2」徽标。
// 日志条数不涨，主栏要渲染的文字也就不涨。合并凭条目上的 repeat 字段（由 feature 结果带出），不解析文字。
export function formatMeditateStat({ from, to }) {
  return `  气血 ${from}→${to}`;
}

// 行尾徽标的数字：头一回不显示，第二回起是「又打了几回」。
export function repeatStack(entry) {
  const count = entry?.repeat?.count;
  return Number.isInteger(count) && count > 1 ? count - 1 : 0;
}

// 返回合并后的新日志数组；这批条目不该合并时返回 null，由调用方照常追加。
export function mergeRepeatLogs(prev, lines) {
  const incoming = (lines || []).find((line) => line?.repeat?.key);
  const tail = Array.isArray(prev) ? prev[prev.length - 1] : null;
  if (!incoming || incoming.repeat.key !== "meditate" || tail?.repeat?.key !== "meditate") return null;
  // 上一回就是满血打坐：再打没有任何新东西可记。
  if (tail.repeat.full) return incoming.repeat.full ? prev : null;
  const repeat = {
    key: "meditate",
    from: tail.repeat.from,
    to: incoming.repeat.full ? tail.repeat.to : incoming.repeat.to,
    count: (tail.repeat.count || 1) + 1,
  };
  return [...prev.slice(0, -1), { ...tail, repeat, text: formatMeditateStat(repeat) }];
}
