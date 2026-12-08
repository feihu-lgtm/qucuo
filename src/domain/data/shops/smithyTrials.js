// SMITHY-3（最小闭环）：十八铁匠铺的试刀兵刃与坐镇铁匠。铁匠好感 ≥ 50 时寄来对应试刀兵刃，
// 每铺终身只寄一次（世界.信件记忆 smithy_trial:<铺名>）。兵刃条目在 content/item/smithy-1.js（tags 含「试刀」）。
export const SMITHY_TRIALS = Object.freeze([
  { key: "孟记铁铺", district: "天都镇", smith: "孟老汉", item: "孟记试锋朴刀" },
  { key: "村东老铁铺", district: "鱼定村", smith: "赵老栓", item: "山溪柴铁短刀" },
  { key: "武侯造箭坊", district: "打箭炉", smith: "炉城铁匠郭三", item: "武侯破风重刀" },
  { key: "青莲铸剑坊", district: "锦官城", smith: "沈清锋", item: "青莲试水软剑" },
  { key: "江岸船铁铺", district: "雅江", smith: "水老鬼·周锚", item: "断浪分水刺" },
  { key: "热风黑炉坊", district: "焚风渡", smith: "沙蝎·阿卜杜", item: "焚风锯齿弯刀" },
  { key: "红铜藏刀坊", district: "丹霞城", smith: "扎西多吉", item: "丹霞鎏金藏刀" },
  { key: "天铁矿炉坊", district: "琼隆古墟", smith: "天铁匠首·贡布", item: "天铁未名短矛" },
  { key: "甲仗库外坊", district: "鱼定土司", smith: "巴登匠官", item: "土司校阅马刀" },
  { key: "马帮大车铁棚", district: "大草甸", smith: "铁掌洛桑", item: "茶马冷锻短刀" },
  { key: "伏魔铜铁作", district: "喇嘛庙", smith: "老铜匠次仁", item: "伏魔生铁短杵" },
  { key: "西域铁砧炉", district: "天龙营", smith: "铁砧·哈桑", item: "天龙百炼战刀" },
  { key: "赤炉铸铜坊", district: "广汉", smith: "樊枯", item: "赤炉试铸青铜剑" },
  { key: "千机淬铁坊", district: "蜀南唐堡", smith: "唐九机", item: "千机试射袖弩" },
  { key: "银鳞锻银坊", district: "雾隐寨", smith: "阿银婆", item: "银鳞试手短鞭" },
  { key: "寒泉淬剑庐", district: "雪山派", smith: "白眉剑匠·陆沉", item: "寒泉试刃长剑" },
  { key: "打铁坡铁作坊", district: "黑风寨", smith: "黑风老匠·嘎玛", item: "黑风试手鬼头刀" },
  { key: "寨门铁作棚", district: "玉泉寨", smith: "阿木铁匠", item: "玉泉猎狼短叉" },
]);
