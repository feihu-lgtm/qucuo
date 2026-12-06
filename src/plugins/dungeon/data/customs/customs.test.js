// 十九家风俗包校验器+守卫（设计稿 §6.4 + 调度铁律③）：
// 1. 结构齐备：阶段/必备席面/禁忌/礼乐/压轴倾向五键全，喜事白事双侧；
// 2. 必备席面全部在物品名录（makeNamedItem 可实例化）——验收「19 包必备菜全在名录」；
// 3. 种子非正文锁：stageSeeds/musicSeeds/climaxLeans 一律 ≤14 字短词组、无句读标点——
//    任何字段不得作玩家可见正文直出，只作提示词种子与确定性校验数据；
// 4. 禁忌只取已知键（荤腥/辣/酒），与 culinaryProfile dishTasteFacts 三性判定对齐；
// 5. id 唯一、faction 落真实据点/势力（二十三权威势力圈或城镇据点）。
import { describe, it, expect } from "vitest";
import { CUSTOMS, customsFor } from "./index.js";
import { makeNamedItem } from "../../../../domain/data/items/catalog.js";

const KNOWN_TABOOS = new Set(["荤腥", "辣", "酒"]);
const SENTENCE_RE = /[。！？；：，、…—]/;
const SEED_MAX_LEN = 14;
const REAL_FACTIONS = new Set([
  "鱼定村", "鱼定土司府", "锦官城", "天都镇", "雪山派", "青城派", "峨眉派", "蜀南唐堡",
  "丐帮三星分舵", "黑风寨", "康巴马帮", "玉泉寨", "喇嘛庙", "萨迦世家", "古象雄苯门",
  "欢喜教", "百花门", "五仙教", "三星派", "丹霞城", "焚风渡", "风月所", "唐门", "唐门二房",
]);

describe("十九家风俗包·结构与名录校验器", () => {
  it("恰 19 包、id 唯一、势力真实", () => {
    expect(CUSTOMS.length).toBe(19);
    expect(new Set(CUSTOMS.map((c) => c.id)).size).toBe(19);
    for (const c of CUSTOMS) {
      expect(REAL_FACTIONS.has(c.faction), `${c.id} faction`).toBe(true);
      for (const a of c.aliases || []) expect(REAL_FACTIONS.has(a), `${c.id} alias ${a}`).toBe(true);
    }
  });
  it("每包喜事/白事五键齐备非空", () => {
    for (const c of CUSTOMS) {
      for (const side of ["feast", "funeral"]) {
        const s = c[side];
        expect(s, `${c.id}.${side}`).toBeTruthy();
        expect(s.stageSeeds.length).toBeGreaterThan(0);
        expect(s.banquet.length).toBeGreaterThan(0);
        expect(s.musicSeeds.length).toBeGreaterThan(0);
        expect(s.climaxLeans.length).toBeGreaterThan(0);
        expect(Array.isArray(s.taboos)).toBe(true);
      }
    }
  });
  it("必备席面全部在物品名录（makeNamedItem 可实例化）", () => {
    for (const c of CUSTOMS) {
      for (const side of ["feast", "funeral"]) {
        for (const item of c[side].banquet) {
          expect(makeNamedItem(item), `${c.id}.${side} 必备席面「${item}」不在名录`).toBeTruthy();
        }
      }
    }
  });
  it("种子非正文锁：短词组、无句读标点（提示词种子不得直出正文）", () => {
    for (const c of CUSTOMS) {
      for (const side of ["feast", "funeral"]) {
        for (const key of ["stageSeeds", "musicSeeds", "climaxLeans"]) {
          for (const seed of c[side][key]) {
            expect(typeof seed).toBe("string");
            expect(seed.length, `${c.id}.${side}.${key}「${seed}」超 ${SEED_MAX_LEN} 字`).toBeLessThanOrEqual(SEED_MAX_LEN);
            expect(SENTENCE_RE.test(seed), `${c.id}.${side}.${key}「${seed}」带句读——种子不是正文`).toBe(false);
          }
        }
      }
    }
  });
  it("禁忌只取已知键（荤腥/辣/酒）", () => {
    for (const c of CUSTOMS) {
      for (const side of ["feast", "funeral"]) {
        for (const t of c[side].taboos) expect(KNOWN_TABOOS.has(t), `${c.id}.${side} 未知禁忌「${t}」`).toBe(true);
      }
    }
    // 喇嘛庙双线严禁荤腥（设计稿 §6.4 硬禁忌）——后厨全素斋的事实源
    const lama = customsFor("喇嘛庙");
    expect(lama.feast.taboos).toContain("荤腥");
    expect(lama.funeral.taboos).toContain("荤腥");
  });
  it("customsFor 查询：正名与别名同包，查无返 null", () => {
    expect(customsFor("青城派")?.id).toBe("qingcheng_emei");
    expect(customsFor("峨眉派")?.id).toBe("qingcheng_emei");
    expect(customsFor("焚风渡")?.id).toBe("danxia");
    expect(customsFor("风月所")?.id).toBe("danxia");
    expect(customsFor("不存在的势力")).toBeNull();
  });
});
