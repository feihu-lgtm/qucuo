import { ev } from "./ev.js";

// COOK-1 锅具谱 · 路遇掉锅补表。落难商队遗锅、游哨让出腌菜坛：救场检定成功给锅，
// 次行动多半是花钱买断。每件一辈子只遇一次，锅已到手（cookware_found_ 旗）便不再出。
// 律法同全表：只载事实与约束，叙事交说书人临场写。
const notFound = (id) => ({ not: [{ type: "flag", flag: `cookware_found_${id}` }] });

export const EVENTS_COOKWARE = [
  ev("A21", "翻在沟里的茶马驮队", "打箭炉|官道", "一支从炉城出来的茶马驮队在垭口下翻了两驮，茶包散了一坡，压在最底下的是锅头吃饭的家伙，一只熏得发黑的铜吊壶，锅头一边骂骡子一边招呼过路人搭把手。",
    { cast: "散人:马锅头:男", check: "体魄", dc: 6, win: "named:铜吊壶|aff:+8", lose: "hp:-8|aff:+2", alt: "silver:-25|named:铜吊壶", once: true, when: notFound("tonghu") }),
  ev("A22", "胡商丢下的馕坑", "焚风渡|天龙营|河谷", "一队西域胡商遇上沙暴，骆驼跑散了一半，正在河滩上收拾残局，拆装馕坑的泥胎铁箍太沉带不走，领头的胡商想找人帮忙追回骆驼，馕坑就当谢礼。",
    { cast: "散人:西域商人:男", check: "身法", dc: 7, win: "named:焚风渡馕坑|aff:+10", lose: "hp:-6|cond:迷途疲惫:2", alt: "silver:-60|named:焚风渡馕坑", once: true, tier: 2, when: notFound("nangkeng") }),
  ev("A23", "竹器挑子滚下河坎", "雅江|河谷", "一个雅江竹器匠的挑子在河坎上打滑，一摞三层蒸笼骨碌碌滚进浅水里，匠人跳脚，说那是给青衣楼订的货，捞不回来要赔工钱。",
    { cast: "散人:竹器匠:男", check: "身法", dc: 5, win: "named:竹编蒸笼（三层）|aff:+8", lose: "hp:-4|cond:落水着凉:2", alt: "silver:-20|aff:+4", once: true, when: notFound("zhenglong") }),
  ev("J25", "游哨的腌菜坛", "大草甸|玉泉寨|黑风寨", "狼曲河谷的黑风寨游哨在隘口生火，石头上蹲着一只封得严实的腌菜坛，哨头说坛子是寨里伙房的老家什，谁能在扳手腕上赢他，坛子连里头的酸菜一起拿走。",
    { cast: "黑风寨:巡山人:男", check: "体魄", dc: 7, win: "named:黑风寨腌菜坛|rep:黑风寨+2", lose: "hp:-6|rep:黑风寨-1", alt: "silver:-15|clue", once: true, when: { all: [{ type: "factionRepGte", faction: "黑风寨", value: -10 }, notFound("caitan")] } }),
];
