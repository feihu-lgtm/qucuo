import { describe, expect, it } from "vitest";
import { giftGiversHere, planInPersonGift } from "./inPersonGift.js";
import { giftTierOf, GIFT_TIERS } from "../../domain/rules/life/favorLedger.js";
import { rollInboundGift } from "../pigeon/inbound.js";

const SU = {"name": "苏酥", "innerRoom": "云锦成衣铺", "pursuitInnerRoom": "云锦成衣铺", "carriedItems": [{"id": "pool_resident_su_su_ci0", "name": "金面苗家剑", "category": "weapon", "quality": "橙", "equipped": false, "desc": "苗婆婆传给苏酥的狭锋长剑，乌铁剑身，剑柄是一截拧成麻花的铁，护手只一根短短的素横档，不镀金也不铸纹，配一只深色剑鞘。剑名里的「金面」说的是金面佛一脉的来历，剑上并无金面。剑身韧而沉手，使起苗家剑法来刚柔并济，出鞘便带一股压人的锋寒。", "named": true, "durability": 220, "atk": 91, "buyPrice": 512, "sellPrice": 256, "sixDim": {"悟性": 1, "身法": 1}, "tags": ["武器", "长剑", "苗家剑"], "slot": "equipment", "cherish": 95, "sellable": false, "stolen": false}, {"id": "pool_resident_su_su_ci1", "name": "龙虎彩帕藏毛披", "category": "armor", "quality": "紫", "equipped": false, "desc": "斜肩毛边玄黑藏袍配绘满龙、白虎、忿怒护法与菩萨的彩绘头帕，袍里暗衬柔韧牦牛生皮。旁人只看她露肩热辣，却不知寻常刀箭根本划不透这层皮衬。", "named": true, "durability": 151, "def": 36, "buyPrice": 208, "sellPrice": 104, "sixDim": {"魅力": 1, "体魄": 1}, "tags": ["护甲", "藏袍", "马帮"], "slot": "equipment", "cherish": 90, "sellable": false, "stolen": false}, {"id": "pool_resident_su_su_ci2", "name": "卷云藏银流苏组", "category": "accessory", "quality": "紫", "equipped": false, "desc": "融合康定藏银与苗银雕花手艺打制的梯形流苏耳坠、颈链与卷云宽臂钏，是苏酥行走川藏道的标志行头。", "named": true, "durability": 151, "buyPrice": 121, "sellPrice": 61, "sixDim": {"魅力": 2}, "tags": ["饰品", "藏银", "苗银"], "slot": "equipment", "cherish": 90, "sellable": false, "stolen": false}, {"id": "pool_resident_su_su_ci4", "name": "贡措海盐", "category": "misc", "quality": "蓝", "equipped": false, "desc": "贡措海畔天然结晶的盐，不是晒的是湖水自己结的——湖畔石头上一片白霜，刮下来就是盐。丹增说这盐是贡措海的眼泪，“但眼泪不咸怎么算眼泪——不够咸的盐不是好盐，不够咸的眼泪也不是真哭”。", "named": true, "buyPrice": 33, "sellPrice": 17, "consumable": {"hpRestore": 0.03}, "tags": ["食品", "食材"], "slot": "bag", "stolen": false}, {"id": "pool_resident_su_su_ci5", "name": "酥油茶", "category": "misc", "quality": "白", "equipped": false, "desc": "藏家日常，砖茶煮开加酥油和盐，用木桶打出来。第一次喝的人觉得咸，喝惯了的人说“不咸的酥油茶不是酥油茶，是奶茶——奶茶是给娃娃喝的”。", "named": true, "buyPrice": 10, "sellPrice": 5, "consumable": {"energyRestore": 2}, "tags": ["食品", "茶饮"], "slot": "bag", "stolen": false}, {"id": "pool_resident_su_su_ci6", "name": "青稞酒", "category": "misc", "quality": "白", "equipped": false, "desc": "卓玛泡的狼骨青稞酒，在狼骨坛里闷了三个月。“你尝一口，这是我阿爸的谢礼——但酒是我泡的”，说完把碗放桌上，没递，让你自己端。", "named": true, "buyPrice": 10, "sellPrice": 5, "consumable": {"hpRestore": 0.08}, "tags": ["酒", "食品", "信物"], "slot": "bag", "stolen": false}]};
const base = (aff, inner = "云锦成衣铺") => ({
  time: 120, room: { name: "锦官城", npcs: [SU] }, innerRoomName: inner, inv: [], companionState: {},
  varTree: { 世界: { 已认识人物: ["苏酥"] }, 角色: { 苏酥: { 好感度: aff } } },
});

describe("门槛放低、交好必送（12-16 定案）", () => {
  it("档位：20 相识、45 交好、70 莫逆、90 生死之交", () => {
    expect(GIFT_TIERS.map((t) => t.min)).toEqual([20, 45, 70, 90]);
    expect(giftTierOf(45).label).toBe("交好");
  });

  it("同屋的交好熟人当面赠礼：东西从她身上来、进你背包、记一行事实", () => {
    const res = planInPersonGift(base(82), () => 0);
    expect(res).toBeTruthy();
    expect(res.logs[0].text).toContain("苏酥当面赠你");
    const inv = res.changes.inv([]);
    expect(inv).toHaveLength(1);
    expect(SU.carriedItems.map((i) => i.name)).toContain(inv[0].name);
  });

  it("不同屋、好感不到相识：不当面送", () => {
    expect(giftGiversHere(base(82, "文渊书肆"))).toEqual([]);
    expect(giftGiversHere(base(10))).toEqual([]);
  });

  it("交好的人来信必捎礼（掷签再高也送）", () => {
    expect(rollInboundGift(base(60, "文渊书肆"), "苏酥", () => 0.99)).toBeTruthy();
  });
});
