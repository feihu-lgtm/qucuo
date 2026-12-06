// 十九家川康藏汉真实风俗包·总入口（设计稿 §6.4）。
// 只读查询：按势力/据点取包；customs 是纯提示词种子与校验数据，
// 任何字段不得作玩家可见正文直出——喂 AI 只作事实/提示词种子。
import yuding from "./yuding.js";
import tusi from "./tusi.js";
import jinguan from "./jinguan.js";
import tiandu from "./tiandu.js";
import xueshan from "./xueshan.js";
import qingchengEmei from "./qingcheng_emei.js";
import tangmen from "./tangmen.js";
import gaibang from "./gaibang.js";
import heifeng from "./heifeng.js";
import mabang from "./mabang.js";
import yuquan from "./yuquan.js";
import lama from "./lama.js";
import sakya from "./sakya.js";
import benmen from "./benmen.js";
import huanxi from "./huanxi.js";
import baihua from "./baihua.js";
import wuxian from "./wuxian.js";
import sanxing from "./sanxing.js";
import danxia from "./danxia.js";

export const CUSTOMS = Object.freeze([
  yuding, tusi, jinguan, tiandu, xueshan, qingchengEmei, tangmen, gaibang,
  heifeng, mabang, yuquan, lama, sakya, benmen, huanxi, baihua, wuxian,
  sanxing, danxia,
]);

// 势力/据点 → 包。aliases（青城/峨眉、丹霞/焚风渡/风月所）同包多落点。
export function customsFor(factionOrDistrict) {
  return CUSTOMS.find((c) => c.faction === factionOrDistrict || (c.aliases || []).includes(factionOrDistrict)) || null;
}
