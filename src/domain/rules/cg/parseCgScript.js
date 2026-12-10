// 专属浪漫 CG 典藏剧本解析（设计稿第五节第 2 小节，K7）。纯函数，不碰存档。
//   @@beat <id> [speaker=<名>] [fx=ripple|petals|blush] [branch=<key>=<value>]  一页点击推进的段落
//   @@choice  之后若干行  @@opt <选项文字> -> <beatId>                         关键互动选项
// 播放顺序：按文件顺序逐段走；带 branch 的段只在存档事实对得上时播；选项指向的那几段只播选中的那一段，
// 选完接着往下走，没被选中的分支段跳过——各路选项最后汇到同一个结尾。
const FX = new Set(["ripple", "petals", "blush"]);

function parseAttrs(rest) {
  const attrs = {};
  for (const tok of rest.split(/\s+/).filter(Boolean)) {
    const eq = tok.indexOf("=");
    if (eq < 0) continue;
    attrs[tok.slice(0, eq)] = tok.slice(eq + 1);
  }
  return attrs;
}

export function parseCgScript(raw = "") {
  const items = [];
  let cur = null;
  const flush = () => {
    if (cur?.type === "beat") cur.text = cur.lines.join("\n").trim();
    if (cur) { delete cur.lines; items.push(cur); }
    cur = null;
  };
  for (const line of String(raw).split(/\r?\n/)) {
    const beat = line.match(/^@@beat\s+(\S+)\s*(.*)$/);
    if (beat) {
      flush();
      const a = parseAttrs(beat[2]);
      const branch = a.branch && a.branch.includes("=") ? { key: a.branch.split("=")[0], value: a.branch.split("=").slice(1).join("=") } : null;
      cur = { type: "beat", id: beat[1], speaker: a.speaker || "旁白", fx: FX.has(a.fx) ? a.fx : null, branch, lines: [] };
      continue;
    }
    if (/^@@choice\b/.test(line)) { flush(); cur = { type: "choice", opts: [], lines: [] }; continue; }
    const opt = line.match(/^@@opt\s+(.+?)\s*->\s*(\S+)\s*$/);
    if (opt && cur?.type === "choice") { cur.opts.push({ label: opt[1], next: opt[2] }); continue; }
    if (cur?.type === "beat") cur.lines.push(line);
  }
  flush();
  return { items, beatIds: items.filter((x) => x.type === "beat").map((x) => x.id) };
}

/**
 * 按存档事实与已选的选项排出这一回要播的帧。picks[i] 是第 i 个选择点选中的 beatId；
 * 走到还没选的选择点就停在那一帧（type: "choice"），等玩家选。
 */
export function cgFrames(script, context = {}, picks = []) {
  const { items } = script || { items: [] };
  const optTargets = new Set(items.filter((x) => x.type === "choice").flatMap((c) => c.opts.map((o) => o.next)));
  const chosen = new Set();
  const out = [];
  let choiceNo = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.type === "choice") {
      out.push({ ...it, index: choiceNo });
      const pick = picks[choiceNo++];
      if (!pick || !it.opts.some((o) => o.next === pick)) return out;
      chosen.add(pick);
      const at = items.findIndex((x) => x.type === "beat" && x.id === pick);
      if (at < 0) return out;
      i = at - 1;
      continue;
    }
    if (it.branch && String(context?.[it.branch.key] ?? "") !== it.branch.value) continue;
    if (optTargets.has(it.id) && !chosen.has(it.id)) continue;
    out.push(it);
  }
  return out;
}
