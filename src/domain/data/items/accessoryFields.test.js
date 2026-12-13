import { describe, expect, it } from "vitest";
import { ensureAccessoryFields, fallbackAccessorySixDim, hasAccessoryFields } from "./accessoryFields.js";
import { CATALOG_INDEX } from "./catalog.js";
import { QUCUO_PRESET } from "../presets/qucuo.js";

describe("饰品必须有字段", () => {
  it("赌石邀帖钦定气运", () => {
    expect(fallbackAccessorySixDim("赌石邀帖", "白")).toEqual({ 气运: 1 });
    const starter = (QUCUO_PRESET.inv || QUCUO_PRESET.char?.inv || []).find?.((i) => i?.name === "赌石邀帖");
    if (starter) expect(hasAccessoryFields(starter)).toBe(true);
  });
  it("按字眼挑一维、按品阶给点数，同名同档结果不变", () => {
    expect(fallbackAccessorySixDim("界石下的土", "白")).toEqual({ 体魄: 1 });
    expect(fallbackAccessorySixDim("羊脂玉坠", "紫")).toEqual({ 悟性: 3 });
    expect(fallbackAccessorySixDim("无名小物", "蓝")).toEqual(fallbackAccessorySixDim("无名小物", "蓝"));
  });
  it("只补缺，不覆盖已有字段，不碰别的物类", () => {
    const has = { name: "旧护身符", category: "accessory", quality: "绿", effect: { immuneControl: true } };
    expect(ensureAccessoryFields(has)).toBe(has);
    const sword = { name: "铁剑", category: "weapon", quality: "白" };
    expect(ensureAccessoryFields(sword)).toBe(sword);
    expect(ensureAccessoryFields({ name: "红线", category: "accessory", quality: "白" }).sixDim).toBeTruthy();
  });
  it("图鉴里的饰品个个有字段", () => {
    const bare = Object.values(CATALOG_INDEX).filter((x) => x?.category === "accessory" && !hasAccessoryFields(x));
    expect(bare.map((x) => x.name)).toEqual([]);
  });
});
