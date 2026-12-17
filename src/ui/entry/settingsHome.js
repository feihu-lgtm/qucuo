// 设置首页的数据：五格各管什么、底下一行眼下的设置怎么写、子页页名。
// 只算文字与现状，不画界面；设置面板按这里给的格子渲染。
import { hasApiCredentials } from "./apiKit.js";
import { CALL_TYPES, callRouteOf } from "../../content/callTypes.js";
import { keyringOf } from "../../content/keyring.js";

// 次级面板标题栏里的页名
export const SETTINGS_TAB_LABELS = { api: "API 配置", preset: "预设", narrator: "旁白", saves: "存档管理", other: "其他" };
const FONT_LABELS = { pixel: "缝合像素", song: "宋体" };
const STAGE_LABELS = { flirting: "第一幕 · 暧昧", normal: "第一幕 · 暧昧", cheat: "第二幕 · 告白后", crashed: "第三幕 · 宕机" };

// 首页五格：每格一句说明它管什么，底下一行写眼下的设置，不点进去也知道现状。
export function settingsHomeCards({ cfg, narrator, slots, uiScale, font }) {
  const mainReady = hasApiCredentials(cfg);
  const readyKeys = keyringOf(cfg).filter((k) => k.ready).length;
  const changed = CALL_TYPES.filter((t) => callRouteOf(t.id, cfg).changed).length;
  const every = cfg.autoSaveEvery ?? 5;
  return [
    {
      id: "api", icon: "信鸽", wide: true,
      desc: "说书人与判官各用哪把钥匙、哪个型号，十九类调用交给谁、失手了找谁兜底。",
      facts: [
        ["章法", cfg.extractionEnabled ? "双调用" : "单调用"],
        ["钥匙", mainReady ? `${readyKeys} 把已配好` : "主钥匙还没配", !mainReady],
        ["分派", changed ? `改过 ${changed} 类` : "出厂分派"],
      ],
    },
    { id: "preset", icon: "日志", desc: "每回合递给模型的提示词由哪几块拼成，哪块亮着，可逐块开关、改写。",
      facts: [["", `眼下按${cfg.extractionEnabled ? "双" : "单"}调用拼装`]] },
    { id: "narrator", icon: "羁绊", desc: "她的好感与剧情阶段、私聊能说多长，以及只给她看的世界书。",
      facts: [["好感", `${narrator?.affection ?? 0}/100`], ["", STAGE_LABELS[narrator?.stage] || STAGE_LABELS.flirting]] },
    { id: "saves", icon: "存档", desc: "手动存档与自动存档，导出导入，以及存档放在哪里。",
      facts: [["", slots.length ? `${slots.length} 个手动存档` : "还没有手动存档"], ["", every === 0 ? "每回合自动存" : `每 ${every} 回合自动存`]] },
    { id: "other", icon: "设置", desc: "字号与字体、背景音乐，以及成人内容开关。",
      facts: [["字号", `${Math.round((uiScale ?? 1) * 100)}%`], ["字体", FONT_LABELS[font] || "宋体"]] },
  ];
}
