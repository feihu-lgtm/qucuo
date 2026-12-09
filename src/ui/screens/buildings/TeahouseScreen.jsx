import React from "react";
import { random } from "../../../utils/rng.js";
import { useGameStore } from "../../../store/gameStore.js";
import { useTeahouseEventTexts } from "../../../app/hooks/teahouseEvents.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";
import { Overlay, Header, Btn } from "./common.jsx";

// 茶馆：花少量银两听掌柜说话。掌柜说什么由说书人照此刻真有的风声现写（features/buildings/study.js），
// 这里不预制任何一句传闻。

export default function TeahouseScreen({ building, char, flags, time, onClose, inline, onListenRumor }) {
  const money = char.money || 0;
  const COST = 5;
  // WO-23C3：世界传闻账（宿敌争位等 deterministic 传闻）混入静态池——
  // 新鲜传闻权重翻倍（前挂两份），纯读不写，旧档无传闻账不炸。
  const worldRumors = useGameStore((s) => s.varTree?.世界?.传闻);
  const dynamicTexts = (Array.isArray(worldRumors) ? worldRumors : [])
    .map((r) => String(r?.text || "").trim()).filter(Boolean).slice(-8);
  // WO-25I：已传到本据点的世界事件（事件录按地图跳数逐日扩散）混进茶馆风声——
  // 距离近的先听到、远隔重山的后听到。新鲜时事权重同传闻账翻倍。
  const eventTexts = useTeahouseEventTexts(6);
  // WO-26N 对齐共用条：共用条（BuildingWorldStrip）已把本据点风声免费摆在标题栏——
  // 同一条文字花钱再听一遍就是重复，听掌柜池里先剔除与共用条逐字相同的条目；
  // 打探的智谋分级（listenToRumor 里 wit>=6/8 的追加）不变。
  const lens = useBuildingLens(building);
  const stripTexts = new Set((lens?.rumors || []).map((t) => String(t).trim()).filter(Boolean));
  const dedup = (texts) => texts.filter((t) => !stripTexts.has(String(t).trim()));
  const heardDynamic = dedup(dynamicTexts);
  const heardEvents = dedup(eventTexts);
  // 新鲜的传闻与时事各挑一两条交给说书人（按出现先后加一点随机，免得回回同一条）
  const pickHeard = () => [...heardDynamic, ...heardEvents]
    .map((t) => ({ t, k: random() })).sort((a, b) => a.k - b.k).slice(0, 3).map((x) => x.t);

  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building.name} onClose={onClose} />
      <div style={{ padding: 16 }}>
        <div style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginBottom: 12 }}>
          {building.desc}
        </div>
        <div style={{ color: "var(--ink-text-dim)", marginBottom: 14, fontSize: "var(--fs-xs)" }}>
          银两 {money} 两 · 每次听消息花 {COST} 两
        </div>
        <Btn
          label={`听掌柜说几句（${COST}两）`}
          disabled={money < COST}
          onClick={() => onListenRumor(pickHeard(), COST)}
        />
        <div style={{ color: "var(--building-desc)", fontSize: "var(--fs-2xs)", marginTop: 12 }}>
          江湖消息真假参半，听个热闹，说不定能有用。
        </div>
      </div>
    </Overlay>
  );
}
