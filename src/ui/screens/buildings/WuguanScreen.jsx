import React from "react";
import { insightGateOf } from "../../../store/martialView.js";
import { SKILL_CATALOG, hasSkill } from "../../../domain/data/kungfu/qucuoKungfu.js";
import { skillPrice, skillUnlockStatus } from "../../../domain/rules/economy/skillUnlock.js";
import { Overlay, Header, Btn } from "./common.jsx";
import { QUALITY_COLOR } from "../../../domain/data/items/qualityColor.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";
import { tuitionPrice, wuguanNote } from "../../../app/buildingWorld.js";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

const SKILL_TYPE_LABEL = { 招式: "招", 内功: "内", 轻功: "轻" };

export default function WuguanScreen({ building, char, skills, flags, questProgress, varTree, onClose, inline, onBuySkill }) {
  const skillSet = building.skillSet || "";
  const catalog = SKILL_CATALOG[skillSet] || [];
  const money = char.money || 0;
  // WO-26E：江湖戒严学费上浮（显示与结算同调 tuitionPrice）
  const lens = useBuildingLens(building);
  const note = wuguanNote(lens);

  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building.name} onClose={onClose} />

      <div style={{ padding: 16 }}>
        <div style={{ color: "var(--ink-text-dim)", marginBottom: 12, fontSize: "var(--fs-xs)" }}>银两 {money} 两</div>
        {note && <div className="world-rule-note">{note}</div>}

        {catalog.length === 0
          ? <div style={{ color: "var(--ink-text-dim)" }}>此武馆暂无秘籍可购。</div>
          : catalog.map(item => {
              const owned = hasSkill(skills, item.id);
              const unlock = skillUnlockStatus({ flags, questProgress, varTree }, item);
              return (
                <div key={item.id} style={{ marginBottom: 12, padding: "10px 12px", background: "var(--bg-ink)", borderRadius: 0, border: `1px solid var(--border)` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ color: QUALITY_COLOR[item.quality] || "var(--ink-text)", fontSize: "var(--fs-md)" }}>
                      {item.name}
                      <span style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-2xs)", marginLeft: 6 }}>
                        {SKILL_TYPE_LABEL[item.type] || item.type}·{tierNameOf("martial", tierOfQuality(item.quality))}·{item.moveType}
                      </span>
                    </span>
                    <span style={{ color: item.insight ? "var(--ink-info)" : "var(--gold-bright)", fontSize: "var(--fs-sm)" }}>
                      {item.insight ? `参悟 · ${insightGateOf(char, item).label}≥${item.insight.threshold}` : `${tuitionPrice(skillPrice({ flags }, item), lens)} 两`}
                    </span>
                  </div>
                  <div style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginBottom: 8 }}>{item.desc}</div>
                  {owned
                    ? <span style={{ color: "var(--skill-learned)", fontSize: "var(--fs-xs)" }}>✓ 已习得</span>
                    : !unlock.ok
                      ? <span style={{ color: "var(--wuguan-locked)", fontSize: "var(--fs-xs)" }}>尚不可学：{unlock.reason}</span>
                    : item.insight
                      ? (() => {
                        // 参悟类：不花钱，看门槛。够不到就明说还差多少——
                        // 此前这类武学连界面都进不去（令狐冲墓是 TEMPLE），
                        // 玩家看着描述里写的门槛却无处可试。
                        const gate = insightGateOf(char, item);
                        const cur = gate.value;
                        const ok = cur >= gate.threshold;
                        return ok
                          ? <Btn label="参悟" onClick={() => onBuySkill(item)} />
                          : <span style={{ color: "var(--wuguan-locked)", fontSize: "var(--fs-xs)" }}>
                              壁上剑痕看得见，看不懂——{gate.label} {cur}/{gate.threshold}
                            </span>;
                      })()
                      : <Btn
                        label="购买"
                        disabled={money < tuitionPrice(skillPrice({ flags }, item), lens)}
                        onClick={() => onBuySkill(item)}
                      />
                  }
                </div>
              );
            })
        }
      </div>
    </Overlay>
  );
}
