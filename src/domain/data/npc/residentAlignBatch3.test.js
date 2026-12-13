// 全角色字段对齐第三批：12 外围据点居民 + 游走池 + 同伴补缺。
// 字段只作 AI 提示事实：派系/售价/习性/亲密门槛/既有签名招一律锁成对齐前的值；
// 原无签名招的人，新撰 kungfu 经 deriveSignatureMoveset 派生的招组锁结构并实战跑一轮。
import { describe, expect, it } from "vitest";
import { NPC_POOL, toRoomNpc } from "./npcPool.js";
import { RESIDENT_NPCS } from "./residentNpcs.js";
import { COMPANION_PROFILES } from "./companionProfiles.js";
import { NPC_SIGNATURE_MOVES } from "./npcSignatureMoves.js";
import { CATALOG_INDEX } from "../items/catalog.js";
import { QUALITY } from "../../rules/economy/equipment.js";
import { nemesisFactionOf } from "../../rules/nemesis/nemesisEngine.js";
import { sellCoefOf } from "../../rules/npc/npcTradeFlow.js";
import { inferQuirks } from "../../rules/livingWorld/npcGoals.js";
import { deriveSignatureMoveset } from "../../rules/npc/npcMovesets.js";
import { intimacyGate, ARCHETYPE_INTIMACY } from "../../rules/npc/intimacyGateLeaf.js";
import { ensureNpcCombatData } from "../../rules/npc/npcGeneration.js";
import { initCombatState, resolveBattleTurn } from "../../rules/quickBattle/battleEngine.js";
import { setSeed } from "../../../utils/rng.js";
import { figureIdentityLegend } from "../../rules/prompt/calls/sideCalls.js";
import { collectShopItemNames, isQuestExclusiveItem } from "../../../tests/questItemGuard.js";

const GROUPS = ["打箭炉", "雅江", "广汉", "丹霞城", "大草甸", "后山平台", "天龙营", "焚风渡", "琼隆古墟", "雾隐寨", "白塔", "顶峰"];
const GROUP_SIZES = { 打箭炉: 17, 雅江: 16, 广汉: 19, 丹霞城: 10, 大草甸: 9, 后山平台: 3, 天龙营: 10, 焚风渡: 15, 琼隆古墟: 9, 雾隐寨: 11, 白塔: 3, 顶峰: 1 }; // SMITHY-2：雅江/丹霞城/大草甸/天龙营/焚风渡/雾隐寨各添铁匠 1 人
const AGE = /\d+\s*岁|[一二三四五六七八九十廿百两]岁|年纪|年方|芳龄|岁数|岁(?!月)|少年|少女|童年|幼年|幼时|年少|年幼|年轻|年迈|老迈|中年|晚年|年长|年过|年龄|少时|及笄|弱冠|而立|不惑|花甲|古稀|耄耋|豆蔻/;
const STANDARD = ["gender", "title", "archetype", "archetypeLabel", "faction", "homeDistrict", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle", "kungfu", "stealables"];
const ALIGNED = ["title", "archetypeLabel", "lifeHistory", "likes", "hobby", "tradeStyle"];
const PROTECTED = ["id", "name", "innerRoom", "brief", "personality", "levelCap", "carry", "routineWeights", "timeSlot", "schedule", "bidderKind", "quest", "questHook", "questTrigger", "beast", "shop", "age", "burdenMoves"];

// 对齐前（origin/main f8c26ed0）逐人快照：[据点|pool, nemesisFactionOf, sellCoefOf, inferQuirks, 亲密门槛, 签名招名|null, 非对齐字段哈希]
const BEFORE = {
  // SMITHY-2 十八名匠新入册（新签名招组，快照随入册冻结）；SMITHY 进阶按设计稿第三章重塑名匠
  resident_jiangxiaowu: ["雅江", null, 1, "", 60, null, "1oybfpd"],
  resident_tiezhang_tajie: ["大草甸", null, 1, "惜器爱美", 60, null, "1rr6px1"],
  resident_lanyiner: ["雾隐寨", null, 1, "", 60, null, "f7o8eo"],
  resident_ayina: ["天龙营", null, 1, "惜器爱美", 60, null, "4j8z5e"],
  resident_gesanglamu: ["丹霞城", null, 1, "惜器爱美", 60, null, "1khi7bt"],
  resident_shaxie_ailike: ["焚风渡", null, 1, "惜器爱美", 60, null, "isg4o8"],
  resident_zhaxi_tiejian: ["打箭炉", null, 1, "饕客+惜器爱美", 60, "弯刀破雪|吊壶镇顶|锅头号令|驮步千斤", "iizojh"],
  resident_gesang_wangmu: ["打箭炉", null, 1, "", 60, "沸掌催心|铜锅盖顶|至阳焚劲|评席侧步", "10dhxvx"],
  resident_xie_zhuxi: ["雅江", null, 1, "饕客+惜器爱美", 60, "竹影连环|蒸笼雾障|匠心守一|竹枝轻点", "1wiz9yw"],
  resident_gu_xuanyi: ["广汉", null, 1, "", 90, "鼎镇山河|青铜回音|百味归真|神树迷踪", "1m4mveg"],
  resident_amu_quzhen: ["大草甸", "鱼定土司府", 1, "饕客", 60, "劈骨开山|老汤护体|屠户烈性|雪坡滑步", "1af8bv8"],
  resident_ba_te_er: ["大草甸", null, 1, "饕客", 60, "铁签穿云|炙甲横挡|炭火催力|马背翻身", "1uhic3v"],
  resident_a_bu_du: ["焚风渡", null, 1, "惜器爱美", 60, "烈拳破阵|馕坑铁壁|狂沙怒意|风沙迷步", "1kcrn56"],
  resident_zhaotieshan: ["打箭炉", null, 1, "", 60, null, "1no8dpa"],
  resident_guosan: ["打箭炉", null, 1, "", 60, null, "7ac958"],
  resident_aji: ["打箭炉", null, 1, "茶馆百晓生", 60, null, "ppb9y4"],
  resident_zhaba: ["打箭炉", null, 1, "惜器爱美", 60, "折多断浪斩|盘羊顶角|跑马踏桩|炉火吐纳", "gghsv5"],
  resident_lamu: ["打箭炉", null, 1, "", 60, null, "7z6z9"],
  resident_lancuo: ["打箭炉", null, 1, "", 60, null, "17x97tq"],
  resident_laopengcuo: ["打箭炉", null, 1, "惜器爱美", 60, null, "jg7hrr"],
  resident_zongka: ["打箭炉", null, 1, "", 60, "三宗截脉剑|花白黑合璧|停战戒尺|品茶定息", "140rrh8"],
  resident_aluozhaxi: ["打箭炉", null, 1, "偷闲摸鱼+惜器爱美", 60, null, "8xad54"],
  resident_zhuxian: ["打箭炉", null, 1, "惜器爱美", 60, null, "1xncalf"],
  resident_yiqing: ["雅江", null, 1, "", 60, "松涛三千剑|离堆分水|六字诀·深淘滩|玄门吐纳", "1ccaaum"],
  resident_qingxiazi: ["雅江", null, 1, "惜器爱美", 60, "龙盘虎踞|观清|云海翻腾|百景归一", "8fuv2b"],
  resident_chitang: ["雅江", null, 1, "", 60, null, "1milvsi"],
  resident_qingxuan: ["雅江", null, 1, "惜器爱美", 60, null, "q14cz3"],
  resident_guadan: ["雅江", null, 1, "惜器爱美", 60, null, "2lgsrw"],
  resident_songhe: ["雅江", null, 1, "惜器爱美", 60, "鹤鸣九皋|松鹤亮翅|青城鹤舞|鹤息归元", "1vadov3"],
  resident_yuzhenzi: ["雅江", null, 1, "惜器爱美", 60, "药王十三针|望闻问切|禁方|药圃调息", "1x6gkt3"],
  resident_laodaoshi: ["雅江", null, 1, "", 60, null, "fv2pie"],
  resident_qingyilou_laobanniang: ["雅江", null, 1, "", 60, null, "35ie5p"],
  resident_luomafu: ["雅江", null, 1, "", 60, null, "1oeu3tq"],
  resident_motuan: ["雅江", null, 1, "", 60, "山灵一掌|滚|抱竹子|打盹", "v3vahy"],
  resident_huguidizi: ["雅江", null, 1, "", 60, null, "bs7h30"],
  resident_zongmuzhe: ["广汉", null, 1, "", 60, "纵目·穿|青铜壁|古蜀凝视|归墟", "t9fugw"],
  resident_qingtong_jia: ["广汉", null, 1, "惜器爱美", 60, null, "1jnulws"],
  resident_qingtong_yi: ["广汉", null, 1, "惜器爱美", 60, null, "edtth"],
  resident_qingtong_bing: ["广汉", null, 1, "惜器爱美", 60, null, "1rb69on"],
  resident_fanku: ["广汉", null, 1, "", 60, null, "1tlzrgz"],
  resident_jiangling: ["广汉", null, 1, "", 60, null, "4hg77p"],
  resident_yanjiujin: ["广汉", null, 1, "", 60, null, "13i068w"],
  resident_zhouxiaoman: ["广汉", null, 1, "饕客", 60, null, "ub57r9"],
  resident_husanye: ["广汉", null, 1, "", 60, null, "1kf1zae"],
  resident_baishen: ["广汉", null, 1, "惜器爱美", 60, null, "117wnqp"],
  resident_duoji: ["广汉", null, 1, "", 60, null, "z7ohyb"],
  resident_yabaqi: ["广汉", null, 1, "", 60, null, "yie2wz"],
  resident_qinxiaoque: ["广汉", null, 1, "饕客+手痒赌徒", 60, null, "cdbl82"],
  resident_qianbukong: ["广汉", null, 1, "", 40, null, "1ppwc4"],
  resident_guishoususanniang: ["广汉", null, 1, "手痒赌徒+暗藏戏痴", 35, null, "10urc8"],
  resident_sajia_wangdui: ["丹霞城", null, 1, "", 60, null, "1k9idao"],
  resident_genqiu: ["丹霞城", null, 1, "", 60, null, "6hbayq"],
  resident_suolangjianzan: ["丹霞城", null, 1, "", 60, null, "12phqmg"],
  resident_daerba: ["丹霞城", null, 1, "", 60, null, "ymfulq"],
  resident_awangbanzhida: ["丹霞城", null, 1, "", 60, null, "17bnw5f"],
  resident_zhuomajia: ["丹霞城", null, 1, "", 60, "金银五轮转|十叠金刚障|十三龙象吼|道果归元", "1pfmjpv"],
  resident_danbajianzan: ["丹霞城", null, 1, "", 60, "大威德金刚掌|三色法墙|因明破执音|昆氏禅定", "14w0c9l"],
  resident_luosangqupei: ["丹霞城", null, 1, "惜器爱美", 60, null, "qftyf3"],
  resident_yundanmeiduo: ["丹霞城", null, 1, "偷闲摸鱼+惜器爱美", 60, null, "11py830"],
  resident_litianxing: ["大草甸", null, 1, "惜器爱美", 60, "饮血三斩|血雾护体|嗜血|啜血", "kfq147"],
  resident_xuedao_chuqi: ["大草甸", null, 1, "惜器爱美", 60, null, "z5kqep"],
  resident_xuedao_shisan: ["大草甸", null, 1, "惜器爱美", 60, null, "gm3isy"],
  resident_xuedao_niansan: ["大草甸", null, 1, "惜器爱美", 60, null, "1dap2sr"],
  beast_tiger_king: ["大草甸", null, 1, "", 60, "猛虎跳涧|虎踞磐石|虎啸摄魄|舐爪养威", "16b8zlu"],
  beast_wolf_king: ["大草甸", null, 1, "", 60, "饿狼扑食|伏地待扑|独眼锁魂|踞原嗥月", "cb8b5g"],
  resident_xunmalaohan: ["后山平台", null, 1, "", 60, null, "eoh962"],
  resident_ayiguli: ["后山平台", null, 1, "", 60, "算盘飞刀|迎客撤步|翻倍账单|小酌压惊", "sk34u1"],
  resident_zaotanglaopozi: ["后山平台", null, 1, "茶馆百晓生+偷闲摸鱼", 60, null, "1fchd43"],
  resident_licanglong: ["天龙营", null, 1, "", 60, "沙暴震岳拳|玄甲扛鼎|龙渊劲|镇岳", "unhkeh"],
  resident_licangtian: ["天龙营", null, 1, "", 60, "止戈印·引|止戈印|天龙经·潜渊|诵经", "1j47mll"],
  resident_helanzhao: ["天龙营", null, 1, "", 60, null, "uin5ti"],
  resident_jiwushuang: ["天龙营", null, 1, "", 60, "夜叉探骨钩|罗刹回眸|夜叉耳语|剥葡萄", "1qqujjo"],
  resident_fanweili: ["天龙营", null, 1, "偷闲摸鱼", 60, "修罗斩|修罗三阵·守|焚心|抱刀", "4cb9dt"],
  resident_rentianxiang: ["天龙营", null, 1, "", 60, "金翅搏兔|鹰旋|鹰哨|望风", "mqgmfi"],
  resident_lingxianger: ["天龙营", null, 1, "饕客", 60, "琵琶裂帛|反弹琵琶|醉香曲|调弦", "1uwd2mh"],
  resident_luona: ["天龙营", null, 1, "暗藏戏痴", 60, "银弦割喉|换一支曲|紧那罗天音|清唱", "kvwx4f"],
  resident_luoshejun: ["天龙营", null, 1, "", 60, "蛇杖吐信|盘蛇|摩呼罗迦毒涎|喂蛇", "172k3be"],
  resident_fenfeng_duoji: ["焚风渡", null, 1, "暗藏戏痴", 60, null, "1m3asxu"],
  resident_renqing: ["焚风渡", null, 1, "", 60, null, "xrg10z"],
  resident_chilie: ["焚风渡", null, 1, "", 60, null, "dtzxps"],
  resident_canlian: ["焚风渡", null, 1, "偷闲摸鱼", 60, null, "5ztp2w"],
  resident_randeng: ["焚风渡", null, 1, "惜器爱美", 60, "大轮火焰刀|铜炉护体气|青铜鼓风劲|踏雪蒸衣", "vb0ege"],
  resident_mingkong: ["焚风渡", null, 1, "", 60, null, "1uccv3a"],
  resident_chuchen: ["焚风渡", null, 1, "", 60, null, "1rkzodz"],
  resident_baiyishaonian: ["焚风渡", null, 1, "暗藏戏痴", 60, "指月大手印|白幡御空卸|断崖道歌吟|冷月拙火息", "93tzj2"],
  resident_renjieluobu: ["焚风渡", null, 1, "惜器爱美", 60, null, "11troja"],
  resident_yuzhensangguo: ["焚风渡", null, 1, "", 60, null, "1aapksc"],
  resident_qiongbo: ["琼隆古墟", null, 1, "", 60, null, "14wzu9j"],
  resident_qionglong_gongbu: ["琼隆古墟", null, 1, "", 60, null, "18m9yzt"],
  resident_muyazhongba: ["琼隆古墟", null, 1, "", 60, null, "1yp2bka"],
  resident_agudunba: ["琼隆古墟", null, 1, "", 60, "象雄大鹏爪|黑杵对转架|飞掷铁朵玛|琼鸟敛翅息", "1uo9let"],
  resident_qionglong_awang: ["琼隆古墟", null, 1, "", 60, null, "yaz6bw"],
  resident_yongcuo: ["琼隆古墟", null, 1, "", 60, null, "wlee8v"],
  resident_sangjijianzan: ["琼隆古墟", null, 1, "", 60, "九乘裂空爪|逆旋雍仲壁|辛饶古象震|虹化大圆满", "qx0hx8"],
  resident_pingcuowujin: ["琼隆古墟", null, 1, "", 60, null, "13cahbt"],
  resident_yangqingaruo: ["琼隆古墟", null, 1, "", 60, null, "1p01nc4"],
  resident_longxiyue: ["雾隐寨", "五仙教", 1, "惜器爱美", 60, null, "1l45175"],
  resident_majiuniang: ["雾隐寨", null, 1, "", 60, null, "w99vc8"],
  resident_aluo: ["雾隐寨", null, 1, "暗藏戏痴", 60, null, "vhksqk"],
  resident_wupopo: ["雾隐寨", null, 1, "惜器爱美", 60, null, "1rg2kil"],
  resident_sangqi: ["雾隐寨", "五仙教", 1, "", 60, null, "1h556sp"],
  resident_suxiaoqing: ["雾隐寨", null, 1, "", 60, null, "v4f11e"],
  resident_luobusang: ["白塔", null, 1, "", 60, null, "12kukfv"],
  resident_luodanjiaomu: ["白塔", null, 1, "", 60, null, "1kw2zsv"],
  resident_shenzhaoling: ["白塔", null, 1, "", 60, null, "uc8qdh"],
  beast_white_ape: ["顶峰", null, 1, "", 60, "猿臂攫石|腾挪闪跃|崖巅掷石|崖巅晒月", "18g31by"],
  pool_zhang_shang: ["pool", null, 1, "茶馆百晓生", 60, null, "hvb5wr"],
  pool_hua_sao: ["pool", null, 1, "", 60, null, "7q99x7"],
  pool_da_hu: ["pool", null, 1, "", 60, null, "fhl51n"],
  pool_dao_scar: ["pool", null, 1, "惜器爱美", 60, null, "1nzp28v"],
  pool_young_xia: ["pool", null, 1, "", 60, null, "1w3mbs9"],
  pool_gui_yin: ["pool", null, 1, "", 60, null, "157abhu"],
  pool_lai_fang: ["pool", null, 1, "茶馆百晓生+惜器爱美", 60, "素心剑合|借力打力|隔空点穴|凝神静气", "1o0poyd"],
  pool_pian_zi: ["pool", null, 1.4, "", 60, null, "1qzgwza"],
  pool_lao_qi: ["pool", null, 1, "", 60, null, "12x7lrq"],
  pool_xi_ban: ["pool", null, 1, "暗藏戏痴", 60, null, "1fg0gfl"],
  pool_shi_sheng: ["pool", null, 1, "饕客", 60, null, "1k965w1"],
  pool_za_shu: ["pool", null, 1, "饕客", 60, null, "1276h1t"],
  pool_awang: ["pool", null, 1, "", 60, null, "38k3hg"],
  pool_mu_tong: ["pool", null, 1, "", 60, null, "dukswn"],
  pool_da_niang: ["pool", null, 1, "茶馆百晓生", 60, null, "12bnuhl"],
  pool_you_seng: ["pool", null, 1, "", 60, "空明拳法|磐石不移|摄魂梵唱|行脚调息|易筋洗髓", "eqmuto"],
  pool_xiang_ke: ["pool", null, 1, "", 60, null, "1bz00kk"],
  pool_chao_sheng: ["pool", null, 1, "", 60, null, "tyjrgl"],
  pool_dao_ren: ["pool", null, 1, "", 60, null, "mwfk6a"],
  pool_hun_hun: ["pool", null, 1, "", 60, null, "1nzr35n"],
  pool_lao_bing: ["pool", null, 1, "", 60, null, "y8ax5g"],
  pool_bidder_liruoyou: ["pool", null, 1, "", 60, null, "1ofcv69"],
  pool_bidder_caidan: ["pool", null, 1, "", 60, null, "1umbo8v"],
  pool_bidder_chaiyi: ["pool", null, 1, "饕客", 60, null, "cycy9n"],
  pool_bidder_xueshan: ["pool", "雪山派", 1, "", 60, null, "3tqoqp"],
  pool_bidder_heifeng: ["pool", "黑风寨", 1, "惜器爱美", 60, null, "1irydz5"],
  pool_bidder_suwan: ["pool", null, 1, "", 60, null, "10g2rhc"],
  pool_lanjie: ["pool", null, 1, "", 60, "玉女穿梭|移花接木|幻阴指劲|拢袖调息", "hwbvw4"],resident_rv_dian5: ["打箭炉", null, 1, "", 60, "拂云段翻锅手|拂云段灶门守|虚实相扰|回气", "1jn0oms"],
resident_rv_dian5: ["打箭炉", null, 1, "", 60, "拂云段翻锅手|拂云段灶门守|拂云段烟障|拂云段歇火", "1jn0oms"],
  resident_rv_lu3: ["打箭炉", null, 1, "暗藏戏痴", 60, "膳堂孔翻锅手|膳堂孔灶门守|膳堂孔烟障|膳堂孔歇火", "1iio3gj"],
  resident_rv_zhe3: ["打箭炉", null, 1, "惜器爱美", 60, "西湖楼翻锅手|西湖楼灶门守|西湖楼烟障|西湖楼歇火", "7ayve0"],
  resident_rv_min3: ["打箭炉", null, 1, "", 60, "长青沙翻锅手|长青沙灶门守|长青沙烟障|长青沙歇火", "1acnbe4"],
  resident_rv_xh3: ["打箭炉", null, 1, "饕客", 60, "火腿雷翻锅手|火腿雷灶门守|火腿雷烟障|火腿雷歇火", "112kmr5"],
  resident_rv_yue3: ["雅江", null, 1, "", 60, "蒸鲜谭翻锅手|蒸鲜谭灶门守|蒸鲜谭烟障|蒸鲜谭歇火", "1f4ewov"],
  resident_rv_su2: ["雅江", null, 1, "惜器爱美", 60, "糖鲤范翻锅手|糖鲤范灶门守|糖鲤范烟障|糖鲤范歇火", "qsje8c"],
  resident_rv_dian3: ["广汉", null, 1, "饕客", 60, "铜锣尹翻锅手|铜锣尹灶门守|铜锣尹烟障|铜锣尹歇火", "g1y4fp"],
  resident_rv_min2: ["广汉", null, 1, "", 60, "佛跳连翻锅手|佛跳连灶门守|佛跳连烟障|佛跳连歇火", "9dti0k"],
  resident_rv_xh2: ["广汉", null, 1, "饕客", 60, "守默石翻锅手|守默石灶门守|守默石烟障|守默石歇火", "1wsap19"],
  resident_rv_yue2: ["焚风渡", null, 1, "", 60, "煲仔陈翻锅手|煲仔陈灶门守|煲仔陈烟障|煲仔陈歇火", "1eksmds"],
  resident_rv_zhe2: ["焚风渡", null, 1, "惜器爱美", 60, "雪菜梅翻锅手|雪菜梅灶门守|雪菜梅烟障|雪菜梅歇火", "catgwg"],
  resident_rv_xh1: ["焚风渡", null, 1, "饕客", 60, "剁椒聂翻锅手|剁椒聂灶门守|剁椒聂烟障|剁椒聂歇火", "v6q82v"],
  resident_rv_dian1: ["雾隐寨", null, 1, "", 60, "香草艾翻锅手|香草艾灶门守|香草艾烟障|香草艾歇火", "dqnm3"],
  resident_rv_dian2: ["雾隐寨", null, 1, "", 60, "石锅碧翻锅手|石锅碧灶门守|石锅碧烟障|石锅碧歇火", "1ueyrlv"],
  resident_rv_min4: ["雾隐寨", null, 1, "", 60, "红糟鲍翻锅手|红糟鲍灶门守|红糟鲍烟障|红糟鲍歇火", "14gx3ac"],
  resident_rv_xh4: ["雾隐寨", null, 1, "饕客", 60, "一挑汪翻锅手|一挑汪灶门守|一挑汪烟障|一挑汪歇火", "186gfi9"],
};

const COMPANION_BEFORE = {
  "snowLeopard": ["14rhhq6", "1l6y2am", "9isvnw", 60],
  // 4.17 主人要求去掉现代用语（比基尼→贴身抹胸短襦、一米六八→身量修长），体型与私密档哈希随之更新
  "pearl": ["191vhqk", "t56z26", "1gn6kqn", 60],
  // SU-TANG-1 新增人类同伴小师妹苏唐（非化形）：快照随入册冻结
  // 2026-12-14 苏唐字段重做工单：武学改三星赤炉双剑、公开体貌改高马尾+金花冠+饕餮半面具+皮围裙，并按主人定稿重写 nsfwProfile
  "suTang": ["iwsxzo", "1l6jam7", "1fem90e", 60],
};

const LEGACY_FULLBIO = new Set(["resident_aluozhaxi", "resident_zhuxian", "resident_motuan", "resident_qianbukong", "resident_guishoususanniang", "resident_luosangqupei", "resident_yundanmeiduo", "resident_xunmalaohan", "resident_ayiguli", "resident_zaotanglaopozi", "resident_jiwushuang", "resident_fanweili", "resident_renjieluobu", "resident_yuzhensangguo", "resident_pingcuowujin", "resident_yangqingaruo", "resident_luodanjiaomu", "resident_shenzhaoling", "beast_white_ape", "pool_bidder_liruoyou", "pool_bidder_caidan", "pool_bidder_chaiyi", "pool_bidder_xueshan", "pool_bidder_heifeng", "pool_bidder_suwan", "pool_lanjie"]);

const hash = (v) => {
  const s = JSON.stringify(v) ?? "u";
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0;
  return x.toString(36);
};
const NEW_KEYS = new Set([...STANDARD, "homeResident", "intimacy"]);
const keptFields = (n) => Object.fromEntries(Object.entries(n).filter(([k]) => !NEW_KEYS.has(k)));

const ROWS = [
  ...GROUPS.flatMap((g) => RESIDENT_NPCS[g].map((n) => [g, n])),
  ...NPC_POOL.map((n) => ["pool", n]),
];
const ALL = ROWS.map(([, n]) => n);
const DISTRICTS = new Set(Object.keys(RESIDENT_NPCS));
const sigNames = (n) => deriveSignatureMoveset(n)?.map((m) => m.name).join("|") ?? null;
const EVERYONE = [...ROWS, ...Object.entries(COMPANION_PROFILES).map(([k, c]) => ["companion", { ...c, id: k }])];
const NEW_SIG = ALL.filter((n) => BEFORE[n.id][5] === null);

describe("第三批：名册与快照覆盖", () => {
  it("12 据点人数与游走池人数不变，快照逐人覆盖 138 人 + 3 同伴", () => {
    for (const g of GROUPS) expect(RESIDENT_NPCS[g].length, g).toBe(GROUP_SIZES[g]);
    expect(NPC_POOL.length).toBe(28);
    expect(ALL.map((n) => n.id).sort()).toEqual(Object.keys(BEFORE).sort());
    expect(Object.keys(COMPANION_BEFORE).sort()).toEqual(Object.keys(COMPANION_PROFILES).sort());
  });

  it.each(ROWS.map(([g, n]) => [n.id, g, n]))("%s 留在原据点/游走池，非对齐字段原样（id/name/任务锚点/排班/carry…）", (id, g, n) => {
    expect(BEFORE[id][0]).toBe(g);
    expect(hash(keptFields(n))).toBe(BEFORE[id][6]);
    for (const k of PROTECTED) if (n[k] !== undefined) expect(keptFields(n)[k]).toEqual(n[k]);
  });
});

describe("第三批：标准字段齐备", () => {
  it.each(ROWS.map(([g, n]) => [n.id, g, n]))("%s 标准字段齐备且合法", (id, g, n) => {
    for (const k of STANDARD) expect(n[k], `${id} 缺 ${k}`).toBeTruthy();
    expect(n.beast ? ["雄", "雌"] : ["男", "女"]).toContain(n.gender);
    expect(Object.keys(ARCHETYPE_INTIMACY)).toContain(n.archetype);
    expect(DISTRICTS.has(n.homeDistrict), `${id} homeDistrict ${n.homeDistrict}`).toBe(true);
    if (g === "pool") {
      expect(n.homeResident).toBeUndefined();
    } else {
      expect(n.homeResident).toBe(true);
      expect(n.homeDistrict).toBe(g);
    }
    for (const k of ["title", "archetypeLabel", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle"]) {
      expect(typeof n[k], `${id}.${k}`).toBe("string");
    }
    if (!LEGACY_FULLBIO.has(id)) expect(n.fullBio.startsWith(n.lifeHistory), `${id} fullBio 应承接 lifeHistory`).toBe(true);
    expect(n.fullBio.length).toBeGreaterThan(n.lifeHistory.length - 1);
    expect(typeof n.kungfu.school).toBe("string");
    expect(n.kungfu.moves.length).toBeGreaterThanOrEqual(3);
    for (const m of n.kungfu.moves) {
      expect(m.name).toBeTruthy();
      expect(m.desc).toBeTruthy();
    }
  });

  it.each(ROWS.map(([, n]) => [n.id, n]))("%s 可偷物品全命中 CATALOG_INDEX 且分栏正确", (id, n) => {
    const { equipment, sundries } = n.stealables;
    expect(equipment.length).toBeGreaterThan(0);
    expect(sundries.length).toBeGreaterThan(0);
    for (const it of equipment) {
      expect(CATALOG_INDEX[it.name], `${id} ${it.name}`).toBeTruthy();
      expect(["weapon", "armor", "accessory"]).toContain(CATALOG_INDEX[it.name].category);
      expect(QUALITY).toContain(it.quality);
      expect(it.slot).toBe("equipment");
      expect(it.desc).toBeTruthy();
    }
    for (const it of sundries) {
      expect(CATALOG_INDEX[it.name], `${id} ${it.name}`).toBeTruthy();
      expect(CATALOG_INDEX[it.name].category).toBe("misc");
      expect(it.slot).toBe("bag");
      expect(it.desc).toBeTruthy();
    }
  });

  it("逐人撰写：称号/性格标签/生平/全传/喜好/爱好/交易风格/武学门派/可偷物品两两不同", () => {
    const pick = {
      ...Object.fromEntries(ALIGNED.map((k) => [k, (n) => n[k]])),
      fullBio: (n) => n.fullBio,
      school: (n) => n.kungfu.school,
      moves: (n) => n.kungfu.moves.map((m) => m.name).join("|"),
      stealables: (n) => JSON.stringify(n.stealables),
    };
    for (const [k, f] of Object.entries(pick)) {
      const vals = ALL.map(f);
      expect(new Set(vals).size, `${k} 有重复`).toBe(vals.length);
    }
  });

  it("新撰事实零年龄字样（旧有 brief/personality/fullBio 不在本批改动范围）", () => {
    for (const n of ALL) {
      const authored = [
        n.title, n.archetypeLabel, n.lifeHistory, n.likes, n.hobby, n.tradeStyle,
        LEGACY_FULLBIO.has(n.id) ? "" : n.fullBio,
        JSON.stringify(n.kungfu), JSON.stringify(n.stealables),
      ].join("\n");
      expect(AGE.test(authored), `${n.id} 含年龄字样`).toBe(false);
    }
  });
});

describe("第三批：机制口径与对齐前逐人一致（不抽样）", () => {
  it.each(ALL.map((n) => [n.id, n]))("%s 宿敌派系/售价系数/习性/亲密门槛不变", (id, n) => {
    const [, faction, sell, quirks, threshold] = BEFORE[id];
    expect(nemesisFactionOf(n)).toBe(faction);
    expect(sellCoefOf(n, 0)).toBe(sell);
    expect(inferQuirks(n).join("+")).toBe(quirks);
    expect(intimacyGate(n, 0).threshold).toBe(threshold);
  });

  it.each(ALL.filter((n) => BEFORE[n.id][5] !== null).map((n) => [n.id, n]))("%s 原有签名招组输出不变", (id, n) => {
    expect(sigNames(n)).toBe(BEFORE[id][5]);
  });

  it("专属招表（NPC_SIGNATURE_MOVES）登记的人不被新撰 kungfu 抢占", () => {
    const listed = ALL.filter((n) => NPC_SIGNATURE_MOVES[n.name]);
    expect(listed.length).toBeGreaterThan(0);
    for (const n of listed) {
      const table = Object.values(NPC_SIGNATURE_MOVES[n.name]).map((s) => s.name).filter(Boolean);
      expect(deriveSignatureMoveset(n).map((m) => m.name).filter((x) => x !== "回气")).toEqual(
        expect.arrayContaining(table.filter((x) => x !== "回气")),
      );
    }
  });

  it.each(NEW_SIG.map((n) => [n.id, n]))("%s 新招组：四槽齐备、品阶等于 levelCap 档、招名取自所撰 kungfu", (id, n) => {
    const set = deriveSignatureMoveset(n);
    expect(set.length).toBeGreaterThanOrEqual(4);
    expect(set.slice(0, 4).map((m) => m.type)).toEqual(expect.arrayContaining(["攻击", "防御", "状态"]));
    const cap = Math.max(0, Math.min(5, n.levelCap ?? 0));
    const authored = new Set(n.kungfu.moves.map((m) => m.name));
    for (const m of set) {
      expect(m.signature).toBe(true);
      expect(QUALITY.indexOf(m.quality)).toBeLessThanOrEqual(cap);
      if (m.name !== "回气") expect(authored.has(m.name), `${id} 外来招 ${m.name}`).toBe(true);
    }
  });
});

describe("第三批：同伴档案增量补缺", () => {
  it.each(Object.entries(COMPANION_PROFILES))("%s bodyProfile/nsfwProfile/kungfu 原样、门槛钉 60、补齐标准字段", (key, c) => {
    const [body, nsfw, kungfu, threshold] = COMPANION_BEFORE[key];
    expect(hash(c.bodyProfile)).toBe(body);
    expect(hash(c.nsfwProfile)).toBe(nsfw);
    expect(hash(c.kungfu)).toBe(kungfu);
    expect(threshold).toBe(60);
    expect(c.intimacy.threshold).toBe(60);
    expect(intimacyGate(c, 0).threshold).toBe(60);
    expect(Object.keys(ARCHETYPE_INTIMACY)).toContain(c.archetype);
    expect(c.archetypeLabel).toBeTruthy();
    expect(DISTRICTS.has(c.homeDistrict)).toBe(true);
    for (const k of ["gender", "title", "faction", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle", "stealables"]) {
      expect(c[k], `${key} 缺 ${k}`).toBeTruthy();
    }
    expect(AGE.test(`${c.archetypeLabel}${c.homeDistrict}`)).toBe(false);
  });
});

// 实战：时辰升级路径（time/rules.js makeEscalationNpc）把居民/游走池整条档案并进
// ensureNpcCombatData——新撰 kungfu 经此进招组。逐个跑一轮战斗结算。
describe("第三批：新签名招组实战一轮", () => {
  const foeOf = () => initCombatState(ensureNpcCombatData({ id: "npc_陪练", name: "陪练", levelCap: 1 }, { levelCap: 1 }));
  const finite = (v) => typeof v !== "number" || Number.isFinite(v);

  it.each(NEW_SIG.map((n) => [n.id, n]))("%s 用签名招结算一轮：无 undefined/NaN、无异常", (id, n) => {
    setSeed(7);
    const isPool = NPC_POOL.includes(n);
    const base = isPool ? { ...toRoomNpc(n), ...n, id: toRoomNpc(n).id } : { ...n, id: n.id || `npc_${n.name}` };
    const fighter = initCombatState(ensureNpcCombatData(base, { levelCap: n.levelCap }));
    const authored = new Set(n.kungfu.moves.map((m) => m.name));
    expect(fighter.moveset.filter((m) => m.signature && authored.has(m.name)).length).toBeGreaterThanOrEqual(3);
    for (const move of fighter.moveset.filter((m) => m.signature)) {
      const foe = foeOf();
      const out = resolveBattleTurn(foe, fighter, foe.moveset[0], move);
      for (const side of [out.my.combatState, out.foe.combatState]) {
        expect(side.hp.every(Number.isFinite), `${id} ${move.name} hp`).toBe(true);
        expect(side.energy.every(Number.isFinite), `${id} ${move.name} energy`).toBe(true);
      }
      expect(Object.values(out.result).every(finite), `${id} ${move.name} result NaN`).toBe(true);
      for (const line of out.log) {
        expect(String(line)).not.toMatch(/undefined|NaN/);
      }
    }
  });
});

// 飞鸽回信的「身份对照」取 gender + (title || brief)：title 顶替 brief 后，
// 才旦的任务职责（yiding-1 替村里采买石料）不得从提示词里丢失。
describe("第三批：身份对照提示事实", () => {
  it("才旦的飞鸽身份行保留性别与采买石料的职责", () => {
    const legend = figureIdentityLegend("才旦回信", { varTree: { 世界: { 已认识人物: ["才旦"] } } });
    expect(legend).toContain("才旦（人物，女，");
    expect(legend).toContain("采买");
    expect(legend).toContain("石料");
  });
});

// npcContext 会把 stealables 当成 NPC 所持物喂给 AI，游走池 OC 还会经 ocCarryItems 落成真货：
// 任务链物品若留在 stealables，玩家可绕过任务直接偷或讨到手。判定口径见 src/tests/questItemGuard.js。
// 同伴档案里早已存在、不在本批改动范围的私物单列，避免守卫被改写。
const PRE_EXISTING_COMPANION_STEALABLES = { pearl: ["珍珠的缰绳"] };

describe("第三批：stealables 不含任务专属物", () => {
  const shopItems = collectShopItemNames();

  it("守卫正反例（防空转）", () => {
    for (const name of ["温掌柜老坑手记", "白幡口传信物", "血刀通行木牌", "左旋雍仲黑铜牌", "温泉边的青石子"]) {
      expect(isQuestExclusiveItem(name, { shopItems }), name).toBe(true);
    }
    for (const name of ["青稞酒", "酥油茶"]) {
      expect(isQuestExclusiveItem(name, { shopItems }), name).toBe(false);
    }
  });

  it.each(EVERYONE.map(([scope, n]) => [n.id, scope, n]))("%s（%s）的可偷物不含任务专属物", (id, _scope, n) => {
    const exempt = new Set(PRE_EXISTING_COMPANION_STEALABLES[id] || []);
    const offenders = [...(n.stealables?.equipment || []), ...(n.stealables?.sundries || [])]
      .map((it) => it.name)
      .filter((name) => !exempt.has(name) && isQuestExclusiveItem(name, { shopItems }));
    expect(offenders).toEqual([]);
  });
});
