// 十二宫分房型内置进房描写变体池守卫：覆盖全部地宫与房型、同格确定性、跨格多变、
// 未知地宫回退，以及标点、年龄字样、写实忌讳、陷阱箱不剧透与战斗房不提前现身约束。
import { describe, expect, it } from "vitest";
import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { ROOM_KIND_LABEL } from "./dungeonNarrator.js";
import { pickRoomProse } from "./roomProsePool.js";

const DISTRICTS = Object.keys(DUNGEON_DISTRICTS_ALL);
const KINDS = Object.keys(ROOM_KIND_LABEL);
const AGE_RE = /成年|未成年|年龄|年纪|岁|年方|年迈|年老|年轻|年少|少年|少女|孩童|童子|幼童|小孩|孩子|儿童|婴儿|青年|中年|老年|老人|老头|老汉|老翁|老妇|老妪|老太|老者|老僧|老道|老机师|老掌柜/;
const TABOO_RE = /显灵|法术|符箓|咒语|神迹|神力|鬼魂|鬼影|女鬼|水鬼|阴魂|冤魂|厉鬼|亡魂|幽灵|蛊术|蛊虫|邪法|成精|蛇精|妖物|妖气|妖媚|幻形|幻术|法阵|阵法/;
const FAIR_GLOOM_RE = /阴森|森冷|阴冷|惨白|血腥|枯骨/;
const TRAP_SPOILER_RE = /陷阱|机关|毒针|暗箭|暗弩|假箱|圈套|埋伏|暗簧|弹开|炸开|呛粉|面粉/;
const COMBAT_EMERGE_RE = /冲出|跳出|现身|杀出|扑来|扑出|拦住|挡住|持刀相向|拔刀相向|拔剑相向|喝道|冷笑/;
const STYLE_FORBID_RE = /[:：—“”()（）]|\p{Extended_Pictographic}/u;

function sampleAll(districtKey, roomKind) {
  const seen = new Set();
  for (let i = 0; i < 60; i += 1) {
    seen.add(pickRoomProse({ districtKey, roomKind, seed: `s-${i}`, x: i % 13, y: (i * 3) % 13, roomName: `格${i}` }));
  }
  return [...seen];
}

describe("pickRoomProse 十二宫分房型描写池", () => {
  it("全部地宫 × 全部房型均确定性返回且至少包含两条不同变体", () => {
    for (const districtKey of DISTRICTS) {
      for (const roomKind of KINDS) {
        const a = pickRoomProse({ districtKey, roomKind, seed: "fixed", x: 3, y: 7, roomName: "甲室" });
        const b = pickRoomProse({ districtKey, roomKind, seed: "fixed", x: 3, y: 7, roomName: "甲室" });
        expect(a, `${districtKey}.${roomKind}`).toBeTruthy();
        expect(a).toBe(b);
        expect(sampleAll(districtKey, roomKind).length, `${districtKey}.${roomKind} 变体数`).toBeGreaterThanOrEqual(2);
      }
    }
    for (const extraKind of ["wife_stall", "specialty_trade"]) {
      expect(sampleAll("村口大集", extraKind).length, `村口大集.${extraKind} 变体数`).toBeGreaterThanOrEqual(2);
    }
  });

  it("全池文案严守标点、年龄字样、写实忌讳、陷阱箱不点破与战斗房不现身", () => {
    for (const districtKey of DISTRICTS) {
      const kinds = districtKey === "村口大集" ? [...KINDS, "wife_stall", "specialty_trade"] : KINDS;
      for (const roomKind of kinds) {
        for (const line of sampleAll(districtKey, roomKind)) {
          expect(line, `${districtKey}.${roomKind}`).not.toMatch(STYLE_FORBID_RE);
          expect(line, `${districtKey}.${roomKind}`).not.toMatch(AGE_RE);
          expect(line, `${districtKey}.${roomKind}`).not.toMatch(TABOO_RE);
          expect(line.endsWith("。"), `${districtKey}.${roomKind} 句号收尾`).toBe(true);
          if (districtKey === "村口大集") expect(line, line).not.toMatch(FAIR_GLOOM_RE);
          if (roomKind === "trap_chest") expect(line, line).not.toMatch(TRAP_SPOILER_RE);
          if (roomKind === "combat") expect(line, line).not.toMatch(COMBAT_EMERGE_RE);
        }
      }
    }
  });

  it("未知地宫与缺省房型平滑回退到通用句", () => {
    for (const roomKind of KINDS) {
      const text = pickRoomProse({ districtKey: "无此地宫", roomKind });
      expect(text, roomKind).toBeTruthy();
      expect(text).not.toMatch(STYLE_FORBID_RE);
    }
    expect(pickRoomProse({ districtKey: "白塔地宫", roomKind: "checkpoint" })).toBeTruthy();
    expect(pickRoomProse()).toBeTruthy();
  });
});
