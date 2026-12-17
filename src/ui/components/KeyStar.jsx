// 重要角色的星标：名单在 domain/data/npc/keyCharacters.js。
// 默认只是名字旁一颗小金星（游戏里低调）；labelled 时写成「★ 重要角色」角签（图鉴里写明）。
import React from "react";
import { isKeyCharacter } from "../../domain/data/npc/keyCharacters.js";

export default function KeyStar({ name, labelled = false }) {
  if (!isKeyCharacter(name)) return null;
  if (labelled) return <span className="key-badge">★ 重要角色</span>;
  return <span className="key-star" title="重要角色" aria-label="重要角色">★</span>;
}
