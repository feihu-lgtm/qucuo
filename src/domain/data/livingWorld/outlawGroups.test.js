import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { HAN_POOL, KHAM_POOL, OUTLAW_BY_ID, OUTLAW_GROUPS, outlawGroupsAt } from "./outlawGroups.js";
import { FACTIONS } from "../map/factions.js";
import { BLACKMARKET_KNOWN_ROOMS } from "../../rules/world/blackMarketKnown.js";

const CRIME_IDS = ["ruffian", "robbery", "oppress", "harass", "pickpocket", "coerce"];
const MINOR_RE = /童|娃|孩|丫头|稚|少年|少女|小姑娘|小牧|学徒/;
const districtDir = fileURLToPath(new URL("../../../content/residentGroup/", import.meta.url));
const DISTRICTS = readdirSync(districtDir).filter((f) => f.endsWith(".js")).map((f) => f.replace(/\.js$/, ""));

describe("十二路川康暗流", () => {
  it("十二路齐全，恶行类型都落在既有类型里", () => {
    expect(OUTLAW_GROUPS).toHaveLength(12);
    expect(new Set(OUTLAW_GROUPS.map((o) => o.label)).size).toBe(12);
    for (const o of OUTLAW_GROUPS) {
      expect(o.crimes.length).toBeGreaterThan(0);
      for (const c of o.crimes) expect(CRIME_IDS).toContain(c);
      expect(o.bases.length).toBeGreaterThan(0);
    }
  });
  it("暗流据点都是真实据点；全部据点都能抽到过路暗流", () => {
    for (const o of OUTLAW_GROUPS) for (const b of o.bases) expect(DISTRICTS).toContain(b);
    for (const d of DISTRICTS) expect(outlawGroupsAt(d).length).toBeGreaterThan(0);
  });
  it("敌对势力是正名，暗流宿怨互相指认，黑市识路旗真实存在", () => {
    const names = FACTIONS.map((f) => f.name);
    const flags = new Set(Object.values(BLACKMARKET_KNOWN_ROOMS));
    for (const o of OUTLAW_GROUPS) {
      for (const r of o.rivals) expect(names).toContain(r);
      for (const f of o.feuds) expect(OUTLAW_BY_ID[f].feuds).toContain(o.id);
      if (o.blackMarketFlag) expect(flags.has(o.blackMarketFlag)).toBe(true);
    }
  });
  it("名池与描述不含年龄违禁词", () => {
    const text = [...HAN_POOL.surnames, ...HAN_POOL.nicknames, ...KHAM_POOL.surnames, ...KHAM_POOL.nicknames,
      ...OUTLAW_GROUPS.flatMap((o) => [o.label, o.kind, o.lore])].join(" ");
    expect(MINOR_RE.test(text)).toBe(false);
  });
});
