import { describe, expect, it } from "vitest";
import { parseSquareBatch, applySquareBatch, consumeArrival, resetForDay } from "./mapSquares.js";

describe("地图预跑回复被截断时捞回完整据点", () => {
  const truncated = '```json\n[{"name":"打箭炉","desc":"峡谷雄城，水车铁炉昼夜轰鸣。","lookText":"折多河穿城而过。"},'
    + '{"name":"丹霞城","desc":"赤岩上的城，{括号}也不怕。","encounterName":"次仁"},'
    + '{"name":"焚风渡","desc":"渡口风大，单衣修士';

  it("整批 JSON 解析失败时，前两个写完的据点照样捞回，半截的第三个丢弃", () => {
    const parsed = parseSquareBatch(truncated);
    expect(parsed.map((p) => p.name)).toEqual(["打箭炉", "丹霞城"]);
    expect(parsed[1].desc).toContain("{括号}");
  });

  it("捞回的据点入库，applySquareBatch 返回入库名单，半截那个不在其中", () => {
    resetForDay();
    const skeletons = { 打箭炉: { item: null, encounter: null }, 丹霞城: { item: null, encounter: null }, 焚风渡: { item: null, encounter: null } };
    const stored = applySquareBatch(25, parseSquareBatch(truncated), skeletons);
    expect(stored).toEqual(["打箭炉", "丹霞城"]);
    expect(consumeArrival("打箭炉", 25).desc).toContain("峡谷雄城");
    expect(consumeArrival("焚风渡", 25).desc).toBeNull();
  });

  it("完整回复照旧整批解析", () => {
    expect(parseSquareBatch('[{"name":"雅江","desc":"西蜀锁钥。"}]')).toEqual([{ name: "雅江", desc: "西蜀锁钥。" }]);
  });
});
