import { useEffect, useState } from "react";
import { npcDisplayArtUrl } from "../art/art.js";
import { gameStore } from "../../store/gameStore.js";
import { isKeyCharacter } from "../../domain/data/npc/keyCharacters.js";

// 统一人物头像框（夜色精修 · 镂空水墨底）：
//   size: xs(22px) | sm(28px) | md(40px) | lg(56px) | xl(92px) | dossier(144px)
//   有图时显示 transparent cutout webp；缺图或加载失败时优雅降级为单字印章，永不破图。
//   重要角色（keyCharacters.js 名册）右上角一颗小金星，游戏里、图鉴里凡用到头像处都一眼认得出。
export default function NpcAvatar({
  name = "",
  size = "md",
  src = null,
  locked = false,
  dim = false,
  lotus = false,
  inCombat = false,
  className = "",
  onClick,
  title,
  roomNpc: givenNpc = null, // 不在房间名单里的人（如任务战斗对手）直接传对象，passerArt 才认得到
}) {
  // 只传名字时，在场npc若挂着身份配像（passerArt，如税吏→tax-clerk）要带上——
  // 否则路人脸在细看卡/对话 gutters 全部漏成单字印章。
  // 快照读取而非 hook 订阅：头像随父级重渲自然刷新，也兼容测试里直接展开组件的用法。
  const state = gameStore.getState();
  const roomNpc = givenNpc || (state?.room?.npcs || []).find((n) => n?.name === name);
  // 登记过变体表的 NPC 按节气/生辰/战时/情境换立绘；未登记名字内部直接回默认（combatUi 由 npcDisplayArtUrl 读取）。
  const url = src || npcDisplayArtUrl(name, roomNpc, state, { inCombat: inCombat || undefined });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const cls = [
    "npc-ava",
    `npc-ava--${size}`,
    onClick ? "is-clickable" : "",
    lotus ? "is-lotus" : "",
    dim ? "is-dim" : "",
    locked ? "is-locked" : "",
    className,
  ].filter(Boolean).join(" ");

  const sealText = locked ? "？" : (String(name || "？").trim().slice(0, 1) || "？");

  return (
    <span
      className={cls}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(e);
        }
      } : undefined}
      title={title}
    >
      {url && !failed ? (
        <>
          <img
            src={url}
            alt={locked ? "未谋面" : name}
            className="npc-ava-img"
            onError={() => setFailed(true)}
          />
          {locked && <span className="npc-ava-lock-tag" aria-hidden="true">未逢</span>}
        </>
      ) : (
        <span className="npc-ava-seal" aria-hidden="true">{sealText}</span>
      )}
      {isKeyCharacter(name) && <span className="npc-ava-key" title="重要角色" aria-label="重要角色">★</span>}
    </span>
  );
}
