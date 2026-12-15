import { afterEach, describe, expect, it } from "vitest";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { GALLERY_CATEGORY, GALLERY_ENTRIES, entryUrlForTier, npcTierVariants } from "./galleryCatalog.js";
import { makeTransientOutlaw } from "../../domain/rules/livingWorld/streetCrime.js";
import { OUTLAW_BY_ID } from "../../domain/data/livingWorld/outlawGroups.js";
import { createRng } from "../../utils/rng.js";
import {
  npcDisplayArtUrl,
  buildingArtUrl,
  formArtKey,
  districtOfRoomLine,
  homeArtUrl,
  itemArtUrl,
  mapArtUrl,
  narratorArtUrl,
  npcArtUrl,
  placeArtUrl,
  questArtUrl,
  roomArtUrl,
} from "./art.js";

describe("按字段查图", () => {
  it("据点按外层名查图，没登记的返回 null", () => {
    expect(placeArtUrl("鱼定村")).toMatch(/art\/place\/L01\.webp$/);
    expect(placeArtUrl("不存在的地方")).toBeNull();
  });

  it("内层房间按所属据点查专图，不把同名房间或建筑当作场景", () => {
    expect(roomArtUrl("打箭炉", "折多索桥")).toBe("/art/room/dajianlu-04.webp");
    expect(roomArtUrl("丹霞城", "折多索桥")).toBeNull();
    expect(roomArtUrl("打箭炉", "榷茶官栈")).toBeNull();
  });

  it("建筑先查个别专图，再查类型图，都没有返回 null", () => {
    const byId = { hot_spring: "B-hotspring" };
    const byType = { hospital: "B05-hospital" };
    expect(buildingArtUrl({ id: "hot_spring", type: "hospital" }, { byId, byType })).toMatch(/B-hotspring\.webp$/);
    expect(buildingArtUrl({ id: "clinic", type: "hospital" }, { byId, byType })).toMatch(/B05-hospital\.webp$/);
    expect(buildingArtUrl({ id: "x", type: "inn" }, { byId, byType })).toBeNull();
    expect(buildingArtUrl(null)).toBeNull();
  });

  it("家园设施与舆图底卷没登记时返回 null", () => {
    expect(homeArtUrl("cooking", {})).toBeNull();
    expect(homeArtUrl("cooking", { cooking: "B09-cooking" })).toMatch(/building\/B09-cooking\.webp$/);
    expect(mapArtUrl(null)).toBeNull();
  });

  it("主栏地名行归到外层据点名", () => {
    expect(districtOfRoomLine("    鱼定村")).toBe("鱼定村");
    expect(districtOfRoomLine("    鱼定村·歇马居")).toBe("鱼定村");
    expect(districtOfRoomLine("    天都镇（马车）")).toBe("天都镇");
    expect(districtOfRoomLine("")).toBe("");
  });

  it("人物头像优先玩家上传覆盖，再查已入库 webp，未入库返回 null", () => {
    expect(npcArtUrl("元朵朵")).toMatch(/art\/npc\/.*\.webp$/);
    expect(npcArtUrl("不存在的NPC")).toBeNull();
    expect(npcArtUrl("元朵朵", { 元朵朵: "data:image/png;base64,abc" })).toBe("data:image/png;base64,abc");
  });

  it("过路恶徒 lookId 命中 V01–V54 解析 outlaw 专图；未知 V 号/无号回落原通道不崩", () => {
    // 真实链路：makeTransientOutlaw 产物（街遇卡/图鉴经 npcArtUrl 解析）
    const group = OUTLAW_BY_ID[Object.keys(OUTLAW_BY_ID)[0]];
    const outlaw = makeTransientOutlaw(group, { rng: createRng(7).random, district: "鱼定村", time: 10 });
    expect(outlaw.lookId, "恶徒须带 lookId").toMatch(/^V\d{2}$/);
    expect(npcArtUrl(outlaw)).toBe(`/art/outlaw/${outlaw.lookId}.webp`);
    // 未知 V 号不崩、回落 null（无 passerArt）
    expect(npcArtUrl({ name: "某人", lookId: "V99" })).toBeNull();
    // 无号普通对象回落原通道
    expect(npcArtUrl({ name: "某人" })).toBeNull();
    expect(npcArtUrl("不存在的NPC")).toBeNull();
    // passerArt 通道不受挤占：无 lookId 仍走 passer
    expect(npcArtUrl({ name: "路人甲", passerArt: "p01" })).toBe("/art/passer/p01.webp");
  });
  it("npcDisplayArtUrl 整包解析：恶徒对象透传不丢 lookId（街遇卡/互动菜单同链）", () => {
    const group = OUTLAW_BY_ID[Object.keys(OUTLAW_BY_ID)[0]];
    const outlaw = makeTransientOutlaw(group, { rng: createRng(11).random, district: "鱼定村", time: 10 });
    // NpcAvatar/NpcActionMenu 真实调用形：(name, roomNpc, state)——对象无 passerArt 也须透传
    expect(npcDisplayArtUrl(outlaw.name, outlaw, {})).toBe(`/art/outlaw/${outlaw.lookId}.webp`);
    // 无 lookId 普通人仍走名鉴/印章通道不崩
    expect(npcDisplayArtUrl("不存在的NPC", { name: "不存在的NPC" }, {})).toBeNull();
  });

  it("立绘变体键命中时换用变体文件，未命中/未登记回默认主立绘", () => {
    expect(decodeURIComponent(npcArtUrl("元朵朵", null, "冬至"))).toBe("/art/npc/元朵朵·冬至.webp");
    expect(decodeURIComponent(npcArtUrl("元朵朵", null, "不存在的键"))).toBe("/art/npc/元朵朵.webp");
    expect(decodeURIComponent(npcArtUrl("卓玛", null, "冬至"))).toBe("/art/npc/卓玛.webp");
    expect(npcArtUrl("元朵朵", { 元朵朵: "data:image/png;base64,abc" }, "冬至")).toBe("data:image/png;base64,abc");
  });

  describe("第二波立绘三档漏斗（17 人常服、苏唐三档、苏酥 v3）", () => {
    const WAVE2 = [
      "苏唐", "苏酥", "阿姆曲珍", "孟三娘", "冷霜华", "格桑旺姆", "鲁大碗", "江半渡", "谢竹溪",
      "巴特尔", "扎西铁肩", "白砚舟", "贡布桑", "阿卜杜", "醉半城", "唐无味", "古玄衣",
    ];
    const at = (tier, name) => {
      sessionUiStore.setState({ artTier: tier });
      return decodeURIComponent(npcArtUrl(name) || "");
    };
    afterEach(() => sessionUiStore.setState({ artTier: "normal" }));

    it("常服档 17 人按名直取主立绘", () => {
      for (const n of WAVE2) expect(at("normal", n), n).toBe(`/art/npc/${n}.webp`);
    });
    it("十五位厨侠无 lite/v3，三档都落常服", () => {
      for (const n of WAVE2.slice(2)) for (const t of ["lite", "v3"]) expect(at(t, n), `${n}@${t}`).toBe(`/art/npc/${n}.webp`);
    });
    it("苏唐三档各命中：常服 / ·lite / ·v3", () => {
      expect(at("normal", "苏唐")).toBe("/art/npc/苏唐.webp");
      expect(at("lite", "苏唐")).toBe("/art/npc/苏唐·lite.webp");
      expect(at("v3", "苏唐")).toBe("/art/npc/苏唐·v3.webp");
    });
    it("苏酥 lite 档无 ·lite 回退常服，v3 档命中 ·v3", () => {
      expect(at("normal", "苏酥")).toBe("/art/npc/苏酥.webp");
      expect(at("lite", "苏酥")).toBe("/art/npc/苏酥.webp");
      expect(at("v3", "苏酥")).toBe("/art/npc/苏酥·v3.webp");
    });
    it("图鉴整包解析（NpcAvatar 调用形）同样命中", () => {
      sessionUiStore.setState({ artTier: "normal" });
      for (const n of WAVE2.filter((name) => name !== "苏唐")) {
        expect(decodeURIComponent(npcDisplayArtUrl(n, { name: n }, {}) || ""), n).toBe(`/art/npc/${n}.webp`);
      }
      // 苏唐在灶台平日主立绘落甜爽下厨围裙，战时落饕餮甲，常日随节气轮换
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { varTree: { 世界: { 驻灶: { atStove: true } } } }) || "")).toBe("/art/npc/苏唐.webp");
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, {}, { inCombat: true }) || "")).toBe("/art/npc/苏唐·战时.webp");
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { time: 0 }) || "")).toBe("/art/npc/苏唐·立春.webp");
    });
    it("苏唐战时与清凉/更清凉档在战斗、灶台、平时各情境不串图", () => {
      sessionUiStore.setState({ artTier: "lite" });
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { time: 0 }) || "")).toBe("/art/npc/苏唐·lite.webp");
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, {}, { inCombat: true }) || "")).toBe("/art/npc/苏唐·战时.webp");
      sessionUiStore.setState({ artTier: "v3" });
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { time: 0 }) || "")).toBe("/art/npc/苏唐·v3.webp");
      expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { varTree: { 世界: { 驻灶: { atStove: true } } } }) || "")).toBe("/art/npc/苏唐·v3.webp");
    });
    it("图鉴目录：17 人各一条人物立绘，档位缩略图同漏斗（苏酥 lite 回退常服）", () => {
      const portrait = (n) => GALLERY_ENTRIES.filter((e) => e.npc === n && e.category === GALLERY_CATEGORY.PORTRAIT);
      for (const n of WAVE2) expect(portrait(n), n).toHaveLength(1);
      expect(npcTierVariants("苏唐").map((v) => v.key).slice(0, 3)).toEqual(["normal", "lite", "v3"]);
      expect(npcTierVariants("苏唐").map((v) => v.key)).toHaveLength(3 + 46);
      const susuVariants = npcTierVariants("苏酥").map((v) => v.key);
      expect(susuVariants.slice(0, 2)).toEqual(["normal", "v3"]);
      expect(susuVariants).toHaveLength(2 + 27);
      expect(susuVariants).not.toContain("私密_勾领挑笑");
      const [su] = portrait("苏酥");
      expect(entryUrlForTier(su, "lite")).toBe(su.url);
      expect(decodeURIComponent(entryUrlForTier(su, "v3"))).toBe("/art/npc/苏酥·v3.webp");
      const [tang] = portrait("苏唐");
      expect(decodeURIComponent(entryUrlForTier(tang, "lite"))).toBe("/art/npc/苏唐·lite.webp");
    });
  });

  it("uses generated role art without treating random names as curated characters", () => {
    const npc = { name: "韩石头", passerArt: "passer-mountain-hunter" };
    expect(npcArtUrl(npc)).toMatch(/art\/passer\/passer-mountain-hunter\.webp$/);
    expect(npcArtUrl(npc.name)).toBeNull();
    expect(npcArtUrl(npc, { 韩石头: "data:image/png;base64,abc" })).toBe("data:image/png;base64,abc");
  });

  it("物品按形制与品阶档取图，不再按名字或描述里的字猜", () => {
    expect(itemArtUrl({ name: "鱼定长枪", category: "weapon" })).toBe("/art/item/weapon-spear.webp");
    expect(itemArtUrl({ name: "青布长衫", category: "armor" })).toMatch(/^\/art\/item\/form-armor-long_robe-/);
    expect(itemArtUrl({ name: "玉器轩断簪", category: "accessory" })).toBe("/art/item/accessory-hairpin.webp");
    expect(itemArtUrl("雪山当归")).toMatch(/art\/item\/(misc-herb|form-misc-herb-)/);
    // 原先因缺图而落空的杂物与描述误中，现在按真实形制取到新形制图
    expect(itemArtUrl("半张欠条")).toMatch(/^\/art\/item\/form-misc-ledger-/);
    expect(itemArtUrl("梅朵的马鞭")).toMatch(/^\/art\/item\/form-accessory-horse_gear-/);
    expect(itemArtUrl("玉钺")).toMatch(/^\/art\/item\/form-weapon-axe-/);
    expect(itemArtUrl("翠玉扳指")).toBe("/art/item/accessory-ring.webp");
  });

  it("实例上的 form 优先于名字；说书人起的诗意名字猜不出形制时不硬塞图", () => {
    expect(itemArtUrl({ name: "秋水", category: "weapon", quality: "蓝" })).toBe("/art/item/fallback-weapon.webp");
    expect(itemArtUrl({ name: "秋水", category: "weapon", quality: "蓝", form: "weapon.saber" })).toBe("/art/item/form-weapon-saber-jing-2.webp");
    expect(itemArtUrl({ name: "寒鸦断水刀", category: "weapon" })).toBe("/art/item/form-weapon-saber-fan-2.webp");
    expect(itemArtUrl({ name: "冥斧随身符", category: "weapon" })).toBe("/art/item/accessory-charm.webp");
  });

  it("形制图按档取，本档缺图向邻档取", () => {
    expect(formArtKey("weapon.sword", "红")).toBe("form-weapon-sword-zhen-1");
    expect(formArtKey("weapon.spear", "红")).toBe("form-weapon-spear-zhen-1");
    expect(formArtKey("weapon.sword", "白")).toBe("weapon-sword");
    expect(formArtKey("weapon.axe", "白")).toBe("form-weapon-axe-fan-1");
    expect(formArtKey(null, "白")).toBeNull();
  });

  it("配方取对应菜肴的图", () => {
    expect(decodeURIComponent(itemArtUrl({ name: "麻婆豆腐配方", category: "misc" }))).toBe("/art/item/麻婆豆腐配方.webp");
    expect(decodeURIComponent(itemArtUrl({ name: "经典过桥米线配方", category: "misc" }))).toBe("/art/item/经典过桥米线.webp");
    expect(decodeURIComponent(itemArtUrl({ name: "某某不存在配方", category: "misc" }))).not.toMatch(/misc-herb/);
  });

  it("具名物品优先显示专图，同名不同品质未匹配时走形制图", () => {
    expect(decodeURIComponent(itemArtUrl("康巴厚背重刀"))).toBe("/art/item/康巴厚背重刀.webp");
    expect(decodeURIComponent(itemArtUrl({ name: "九眼天珠", quality: "紫" }))).toBe("/art/item/九眼天珠.webp");
    expect(itemArtUrl({ name: "九眼天珠", quality: "橙" })).toBe("/art/item/form-accessory-beads-zhen-1.webp");
  });

  it("任务插图与旁白立绘按 ID 和好感档查图", () => {
    expect(questArtUrl("gaze_1_mitu")).toMatch(/art\/quest\/gaze_1_mitu\.webp$/);
    expect(questArtUrl("no_such_quest")).toBeNull();
    expect(narratorArtUrl(0)).toMatch(/portraits\/narrator\/tier1\.webp$/);
    expect(narratorArtUrl(55)).toMatch(/portraits\/narrator\/tier3\.webp$/);
    expect(narratorArtUrl(95)).toMatch(/portraits\/narrator\/true\.webp$/);
  });
});
