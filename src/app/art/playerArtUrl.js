// 玩家立绘 lite 解析（v0.24.18）：存档只存常服路径，显示期按档位换 lite 变体——
// 只对 art/npc/ 下登记在 lite 名册的胸像生效；自定义上传/旧档非 npc 路径原样返回。
// 放在 app 层：art.js（ui）与 useGameUi（app）共用，避免 app→ui 逆向依赖。
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { NPC_ART_LITE } from "../../domain/data/art/artManifest.js";

const NPC_ART_LITE_SET = new Set(NPC_ART_LITE);

export function playerArtUrl(url) {
  if (!url || typeof url !== "string") return url;
  if (sessionUiStore.getState().artTier !== "lite") return url;
  const m = url.match(/art\/npc\/([^/]+?)\.webp$/);
  if (!m) return url;
  const base = decodeURIComponent(m[1]);
  if (base.endsWith("·lite") || !NPC_ART_LITE_SET.has(base)) return url;
  // 与 npcArtUrl 同口径整段重编码（`·` 也入百分号编码），避免拼接出半编码路径
  return url.slice(0, m.index) + `art/npc/${encodeURIComponent(base + "·lite")}.webp`;
}
