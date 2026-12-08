import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BUILDING_ART,
  BUILDING_ID_ART,
  HOME_ART,
  ITEM_ART,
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
} from "./artManifest.js";
import { QUCUO_MAP } from "../map/qucuoMap.js";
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
    const files = new Set([...ITEM_ART, ...Object.values(ITEM_NAME_ART)].map((name) => `${name}.webp`));
    expect(readdirSync("public/art/item").sort()).toEqual([...files].sort());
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

  it("随从变体第一批（63 张）：苏唐 27、呼延雪 27、白栖雪 +9 与私密表双向齐全", () => {
    const MOODS = ["委屈", "害羞", "开心", "得意", "思念", "惊讶", "撒娇", "犯困", "生气", "紧张"];
    const FESTIVALS = ["春节", "元宵", "花朝", "端午", "七夕", "中秋", "重阳", "冬至", "腊八", "生辰"];
    const PRIVATE_MAP = {
      苏唐: ["深夜温柔", "清晨", "温泉", "烛影丝带", "蒙眼", "闺房红纱", "雨夜"],
      呼延雪: ["冰丝缠腰", "深夜温柔", "清晨", "温泉", "蒙眼", "闺房白纱", "雪夜微醺"],
      白栖雪: ["深夜温柔", "清晨", "温泉", "蒙眼", "银丝缠肩", "闺房白纱", "雪夜微醺"],
    };

    for (const npc of ["苏唐", "呼延雪"]) {
      const table = NPC_ART_VARIANTS[npc];
      expect(Object.keys(table)).toHaveLength(27);
      for (const m of MOODS) expect(table[`心情_${m}`]).toBe(`${npc}·心情_${m}`);
      for (const fest of FESTIVALS) expect(table[`节日_${fest}`]).toBe(`${npc}·节日_${fest}`);
    }
    expect(NPC_ART_VARIANTS["白栖雪"]["心情_撒娇"]).toBe("白栖雪·心情_撒娇");
    expect(NPC_ART_VARIANTS["白栖雪"]["节日_生辰"]).toBe("白栖雪·节日_生辰");
    expect(Object.keys(NPC_ART_VARIANTS["白栖雪"])).toHaveLength(27 + 9);

    for (const [npc, privNames] of Object.entries(PRIVATE_MAP)) {
      const privKeys = privNames.map((k) => `私密_${k}`);
      expect(NPC_ART_PRIVATE_VARIANTS[npc]).toEqual(privKeys);
      for (const k of privKeys) {
        expect(NPC_ART_VARIANTS[npc][k], `${npc}·${k}`).toBe(`${npc}·${k}`);
        expect(existsSync(webpFile("npc", `${npc}·${k}`)), `${npc}·${k}`).toBe(true);
      }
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
