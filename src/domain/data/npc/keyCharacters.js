// 重要角色名册：这里登记的人，在图鉴最前面单列一页，游戏里与图鉴里名字旁、头像角上都标一颗星。
// 名册只在这一处改；化形同伴的兽名与人名（雪豹 / 白栖雪、珍珠 / 夏明珠）认作同一人，两个名字都标星。
import { COMPANION_PROFILES } from "./companionProfiles.js";

export const KEY_CHARACTERS = Object.freeze([
  "苏唐", "元朵朵", "苏酥", "猫儿姑娘", "白栖雪", "余味", "呼延雪", "梅朵", "燕绾烟", "龙汐月", "夏明珠",
  "何雨谢", "才旦", "兰姐", "罗琦",
]);

const KEY_SET = new Set(KEY_CHARACTERS);
for (const prof of Object.values(COMPANION_PROFILES || {})) {
  if (KEY_SET.has(prof?.humanName) && prof.beastName) KEY_SET.add(prof.beastName);
  if (KEY_SET.has(prof?.beastName) && prof.humanName) KEY_SET.add(prof.humanName);
}

export function isKeyCharacter(name) {
  return typeof name === "string" && KEY_SET.has(name);
}
