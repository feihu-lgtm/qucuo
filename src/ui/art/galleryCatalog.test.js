// 全图图鉴目录：收录全部美术分类、去重、文件真实存在、人物附档位变体、检索与筛选。
import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import {
  GALLERY_CATEGORIES, GALLERY_CATEGORY, GALLERY_ENTRIES, filterGallery, galleryCounts, npcTierVariants, entryUrlForTier,
} from "./galleryCatalog.js";
import { FORM_ART, ITEM_FALLBACK_ART, NPC_ART, NPC_ART_LITE, NPC_ART_PRIVATE_VARIANTS, NPC_ART_V3, QUEST_ART } from "../../domain/data/art/artManifest.js";

const fileOf = (url) => `public/${decodeURIComponent(url.replace(/^\//, ""))}`;

describe("galleryCatalog", () => {
  it("八个分类齐全，每类都有图，计数相加等于全部", () => {
    const counts = galleryCounts();
    expect(GALLERY_CATEGORIES).toEqual(["全部", "人物立绘", "清凉与变体", "据点与开场", "建筑与家园", "地宫与剧情", "百物与任务", "旁白灵兽与过客"]);
    const sum = GALLERY_CATEGORIES.slice(1).reduce((n, c) => n + counts[c], 0);
    expect(sum).toBe(counts[GALLERY_CATEGORY.ALL]);
    for (const c of GALLERY_CATEGORIES) expect(counts[c], c).toBeGreaterThan(0);
  });

  it("URL 去重，且每张图都在 public/ 里真实存在", () => {
    const urls = GALLERY_ENTRIES.map((e) => e.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) expect(existsSync(fileOf(url)), url).toBe(true);
  });

  it("人物、清凉/V3、任务、地宫、开场与旁白灵兽过客全部收录", () => {
    const counts = galleryCounts();
    expect(counts[GALLERY_CATEGORY.PORTRAIT]).toBe(NPC_ART.length);
    expect(counts[GALLERY_CATEGORY.VARIANT]).toBeGreaterThanOrEqual(NPC_ART_LITE.length + NPC_ART_V3.length);
    const titles = new Set(GALLERY_ENTRIES.map((e) => e.title));
    for (const q of QUEST_ART) expect(titles.has(q), q).toBe(true);
    expect(GALLERY_ENTRIES.some((e) => e.subtitle === "地宫·white_pagoda_crypt")).toBe(true);
    for (const f of ["start-bg.webp", "title_tianducuo_v3.webp", "intro-1.webp", "intro-2.webp", "portraits/narrator/true.webp", "portraits/pearl/beast.webp", "portraits/snowleopard/form2.webp"]) {
      expect(GALLERY_ENTRIES.some((e) => e.url.endsWith(f.split("/").map(encodeURIComponent).join("/"))), f).toBe(true);
    }
    expect(GALLERY_ENTRIES.some((e) => e.url.includes("/art/passer/"))).toBe(true);
    for (const e of GALLERY_ENTRIES) expect(e.url.startsWith("/")).toBe(true);
  });

  it("形制登记表里的每张通用物品图都能在图鉴找到", () => {
    const urls = new Set(GALLERY_ENTRIES.map((e) => e.url));
    for (const file of Object.values(ITEM_FALLBACK_ART)) expect(urls.has(`/art/item/${encodeURIComponent(file)}.webp`), file).toBe(true);
    for (const tiers of Object.values(FORM_ART)) {
      for (const files of Object.values(tiers)) {
        for (const file of files) expect(urls.has(`/art/item/${encodeURIComponent(file)}.webp`), file).toBe(true);
      }
    }
  });

  it("人物条目附档位变体，档位开关决定缩略图", () => {
    const v = npcTierVariants("雪满弓").map((x) => x.key);
    expect(v).toEqual(["normal", "lite", "v3"]);
    const entry = GALLERY_ENTRIES.find((e) => e.npc === "雪满弓" && e.category === GALLERY_CATEGORY.PORTRAIT);
    expect(entry.variants).toHaveLength(3);
    expect(entryUrlForTier(entry, "v3")).toContain(encodeURIComponent("雪满弓·v3"));
    expect(entryUrlForTier(entry, "normal")).toBe(entry.url);
  });

  it("搜索与分类筛选", () => {
    const hits = filterGallery(GALLERY_ENTRIES, { query: "雪满弓" });
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(filterGallery(GALLERY_ENTRIES, { category: GALLERY_CATEGORY.PORTRAIT, query: "雪满弓" })).toHaveLength(1);
    expect(filterGallery(GALLERY_ENTRIES, { query: "绝无此名zzz" })).toHaveLength(0);
  });

  it("私密立绘不进开局图鉴独立条目与灯箱变体选项", () => {
    const entryUrls = new Set(GALLERY_ENTRIES.map((e) => decodeURIComponent(e.url)));
    for (const [npc, privKeys] of Object.entries(NPC_ART_PRIVATE_VARIANTS)) {
      const variants = npcTierVariants(npc).map((v) => v.key);
      const portrait = GALLERY_ENTRIES.find((e) => e.npc === npc && e.category === GALLERY_CATEGORY.PORTRAIT);
      for (const k of privKeys) {
        expect(variants, `${npc} 灯箱含私密 ${k}`).not.toContain(k);
        expect(portrait?.variants?.map((v) => v.key) || [], `${npc} 条目含私密 ${k}`).not.toContain(k);
        expect(entryUrls.has(`/art/npc/${npc}·${k}.webp`), `独立条目泄漏 ${npc}·${k}`).toBe(false);
      }
    }
    expect(filterGallery(GALLERY_ENTRIES, { query: "私密_" })).toHaveLength(0);
  });
});
