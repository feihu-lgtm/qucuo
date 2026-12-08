// SMITHY-3（最小闭环）：十八铁匠铺的试刀兵刃与坐镇铁匠。铁匠好感 ≥ 50 时寄来对应试刀兵刃，
// 每铺终身只寄一次（世界.信件记忆 smithy_trial:<铺名>）。兵刃条目在 content/item/smithy-1.js（tags 含「试刀」）。
// SMITHY 进阶按设计稿第四章改换的 6 把试刀兵刃：旧名 → 接替者。存档里已在途（世界.来信待发）的旧信送达时
// 按此表换成新兵刃（该铺的终身一次已记账，不再补寄），不让一封信空着落地。
export const RETIRED_TRIAL_ITEMS = Object.freeze({
  青莲试水软剑: "青莲试剑青锋", 断浪分水刺: "江岸重铁短斧", 焚风锯齿弯刀: "热风弯月短刀",
  丹霞鎏金藏刀: "丹霞红铜藏刀", 天铁未名短矛: "天铁试锋短刃", 土司校阅马刀: "土司官造制式刀",
});

export const SMITHY_TRIALS = Object.freeze([
  { key: "孟记铁铺", district: "天都镇", smith: "孟小棠", item: "孟记试锋朴刀" },
  { key: "村东新炉铁铺", district: "鱼定村", smith: "赵青禾", item: "山溪柴铁短刀" },
  { key: "武侯造箭坊", district: "打箭炉", smith: "炉城铁匠郭三", item: "武侯破风重刀" },
  { key: "青莲铸剑坊", district: "锦官城", smith: "沈清锋", item: "青莲试剑青锋" },
  { key: "江岸船铁铺", district: "雅江", smith: "江小五", item: "江岸重铁短斧" },
  { key: "热风黑炉坊", district: "焚风渡", smith: "沙蝎·艾力克", item: "热风弯月短刀" },
  { key: "红铜藏刀坊", district: "丹霞城", smith: "格桑拉姆", item: "丹霞红铜藏刀" },
  { key: "天铁矿炉坊", district: "琼隆古墟", smith: "天铁匠首·贡布", item: "天铁试锋短刃" },
  { key: "甲仗库外坊", district: "鱼定土司", smith: "石云衣", item: "土司官造制式刀" },
  { key: "马帮大车铁棚", district: "大草甸", smith: "铁掌·塔杰", item: "茶马冷锻短刀" },
  { key: "伏魔铜铁作", district: "喇嘛庙", smith: "铜匠·强巴", item: "伏魔生铁短杵" },
  { key: "西域铁砧炉", district: "天龙营", smith: "阿依娜", item: "天龙百炼战刀" },
  { key: "赤炉铸铜坊", district: "广汉", smith: "樊枯", item: "赤炉试铸青铜剑" },
  { key: "千机淬铁坊", district: "蜀南唐堡", smith: "唐九巧", item: "千机试射袖弩" },
  { key: "银鳞锻银坊", district: "雾隐寨", smith: "蓝银儿", item: "银鳞试手短鞭" },
  { key: "寒泉淬剑庐", district: "雪山派", smith: "陆雪凝", item: "寒泉试刃长剑" },
  { key: "打铁坡铁作坊", district: "黑风寨", smith: "黑风阿玛", item: "黑风试手鬼头刀" },
  { key: "寨门铁作棚", district: "玉泉寨", smith: "阿木兰", item: "玉泉猎狼短叉" },
]);
