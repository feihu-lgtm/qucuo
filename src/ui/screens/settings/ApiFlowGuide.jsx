import React, { useEffect, useRef, useState } from "react";

// 图解：一回合里模型被叫几次、按什么顺序。设置页右上角的问号打开（浮层），开局第一步直接铺开（内嵌）。
// 顺序按代码核实：双调用在正文之前多一次听意（系统结算回合跳过），系统裁决是程序算、不调用模型；
// 次数取 12-15 一局的实测（38 回合正文，325 次调用）。
const FLOWS = {
  single: [
    { name: "你的输入", note: "打字或点按钮" },
    { name: "主叙事", ch: "main", note: "正文与落账一次写完" },
    { name: "系统落账", note: "不调用模型", sys: true },
    { name: "回合记账", ch: "small", note: "每回合 1 次" },
    { name: "心账内容", ch: "small", note: "有新账时 1 次" },
  ],
  dual: [
    { name: "你的输入", note: "打字或点按钮" },
    { name: "听意与判定", ch: "small", note: "结算回合跳过" },
    { name: "系统裁决", note: "不调用模型", sys: true },
    { name: "主叙事", ch: "main", note: "只写正文" },
    { name: "回合记账", ch: "small", note: "每回合 1 次" },
    { name: "心账内容", ch: "small", note: "有新账时 1 次" },
  ],
};
const EVENTS = [
  { name: "切磋", ch: "small", note: "战前过场、战报 1–2 次" },
  { name: "书信", ch: "main", note: "收信、回信各 1 次" },
  { name: "地宫与江湖事件", ch: "main", note: "每间房、每桩事 1 次" },
  { name: "点开端详", ch: "small", note: "预跑过就不再调用" },
];
const BACKGROUND = [
  { name: "地图预跑", ch: "small", note: "每个游戏日约 9 次，去不去都跑" },
  { name: "端详预跑", ch: "small", note: "每件新东西 1 次，20 秒最多一件" },
  { name: "休整期备料", ch: "small", note: "住店、打坐、赶路时缺素材 1 次" },
  { name: "日总结", ch: "small", note: "每个游戏日 1 次" },
];
const MEASURED = [
  { name: "正文", n: 38, tone: "main" },
  { name: "记账心账", n: 56, tone: "small" },
  { name: "地图预跑", n: 64, tone: "map" },
  { name: "端详", n: 75, tone: "inspect" },
  { name: "备料", n: 19, tone: "prep" },
  { name: "战报", n: 23, tone: "duel" },
  { name: "其他", n: 50, tone: "other" },
];
const CH_LABEL = { main: "主钥匙", small: "小钥匙" };

function Chip({ ch }) {
  return ch ? <span className="flow-ch" data-ch={ch}>{CH_LABEL[ch]}</span> : null;
}

function FlowRow({ items }) {
  return (
    <ol className="flow-row">
      {items.map((it, i) => (
        <li key={it.name + i} className="flow-node" data-sys={it.sys ? "" : undefined} style={{ animationDelay: `${i * 70}ms` }}>
          <span className="flow-node-name">{it.name}</span>
          <span className="flow-node-note"><Chip ch={it.ch} />{it.note}</span>
        </li>
      ))}
    </ol>
  );
}

function ListBlock({ title, items }) {
  return (
    <section className="flow-list">
      <h3 className="flow-list-title">{title}</h3>
      <ul>
        {items.map((it) => (
          <li key={it.name}><span className="flow-list-name">{it.name}</span><span className="flow-list-note"><Chip ch={it.ch} />{it.note}</span></li>
        ))}
      </ul>
    </section>
  );
}

export default function ApiFlowGuide({ modal = false, onClose, initialMode = "dual" }) {
  const [mode, setMode] = useState(initialMode);
  const ref = useRef(null);
  useEffect(() => { if (modal) ref.current?.focus(); }, [modal]);
  const total = MEASURED.reduce((s, x) => s + x.n, 0);
  const body = (
    <div className="flow-guide" data-modal={modal ? "" : undefined}>
      <header className="flow-guide-head">
        <div>
          <h2 className="flow-guide-title">一回合里，模型被叫了几次</h2>
          <p className="flow-guide-lead">按代码里的真实顺序。出厂时<span className="flow-ch" data-ch="main">主钥匙</span>写正文，<span className="flow-ch" data-ch="small">小钥匙</span>管判断与后台，都能在调用分派里改。虚框是系统自己算，不调用模型。</p>
        </div>
        {modal && <button type="button" className="flow-guide-close" aria-label="关闭图解" onClick={onClose}>×</button>}
      </header>

      <div className="flow-mode" role="group" aria-label="看哪种章法">
        <button type="button" aria-pressed={mode === "single"} onClick={() => setMode("single")}>单调用</button>
        <button type="button" aria-pressed={mode === "dual"} onClick={() => setMode("dual")}>双调用</button>
      </div>
      <div className="flow-lane" key={mode}>
        <div className="flow-lane-head"><span>{mode === "dual" ? "双调用 · 每回合" : "单调用 · 每回合"}</span><span>{mode === "dual" ? "共 3–4 次" : "共 2–3 次"}</span></div>
        <FlowRow items={FLOWS[mode]} />
      </div>

      <div className="flow-lists">
        <ListBlock title="事件 · 碰上才有" items={EVENTS} />
        <ListBlock title="后台 · 不等你，照样扣次数" items={BACKGROUND} />
      </div>

      <figure className="flow-measured">
        <figcaption>12-15 一局实测：38 回合正文，共调用 {total} 次，平均每回合 8.6 次</figcaption>
        <div className="flow-bar" aria-hidden="true">
          {MEASURED.map((m) => <span key={m.name} data-tone={m.tone} style={{ flexGrow: m.n }} />)}
        </div>
        <ul className="flow-legend">
          {MEASURED.map((m) => <li key={m.name} data-tone={m.tone}><i aria-hidden="true" />{m.name} {m.n}</li>)}
        </ul>
      </figure>
      <p className="flow-pg">用 PG 这类按次计额度的渠道，请在章法里选「一回车一次」：像酒馆一样按回车才推进，后台这几项全停，只有你按回车才调用。</p>
    </div>
  );
  if (!modal) return body;
  return (
    <div className="flow-guide-overlay" role="dialog" aria-modal="true" aria-label="图解：一回合里模型被叫了几次"
      tabIndex={-1} ref={ref} onKeyDown={(e) => { if (e.key === "Escape") onClose?.(); }}>
      <button type="button" className="flow-guide-backdrop" aria-label="关闭图解" onClick={onClose} />
      {body}
    </div>
  );
}
