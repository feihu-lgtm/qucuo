// IP 改编冒险者池（第三批 · 侠客正传14女 / 前传3女 / 逸剑9女 / 历代主角28人，共 54 位）+ OC 元朵朵 + AI娘三位（秩秩、鱼丽、参昴）+ 笑敖 + 余味 + 陈狐飞 + 福贵。
// 逐条源自 docs/_archive/设定_OC冒险者_改名随从武学商店.md「第三批」节；
// carry 全部取自 CATALOG_INDEX 真实词条（文档俗称按近义实物替换），随身体现各人江湖习气。

import { ADVENTURER_POOL_IP_PART1 } from "./adventurersIP.part1.js";
import { ADVENTURER_POOL_IP_PART2 } from "./adventurersIP.part2.js";
import { ADVENTURER_POOL_IP_PART3 } from "./adventurersIP.part3.js";
import { ADVENTURER_POOL_IP_PART4 } from "./adventurersIP.part4.js";
import { ADVENTURER_POOL_IP_PART5 } from "./adventurersIP.part5.js";
import { ADVENTURER_POOL_IP_PART6 } from "./adventurersIP.part6.js";
import { ADVENTURER_POOL_IP_PART7 } from "./adventurersIP.part7.js";
import { ADVENTURER_POOL_IP_PART8 } from "./adventurersIP.part8.js";
import { ADVENTURER_POOL_IP_PART9 } from "./adventurersIP.part9.js";
import { ADVENTURER_POOL_IP_PART10 } from "./adventurersIP.part10.js";

export const ADVENTURER_POOL_IP = Object.freeze([
  ...ADVENTURER_POOL_IP_PART1,
  ...ADVENTURER_POOL_IP_PART2,
  ...ADVENTURER_POOL_IP_PART3,
  ...ADVENTURER_POOL_IP_PART4,
  ...ADVENTURER_POOL_IP_PART5,
  ...ADVENTURER_POOL_IP_PART6,
  ...ADVENTURER_POOL_IP_PART7,
  ...ADVENTURER_POOL_IP_PART8,
  ...ADVENTURER_POOL_IP_PART9,
  ...ADVENTURER_POOL_IP_PART10,
]);

export const ADVENTURER_IP_BY_NAME = Object.freeze(
  Object.fromEntries(ADVENTURER_POOL_IP.map((adv) => [adv.name, adv])),
);

// ── 固定 OC 登记表（不占池）────────────────────────────────────────────────
// 许明月：创角「青梅竹马同行」的同乡固定 OC——终身绑定、不占随机冒险者池配额。
// 铁律：绝不进 ADVENTURER_POOL/ADVENTURER_POOL_IP（否则副本/世界/游走随机池会把他刷出来，
// 与开局已入队的同名人两地分身）；只按名/按 id 接到查阅点（cacheRef/npcCarry/ocKungfu/
// sideCalls/npcCodex/立绘查找），随机池与游走池一律查无此人。
export const FIXED_OC_REGISTRY = Object.freeze([
  {
    id: "adv_xu_mingyue",
    name: "许明月",
    homeDistrict: "鱼定村",
    title: "雪线神偷",
    archetype: "opportunist",
    archetypeLabel: "侠盗",
    rainbow: true,
    rainbowStyle: "aurora",
    stealBias: 0.85,
    levelCap: 3,
    gender: "男",
    faction: "雪线盗门",
    brief: "曲措乡雪线边沿长大的同乡神偷，主角的青梅竹马、铁磁好朋友，也是江湖女贼史燕的初恋。",
    personality: "轻快俏皮，带川藏江湖的油滑与侠盗的风流气。眼毒身法轻，出手讲究顺势、留白、不伤和气，脱身第一。对主角嘴硬心软、进退互补，常顺手塞盘缠情报。提起或遇上史燕时嘴上潇洒「都翻篇啦」，眼神和举动却带着旧情默契与暗自较劲。",
    fullBio: "曲措乡雪线边沿长大的孩子，与主角同巷滚大，偷鸡摸狗的年纪就晓得给彼此望风。后来拜入雪线盗门学踏风盗诀，出师后在川藏江湖上闯出「雪线神偷」的名头——专挑为富不仁的下手，得手还留三分人情。早年与巫山女贼史燕有过一段并肩作案的旧情，散伙时谁也没低头，至今提起只说「都翻篇啦」，手上却把当年那对开锁钢丝养得比命还细。",
    carry: [
      { name: "乌金开锁钢丝囊", category: "misc", quality: "蓝", slot: "bag" },
      { name: "蝉翼走水夜行衣", category: "armor", quality: "蓝", slot: "equipment" },
      { name: "沉甸甸的碎银荷包", category: "accessory", quality: "绿", slot: "bag" },
    ],
    lifeHistory: "曲措乡雪线边沿长大的孩子，与主角同巷滚大，偷鸡摸狗的年纪就晓得给彼此望风。后来拜入雪线盗门学踏风盗诀，出师后在川藏江湖上闯出「雪线神偷」的名头——专挑为富不仁的下手，得手还留三分人情。早年与巫山女贼史燕有过一段并肩作案的旧情，散伙时谁也没低头，至今提起只说「都翻篇啦」，手上却把当年那对开锁钢丝养得比命还细。",
    likes: "青稞酒配风干肉，热闹摊子上的烤串",
    hobby: "收捡各式锁头与钢丝，雪夜里独上高坡看星",
    tradeStyle: "认人情不认死价，谈得拢顺手还倒贴盘缠",
    follower: { type: "兽", name: "银尾", desc: "雪线上捡来的银狐，尾尖一撮雪白，惯替主人叼钥匙、望风", slot: "mount", sellable: false, cherish: 100, intimacy: { forbidden: true } },
    kungfu: {
      school: "雪线盗门",
      moves: [
        { name: "踏雪无痕步", desc: "借风势错步纵跃，抢先手、闪避牵制，雪地不留痕" },
        { name: "探囊取月手", desc: "趁敌旧力刚尽，顺势巧取制胜，一击即中" },
        { name: "惊鸿掠影式", desc: "连环点扰打乱对手节奏，伺机脱身" },
        { name: "醉卧藏锋诀", desc: "守中藏攻，蓄势一击即走" },
      ],
    },
    stealables: {
      equipment: [
        { quality: "蓝", name: "乌金开锁钢丝囊", desc: "雪线盗门秘制的一套开锁钢丝，乌金淬火，弯折随心", slot: "equipment" },
        { quality: "蓝", name: "蝉翼走水夜行衣", desc: "薄如蝉翼的夜行衣，贴墙无声，雪夜伏檐的保命家当", slot: "equipment" },
      ],
      sundries: [
        { name: "半张雪线地形图", desc: "手绘的雪线暗道与风口图，边角写着只有同乡才认得的记号", slot: "bag" },
      ],
    },
    shop: {
      name: "明月顺手铺",
      goods: ["乌金开锁钢丝囊", "迷迭醉香", "铁蒺藜暗器"],
    },
    nsfw: null,
  },
]);

export const FIXED_OC_BY_ID = Object.freeze(
  Object.fromEntries(FIXED_OC_REGISTRY.map((adv) => [adv.id, adv])),
);
