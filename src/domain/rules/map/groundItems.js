// 曲措乡·各据点地上陈设物（无主之物）
// ============================================================================
// 每个据点地上摆 3~5 件"无主的环境物"——遗落的、遗弃的、自然留存的物件，
// 贴合此地风貌，供玩家拾取/端详/互动，让场景不再空荡荡。这些物件大多是
// catalog 之外的纯场景物（自起名字 + 场景化描述），少数命中 catalog 的会
// 在拾取时由 makeItemSmart 吃掉具名数值；不命中的走公式匿名数值，白/绿档
// 为主（地上陈设不该满地神兵），偶有一两件绿档作为可拾的小实惠。
//
// 【注入机制】不写死进 room 初始数据，而是由共享的 inner-ground-items world rule 照搬
// 任务采集物的"背包尚无 + 地上尚无才补货"模式动态注入：玩家进入/回访据点
// 时，凡本表登记、且背包没有、地上也没有的，就 makeGameItem 后补进
// room.items。捡进背包后此 rule 自然不再补，不会重复刷；读档后非当前据点
// 的缓存丢失，重进时按"背包过滤"重铺——捡过且仍在背包的不重现，与现有
// 采集物同待遇。地上物是据点级共享（room.items 不区分内层房间，项目一贯如此）。
//
// 【描述写法】一句场景化白话，写"它怎么躺/挂/搁在这"，带手感与推测，
// 不写"这是一把 X"的说明文，呼应 presets/qucuo.js 里铜铃那条的质感。

import { COOKWARE, cookwareFoundFlag } from "../economy/cooking.js";

const GROUND_ITEMS_DISTRICT_LEGACY = {
  "鱼定村·村口": [
    { name: "半袋洒落的青稞", category: "misc", quality: "白", desc: "界石根脚旁歪着半只麻袋，口子磨破了，青稞洒了一地没人收，大约是挑担的人没察觉。" },
    { name: "褪色的经幡一角", category: "misc", quality: "白", desc: "溪边石上压着一角经幡，蓝白红绿黄五色已晒得发白，风一吹还簌簌响，不知挂了几个年头。" },
  ],
  "鱼定土司·府门": [
    { name: "小鎏金香炉", category: "misc", quality: "绿", desc: "廊柱阴影里搁着一座小鎏金香炉，炉身磕掉一块金箔露出铜胎，灰冷着，想是清扫时从供案上撤下来的。" },
    { name: "半卷税赋黄册", category: "misc", quality: "白", desc: "门房条凳上摊着半卷税赋黄册，纸边卷了毛，朱批的催字洇开了，像是谁匆匆搁下就再没来取。" },
    { name: "檐角铜风铃", category: "misc", quality: "白", desc: "阶前落着一枚檐角坠下的铜风铃，舌歪了，摇起来闷闷的，鎏金的穗子还缠着半截红绳。" },
    { name: "磨亮的铜钥匙", category: "misc", quality: "白", desc: "门槛石缝里卡着一把磨得发亮的铜钥匙，齿磨秃了大半，不知开的是哪扇早已换锁的门。" },
  ],
  "鱼定土司·护卫厅": [
    { id: "tangmen_evidence_poison_arrow", name: "土司府制式毒箭残簇", category: "misc", quality: "白", desc: "卸下的旧靶背面嵌着一枚折断的三棱箭簇。尾部是巡捕营的制式刻痕，槽里还留着一点乌青。" },
  ],
  "喇嘛庙·山门": [
    { name: "转经廊铜把手", category: "misc", quality: "绿", desc: "转经廊尽头一只铜把手被无数手掌磨得锃亮，底座松了斜倚在墙边，想是换下来待修的旧件。" },
    { name: "一把干柏枝", category: "misc", quality: "白", desc: "供桌脚旁散着一把干柏枝，叶已脆得一碰就碎，是煨桑剩下没烧尽的，还留着一点苦香。" },
    { name: "裂了缝的木鱼", category: "misc", quality: "白", desc: "蒲团边滚着一只裂了缝的木鱼，漆剥得斑斑驳驳，敲上去声音发闷，不知被哪位小僧遗在这。" },
    { name: "刻字玛尼石", category: "misc", quality: "白", desc: "经幡柱脚压着一块刻了六字真言的玛尼石，字口被风雨磨浅了，石面却被人摸得温润。" },
  ],
  "白塔·塔基石柱前院": [
    { name: "锈蚀旧箭镞", category: "weapon", quality: "绿", desc: "塔基石缝里卡着一枚锈蚀的旧箭镞，三棱的锋还透着冷意，不知是哪年守塔人留下的。" },
    { name: "剥落的灰泥块", category: "misc", quality: "白", desc: "檐下剥落一大块灰泥，里头夹着碎草筋，摔在阶上碎成几瓣，露出塔身里头早朽的木骨。" },
    { name: "锈死的铜铃", category: "misc", quality: "白", desc: "塔角悬的铜铃锈死了，风再大也不响，铃身一道裂口，像张着嘴却发不出声。" },
    { name: "一截断香", category: "misc", quality: "白", desc: "塔影里插着半截断香，香灰凝在石缝里没散，想是有人匆匆拜过，没等烧完就走了。" },
  ],
  "后山平台·平台入口": [
    { name: "跑马会彩绸一角", category: "misc", quality: "白", desc: "看台石缝里塞着一角跑马会遗落的彩绸，红得褪成了粉，被风吹得猎猎的，不知是哪位姑娘鬓上掉的。" },
    { name: "旗杆旧哈达", category: "misc", quality: "白", desc: "旗杆底座缠着一条旧哈达，白得发了黄，结扣死死的，是去年跑马会系上去再没人解的。" },
    { name: "半埋陶酒坛", category: "misc", quality: "白", desc: "草丛里半埋着一只陶酒坛，坛口封泥裂了，凑近闻还有一股子跑马会那天的酒气。" },
    { name: "松脱的拴马铁环", category: "misc", quality: "白", desc: "瞭望台木栏上松脱一只铁环，锈得发红，晃起来哐当响，原是拴马用的，马早不知去了哪。" },
  ],
  "雪山派·山门": [
    { name: "插钝的竹剑", category: "weapon", quality: "白", desc: "桩靶旁斜插着一柄练功用的竹剑，剑身劈裂了毛刺，是弟子对练时使断了随手插在这的。" },
    { name: "素白练功带", category: "misc", quality: "白", desc: "石阶上晾着一条素白练功带，浆洗得发硬，边角磨起了毛，想是哪个弟子忘了收。" },
    { name: "一捧干松针", category: "misc", quality: "白", desc: "剑架下积着一捧松针，干透了，踩上去沙沙响，是山风从后山一路吹进来落的。" },
    { name: "熄了的油灯", category: "misc", quality: "白", desc: "廊下搁着一盏熄了的油灯，灯芯结着黑疙瘩，油早冻住了，不知守夜的弟子几时回的房。" },
  ],
  "山洞·洞口": [
    { name: "烧剩的火把头", category: "misc", quality: "白", desc: "潮湿的石台上搁着一只烧剩的火把头，松脂凝成黑疙瘩，是上一拨探路的人留下的。" },
    { name: "渗水的钟乳碎", category: "misc", quality: "白", desc: "洞壁渗水凝的钟乳碎了一截掉在地上，断面还湿着，滴答往下淌水，凉得沁手。" },
    { name: "岩缝锈铁片", category: "misc", quality: "白", desc: "岩缝里卡着一片锈透的铁片，看形制像是旧兵器的残件，不知在这暗处埋了多少年。" },
    { name: "几截啃净的碎骨", category: "misc", quality: "白", desc: "地上一摊干涸的水渍旁散着几截碎骨，啃得干干净净，想是洞里头什么兽类吃剩的。" },
  ],
  "顶峰·峰道入口": [
    { name: "冻硬的旧经幡", category: "misc", quality: "白", desc: "雪窝里冻硬着一角旧经幡，五色结了冰碴，风一吹哗啦作响，像谁把一面旗冻在了时间里。" },
    { name: "风口黑曜石", category: "misc", quality: "绿", desc: "风口石上压着一块黑曜石，棱角被风沙磨得溜圆，对着天光透一线幽绿，不知是谁放在这镇风的。" },
    { name: "半截断登山杖", category: "misc", quality: "白", desc: "冰缝里卡着半截断登山杖，杖头包铜磨得发亮，是早年登顶的人留下的，再没人来取。" },
  ],
  "天都镇·镇口": [
    { name: "磨秃的铜钱", category: "misc", quality: "白", desc: "摊脚泥里嵌着一枚磨秃的铜钱，字已看不清，想是赶集的人挤掉的，没人弯腰捡。" },
    { name: "压筐旧麻绳", category: "misc", quality: "白", desc: "货担旁压筐的旧麻绳松在地上，磨得起了一层层毛，是挑夫歇脚时随手撂下的。" },
    { name: "搁凉的粗瓷碗", category: "misc", quality: "白", desc: "茶棚条凳上搁凉着一只粗瓷碗，茶垢结了一圈，碗底还沉着半口没喝完的碎茶。" },
    { name: "磨油亮的扁担", category: "misc", quality: "白", desc: "墙根靠着一根磨得油亮的扁担，两头铁皮包角磨薄了，主人不知去了哪，它就这么靠着。" },
    { name: "褪色招贴半张", category: "misc", quality: "白", desc: "地上半张褪色的招贴，赌石二字还认得出，下半截被踩进了泥里，是料场前夜撕剩的。" },
  ],
  "大草甸·草甸边缘": [
    { name: "风干牛粪饼", category: "misc", quality: "白", desc: "草丛里卧着一块风干的牛粪饼，晒得梆硬，是牧民捡来当柴的，落在这忘了收。" },
    { name: "洞旁碎骨", category: "misc", quality: "白", desc: "土拨鼠洞旁刨出几截碎骨，白森森的，不知是狼吃剩的还是鹰叼落的。" },
    { name: "荆棘上一绺狼毛", category: "misc", quality: "白", desc: "荆棘上挂着一绺灰白的狼毛，硬得扎手，想是哪头狼钻过去时蹭下的，风一吹还在动。" },
    { name: "歪斜旧路标", category: "misc", quality: "白", desc: "路边歪斜着一块旧路标木牌，漆字被雨淋花了，箭头指着草甸深处，不知还作不作数。" },
  ],
  "玉泉寨·狼曲河谷": [
    { name: "一截断缰绳", category: "misc", quality: "白", desc: "拴马桩磨亮的绳痕旁落着一截断缰绳，皮子被汗浸得发黑，是哪家牦牛挣断跑了的。" },
    { name: "晒架下干牛粪", category: "misc", quality: "白", desc: "晒架下滚着一块干牛粪，牧民晒来当燃料的，掉在地上没人捡，寨里不缺这个。" },
    { name: "牧童的骨哨", category: "misc", quality: "白", desc: "草坡上遗忘着一只骨哨，吹起来尖细一声，是哄牦牛用的，孩子追牛追远了。" },
    { name: "帐前破陶碗", category: "misc", quality: "白", desc: "帐前扣着一只破陶碗，缺口豁了大半，是喂狗用的，狗也嫌它漏，早不在这吃了。" },
  ],
  "黑风寨·寨门": [
    { name: "卷刃旧柴刀", category: "weapon", quality: "白", desc: "岩壁寨规下搁着一把卷了刃的旧柴刀，木柄缠的布条磨烂了，是劈柴的人歇手时随手放的。" },
    { name: "晒架落干贝母", category: "misc", quality: "白", desc: "晒药架下落着几颗干贝母，苦味还在，是老阿雅婶晒来入药的，风刮下来没人留意。" },
    { name: "寨门破斗笠", category: "misc", quality: "白", desc: "寨门石阶旁扔着一只破斗笠，竹篾散了几根，是守寨的人日晒雨淋戴旧了的。" },
    { name: "落下的麻线团", category: "misc", quality: "白", desc: "纳鞋底的妇人落下一团麻线，滚到墙根沾了灰，线头还穿着针，想是听见什么撂下就走了。" },
  ],
  "贡措海·湖畔": [
    { name: "墓前旧念珠", category: "accessory", quality: "绿", desc: "湖畔前辈墓前搁着一串旧念珠，木珠磨得发亮，绳结松了散开几颗，是祭拜的人留下陪亡者的。" },
    { name: "碑脚旧哈达", category: "misc", quality: "白", desc: "墓碑脚压着一条旧哈达，白得泛了青，是后辈来扫墓时系的，风一吹贴着碑面。" },
    { name: "水边白卵石", category: "misc", quality: "白", desc: "水边磨圆的一颗白卵石，对着湖光透一点粉，是湖水揉了不知多少年才揉成这模样。" },
  ],
  "锦官城·城门": [
    { name: "里程碑碎石", category: "misc", quality: "白", desc: "官道边磨秃的里程碑碎了一角，锦官二字还剩半边，是车马年年蹭掉的。" },
    { name: "驿站旧马掌", category: "misc", quality: "白", desc: "驿站墙角搁着一只旧马掌，铁锈得发红，钉子还嵌着，是换掌的伙计随手丢的。" },
    { name: "文牒残页", category: "misc", quality: "白", desc: "城门口散着半页通关文牒的残页，朱印洇花了，被踩得皱巴巴，想是谁过关时挤掉的。" },
  ],
  "雅江·东城门": [
    { name: "湿透的布幌子", category: "misc", quality: "白", desc: "江门街一家铺子的布幌子被雨淋透了，垂在竹竿上滴水，字迹洇开半边，还认得出一个「鱼」字。" },
    { name: "竹编斗笠", category: "misc", quality: "白", desc: "驿站墙根靠着一只竹编斗笠，编得极细密，是雅江本地手艺。主人不知去了哪，斗笠上长了层薄青苔。" },
    { name: "断了的竹索", category: "misc", quality: "白", desc: "安澜索桥换下来的旧竹索，截了一截扔在桥头。纤维还韧，拿在手里扎手，是编桥师傅不要的废料。" },
  ],
};

// ── 内层房间专属地上物（key = "据点名·内层房间名"） ──
// 注入时优先匹配内层 key，匹配不到再回退到据点级。
// 这些物件只出现在对应内层房间，不会铺满整个据点。
// ⚠ 这两条键此前指向不存在的房间，东西刷不出来（不报错，只是不出现）：
//   「雪山派·雪山崖底」→ 雪山崖底其实在**顶峰**，不在雪山派。红档霜天月
//       （呼延大侠佩剑）因此一直拿不到。
//   「贡措海·令狐冲墓」→ 该房间早已并入**前辈墓地**。里头只有白档念想物
//       「锈透的长剑」，不是神兵——地藏一直好好挂在「贡措海·贡措海密室」。
// 是把地上物改成房间级、顺手加「键的两截必须真实存在」守卫时抓出来的。
export const GROUND_ITEMS_INNER_BASE = {
  ...GROUND_ITEMS_DISTRICT_LEGACY,
  "顶峰·雪山崖底": [
    { name: "霜天月", category: "weapon", quality: "红", desc: "崖底冰壁上插着一柄长剑，剑身覆着一层薄霜，三十年不化。剑格刻着一个「雪」字，笔锋凌厉。拔出来时冰壁碎裂，寒气扑面——是呼延大侠的佩剑，随他坠崖，冻到今日。" },
    { name: "白猿落的松果", category: "misc", quality: "白", desc: "崖石上滚着几颗松果，是那头白猿嗑了随手丢的，壳还湿着。" },
    { name: "蜜蜡残珠", category: "misc", quality: "蓝", desc: "暗河潭边的碎石缝里卡着一颗老蜜蜡念珠，蜡色沉得像封了蜜的琥珀——谁也不知它在这儿躺了多少年。" },
  ],
  "贡措海·贡措海密室": [
    { name: "地藏", category: "weapon", quality: "红", desc: "密室石台旁，一具枯骨面壁而坐，双手按着一柄厚背窄刃的长刀。刀身沉黑，刃口却亮得刺眼，三十年不见天日仍无一丝锈迹。刀柄缠的皮绳已朽，但刀本身——像刚出炉。是桑杰大侠的刀。" },
    { name: "伪造地契残页", category: "misc", quality: "白", desc: "石台角压着半页泛黄的地契，朱印模糊，是桑杰大侠当年藏匿的伪契残件。" },
  ],
  "贡措海·前辈墓地": [
    { name: "锈透的长剑", category: "weapon", quality: "白", desc: "坟前插着的那柄剑，锈得只剩个形，拔出来剑身就碎了。是个念想，不是兵器。" },
  ],
  "雅江·宝瓶口": [
    { name: "水则石标碎块", category: "misc", quality: "白", desc: "崖脚滚着一块水则石标的碎块，断面上还刻着半个「深」字。是去年涨水冲下来的，没人敢搬回去——那是李冰的东西。" },
  ],
  "雅江·后山竹林": [
    { name: "熊猫啃剩的竹竿", category: "misc", quality: "白", desc: "竹林深处横着一根被啃得精光的竹竿，牙印整齐，一头粗一头细。新鲜的——它刚走。" },
    { name: "一坨熊猫粪", category: "misc", quality: "白", desc: "竹丛根脚一坨新鲜的熊猫粪，全是没消化完的竹纤维，不臭，有股清竹味。护谷弟子说这是好东西——「晒干了能造纸。」" },
    { name: "熊猫笋", category: "misc", quality: "白", desc: "冷箭竹丛根脚冒出的笋尖，被熊猫啃了一半，剩下的嫩得能掐出水。护谷弟子说别捡——「那是它挑剩下的，你捡了它下次不来了。」但确实好吃。" },
  ],
  "天龙营·隘口哨卡": [
    { name: "断柄马鞭", category: "misc", quality: "白", desc: "栅门角落斜插着一根断柄马鞭，鞭梢磨秃了，柄上缠的皮条裂成一缕一缕——主人换鞭子时随手插下的。" },
    { name: "西风刮来的鸽羽", category: "misc", quality: "白", desc: "望楼木栏缝里卡着几根灰鸽羽，是鸽子笼的信禽路经隘口时被西风扯落的。" },
  ],
  "天龙营·玄甲校场": [
    { name: "崩口的旧刀", category: "weapon", quality: "白", desc: "木人桩脚边躺着一把崩了口的旧刀，刀背上的豁口一层压一层——校场的规矩，劈废了就留在这儿当个记号。" },
    { name: "半枚蹄铁", category: "misc", quality: "白", desc: "夯土里嵌着半枚磨薄的马蹄铁，露出一角。哪个马夫钉掌时落下的，踩了这么久也没人拾。" },
  ],
  "天龙营·风沙客帐": [
    { name: "烧剩的胡杨炭", category: "misc", quality: "白", desc: "火塘边滚着两块烧剩的胡杨炭，还带点火星味。掌柜的说这炭一炉能烧整夜，烧透了才是真待客。" },
  ],
  "打箭炉·炉城东关": [
    { name: "雅州边茶碎角", category: "misc", quality: "白", desc: "石关门槛下掉着一块茶砖磕碎的边角，茶梗紧实，沾着骡马帮的干泥。" },
  ],
  "丹霞城·丹霞外城街": [
    { name: "红盐粗晶粒", category: "misc", quality: "白", desc: "纳租车辙旁散落着几粒发红的井盐晶块，是庄户交租时从麻袋缝里漏出来的。" },
  ],
  "焚风渡·焚风牛皮渡": [
    { name: "渡口风干羊皮绳", category: "misc", quality: "白", desc: "渡口拴筏木桩上绕着一截换下来的旧羊皮绳，被河风吹得硬邦邦。" },
  ],
  "琼隆古墟·对转铁索桥": [
    { name: "半枚碎黑铜钱", category: "misc", quality: "白", desc: "铁索桥石墩缝隙里卡着半枚逆旋纹旧铜钱，像是两个教派武士顶牛时撞掉的。" },
  ],
};

// COOK-1 锅具谱：登记了 ground 的锅按「据点·房间」并进地上物，每口全图只掉一次——
// 捡进背包即由 cookwareFoundRule 立 cookware_found_<id> 旗，此后注入规则见旗不再补。
const COOKWARE_GROUND = {};
for (const potSpec of COOKWARE.filter((c) => c.ground)) {
  (COOKWARE_GROUND[potSpec.ground] ||= []).push({
    name: potSpec.name, category: "misc", quality: potSpec.quality,
    desc: potSpec.groundDesc || potSpec.desc, onceFlag: cookwareFoundFlag(potSpec.id),
    ...(potSpec.groundGate ? { gateFlagPrefix: "cookware_found_", gateCount: potSpec.groundGate } : {}),
  });
}
export const GROUND_ITEMS_INNER = Object.fromEntries(
  [...new Set([...Object.keys(GROUND_ITEMS_INNER_BASE), ...Object.keys(COOKWARE_GROUND)])]
    .map((key) => [key, [...(GROUND_ITEMS_INNER_BASE[key] || []), ...(COOKWARE_GROUND[key] || [])]]),
);

// 兼容旧调用点：GROUND_ITEMS 已不再是据点级表。保留这个名字只为不炸 import，
// 值恒为空——所有地上物都从 GROUND_ITEMS_INNER 按「据点·房间」取。
export const GROUND_ITEMS = {};
