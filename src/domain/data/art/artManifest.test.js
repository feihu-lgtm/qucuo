import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BUILDING_ART,
  BUILDING_ID_ART,
  FORM_ART,
  HOME_ART,
  ITEM_ART,
  ITEM_FALLBACK_ART,
  ITEM_NAME_ART,
  MAP_ART,
  NPC_ART,
  NPC_ART_PRIVATE_VARIANTS,
  NPC_ART_VARIANTS, NPC_ART_LITE,
  NPC_ART_V3,
  OUTLAW_ART,
  PLACE_ART,
  QUEST_ART,
  ROOM_ART,
  SUTANG_V3_INTIMATE,
} from "./artManifest.js";
import { QUCUO_MAP } from "../map/qucuoMap.js";
import { FORM_BY_ID, TIER_BANDS } from "../items/itemForms.js";
import { BUILDING_TYPE, getBuildingsForLocation } from "../buildings/qucuoBuildings.js";
import { HOMESTEAD_FEATURES } from "../../rules/map/homestead.js";
import { getInnerRoom } from "../../rules/map/innerMap.js";
import { passerRolesOf } from "../npc/randomPassers.js";
import { FACTIONS } from "../map/factions.js";
import { QUCUO_PRESET } from "../presets/qucuo.js";
import snowlandItems from "../../../content/item/snowland-sects-1.js";
import { OUTLAW_LOOKS } from "../livingWorld/outlawLooks.js";
import { DEFAULT_CONTENT_PACKS } from "../../../content/index.js";

const webpFile = (kind, name) => `public/art/${kind}/${name}.webp`;

describe("美术素材登记表", () => {
  it("登记的据点都是真实存在的外层据点，文件都在 public/art/place", () => {
    for (const [name, f] of Object.entries(PLACE_ART)) {
      expect(QUCUO_MAP[name], name).toBeTruthy();
      expect(existsSync(webpFile("place", f)), webpFile("place", f)).toBe(true);
    }
  });

  it("25 个外层据点的头图都已入库", () => {
    expect(Object.keys(PLACE_ART).sort()).toEqual(Object.keys(QUCUO_MAP).sort());
  });

  it("建筑类型图、个别建筑专图、家园设施图的键都对得上游戏数据，文件都在", () => {
    const types = new Set(Object.values(BUILDING_TYPE));
    const ids = new Set(Object.keys(QUCUO_MAP).flatMap((d) => getBuildingsForLocation(d).map((b) => b.id)));
    const homeIds = new Set(Object.values(HOMESTEAD_FEATURES).flatMap((h) => h.features.map((f) => f.id)));
    for (const [k, f] of Object.entries(BUILDING_ART)) { expect(types.has(k), k).toBe(true); expect(existsSync(webpFile("building", f)), f).toBe(true); }
    for (const [k, f] of Object.entries(BUILDING_ID_ART)) { expect(ids.has(k), k).toBe(true); expect(existsSync(webpFile("building", f)), f).toBe(true); }
    for (const [k, f] of Object.entries(HOME_ART)) { expect(homeIds.has(k), k).toBe(true); expect(existsSync(webpFile("building", f)), f).toBe(true); }
    if (MAP_ART) expect(existsSync(webpFile("map", MAP_ART))).toBe(true);
  });

  it("内层房间图对应真实房间，目录内每张图都有映射", () => {
    const files = new Set();
    for (const [district, rooms] of Object.entries(ROOM_ART)) {
      for (const [room, file] of Object.entries(rooms)) {
        expect(getInnerRoom(district, room), `${district}·${room}`).toBeTruthy();
        files.add(`${file}.webp`);
      }
    }
    expect(readdirSync("public/art/room").sort()).toEqual([...files].sort());
  });

  it("NPC 头像、物品图标、任务插图登记表均非空且对应 .webp 文件全部存在", () => {
    expect(NPC_ART.length).toBeGreaterThanOrEqual(260);
    expect(ITEM_ART.length).toBe(36);
    expect(QUEST_ART.length).toBeGreaterThanOrEqual(81);
    for (const name of NPC_ART) expect(existsSync(webpFile("npc", name)), name).toBe(true);
    for (const key of ITEM_ART) expect(existsSync(webpFile("item", key)), key).toBe(true);
    for (const id of QUEST_ART) expect(existsSync(webpFile("quest", id)), id).toBe(true);
  });

  it("恶徒立绘登记与 OUTLAW_LOOKS 双向无多无缺，文件全在且目录无散件", () => {
    const lookIds = OUTLAW_LOOKS.map((l) => l.id).sort();
    expect([...OUTLAW_ART].sort(), "登记 ↔ LOOKS 双向对齐").toEqual(lookIds);
    expect(new Set(OUTLAW_ART).size).toBe(54);
    for (const id of OUTLAW_ART) expect(existsSync(webpFile("outlaw", id)), id).toBe(true);
    expect(readdirSync("public/art/outlaw").sort()).toEqual(OUTLAW_ART.map((id) => `${id}.webp`).sort());
  });

  it("雪域具名物品都有专图，物品目录只含已登记的专图和类别图", () => {
    for (const { name, quality } of Object.values(snowlandItems.item)) {
      const file = ITEM_NAME_ART[`${name}:${quality}`] ?? ITEM_NAME_ART[name];
      expect(file, name).toBeTruthy();
    }
    const formFiles = Object.values(FORM_ART).flatMap((tiers) => Object.values(tiers).flat());
    const files = new Set([...ITEM_ART, ...formFiles, ...Object.values(ITEM_FALLBACK_ART), ...Object.values(ITEM_NAME_ART)].map((name) => `${name}.webp`));
    expect(readdirSync("public/art/item").sort()).toEqual([...files].sort());
  });

  it("形制图登记：键是已定义的形制，档位只用凡精珍，登记的文件都在目录里", () => {
    for (const [form, tiers] of Object.entries(FORM_ART)) {
      expect(FORM_BY_ID[form], form).toBeTruthy();
      for (const [band, list] of Object.entries(tiers)) {
        expect(TIER_BANDS, `${form} 的档位 ${band}`).toContain(band);
        expect(list.length, `${form}·${band} 不能是空表`).toBeGreaterThan(0);
        for (const file of list) expect(existsSync(webpFile("item", file)), `${form}·${band}·${file}`).toBe(true);
      }
    }
    for (const [cat, file] of Object.entries(ITEM_FALLBACK_ART)) expect(existsSync(webpFile("item", file)), `${cat} 兜底图`).toBe(true);
    // 旧 36 张通用图全部已经作为某个形制的凡档在用，不留无人认领的散件
    const used = new Set(Object.values(FORM_ART).flatMap((tiers) => Object.values(tiers).flat()));
    for (const key of ITEM_ART) expect(used.has(key), key).toBe(true);
  });

  it("开局预设里的每位 NPC 都能按游戏显示名找到立绘", () => {
    for (const { name } of QUCUO_PRESET.room.npcs) {
      expect(NPC_ART.includes(name) && existsSync(webpFile("npc", name)), name).toBe(true);
    }
  });

  it("立绘变体表：只给已有主立绘的 NPC 配变体，文件名为「名字·键」且都在 public/art/npc", () => {
    for (const [npc, variants] of Object.entries(NPC_ART_VARIANTS)) {
      expect(NPC_ART.includes(npc), `${npc} 无默认主立绘`).toBe(true);
      for (const [key, file] of Object.entries(variants)) {
        expect(file, `${npc}·${key}`).toBe(`${npc}·${key}`);
        expect(existsSync(webpFile("npc", file)), file).toBe(true);
      }
    }
  });

  it("覆盖率硬门禁：public/art/npc 与 quest 目录里每张图都必须登记——有图未登记即缺口", () => {
    const npcFiles = readdirSync("public/art/npc").filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5));
    const questFiles = readdirSync("public/art/quest").filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5));
    const variantFiles = new Set(Object.values(NPC_ART_VARIANTS).flatMap((t) => Object.values(t)));
    const liteFiles = new Set(NPC_ART_LITE.map((n) => `${n}·lite`));
    const v3Files = new Set(NPC_ART_V3.map((n) => `${n}·v3`));
    for (const f of npcFiles) expect(NPC_ART.includes(f) || variantFiles.has(f) || liteFiles.has(f) || v3Files.has(f), `npc/${f} 有图未登记`).toBe(true);
    for (const f of questFiles) expect(QUEST_ART.includes(f), `quest/${f} 有图未登记`).toBe(true);
  });

  it("第二波立绘：17 人常服登记、苏唐 lite/v3、苏酥 v3 登记与 20 个文件双向无多无缺", () => {
    const WAVE2_NORMAL = [
      "苏唐", "苏酥", "阿姆曲珍", "孟三娘", "冷霜华", "格桑旺姆", "鲁大碗", "江半渡", "谢竹溪",
      "巴特尔", "扎西铁肩", "白砚舟", "贡布桑", "阿卜杜", "醉半城", "唐无味", "古玄衣",
    ];
    const WAVE2_LITE = ["苏唐"];
    const WAVE2_V3 = ["苏唐", "苏酥"];
    expect(new Set(WAVE2_NORMAL).size).toBe(17);
    for (const n of WAVE2_NORMAL) expect(NPC_ART.filter((x) => x === n), `${n} 常服登记一次`).toHaveLength(1);
    for (const n of WAVE2_LITE) expect(NPC_ART_LITE, n).toContain(n);
    for (const n of WAVE2_V3) expect(NPC_ART_V3, n).toContain(n);
    expect(NPC_ART_LITE).not.toContain("苏酥");
    const registered = [
      ...WAVE2_NORMAL, ...WAVE2_LITE.map((n) => `${n}·lite`), ...WAVE2_V3.map((n) => `${n}·v3`),
    ].map((f) => `${f}.webp`).sort();
    expect(registered).toHaveLength(20);
    const registeredVariantFiles = new Set(Object.values(NPC_ART_VARIANTS).flatMap((t) => Object.values(t)).map((f) => `${f}.webp`));
    const onDisk = readdirSync("public/art/npc").filter((f) => !registeredVariantFiles.has(f) && (/^(苏唐|苏酥)(·|\.)/.test(f) || WAVE2_NORMAL.includes(f.slice(0, -5))));
    expect(onDisk.sort(), "登记 ↔ 文件").toEqual(registered);
    for (const f of registered) expect(f, "NFC 文件名").toBe(f.normalize("NFC"));
  });

  it("随从变体第一批：五位女随从各 27 与苏唐全套 82 变体、私密表双向齐全", () => {
    for (const npc of ["余味", "梅朵", "龙汐月", "燕绾烟"]) {
      const table = NPC_ART_VARIANTS[npc];
      const keys = Object.keys(table);
      expect(keys, npc).toHaveLength(27);
      expect(keys.filter((k) => k.startsWith("心情_")), `${npc} 心情`).toHaveLength(10);
      expect(keys.filter((k) => k.startsWith("节日_")), `${npc} 节日`).toHaveLength(10);
      const privKeys = keys.filter((k) => k.startsWith("私密_"));
      expect(privKeys, `${npc} 私密`).toHaveLength(7);
      expect(NPC_ART_PRIVATE_VARIANTS[npc], `${npc} 私密门控`).toEqual(privKeys);
      for (const k of keys) {
        expect(table[k], `${npc}·${k}`).toBe(`${npc}·${k}`);
        expect(existsSync(webpFile("npc", `${npc}·${k}`)), `${npc}·${k}`).toBe(true);
      }
    }
    const huTable = NPC_ART_VARIANTS["呼延雪"];
    const huKeys = Object.keys(huTable);
    expect(huKeys, "呼延雪 总变体数").toHaveLength(27 + 45 + 10);
    expect(huKeys.filter((k) => k.startsWith("心情_")), "呼延雪 心情").toHaveLength(10);
    expect(huKeys.filter((k) => k.startsWith("节日_")), "呼延雪 节日").toHaveLength(10);
    expect(huKeys.filter((k) => k.startsWith("通用_")), "呼延雪 通用公开变体").toHaveLength(10);
    expect(huKeys.filter((k) => k.startsWith("私密_")), "呼延雪 私密").toHaveLength(7 + 45);
    expect(NPC_ART_PRIVATE_VARIANTS["呼延雪"], "呼延雪 私密门控").toEqual(huKeys.filter((k) => k.startsWith("私密_")));
    for (const k of huKeys) {
      expect(huTable[k], `呼延雪·${k}`).toBe(`呼延雪·${k}`);
      expect(existsSync(webpFile("npc", `呼延雪·${k}`)), `呼延雪·${k}`).toBe(true);
    }
    const heTable = NPC_ART_VARIANTS["何雨谢"];
    const heKeys = Object.keys(heTable);
    expect(heKeys, "何雨谢 总变体数").toHaveLength(27);
    expect(heKeys.filter((k) => k.startsWith("日常_")), "何雨谢 日常").toHaveLength(10);
    expect(heKeys.filter((k) => k.startsWith("威仪_")), "何雨谢 威仪").toHaveLength(1);
    expect(heKeys.filter((k) => k.startsWith("武学_")), "何雨谢 武学").toHaveLength(3);
    expect(heKeys.filter((k) => k.startsWith("岁时_")), "何雨谢 岁时").toHaveLength(4);
    expect(heKeys.filter((k) => k.startsWith("私密_")), "何雨谢 私密").toHaveLength(9);
    expect(NPC_ART_PRIVATE_VARIANTS["何雨谢"], "何雨谢 私密门控").toEqual(heKeys.filter((k) => k.startsWith("私密_")));
    for (const k of heKeys) {
      expect(heTable[k], `何雨谢·${k}`).toBe(`何雨谢·${k}`);
      expect(existsSync(webpFile("npc", `何雨谢·${k}`)), `何雨谢·${k}`).toBe(true);
    }
    const tangTable = NPC_ART_VARIANTS["苏唐"];
    const tangKeys = Object.keys(tangTable);
    expect(tangKeys, "苏唐 总变体数").toHaveLength(82);
    expect(tangKeys.filter((k) => k.startsWith("心情_")), "苏唐 心情").toHaveLength(10);
    expect(tangKeys.filter((k) => k.startsWith("节日_")), "苏唐 节日").toHaveLength(10);
    expect(tangKeys.filter((k) => k.startsWith("私密_")), "苏唐 私密").toHaveLength(36);
    expect(NPC_ART_PRIVATE_VARIANTS["苏唐"], "苏唐 私密门控").toHaveLength(36);
    expect(NPC_ART_PRIVATE_VARIANTS["苏唐"][0]).toBe("私密_头一口");
    expect(SUTANG_V3_INTIMATE).toHaveLength(18);
    expect(tangTable["战时"]).toBe("苏唐·战时");
    expect(tangTable["生辰"]).toBe("苏唐·生辰");
    for (const k of tangKeys) {
      expect(tangTable[k], `苏唐·${k}`).toBe(`苏唐·${k}`);
      expect(existsSync(webpFile("npc", `苏唐·${k}`)), `苏唐·${k}`).toBe(true);
    }
    expect(Object.keys(NPC_ART_VARIANTS["白栖雪"])).toHaveLength(27 + 9);
    expect(NPC_ART_PRIVATE_VARIANTS["白栖雪"]).toHaveLength(9);
    for (const k of NPC_ART_PRIVATE_VARIANTS["白栖雪"]) {
      expect(NPC_ART_VARIANTS["白栖雪"][k], `白栖雪·${k}`).toBe(`白栖雪·${k}`);
      expect(existsSync(webpFile("npc", `白栖雪·${k}`)), `白栖雪·${k}`).toBe(true);
    }
    for (const [npc, privKeys] of Object.entries(NPC_ART_PRIVATE_VARIANTS)) {
      for (const k of privKeys) {
        expect(Object.hasOwn(NPC_ART_VARIANTS[npc] || {}, k), `${npc} 私密键 ${k} 须在变体表内`).toBe(true);
      }
    }
  });

  it("十五位厨侠与苏唐、苏酥都是游戏里真实常驻 NPC", () => {
    const residents = new Set(DEFAULT_CONTENT_PACKS.flatMap((p) => Object.values(p?.residentGroup || {}).flat()).map((r) => r?.name));
    for (const n of ["苏唐", "苏酥", "阿姆曲珍", "孟三娘", "冷霜华", "格桑旺姆", "鲁大碗", "江半渡", "谢竹溪",
      "巴特尔", "扎西铁肩", "白砚舟", "贡布桑", "阿卜杜", "醉半城", "唐无味", "古玄衣"]) expect(residents.has(n), n).toBe(true);
  });

  it("每日过路人的身份模板与 WebP 立绘一一对应，随机性别各有一张", () => {
    const roles = new Set(["鱼定村", "散人", ...FACTIONS.map(({ name }) => name)].flatMap(passerRolesOf));
    const keys = [...new Set([...roles].flatMap(({ art, gender }) => gender
      ? [`passer-${art}`] : [`passer-${art}-male`, `passer-${art}-female`]))];
    expect(readdirSync("public/art/passer").sort()).toEqual(keys.map((key) => `${key}.webp`).sort());
  });
});

describe("素材目录体积", () => {
  it("public/art 下只放 webp，单张不超过 400KB（舆图底卷除外），避免原尺寸 png 拖慢加载", () => {
    for (const kind of readdirSync("public/art")) {
      const entry = `public/art/${kind}`;
      if (statSync(entry).isFile()) {
        expect(kind.endsWith(".webp"), kind).toBe(true);
        expect(statSync(entry).size, kind).toBeLessThan(400 * 1024);
        continue;
      }
      for (const name of readdirSync(entry)) {
        expect(name.endsWith(".webp"), `${kind}/${name}`).toBe(true);
        if (kind !== "map") expect(statSync(`${entry}/${name}`).size, `${kind}/${name}`).toBeLessThan(400 * 1024);
      }
    }
  });
});
