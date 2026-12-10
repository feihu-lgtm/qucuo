// 内容包装载入口：content 层只出纯数据包（DEFAULT_CONTENT_PACKS），
// 注册动作收在 domain 侧，保证 content 不反向依赖 domain/rules（分层守卫）。
// 保持原 content/index.js 的语义：模块加载即注册一次（幂等），数据文件靠
// 副作用 import 拿到装配好的内容注册表。

import { contentEntries, defineContent, loadContent } from "./registry.js";
import { attachSecludedSpots } from "../map/secludedAttach.js";
import { DEFAULT_CONTENT_PACKS } from "../../../content/index.js";

let loaded = false;
export function loadDefaultContent() {
  if (loaded) return;
  DEFAULT_CONTENT_PACKS.forEach(loadContent);
  // 私密浪漫胜景（K6）：按各据点真实房间现找衔接点挂上去，挂好的据点重新登记，地图、可达判定、游走都读同一份
  const districts = Object.fromEntries(contentEntries("district"));
  for (const [id, def] of Object.entries(attachSecludedSpots(districts))) {
    if (def !== districts[id]) defineContent("district", id, def);
  }
  loaded = true;
}

loadDefaultContent();
