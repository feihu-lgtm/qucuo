// 只存事实（货、起止、交给谁、报酬）；镖单上的事由由说书人现写（commission.board），写不出只显示事实行。
export const ESCORT_QUESTS = [
  { id: "eq_zhangshang_yuquan", title: "布料押送", fromLocations: ["天都镇", "鱼定村"], targetNpc: "张商人", targetLocation: "玉泉寨·玉泉小栈", reward: 80, cargo: "一批布料" },
  { id: "eq_lizhang_tiandu", title: "茶叶转运", fromLocations: ["锦官城", "鱼定村"], targetNpc: "李掌柜", targetLocation: "天都镇·天都香行", reward: 60, cargo: "一箱上等茶叶" },
  { id: "eq_zhusi_yiding", title: "商队随行", fromLocations: ["锦官城", "天都镇"], targetNpc: "大胡子朱四", targetLocation: "鱼定村·护镖站", reward: 100, cargo: "大胡子朱四商队的货" },
  { id: "eq_zhuoma_goncuo", title: "牧品运送", fromLocations: ["玉泉寨", "鱼定村"], targetNpc: "卓玛", targetLocation: "贡措海·湖畔", reward: 50, cargo: "一批牛毛制品" },
  { id: "eq_awang_tiandu", title: "骡马跑腿", fromLocations: ["鱼定村", "玉泉寨"], targetNpc: "赶马人阿旺", targetLocation: "天都镇·天都镖局", reward: 45, cargo: "赶马人阿旺的骡马与货" },
  // 喇嘛庙·七、加分行为 3「保护行脚僧/商队」(+6~10 取 8)：每日一镖，送到山门交洛桑。
  { id: "eq_lama_xingjiao", title: "护送行脚僧", fromLocations: ["鱼定村", "天都镇"], targetNpc: "洛桑", targetLocation: "喇嘛庙·山门", reward: 30, daily: "lama_escort_day_", factionRep: { 喇嘛庙: 8 }, cargo: "云游行脚僧洛桑本人" },
];
