// 设置遮罩的底：首页同款 CG + 夜色压暗（--settings-dim），两层叠在同一个 background-image 里。
// 设置面板、只开设置的舞台、首页点「设置」时晕开的墨晕层三处共用，画面才能无缝衔接。
// 单独成文件：settingsTransition.js 会动态加载 SettingsPanel，SettingsPanel 又要用到这里，放在一起会成环。
import { readStartBgMode, startBgStyle } from "./startBgMode.js";

export function settingsBackdropStyle(mode = readStartBgMode()) {
  const { backgroundImage } = startBgStyle(mode);
  return { backgroundImage: `linear-gradient(var(--settings-dim), var(--settings-dim)), ${backgroundImage}` };
}
