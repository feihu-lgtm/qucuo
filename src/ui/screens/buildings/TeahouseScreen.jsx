import React from "react";
import { random } from "../../../utils/rng.js";
import { useGameStore } from "../../../store/gameStore.js";
import { useTeahouseEventTexts } from "../../../app/hooks/teahouseEvents.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";
import { Overlay, Header, Btn } from "./common.jsx";

// 茶馆：花少量银两听掌柜说话，注入随机传闻
const RUMORS = [
  "听说锦官城最近来了个神秘的外乡剑客，据说跟雪山派有什么渊源。",
  "最近大草甸那边有狼群出没，猎户们都绕路走了。",
  "玉泉寨有个老牧民说，贡措海底下藏着前朝的宝藏，但也只是传说。",
  "喇嘛庙最近不太平，听说藏经阁少了几卷重要的经书，老和尚急得不行。",
  "鱼定土司在和锦官城的某个官员谈买卖，说是土地的事。",
  "天都镇最近多了几个陌生人，打扮像是镖师，但问起来谁也不知道跑哪个镖。",
  "后山有人目击到奇异的亮光，有人说是妖，有人说是雪山派在试法术。",
  "大路马那伙人最近行事更猖獗了，官府的缉拿队已经去了三回了。",
  "最近有商队说路上遭了劫，但奇怪的是，货没少，就像是被人搜了一遍。",
  "雪山派说最近开始收外门弟子，但要通过一关比试才行。",
];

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
  const pool = [...heardDynamic, ...heardDynamic, ...heardEvents, ...heardEvents, ...RUMORS];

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
          onClick={() => {
            const idx = Math.floor(random() * pool.length);
            onListenRumor(pool[idx], COST);
          }}
        />
        <div style={{ color: "var(--building-desc)", fontSize: "var(--fs-2xs)", marginTop: 12 }}>
          江湖消息真假参半，听个热闹，说不定能有用。
        </div>
      </div>
    </Overlay>
  );
}
