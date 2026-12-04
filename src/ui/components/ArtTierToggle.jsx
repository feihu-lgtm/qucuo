// 立绘档位切换钮（v0.24.18）：只出现在立绘展示/选择处——捏人立绘区、NPC 立绘卡/放大预览、图鉴。
// 全局唯一 store 持久化，点一下同屏立绘即时换档。v0.24.20 拟扩三档，本组件按 artTier 字符串渲染，便于扩展。
import React from "react";
import { useArtTier, toggleArtTier, ART_TIER_LABELS } from "../../store/sessionUiStore.js";

export default function ArtTierToggle() {
  const tier = useArtTier();
  const label = ART_TIER_LABELS[tier] || ART_TIER_LABELS.normal;
  return (
    <button
      type="button"
      className="art-tier-toggle"
      aria-pressed={tier !== "normal"}
      data-art-tier-toggle="true"
      data-art-tier={tier}
      title="切换侠客立绘档位：常服→清凉→更清凉；无该档图的角色回退既有版本"
      onClick={() => toggleArtTier()}
    >
      {label}
    </button>
  );
}

// 图鉴等不直连 store 的画面读当前档位用（三档：normal / lite / v3）。
export const useGalleryTier = useArtTier;
