// 创角第三步：七维分配。每行一枚线描图标、名目、一条三像素刻度（满格十点）和加减钮；
// 图标与名目悬停（触屏点按）弹出七维说明卡，见 components/SpecialHint.jsx。
// 样式在 screens.css 的「夜色精修·首页与创角」段。
import React from "react";
import { SPECIAL_KEYS } from "../../domain/data/character/specialKeys.js";
import { Icon } from "../primitives/index.js";
import SpecialHint from "../components/SpecialHint.jsx";
import { startPreviewOf, nextTierLabel, specialTierLabel } from "../../store/martialView.js";

// 十八功开启后七维分两组：先天三项定型，后天四项由十八功派生、可练
const INNATE = ["魅力", "智谋", "气运"];

const STAT_MAX = 10;

function barWidth(value) {
  return { width: `${Math.max(0, Math.min(STAT_MAX, value)) * (100 / STAT_MAX)}%` };
}

export default function StatAllocator({ special, remaining, onAdjust, onRandomize, onBack, onContinue, martialV2 = false }) {
  // 行先在 return 之前算好：scripts/propsCheck.mjs 按正则找箭头参数，写在大段 JSX 里会认不出 stat。
  const preview = startPreviewOf(special, [], { on: martialV2 });
  const rowOf = (stat) => (
    <div key={stat} className="character-create-stat">
      <SpecialHint stat={stat} className="character-create-stat-label">
        <Icon name={stat} size={18} />
        <span>
          <span className="character-create-stat-name">{stat}</span>
          <span className="character-create-stat-bar" aria-hidden="true"><span style={barWidth(special[stat])} /></span>
        </span>
      </SpecialHint>
      <button
        type="button"
        className="character-create-stepper"
        aria-label={`${stat}减一`}
        disabled={special[stat] <= 0}
        onClick={() => onAdjust(stat, -1)}
      >
        −
      </button>
      <span className="character-create-stat-value">{special[stat]}</span>
      <button
        type="button"
        className="character-create-stepper"
        aria-label={`${stat}加一`}
        disabled={special[stat] >= STAT_MAX || remaining <= 0}
        onClick={() => onAdjust(stat, 1)}
      >
        +
      </button>
    </div>
  );
  const groups = preview
    ? [["先天（定型）", SPECIAL_KEYS.filter((k) => INNATE.includes(k))], ["后天（可练）", SPECIAL_KEYS.filter((k) => !INNATE.includes(k))]]
    : [[null, SPECIAL_KEYS]];
  const groupBlocks = groups.map((group) => (
    <div key={group[0] || "all"} className="character-create-stat-group">
      {group[0] && <div className="character-create-stat-group-label">{group[0]}</div>}
      <div className="character-create-stat-grid">{group[1].map(rowOf)}</div>
    </div>
  ));
  const previewLines = (preview || []).map((p) => (
    <li key={p.stat}>{p.stat}：开局{p.main} {p.base}，距升至{nextTierLabel()}还差 {p.gap} 点</li>
  ));

  return (
    <>
      <div className="character-create-section-head">
        <span className="entry-label">七维分配</span>
        <span className="character-create-section-meta" data-alert={remaining > 0 ? "" : undefined}>
          尚余 {remaining} 点
        </span>
      </div>
      {groupBlocks}
      {preview && (
        <div className="character-create-stat-preview" role="note">
          <p>后天四项开局一律为{specialTierLabel(3)}，靠练功往上长：</p>
          <ul>{previewLines}</ul>
        </div>
      )}
      <div className="character-create-actions">
        <button type="button" className="entry-btn" data-block="" onClick={onRandomize}>
          随机分配
        </button>
        <div className="character-create-step-actions">
          {onBack && (
            <button type="button" className="entry-btn" onClick={onBack}>上一步</button>
          )}
          <button type="button" className="entry-btn" data-variant="primary" onClick={onContinue} disabled={remaining !== 0}>
            选好了
          </button>
        </div>
      </div>
    </>
  );
}
