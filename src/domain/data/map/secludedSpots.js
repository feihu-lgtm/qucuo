// 14 个据点的私密浪漫胜景（设计稿《元朵朵重塑、当铺鉴定与浪漫CG演出总设》第四节，K6）。
// 房间名与第四节表格一字不差，W5（元朵朵支线）与 K7（CG）按 { district, room } 引用。
// 这里只写数据；挂到哪间既有房间、坐标落在哪，由 domain/rules/map/innerMap.js 在建图时按真实房间现算
// （勘误清单第三小节：表里「衔接建议」的房间名多数并不存在，所以不写死衔接点）。
// attach 是首选的衔接房（真实存在才用），找不到空位就按顺序另找一间公开房。
// desc 是房间描写，与各据点既有房间同一口径；ambientSeed 是给说书人的景致提示。
export const SECLUDED_SPOTS = Object.freeze([
  { district: "雪山派", room: "瑶池暖泉", attach: ["后山温泉"], scenicTags: ["温泉", "花林", "雪檐"], desc: "雪峰背风处一泓天然地热暖泉，水汽氤氲，池畔奇花迎雪而开，四下寂静无人。", ambientSeed: "热雾缭绕、花瓣浮水、远处雪风被山壁挡住，只剩泉水轻响" },
  { district: "雪山派", room: "寒梅雪亭", attach: ["后山温泉", "山门"], scenicTags: ["花林", "雪檐"], desc: "半山腰一座六角小亭，亭外几株老梅顶着雪开花，石凳上落着薄薄一层梅瓣。", ambientSeed: "雪落无声、梅香冷冽、亭角铜铃偶尔一响" },
  { district: "雪山派", room: "飞瀑冰帘", attach: ["雪山练功堂"], scenicTags: ["瀑布", "雪檐"], desc: "冻住一半的瀑布挂成冰帘，帘后一块干燥的石台，外头的人看不见里面。", ambientSeed: "冰帘透光、细水在冰下流动、寒气里带着一点水声" },
  { district: "鱼定村", room: "溪畔萤石滩", attach: [], scenicTags: ["湖畔", "观星"], desc: "小溪拐弯处的一片碎石滩，入夜石缝里亮起点点萤光，溪声盖住了说话声。", ambientSeed: "萤光点点、溪水哗哗、草叶上挂着夜露" },
  { district: "鱼定村", room: "后山格桑花坡", attach: [], scenicTags: ["花林"], desc: "村后一面朝阳的缓坡，开满格桑花，坡顶一棵孤树，树下能望见整个村子。", ambientSeed: "花浪翻滚、风里带着青草味、远处炊烟一缕" },
  { district: "鱼定村", room: "老柳月亮湾", attach: [], scenicTags: ["湖畔", "观星"], desc: "一棵歪脖老柳把枝条垂进水湾，月亮升起时整片水面像铺了一层银。", ambientSeed: "柳丝拂水、月影碎成一片、偶尔一条鱼跃起" },
  { district: "天都镇", room: "沉香暖阁雅间", attach: ["百花楼"], scenicTags: ["雅间"], desc: "楼上最里头一间暖阁，熏着沉香，屏风隔出一方小天地，门一掩便没人来扰。", ambientSeed: "沉香袅袅、炭盆温热、楼下的喧闹隔得远远的" },
  { district: "天都镇", room: "三江望月台", attach: ["后山小径"], scenicTags: ["月台"], desc: "镇子最高处一座石台，三条江水在脚下汇合，夜里月亮正好悬在江口。", ambientSeed: "江风猎猎、三道水光汇成一线、月亮又大又近" },
  { district: "天都镇", room: "百花暗香亭", attach: ["百花暖棚", "百花楼"], scenicTags: ["花林"], desc: "花圃深处一座藤萝缠满的小亭，四面花墙，只留一条窄窄的石径进来。", ambientSeed: "花香浓得化不开、蜂蝶绕亭、藤影斑驳" },
  { district: "锦官城", room: "芙蓉私院水榭", attach: [], scenicTags: ["雅间", "湖畔"], desc: "一处不对外的私家小院，水榭探进荷塘，芙蓉开满院墙，院门常年虚掩。", ambientSeed: "荷风送香、水榭下鱼影游动、檐下风铃轻摇" },
  { district: "锦官城", room: "锦江画舫暗舱", attach: [], scenicTags: ["湖畔", "雅间"], desc: "泊在江湾里的一条旧画舫，后舱挂着竹帘，船身随水轻轻晃。", ambientSeed: "江水拍舷、竹帘半卷、对岸灯火倒映在水里" },
  { district: "锦官城", room: "青竹听雨轩", attach: [], scenicTags: ["竹亭"], desc: "竹林深处一间小轩，屋顶铺着竹瓦，下雨时整间屋子都是雨打竹叶的声音。", ambientSeed: "雨打竹叶、湿土清香、屋檐水珠成串" },
  { district: "雅江", room: "峡谷赤壁温泉", attach: [], scenicTags: ["温泉"], desc: "峡谷里一面赤红岩壁下涌出的温泉，热气顺着岩壁往上飘，谷口窄得只容一人。", ambientSeed: "赤壁映着水光、热雾升腾、谷外江声隆隆" },
  { district: "雅江", room: "渡口悬空观星台", attach: [], scenicTags: ["观星"], desc: "渡口崖边伸出去的一块木台，脚下是江，头顶是满天星斗。", ambientSeed: "星河低垂、江水在下面翻白、崖风带着凉意" },
  { district: "大草甸", room: "牧野星空坡", attach: [], scenicTags: ["观星"], desc: "远离牧帐的一面缓坡，草长到膝盖，躺下去只看得见天上的星。", ambientSeed: "星光满天、远处牦牛低鸣、草叶沙沙" },
  { district: "大草甸", room: "野花溪谷", attach: [], scenicTags: ["花林"], desc: "两道山梁夹出的一条小溪谷，溪边开满不知名的野花，牧人很少赶羊到这里。", ambientSeed: "溪水清浅、野花摇曳、蝴蝶成群" },
  { district: "广汉", room: "古榕幽潭", attach: [], scenicTags: ["湖畔"], desc: "一株遮天的老榕把气根垂进潭里，潭水幽绿，四周安静得能听见叶落。", ambientSeed: "榕荫蔽日、潭面如镜、气根轻晃" },
  { district: "广汉", room: "竹林隐茶亭", attach: [], scenicTags: ["竹亭"], desc: "竹林当中一座无人看管的茶亭，石灶上搁着一把旧铜壶，茶客早已不知去向。", ambientSeed: "竹影摇曳、壶里水将开未开、鸟鸣一两声" },
  { district: "打箭炉", room: "折多河暖汤岩洞", attach: [], scenicTags: ["温泉"], desc: "折多河边一处岩洞，洞里有热汤冒出，洞口挂着冰凌，里头却暖得出汗。", ambientSeed: "洞外河水轰鸣、洞里热汤咕嘟、冰凌滴水" },
  { district: "打箭炉", room: "雪山情歌石台", attach: [], scenicTags: ["月台"], desc: "山腰一块平整的大石台，正对雪山，当地人说在这里唱过的情歌雪山会记得。", ambientSeed: "雪山在月光下发白、风里隐约有人唱歌、经幡猎猎" },
  { district: "贡措海", room: "蓝冰映月湾", attach: [], scenicTags: ["湖畔", "观星"], desc: "湖湾结着蓝冰，月光照下来冰面像一面镜子，湾口被乱石挡着。", ambientSeed: "冰面泛蓝、月影清冷、冰层下偶有闷响" },
  { district: "贡措海", room: "湖心孤石滩", attach: [], scenicTags: ["湖畔", "观星"], desc: "湖中一块孤零零的石滩，只有冬天冰封时走得过去，四面都是水和天。", ambientSeed: "四面空阔、风从湖面刮过、星星倒映在冰上" },
  { district: "丹霞城", room: "赤霞观日亭", attach: [], scenicTags: ["月台"], desc: "城外丹霞岩顶的一座小亭，清晨日出时整片岩山都烧成红色。", ambientSeed: "霞光满天、岩壁赤红、晨风带着沙土味" },
  { district: "丹霞城", room: "暗香暖榻雅室", attach: [], scenicTags: ["雅间"], desc: "客栈顶院最深处一间雅室，暖榻铺着厚毡，窗外只看得见一角天。", ambientSeed: "暖榻温热、熏香淡淡、窗外风声细细" },
  { district: "蜀南唐堡", room: "翠竹飞瀑深涧", attach: [], scenicTags: ["竹亭", "瀑布"], desc: "竹海深处一道细瀑落进深涧，涧边一块青石，水雾把竹叶打得发亮。", ambientSeed: "瀑声如雷、竹叶滴水、水雾里有一道小虹" },
  { district: "蜀南唐堡", room: "暗香机巧凉亭", attach: [], scenicTags: ["竹亭"], desc: "唐门弟子早年造的一座机关凉亭，亭顶会随风转，四面竹帘一拉就自成一间。", ambientSeed: "亭顶机括轻响、竹帘随风、花香从帘缝钻进来" },
  { district: "雾隐寨", room: "灵泉花雾谷", attach: ["紫岚藤桥", "银铃吊脚集"], scenicTags: ["温泉", "花林"], desc: "终年雾气不散的小山谷，谷底一眼灵泉，泉边花开得比别处早。", ambientSeed: "花雾缭绕、泉水温润、雾里看不清三步外" },
  { district: "雾隐寨", room: "藤萝月影桥", attach: ["紫岚藤桥"], scenicTags: ["花林"], desc: "两崖之间一座藤萝缠成的软桥，月光从藤叶缝里漏下来，桥下是看不见底的雾。", ambientSeed: "藤桥轻晃、月影斑斑、雾在脚下流动" },
  { district: "玉泉寨", room: "狼曲白桦林", attach: ["狼曲河谷"], scenicTags: ["花林"], desc: "狼曲河岸一片白桦林，树皮雪白，秋天叶子落了一地金黄。", ambientSeed: "桦叶沙沙、河水在林外流、阳光从树缝落下" },
  { district: "玉泉寨", room: "玉泉水帘洞", attach: ["狼曲河谷", "寨口牧场"], scenicTags: ["瀑布"], desc: "玉泉源头一处水帘后的石洞，洞里干爽，水帘把外头的声音都挡住了。", ambientSeed: "水帘如织、洞里清凉、水声轰轰不绝" },
  { district: "鱼定土司", room: "后园听雪阁", attach: ["库房", "前厅"], scenicTags: ["雪檐", "雅间"], desc: "土司府后园深处一座小阁，阁外一片雪地，府里的人很少到这里来。", ambientSeed: "雪落檐角、炉火噼啪、远处府里的人声若有若无" },
  { district: "鱼定土司", room: "暖炉梅花轩", attach: ["前厅", "库房"], scenicTags: ["雅间", "花林"], desc: "后园一角的暖轩，轩里烧着铜炉，窗外一树红梅开得正盛。", ambientSeed: "梅香透窗、铜炉温热、雪光映着窗纸" },
]);

// 解锁：和谁交了心（任一人好感到 60）才找得到这些小径；没解锁时不出现在小地图上，闲人也永远不进
export const SECLUDED_UNLOCK = Object.freeze({ type: "anyFavor", min: 60 });
