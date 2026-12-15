// COOK-8B 四页签图鉴：空档零崩、计数稳健、★ 奇珍不并项不丢星、切页筛选状态、零内联样式零硬编码颜色
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import CulinaryCompendium, {
  COMPENDIUM_PAGES, INITIAL_COMPENDIUM_UI, NO_ORIGIN, compendiumUiReducer, filterByOwn, groupByOrigin,
} from "./CulinaryCompendium.jsx";
import { culinaryCompendiumView } from "../../../store/culinaryCompendiumView.js";
import { ITEM_NAME_ART } from "../../../domain/data/art/artManifest.js";
import { INGREDIENT_GOODS_2, INGREDIENT_GOODS_ZHONGYUAN } from "../../../domain/data/items/catalog.js";

const render = (view, page) => renderToStaticMarkup(createElement(CulinaryCompendium, { view, initialUi: { ...INITIAL_COMPENDIUM_UI, page } }));

describe("空档与零进度", () => {
  const empty = culinaryCompendiumView({});
  it("新档四页签都能渲染，计数稳健", () => {
    expect(render(empty, "cookware")).toContain(`已得 1/${empty.cookware.total}`); // 灶房自带的旧铁锅恒算已得
    expect(empty.cookware.total).toBe(19);
    expect(render(empty, "terroir")).toContain(`已见 0/${empty.ingredients.total}`);
    expect(render(empty, "terroir")).toContain("还没有得过带星的奇珍");
    expect(render(empty, "flavor")).toContain(`技法 ${empty.flavors.counts.techniques}/27`);
    expect(render(empty, "flavor")).toContain("味型");
    const net = render(empty, "network");
    expect(net).toContain("还没有开分号");
    expect(net).toContain(`风物共鸣 0/${empty.resonance.length}`);
  });

  it("视图返回残缺结构也不炸", () => {
    expect(() => culinaryCompendiumView({ varTree: { 世界: { 灶艺: null } }, inv: null, flags: null })).not.toThrow();
  });
});

describe("锅具谱数据：来源线索与属性加成", () => {
  it("每口锅带产地、灶性、加成白描与来源线索", () => {
    const { entries } = culinaryCompendiumView({}).cookware;
    const tao = entries.find((e) => e.name === "熊山陶炖罐");
    expect(tao).toMatchObject({ origin: "熊山", traits: ["封坛"], bonus: "回血 炖 +5%、煨 +5%" });
    expect(tao.sources).toEqual(expect.arrayContaining(["鱼定村的货郎杂货有卖", "鱼定村·猎户小屋地上能捡到"]));
    expect(entries.find((e) => e.name === "溪边旧铁锅").sources).toContain("溪边小屋灶房自带");
    // 拾取门槛不能漏：琼隆古墟金银错鼎要先集够 9 口锅才在地上现身
    expect(entries.find((e) => e.name === "琼隆古墟金银错鼎").sources.join("；")).toContain("先集够 9 口锅才认得出");
    // 定制与相赠来路也在
    expect(entries.find((e) => e.name === "孟记熟铁炒锅").sources.join("；")).toContain("铁铺拿熟铁料定制");
    // 名册里没人带着的锅不列「相赠」虚线索，其余真实来路照列
    const byName = (n) => entries.find((e) => e.name === n).sources.join("；");
    for (const n of ["贡措海鱼釜", "雪山派石灶釜", "蜀南唐堡机关笼"]) expect(byName(n)).not.toContain("交情深了会相赠");
    expect(byName("贡措海鱼釜")).toContain("贡措海·湖畔地上能捡到");
    expect(byName("雪山派石灶釜")).toContain("雪山派的货郎杂货有卖");
    expect(byName("蜀南唐堡机关笼")).toContain("唐门天机阁守宫首领身上");
    expect(entries.some((e) => /all/.test(e.bonus))).toBe(false);
  });
});

describe("风物录：同地不同品种不并项，★ 奇珍不丢星", () => {
  it("按产地归组，各品种各自成条；无产地排最后", () => {
    const groups = groupByOrigin([{ name: "熊山松茸", origin: "熊山" }, { name: "熊山铁棍山药", origin: "熊山" }, { name: "牛奶" }]);
    expect(groups.map((g) => g.origin)).toEqual(["熊山", NO_ORIGIN]);
    expect(groups[0].items.map((e) => e.name)).toEqual(["熊山松茸", "熊山铁棍山药"]);
  });

  it("同名奇珍按 treasureId 分开列，星数照实显示", () => {
    const view = culinaryCompendiumView({});
    view.ingredients = { ...view.ingredients, treasures: [
      { name: "狼王冻霜脊肉★", origin: "大草甸", day: 3, stars: 4, treasureId: "t1" },
      { name: "狼王冻霜脊肉★", origin: "熊山", day: 9, stars: 2, treasureId: "t2" },
    ] };
    const html = render(view, "terroir");
    expect(html).toContain("★ 奇珍 2");
    expect(html).toContain("★★★★</span> 狼王冻霜脊肉★，大草甸，第 3 日所得");
    expect(html).toContain("★★</span> 狼王冻霜脊肉★，熊山，第 9 日所得");
  });
});

describe("切页与筛选状态", () => {
  it("重复点已激活页签或同一筛选返回原对象，不重置；各页筛选互不影响", () => {
    let ui = INITIAL_COMPENDIUM_UI;
    expect(compendiumUiReducer(ui, { type: "page", page: "cookware" })).toBe(ui);
    ui = compendiumUiReducer(ui, { type: "own", page: "terroir", value: "have" });
    ui = compendiumUiReducer(ui, { type: "origin", value: "熊山" });
    ui = compendiumUiReducer(ui, { type: "page", page: "flavor" });
    ui = compendiumUiReducer(ui, { type: "page", page: "terroir" });
    expect(ui).toMatchObject({ page: "terroir", own: { cookware: "all", terroir: "have" }, origin: "熊山" });
    expect(compendiumUiReducer(ui, { type: "origin", value: "熊山" })).toBe(ui);
  });

  it("已得/未得筛选", () => {
    const list = [{ name: "a", owned: true }, { name: "b", owned: false }];
    expect(filterByOwn(list, "have", "owned").map((e) => e.name)).toEqual(["a"]);
    expect(filterByOwn(list, "miss", "owned").map((e) => e.name)).toEqual(["b"]);
    expect(filterByOwn(list, "all", "owned")).toHaveLength(2);
  });

  it("四个页签齐全", () => {
    expect(COMPENDIUM_PAGES.map((p) => p.label)).toEqual(["锅具谱", "风物录", "百味谱", "食客与分号志"]);
  });
});

describe("视觉硬约束", () => {
  it("组件零内联样式、零硬编码颜色、零 emoji；样式只用令牌", () => {
    const src = readFileSync(new URL("./CulinaryCompendium.jsx", import.meta.url), "utf8");
    expect(src).not.toMatch(/style=\{\{/);
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2700}-\u{27BF}\u{2B50}]/u); // ★（U+2605）是奇珍标识，不算 emoji
    const css = readFileSync(new URL("../screens.css", import.meta.url), "utf8");
    const block = css.slice(css.indexOf("/* COOK-8B"));
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });

  it("不越界导入地宫插件或规则层", () => {
    const imports = readFileSync(new URL("./CulinaryCompendium.jsx", import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("import "));
    expect(imports.join("\n")).not.toMatch(/plugins\/dungeon|domain\/rules/);
  });
});

describe("风物录与锅具谱的物品专图", () => {
  const empty = culinaryCompendiumView({});
  const cellsOf = (html) => html.split('class="cook-cmp-cell"').slice(1);

  it("风物录双轨验收（阶段 A）：既有 70 种必带 .webp 专图，全量 220 种合法渲染且零断图（含中原五脉产地筛选）", () => {
    const html = render(empty, "terroir");
    const cells = cellsOf(html);
    const newNames = new Set([...INGREDIENT_GOODS_2, ...INGREDIENT_GOODS_ZHONGYUAN].map((i) => i.name));
    expect(cells).toHaveLength(empty.ingredients.total);
    expect(empty.ingredients.total).toBe(220);
    for (const origin of ["汴梁豫地", "齐鲁胶东", "淮扬江南", "关中秦晋", "岭南楚湘"]) {
      expect(html).toContain(`>${origin}</button>`);
    }
    let legacyCount = 0;
    for (const cell of cells) {
      const nameMatch = cell.match(/class="cook-cmp-name" data-quality="[白绿蓝紫橙红]">([^<]+)<\/span>/);
      expect(nameMatch).toBeTruthy();
      const name = nameMatch[1];
      if (!newNames.has(name)) {
        legacyCount += 1;
        expect(cell).toMatch(/^ data-owned="(true|false)"><span class="item-art item-art--md[^"]*cook-cmp-art"><img src="[^"]+\.webp"/);
      } else {
        // 新增八域食材支持 .webp 专图或 ItemIcon 行囊线描兜底，确保零断图
        expect(cell).toMatch(/^ data-owned="(true|false)"><span class="item-art item-art--md[^"]*cook-cmp-art">(<img src="[^"]+\.webp"|<svg )/);
      }
      expect(cell).toMatch(/<div class="cook-cmp-cell-text"><span class="cook-cmp-name" data-quality="[白绿蓝紫橙红]">[^<]+<\/span><span class="cook-cmp-meta">[^<]+<\/span><\/div>/);
    }
    expect(legacyCount).toBe(70);
  });

  it("已见与未见：未见卡片专图降饱和（is-dim）、文字淡化；已见专图不降", () => {
    // 挑一件已有专图的食材；没出图的食材按形制取图，形制图未出时显示线描图标
    const seenName = empty.ingredients.entries.find((e) => Object.hasOwn(ITEM_NAME_ART, e.name)).name;
    const view = { ...empty, ingredients: { ...empty.ingredients, seen: 1, entries: empty.ingredients.entries.map((e) => ({ ...e, seen: e.name === seenName })) } };
    const html = render(view, "terroir");
    const seenCell = cellsOf(html).find((c) => c.includes(`>${seenName}<`));
    const unseenCell = cellsOf(html).find((c) => !c.includes(`>${seenName}<`));
    expect(seenCell).toMatch(/^ data-owned="true"><span class="item-art item-art--md cook-cmp-art">/);
    expect(unseenCell).toMatch(/^ data-owned="false"><span class="item-art item-art--md is-dim cook-cmp-art">/);
    const css = readFileSync(new URL("../screens.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.cook-cmp-cell\[data-owned="false"\] \.cook-cmp-cell-text \{ opacity: 0\.55; \}/);
    expect(css).not.toMatch(/\.cook-cmp-cell\[data-owned="false"\] \{ opacity/);
  });

  it("按「已得」筛选之后卡片照样带图；★ 奇珍纪念册照旧", () => {
    // 挑一件已有专图的食材；没出图的食材按形制取图，形制图未出时显示线描图标
    const seenName = empty.ingredients.entries.find((e) => Object.hasOwn(ITEM_NAME_ART, e.name)).name;
    const view = { ...empty, ingredients: { ...empty.ingredients, seen: 1, entries: empty.ingredients.entries.map((e) => ({ ...e, seen: e.name === seenName })) } };
    const html = renderToStaticMarkup(createElement(CulinaryCompendium, { view, initialUi: { ...INITIAL_COMPENDIUM_UI, page: "terroir", own: { ...INITIAL_COMPENDIUM_UI.own, terroir: "have" } } }));
    const cells = cellsOf(html);
    expect(cells).toHaveLength(1);
    expect(cells[0]).toContain('<img src="');
    expect(html).toContain("★ 奇珍纪念册");
  });

  it("锅具谱卡片头部挂锅具专图（还没出图的锅显示线描图标），未得的降饱和", () => {
    const html = render(empty, "cookware");
    const heads = html.split('class="cook-cmp-card-head"').slice(1);
    expect(heads).toHaveLength(empty.cookware.total);
    expect(heads.filter((h) => /^><span class="item-art item-art--md( is-dim)? cook-cmp-art"><img src="[^"]+\.webp"/.test(h)).length)
      .toBeGreaterThanOrEqual(empty.cookware.total - 1); // 苏家老铜锅在待出专图清单里
    expect(heads.some((h) => h.includes("is-dim"))).toBe(true);
  });
});
