// B17 战利品结算卡：一场战斗的结算并为一张卡——标题、交接白描、战利品、银两、
// 潜能交情与杂项账行同卡收束，宽度与正文对齐，沿用「账」的样式语言。
// 橙、红品战利品保留细纹饰，点开 inline 展开完整大卡（LootCard）。
// 每件战利品行首挂一枚实物缩略图（ItemThumb），与「看」人物时的头像同一套方框。
import React, { useState } from "react";
import LootCard from "./LootCard.jsx";
import ItemThumb from "./ItemThumb.jsx";
import { QUALITY_COLOR } from "../../domain/data/items/qualityColor.js";
// 类目中文名纯展示数据——与 equipment.js 的 CATEGORY_LABEL 同文，内联于此：
// ui 引 domain/rules 的 JSX 文件数在棘轮上限内只减不增，不为四个标签添新债。
const CATEGORY_LABEL = { weapon: "武器", armor: "护甲", accessory: "饰品", misc: "杂物" };

const HIGH_GRADE = new Set(["橙", "红"]);

const SETTLE_CSS = `
  .settle-card{ margin:10px 0 14px; border:1px solid rgba(180,150,90,.28); border-radius:3px;
    background:linear-gradient(to bottom, rgba(20,18,14,.35), rgba(20,18,14,.18)); overflow:hidden; }
  .settle-head{ display:flex; align-items:center; gap:8px; padding:7px 12px 5px;
    border-bottom:1px dashed rgba(180,150,90,.22); }
  .settle-tag{ font-size:9.5px; font-weight:700; letter-spacing:.14em; padding:1px 6px; color:var(--white);
    background:rgba(150,110,50,.55); clip-path:polygon(3px 0,100% 0,calc(100% - 3px) 100%,0 100%); flex:none; }
  .settle-title{ font-size:12.5px; font-weight:700; letter-spacing:.06em; color:var(--log-dialogue); opacity:.92; }
  .settle-whisper{ padding:7px 14px 3px; font-size:13px; font-style:italic; opacity:.88; text-indent:2em; }
  .settle-rows{ padding:4px 12px 8px; display:flex; flex-direction:column; gap:2px; }
  .settle-row{ display:flex; align-items:baseline; gap:8px; font-size:12.5px; line-height:1.75; }
  .settle-row--item{ cursor:default; align-items:center; gap:10px; padding:3px 0; }
  .settle-row--hi:focus-visible{ outline:1px solid var(--qc); outline-offset:1px; }
  .settle-row--hi{ cursor:pointer; border-radius:2px; padding:4px 6px; margin:1px -6px;
    background:linear-gradient(90deg, var(--qc-glow), transparent 75%);
    box-shadow:inset 2px 0 0 var(--qc); transition:background .18s ease; }
  .settle-row--hi:hover{ background:linear-gradient(90deg, var(--qc-glow), transparent 80%); }
  .settle-qc{ font-size:10px; font-weight:800; padding:0 5px; letter-spacing:.1em; flex:none;
    color:var(--qc); border:1px solid var(--qc); border-radius:2px; opacity:.92; }
  .settle-item-name{ font-weight:700; color:var(--qc-hi); letter-spacing:.03em; }
  .settle-item-cat{ font-size:11px; opacity:.6; }
  .settle-item-main{ display:flex; flex-direction:column; gap:1px; min-width:0; }
  .settle-item-line{ display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }
  .settle-item-stats{ font-size:11px; opacity:.68; letter-spacing:.04em; }
  .settle-row-dim{ opacity:.82; }
  .settle-row-money{ color:var(--warn); font-weight:600; }
  .settle-open-hint{ font-size:10px; opacity:.55; margin-left:auto; letter-spacing:.08em; }
  .settle-loot-expand{ padding:0 8px 4px; }
`;

function qualityVar(quality) {
  const qc = QUALITY_COLOR[quality] || "var(--text)";
  return { "--qc": qc, "--qc-hi": qc, "--qc-glow": "rgba(200,160,80,.14)" };
}

// 行内一句攻防与六维：大卡里有全量词条，这里只摆最常比较的几项。
function itemStatBits(item) {
  const bits = [];
  if (item.atk != null) bits.push(`攻 ${item.atk}`);
  if (item.def != null) bits.push(`防 ${item.def}`);
  for (const [k, v] of Object.entries(item.sixDim || {})) bits.push(`${k} +${v}`);
  return bits;
}

function itemRowKey(entry, i) {
  return `${entry.item?.id || entry.item?.name || "item"}-${i}`;
}

export default function DuelSettleCard({ entries = [] }) {
  const [openItems, setOpenItems] = useState({});
  const titleEntry = entries.find((e) => e.settlePart === "title");
  const whispers = entries.filter((e) => e.fillProse && e.t === "desc");
  const lootEntries = entries.filter((e) => e.settlePart === "loot" && e.item);
  const moneyEntry = entries.find((e) => e.settlePart === "money");
  const gainEntries = entries.filter((e) => e.settlePart === "pot" || e.settlePart === "affection");
  const handled = new Set([titleEntry, ...whispers, ...lootEntries, moneyEntry, ...gainEntries].filter(Boolean));
  const restEntries = entries.filter((e) => !handled.has(e) && !(e.fillProse && e.t === "desc"));

  const titleText = (titleEntry?.text || "战斗结算").replace(/^[　\s]*◈\s*/, "").trim();

  const toggle = (key) => setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="settle-card">
      <style>{SETTLE_CSS}</style>
      <div className="settle-head">
        <span className="settle-tag">账</span>
        <span className="settle-title">{titleText}</span>
      </div>
      {whispers.map((e, i) => (
        <div key={`whisper-${i}`} className="settle-whisper">{(e.text || "").trim()}</div>
      ))}
      <div className="settle-rows">
        {lootEntries.map((entry, i) => {
          const item = entry.item;
          const key = itemRowKey(entry, i);
          const hi = HIGH_GRADE.has(item.quality);
          const vars = qualityVar(item.quality);
          const stats = itemStatBits(item);
          return (
            <React.Fragment key={key}>
              {hi && openItems[key] ? (
                // 点一下变换：这一行原地换成大卡，再点大卡换回一行（不在下面另起展开）
                <div
                  className="settle-loot-swap"
                  role="button"
                  tabIndex={0}
                  title="点一下换回一行"
                  onClick={() => toggle(key)}
                  onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(key); } }}
                >
                  <LootCard entry={entry} />
                  <span className="swap-text-tag" aria-hidden="true">大卡 ⇄ 一行</span>
                </div>
              ) : (
              <div
                className={hi ? "settle-row settle-row--item settle-row--hi" : "settle-row settle-row--item"}
                style={vars}
                onClick={hi ? () => toggle(key) : undefined}
                {...(hi ? {
                  role: "button",
                  tabIndex: 0,
                  "aria-pressed": !!openItems[key],
                  onKeyDown: (ev) => {
                    if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(key); }
                  },
                } : {})}
                title={hi ? "点一下换成大卡" : undefined}
              >
                <ItemThumb item={item} size="sm" />
                <span className="settle-item-main">
                  <span className="settle-item-line">
                    <span className="settle-qc">{item.quality || "白"}</span>
                    <span className="settle-item-name">{item.name}</span>
                    {item.category && <span className="settle-item-cat">{CATEGORY_LABEL[item.category] || ""}</span>}
                  </span>
                  {stats.length > 0 && (
                    <span className="settle-item-stats">
                      {stats.join("　")}
                    </span>
                  )}
                </span>
                {hi && <span className="swap-text-tag" aria-hidden="true">一行 ⇄ 大卡</span>}
              </div>
              )}
            </React.Fragment>
          );
        })}
        {moneyEntry && (
          <div className="settle-row settle-row-money">💰 银两 +{moneyEntry.moneyAmount} 两</div>
        )}
        {gainEntries.map((entry, i) => (
          <div key={`gain-${i}`} className="settle-row settle-row-dim">{(entry.text || "").trim()}</div>
        ))}
        {restEntries.map((entry, i) => (
          <div key={`rest-${i}`} className="settle-row settle-row-dim">{(entry.text || "").trim()}</div>
        ))}
      </div>
    </div>
  );
}
