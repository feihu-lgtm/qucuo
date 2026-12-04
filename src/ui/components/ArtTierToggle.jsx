// 立绘档位切换钮（v0.24.18）：只出现在立绘展示/选择处——捏人立绘区、NPC 立绘卡/放大预览、图鉴。
// 全局唯一 store 持久化，点一下同屏立绘即时换档。v0.24.20 拟扩三档，本组件按 artTier 字符串渲染，便于扩展。
import React from "react";
import { useArtTier, toggleArtTier } from "../../store/sessionUiStore.js";

export default function ArtTierToggle() {
  const tier = useArtTier();
  const lite = tier === "lite";
  return (
    <button
      type="button"
      className="art-tier-toggle"
      aria-pressed={lite}
      data-art-tier-toggle="true"
      title="切换侠客立绘常服/轻量版；无轻量版的角色照旧"
      onClick={() => toggleArtTier()}
    >
      {lite ? "轻量版" : "常服"}
    </button>
  );
}
