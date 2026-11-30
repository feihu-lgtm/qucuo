// 连续重复的本地动作（眼下只有打坐）合并成一行：第二回起不再追加「> 打坐运功 / 你盘膝调息 / 气血」三行，
// 只在上一回那条气血行后面续写「+17 +17」。日志条数不涨，主栏要渲染的文字也就不涨。
// 合并凭条目上的 repeat 字段（由 feature 结果带出），不解析文字。
const MAX_GAINS_SHOWN = 8;

export function formatMeditateStat({ from, to, gains }) {
  const list = gains.length > MAX_GAINS_SHOWN
    ? `共 ${gains.length} 回 +${gains.reduce((sum, g) => sum + g, 0)}`
    : gains.map((g) => `+${g}`).join(" ");
  return `  气血 ${from}→${to}（${list}）`;
}

// 返回合并后的新日志数组；这批条目不该合并时返回 null，由调用方照常追加。
export function mergeRepeatLogs(prev, lines) {
  const incoming = (lines || []).find((line) => line?.repeat?.key);
  const tail = Array.isArray(prev) ? prev[prev.length - 1] : null;
  if (!incoming || tail?.repeat?.key !== incoming.repeat.key) return null;
  if (incoming.repeat.key !== "meditate") return null;
  if (tail.repeat.full) return incoming.repeat.full ? prev : null;
  if (incoming.repeat.full) return [...prev, incoming];
  const repeat = {
    key: "meditate",
    from: tail.repeat.from,
    to: incoming.repeat.to,
    gains: [...tail.repeat.gains, ...incoming.repeat.gains],
  };
  return [...prev.slice(0, -1), { ...tail, repeat, text: formatMeditateStat(repeat) }];
}
