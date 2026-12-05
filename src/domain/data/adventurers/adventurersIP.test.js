import { describe, it, expect } from "vitest";
import { ADVENTURER_POOL_IP, ADVENTURER_IP_BY_NAME } from "./adventurersIP.js";
import { CATALOG_INDEX } from "../items/catalog.js";

const REQUIRED_SCALAR = [
  "id", "name", "title", "archetype", "archetypeLabel", "rainbowStyle",
  "gender", "faction", "brief", "personality", "fullBio",
  "lifeHistory", "likes", "hobby", "tradeStyle",
];

describe("adventurersIP —— IP 改编第三批 54 人 + OC 元朵朵 + AI娘 4 人 + 余味 + 陈狐飞/福贵", () => {
  it("池人数下限 117（v0.24.18 起只增不减），id 形如 adv_* 且全局唯一，姓名唯一", () => {
    // 脆计数治理：人数会随 OC/侠客入库增长，硬编码等于号会让每次加人都翻红——
    // 改守下限+自洽唯一性（这才是 117 断言当年守的语义：池不缩水、无重号）。
    expect(ADVENTURER_POOL_IP.length).toBeGreaterThanOrEqual(117);
    const ids = ADVENTURER_POOL_IP.map((a) => a.id);
    expect(new Set(ids).size).toBe(ADVENTURER_POOL_IP.length);
    for (const id of ids) expect(id).toMatch(/^adv_[a-z_]+$/);
    const names = ADVENTURER_POOL_IP.map((a) => a.name);
    expect(new Set(names).size).toBe(ADVENTURER_POOL_IP.length);
    expect(Object.keys(ADVENTURER_IP_BY_NAME)).toHaveLength(ADVENTURER_POOL_IP.length);
  });

  it.each(ADVENTURER_POOL_IP.map((a) => [a.name, a]))("%s 标量字段齐备", (_n, adv) => {
    for (const k of REQUIRED_SCALAR) {
      expect(adv[k], `${adv.name}.${k}`).toBeTruthy();
    }
    expect(adv.rainbow).toBe(true);
    expect(["白", "绿", "蓝", "紫", "橙", "红"]).not.toContain(adv.gender);
    expect(["男", "女"]).toContain(adv.gender);
    expect(adv.stealBias).toBeGreaterThanOrEqual(0);
    expect(adv.stealBias).toBeLessThanOrEqual(1);
    expect(adv.levelCap).toBeGreaterThanOrEqual(1);
    expect(adv.levelCap).toBeLessThanOrEqual(5);
  });

  it.each(ADVENTURER_POOL_IP.map((a) => [a.name, a]))("%s 随从/武学/商店/可偷结构齐备", (_n, adv) => {
    expect(adv.follower.type).toBeTruthy();
    expect(adv.follower.name).toBeTruthy();
    expect(adv.follower.desc).toBeTruthy();
    expect(adv.kungfu.school).toBeTruthy();
    expect(adv.kungfu.moves.length).toBeGreaterThan(0);
    for (const m of adv.kungfu.moves) {
      expect(m.name).toBeTruthy();
      expect(m.desc).toBeTruthy();
    }
    expect(adv.shop.name).toBeTruthy();
    expect(adv.shop.goods.length).toBeGreaterThan(0);
    expect(adv.stealables.equipment.length).toBeGreaterThan(0);
    for (const it of adv.stealables.equipment) {
      expect(["白", "绿", "蓝", "紫", "橙", "红"]).toContain(it.quality);
      expect(it.name).toBeTruthy();
      expect(it.desc).toBeTruthy();
    }
    for (const it of adv.stealables.sundries) {
      expect(it.name).toBeTruthy();
      expect(it.desc).toBeTruthy();
    }
  });

  it.each(ADVENTURER_POOL_IP.map((a) => [a.name, a]))("%s 的 carry 全部取自 CATALOG_INDEX", (_n, adv) => {
    expect(adv.carry.length).toBeGreaterThan(0);
    for (const c of adv.carry) {
      const entry = CATALOG_INDEX[c.name];
      expect(entry, `${adv.name} carry ${c.name}`).toBeTruthy();
      expect(c.category).toBe(entry.category);
      expect(c.quality).toBe(entry.quality);
    }
  });

  it("fullBio 与 lifeHistory 一致（文档生平原文落地；v0.24.19 起 54 侠客 lifeHistory 为独立经历线除外）", () => {
    const HERO54 = new Set(["立春·折柳剑", "雨水·青箬笠", "惊蛰·丰隆环", "春分·玄鸟戟", "清明·杏雨伞", "谷雨·雀舌刃", "立夏·沧海蛟", "小满·浮金算", "芒种·麦秋刀", "夏至·胡旋刃", "小暑·湘妃扇", "大暑·流火鞭", "立秋·霜雁刀", "处暑·苍山铃", "白露·蒹葭露", "秋分·锦瑟摇", "寒露·惊鸿箭", "霜降·朔风刀", "立冬·玄熊裘", "小雪·迦楼罗", "大雪·天狼刃", "冬至·琉璃灯", "小寒·疏影枝", "大寒·北海鲸", "折多雪", "摩尼珠", "霜蹄铃", "照雪刃", "玄翎甲", "浣花针", "鹤鸣皋", "山鬼谣", "沧浪客", "曼陀罗", "薜荔客", "浪淘沙", "瑶池玉", "贺兰霜", "玄水盾", "朱明火", "楼兰沙", "紧那罗", "雪满弓", "玉门霜", "浮屠影", "翠微刃", "优昙华", "须弥客", "采绿谣", "玄冥斧", "寒星铳", "银羽剑", "琉璃瞳", "怒海铳"]);
    for (const adv of ADVENTURER_POOL_IP) {
      if (HERO54.has(adv.name)) {
        // 新口径：经历线独立成文，两文皆须齐备且不得雷同
        expect(adv.fullBio).toBeTruthy();
        expect(adv.lifeHistory, adv.name).toBeTruthy();
        expect(adv.lifeHistory).not.toBe(adv.fullBio);
      } else {
        expect(adv.fullBio).toBe(adv.lifeHistory);
      }
    }
  });

  it("女性角色带私房段，男性按文档留空", () => {
    for (const adv of ADVENTURER_POOL_IP) {
      if (adv.gender === "女") expect(adv.nsfw, adv.name).toBeTruthy();
      else expect(adv.nsfw, adv.name).toBeNull();
    }
  });
});
