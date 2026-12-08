// SMITHY 进阶：十八铁匠铺本地特色改造服务（设计稿第三章「专属锻造 / 改造服务」列）与镇店锻造档。
// 改造：对背包里一件装备施一次本地手艺——每件装备每家铺子只能改一次（物品实例 smithyMods 记铺名），
// 价格、独门锻材与好感门槛见各条；效果只动物品实例的攻/防/六维/铭名/印记，确定性、可撤销。
// 镇店锻造：每铺橙品与红品兵器各终身限锻一把（世界.铁匠账.forged），橙要好感 60 + 两种独门锻材各一份，
// 红要好感 80 + 两种独门锻材各两份；橙红兵器不进铜钱直购池。
export const SMITHY_SERVICES = Object.freeze({
  孟记铁铺: { name: "平价开刃", desc: "孟小棠给兵刃重新开刃，刀口更利。", targets: ["weapon"], atkPct: 0.08, money: 20, materials: [] },
  村东新炉铁铺: { name: "改短趁手", desc: "把兵刃改短配重，出手更快。", targets: ["weapon"], atkPct: 0.05, sixDim: { 身法: 1 }, money: 15, materials: [] },
  武侯造箭坊: { name: "水车重锤加韧", desc: "水车重锤反复锻打护甲，更经得住重击。", targets: ["armor"], defPct: 0.1, sixDim: { 体魄: 1 }, money: 60, materials: ["武侯精铁锭"] },
  青莲铸剑坊: { name: "文士刻铭", desc: "在兵刃上刻下你取的名号，铭文添一分风雅。", targets: ["weapon"], engrave: true, sixDim: { 魅力: 1 }, money: 50, materials: [] },
  江岸船铁铺: { name: "防潮防滑改造", desc: "桐油漆过一遍，雨天水路都不打滑。", targets: ["armor", "accessory"], defPct: 0.06, sixDim: { 身法: 1 }, money: 40, materials: ["防锈桐油漆"] },
  热风黑炉坊: { name: "抹去印记", desc: "黑市消印酸蚀去兵刃上的门派与原主印记。", targets: ["weapon", "armor", "accessory"], markless: true, money: 80, materials: ["黑市消印酸"] },
  红铜藏刀坊: { name: "镶嵌松石护符", desc: "在护甲饰物上嵌一颗松石护符，定心安神。", targets: ["armor", "accessory"], sixDim: { 根骨: 2 }, money: 70, materials: ["丹霞红铜"] },
  天铁矿炉坊: { name: "天铁融锻", desc: "掺入天铁陨屑重锻高阶兵刃，锋芒大涨。", targets: ["weapon"], minQuality: "紫", atkPct: 0.15, money: 200, materials: ["天铁陨屑", "古象雄矿渣"], minFavor: 60 },
  甲仗库外坊: { name: "制式兵甲精修", desc: "按土司府官造规矩精修兵甲。", targets: ["weapon", "armor"], atkPct: 0.08, defPct: 0.08, money: 50, materials: ["官造熟铁片"] },
  马帮大车铁棚: { name: "马具快修钉掌", desc: "给马具护具钉掌快修，赶路更轻快。", targets: ["armor", "accessory"], sixDim: { 身法: 2 }, money: 30, materials: ["马掌铁钉"] },
  伏魔铜铁作: { name: "法器开光铭文", desc: "刻伏魔铭文开光，心神更稳。", targets: ["weapon", "armor", "accessory"], sixDim: { 悟性: 1, 根骨: 1 }, money: 60, materials: ["伏魔刻纹片"] },
  西域铁砧炉: { name: "军阵重甲加厚", desc: "按军阵规格加厚甲片。", targets: ["armor"], defPct: 0.15, money: 120, materials: ["百炼寒铁块"], minFavor: 50 },
  赤炉铸铜坊: { name: "古蜀铭文浇铸", desc: "浇铸一道古蜀铭文，添几分气运与灵性。", targets: ["weapon"], sixDim: { 气运: 1, 悟性: 1 }, money: 120, materials: ["古蜀赤铜锭"] },
  千机淬铁坊: { name: "暗器校准·机括检修", desc: "校准机括与准星，出手更快更准。", targets: ["weapon"], atkPct: 0.1, sixDim: { 身法: 1 }, money: 100, materials: ["精钢发条"] },
  银鳞锻银坊: { name: "银器试毒镀层", desc: "镀一层五灵银，遇毒先变色。", targets: ["armor", "accessory"], sixDim: { 根骨: 2 }, money: 90, materials: ["五灵银砂"] },
  寒泉淬剑庐: { name: "寒泉二次淬剑", desc: "寒泉冰槽里二次淬火，剑锋更寒更利。", targets: ["weapon"], atkPct: 0.12, money: 120, materials: ["寒泉淬冰晶"] },
  打铁坡铁作坊: { name: "断刃重接·加重", desc: "断刃重接再加重，劈砍更沉。", targets: ["weapon"], atkPct: 0.1, sixDim: { 体魄: 1 }, money: 40, materials: ["黑风粗钢"] },
  寨门铁作棚: { name: "防兽护具改造", desc: "护具加装防兽铁片，进山更安心。", targets: ["armor"], defPct: 0.05, money: 10, materials: ["玉泉山矿铁"] },
});

export const SMITHY_FORGE_TIERS = Object.freeze({
  橙: { minFavor: 60, money: 300, matCount: 1 },
  红: { minFavor: 80, money: 800, matCount: 2 },
});
