// 同伴的显示名（4.14）：化形同伴在系统行、好感行、插话署名里一律用人形名（珍珠→夏明珠），
// 与叙事口径一致；账面键（角色[珍珠]）不变，只换显示。非同伴原样返回。
import { companionMeta, followingCompanionKey } from "./companion.js";

export function displayNameOf(companionState, name) {
  if (!name) return name;
  const key = followingCompanionKey(companionState, name);
  if (!key) return name;
  return companionMeta(companionState, key).displayName || name;
}
