// 切片 4·江湖一生总账面板的版面（不连 store，便于组件单测直接喂视图）：页签条、正文与页边脂批。
// 组件写成普通 function 声明、文件末尾统一导出（props 传递链守卫按 function 声明切分组件）。
import React from "react";
import { CareerTab, FavorTab, LoreTab, MartialTab } from "./JianghuLifeTabs.jsx";
import { FAVOR_GRACE_DAYS, FAVOR_WARM } from "../../../store/jianghuLifeView.js";

const JIANGHU_LIFE_TABS = Object.freeze([
  { key: "martial", label: "武学与厨艺大一统" },
  { key: "career", label: "名号、营生与熟能生巧" },
  { key: "favor", label: "人情账" },
  { key: "lore", label: "《三江天烹录》与势力网" },
]);

// 页边脂批：两字类名起头，随页签换。
function sideNotes(tab, view) {
  if (tab === "martial") {
    const hua = view.routes.filter((r) => r.huajingOn).map((r) => r.name);
    return [
      ["化境", hua.length ? `${hua.join("、")}过 70，灶上对应技法入化境` : "十二路外功任一路练到 70，灶房对应技法自动入化境"],
      ["反哺", view.hasMartialLedger ? "厨中任一艺每跨 20 的整档，给对口外功或基本功一次永久熟练飞跃；厨武潜能每日上限 15" : "旧档尚未落六维十二路，这里按原内外功折算预览；首次读档迁移后即为实账"],
      ["神兵", "双栖神兵一器两用：背在身上是兵，摆上灶台是炊具"],
    ];
  }
  if (tab === "career") {
    return [
      ["名号", "侠名、厨名、商名各自累计、各设硬顶，彼此不抵扣"],
      ["营生", view.career.next ? `下一阶「${view.career.next}」${view.career.canPromote ? "条件已齐" : `还差：${view.career.missing.join("；")}`}` : "厨行登顶"],
      ["熟能", "五检定只认成功次数，4 次挂成就，额外检定 +50"],
    ];
  }
  if (tab === "favor") {
    const owe = view.favors.filter((r) => r.dir === "owe" && !r.settled).length;
    return [
      ["人情", `尚欠 ${owe} 笔；只看 settled 一栏，礼到了才算还上`],
      ["回落", `欠着交好以上（好感 ≥ ${FAVOR_WARM}）的人情，过了 ${FAVOR_GRACE_DAYS} 日宽限仍不还，好感按日回落，每人每日至多 3 点`],
      ["盛事", "谁家红白喜事给你发什么请帖、谁来撑场、谁来砸场讨债，先读这本账"],
    ];
  }
  const mine = view.scrolls.filter((s) => s.mine).length;
  return [
    ["怀璧", mine ? `你身上有 ${mine} 卷，截杀热度随卷数上涨` : "三卷在地宫、游侠怀里、大赛彩头与黑市间流转"],
    ["暗流", view.cutLines.length ? `已断：${view.cutLines.map((id) => view.outlaws.find((o) => o.id === id)?.label || id).join("、")}` : "黑指姆同时供黑火药、致幻草药与迷香，端掉一条线三路俱降"],
    ["涟漪", "声誉涟漪：盟友同涨三成，宿敌反向五成，打弃徒本宗加六成"],
  ];
}

function JianghuLifeBody({ view, tab, onRepay }) {
  const Tab = { martial: MartialTab, career: CareerTab, favor: FavorTab, lore: LoreTab }[tab] || MartialTab;
  return (
    <div className="jl-body">
      <div className="jl-main" role="tabpanel" aria-label={JIANGHU_LIFE_TABS.find((t) => t.key === tab)?.label}>
        <Tab view={view} onRepay={onRepay} />
      </div>
      <aside className="jl-side" aria-label="页边脂批">
        <div className="jl-sec-label">页边脂批</div>
        {sideNotes(tab, view).map(([cls, text]) => (
          <div className="jl-annote" key={cls}><span className="jl-annote-cls">{cls}</span><span>{text}</span></div>
        ))}
      </aside>
    </div>
  );
}

function JianghuLifeTabBar({ tab, onTab }) {
  return (
    <div className="jl-tabs" role="tablist" aria-label="江湖一生页签">
      {JIANGHU_LIFE_TABS.map((t) => (
        <button type="button" role="tab" key={t.key} className="jl-tab" aria-selected={t.key === tab} onClick={() => onTab(t.key)}>{t.label}</button>
      ))}
    </div>
  );
}

export { JIANGHU_LIFE_TABS, JianghuLifeBody, JianghuLifeTabBar };
