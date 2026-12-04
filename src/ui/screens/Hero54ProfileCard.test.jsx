// @vitest-environment jsdom
// v0.24.22 rebase 回归（派工口径）：54 人档案卡随身行——equipment 非空、逐人对字段表真名、
// 全卡无「尚未入册/未配」占位话术；空行不渲染（兵刃未入册话术退役）。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import Hero54ProfileCard from "./Hero54ProfileCard.jsx";
import { getHero54Profile } from "../../domain/rules/character/hero54Profile.js";
import { HERO54_PORTRAIT_PRESETS } from "../../domain/rules/character/bodyPresets.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// 字段表（hero54_v24_19_private_fields.md）逐人初始装备名——防 rebase 后回退占位的第一手锁。
const SPEC_EQUIPS = {
  "立春·折柳剑": [
    "青锋剑",
    "粗布衣"
  ],
  "雨水·青箬笠": [
    "竹叶镖",
    "油布短衫"
  ],
  "惊蛰·丰隆环": [
    "铁指环",
    "麻布劲装"
  ],
  "春分·玄鸟戟": [
    "双短戟",
    "熟皮胸甲"
  ],
  "清明·杏雨伞": [
    "油纸长伞",
    "素白长衫"
  ],
  "谷雨·雀舌刃": [
    "采茶小刀",
    "粗麻裙装"
  ],
  "立夏·沧海蛟": [
    "水手短刀",
    "靛蓝短打"
  ],
  "小满·浮金算": [
    "精铁短匕",
    "布面短袄"
  ],
  "芒种·麦秋刀": [
    "宽刃重刀",
    "粗布短褐"
  ],
  "夏至·胡旋刃": [
    "西域弯刀",
    "火红胡服"
  ],
  "小暑·湘妃扇": [
    "湘妃折扇",
    "轻纱直裰"
  ],
  "大暑·流火鞭": [
    "乌金软鞭",
    "赤红劲装"
  ],
  "立秋·霜雁刀": [
    "雁翎刀",
    "旧飞鱼袍"
  ],
  "处暑·苍山铃": [
    "银铃短匕",
    "扎染短衣"
  ],
  "白露·蒹葭露": [
    "玉露葫芦",
    "浪纹道袍"
  ],
  "秋分·锦瑟摇": [
    "赤金步摇",
    "织金马面"
  ],
  "寒露·惊鸿箭": [
    "反曲猎弓",
    "鹿皮护甲"
  ],
  "霜降·朔风刀": [
    "边关长刀",
    "狐裘大氅"
  ],
  "立冬·玄熊裘": [
    "精铁护腕",
    "黑熊皮袄"
  ],
  "小雪·迦楼罗": [
    "藏式短刀",
    "紫青氆氇"
  ],
  "大雪·天狼刃": [
    "漠北弯刀",
    "灰白狼裘"
  ],
  "冬至·琉璃灯": [
    "琉璃八角灯",
    "梅花斗篷"
  ],
  "小寒·疏影枝": [
    "枯梅枝",
    "玄色鹤氅"
  ],
  "大寒·北海鲸": [
    "北海寒刃",
    "防风皮甲"
  ],
  "折多雪": [
    "康巴短刀",
    "红褐氆氇"
  ],
  "摩尼珠": [
    "黄铜经筒",
    "绛紫邦典"
  ],
  "霜蹄铃": [
    "铜马铃串",
    "牦牛防雨毡"
  ],
  "照雪刃": [
    "藏式长直刀",
    "白羊毛短裘"
  ],
  "玄翎甲": [
    "吐蕃短矛",
    "漆黑扎甲"
  ],
  "浣花针": [
    "牛毛银针",
    "绯红蜀锦袄"
  ],
  "鹤鸣皋": [
    "古朴铁剑",
    "青灰道袍"
  ],
  "山鬼谣": [
    "淬毒指套",
    "苗蜀短裙"
  ],
  "沧浪客": [
    "盐井短斧",
    "麻布坎肩"
  ],
  "曼陀罗": [
    "乌木象钩",
    "傣式筒裙"
  ],
  "薜荔客": [
    "药毒竹筒",
    "黑靛土布袍"
  ],
  "浪淘沙": [
    "分水钢叉",
    "短水靠衣"
  ],
  "瑶池玉": [
    "羊脂玉原石",
    "素白长袍"
  ],
  "贺兰霜": [
    "党项弯刀",
    "轻便皮甲"
  ],
  "玄水盾": [
    "西夏符咒盾",
    "暗红劲装"
  ],
  "朱明火": [
    "赤铜火球",
    "回鹘锦袍"
  ],
  "楼兰沙": [
    "大漠金纱刺",
    "驼色纱衣"
  ],
  "紧那罗": [
    "五弦曲项琵琶",
    "白底金纹胡服"
  ],
  "雪满弓": [
    "牛角反曲弓",
    "白羊毛翻领袄"
  ],
  "玉门霜": [
    "锈迹陌刀",
    "明光铠残甲"
  ],
  "浮屠影": [
    "缠手麻绳",
    "暗红缅式长裙"
  ],
  "翠微刃": [
    "双弯月缅刀",
    "深绿短打"
  ],
  "优昙华": [
    "锋利环刃",
    "金红丝绸纱丽"
  ],
  "须弥客": [
    "金刚降魔杵",
    "藏红僧袍"
  ],
  "采绿谣": [
    "葱白涂装肋差",
    "苍青短打袴裙"
  ],
  "玄冥斧": [
    "双刃战斧",
    "暗红毛领外套"
  ],
  "寒星铳": [
    "精良火绳枪",
    "深蓝厚呢大衣"
  ],
  "银羽剑": [
    "西洋刺剑",
    "亮银半身胸甲"
  ],
  "琉璃瞳": [
    "波斯新月短刀",
    "深蓝银锦袍"
  ],
  "怒海铳": [
    "短火铳",
    "航海呢大衣"
  ]
};

describe("54 侠客档案卡随身行（rebase 回归）", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("54 人 equipment 均非空且逐人含字段表兵刃/护甲真名", () => {
    expect(HERO54_PORTRAIT_PRESETS).toHaveLength(54);
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      const profile = getHero54Profile(preset.id);
      const names = (profile.equipment || []).map((i) => i.name);
      expect(names.length, preset.artNpc).toBeGreaterThan(0);
      for (const specName of SPEC_EQUIPS[preset.artNpc] || []) {
        expect(names, `${preset.artNpc} 缺 ${specName}`).toContain(specName);
      }
    }
  });

  it("全卡渲染无「尚未入册/未配」占位话术", () => {
    for (const preset of HERO54_PORTRAIT_PRESETS) {
      act(() => root.render(<Hero54ProfileCard profile={getHero54Profile(preset.id)} />));
      expect(host.textContent, preset.artNpc).not.toMatch(/尚未入册|未配/);
    }
  });

  it("随身/开局武学为空时整行不渲染", () => {
    const bare = { name: "测试", brief: "", equipment: [], starterKungfuIds: [] };
    act(() => root.render(<Hero54ProfileCard profile={bare} />));
    expect(host.textContent).not.toContain("随身");
    expect(host.textContent).not.toContain("开局武学");
    expect(host.textContent).not.toMatch(/尚未入册|未配/);
  });
});
