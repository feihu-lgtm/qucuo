import { BUILDING_TYPE } from "../buildingType.js";

  // ── 大草甸：血刀磨刀坪挂在已有的血刀营地内层房间 ──
export const dacaodian = [
    {
      id: "kitchen_duanan", name: "古驿炙棚", type: BUILDING_TYPE.KITCHEN, frontRoom: "断鞍古驿",
      desc: "古驿旁的炙烤棚，炭烤架横在火槽上，串好的肉在炭火上滋滋冒油，油滴落进炭里腾起一阵糊辣的香。",
    },
    {
      id: "kitchen_xiongshankou", name: "熊山口·陶罐灶", type: BUILDING_TYPE.KITCHEN, frontRoom: "熊山口",
      desc: "熊山口的石垒灶棚，老陶炖罐在炭火上咕嘟作响，罐里老汤养了不知多少年，肉香混着草场的奶腥气。",
    },
    {
      id: "wuguan_xuedao", name: "血刀磨刀坪", type: BUILDING_TYPE.WUGUAN, skillSet: "血刀",
      desc: "营地正中一片踩得发亮的磨刀坪，刀口磨出火星，血腥味混着铁屑味。血刀部的路数不问出身，想学先把手伸出来让刀认一认。",
    },
    {
      id: "dacaodian_duanan_post", name: "断鞍古驿", type: BUILDING_TYPE.DUNGEON, dungeonId: "dacaodian_duanan_post",
      desc: "大草甸东隅荒废多年的军马古驿，残墙底下暗道纵横，天龙、血刀、黑风与各路散客正聚在里面抢宝火并。",
    },
    {
      id: "smithy_dacaodian", name: "马帮大车铁棚", type: BUILDING_TYPE.SMITHY, shopKey: "马帮大车铁棚", craft: "forge",
      desc: "古驿旁马帮扎下的毡帐铁棚，货摊上摆着马掌、弩机和铁火折。",
    },
];
