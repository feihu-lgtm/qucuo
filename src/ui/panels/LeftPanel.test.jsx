import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import NpcAngerLine from "./NpcAngerLine.jsx";
import LeftPanel from "./LeftPanel.jsx";
import TopBar from "./TopBar.jsx";
import { THEME_VARS } from "../../utils/theme.js";
import { LEFT_FACE_DEFAULTS, LEFT_FACE_PREF_KEY, LEFT_MODULES, migrateLeftFaces } from "./left/leftFaces.js";
import useFaces, { readFacePreferences } from "../components/faces/useFaces.js";

function Demo(props) {
  const faces = useFaces(LEFT_FACE_PREF_KEY, LEFT_FACE_DEFAULTS, {
    availableModules: LEFT_MODULES, editable: false, enableKeyboard: false, migrate: migrateLeftFaces,
  });
  return createElement(LeftPanel, { ...props, faces });
}

const props = {
  zoneTheme: THEME_VARS, S: {},
  room: { name: "鱼定村", desc: "三水交汇", exits: ["n", "w", "s"], npcs: [{ name: "才旦", brief: "村长之女" }] },
  time: 6, varTree: {}, char: {}, peoplePanel: { present: true, absent: true },
  mapView: "outer", mapData: { "鱼定村": { x: 0, y: 0 }, "喇嘛庙": { x: 0, y: 1 } },
  questProgress: {}, flags: [], inv: [],
};

afterEach(() => vi.unstubAllGlobals());

describe("left faces", () => {
  it("renders the first face (此地) with explored/unexplored neighbor thumbnails and outer nine-grid map", () => {
    const html = renderToStaticMarkup(createElement(Demo, props));
    expect(html).toContain("三水交汇");
    expect(html).toContain("邻近地点");
    expect(html).toContain("art/place/L03.webp");
    expect(html).toContain("喇嘛庙");
    expect(html).toContain("未探明");
    expect(html).not.toContain("鱼定土司");
    expect(html).toContain("舆图·外");
    expect(html).not.toContain("村图·内");
    expect(html).not.toContain("角色面板");
    expect(html).not.toContain("此地建筑");
    expect(html).not.toContain("编排");
    expect(html).toContain('aria-label="天地面切换"');
  });

  it("renders the second face (人物·周遭合并) with NPCs first then buildings and inner nine-grid map", () => {
    const getItem = vi.fn(() => JSON.stringify({ ...LEFT_FACE_DEFAULTS, currentIndex: 1 }));
    vi.stubGlobal("window", { localStorage: { getItem } });
    const html = renderToStaticMarkup(createElement(Demo, props));
    expect(getItem).toHaveBeenCalledWith("qucuo_left_faces");
    expect(LEFT_FACE_PREF_KEY).toBe("qucuo_left_faces");
    // 合并面：人物仍是主角——npcs 模块排在建筑之前
    expect(html.indexOf('data-module="npcs"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-module="buildings"')).toBeGreaterThan(html.indexOf('data-module="npcs"'));
    expect(html).toContain("角色面板");
    expect(html).toContain("此地建筑");
    expect(html).toContain("art/building/pigeon_coop.webp");
    expect(html).toContain("村图·内");
    expect(html).not.toContain("舆图·外");
    // 合并后只剩两面，没有第三面
    expect(LEFT_FACE_DEFAULTS.faces.length).toBe(2);
    expect(LEFT_FACE_DEFAULTS.faces[1].modules).toEqual(["npcs", "buildings", "homestead", "innerMap"]);
  });

  it("migrates legacy three-face and fixture preferences to the merged two-face layout preserving the on-people intent", () => {
    const legacy = {
      faces: [
        { id: "here", name: "此地", modules: ["location", "exits", "homestead"] },
        { id: "surroundings", name: "周遭", modules: ["buildings", "npcs", "map"] },
      ],
      currentIndex: 1,
    };
    expect(migrateLeftFaces(legacy)).toEqual({ ...LEFT_FACE_DEFAULTS, currentIndex: 1 });

    // 单面 fixture（e2e 用：周遭-only 为让人物 upfront）迁到合并人物面，人物仍然 upfront
    const singleFaceFixture = {
      faces: [{ id: "surroundings", name: "周遭", modules: ["npcs"] }],
      currentIndex: 0,
    };
    expect(migrateLeftFaces(singleFaceFixture)).toEqual({ ...LEFT_FACE_DEFAULTS, currentIndex: 1 });

    // 当时停在「此地」面的落在此地
    const onHere = { faces: [{ id: "here", name: "此地", modules: ["location"] }], currentIndex: 0 };
    expect(migrateLeftFaces(onHere)).toEqual({ ...LEFT_FACE_DEFAULTS, currentIndex: 0 });

    // 已是合并新布局原样不动
    expect(migrateLeftFaces(LEFT_FACE_DEFAULTS)).toEqual(LEFT_FACE_DEFAULTS);
  });

  it("falls back to the default face when stored preferences are corrupt or unavailable", () => {
    const options = { availableModules: LEFT_MODULES };
    expect(readFacePreferences({ getItem: () => "broken" }, LEFT_FACE_PREF_KEY, LEFT_FACE_DEFAULTS, options)).toEqual(LEFT_FACE_DEFAULTS);
    expect(readFacePreferences({ getItem: () => { throw Error("blocked"); } }, LEFT_FACE_PREF_KEY, LEFT_FACE_DEFAULTS, options)).toEqual(LEFT_FACE_DEFAULTS);
  });
});

describe("TopBar compact single-line header", () => {
  it("renders brand, time/turn and status pill in one row, without zone tag or version", () => {
    const html = renderToStaticMarkup(createElement(TopBar, {
      autoSaveError: null,
      lastAutoSave: 1700000000000,
      playerAvatarCustom: "",
      setPlayerAvatarCustom: () => {},
      AV_BASE: "/portraits/player/",
      genderAvatar: {},
      addLog: () => {},
    }));
    expect(html).toContain("天都·曲措");
    expect(html).not.toContain("天地 · ");
    expect(html).not.toContain("点击查看版本历史目录");
    expect(html).toContain("已保存");

    const panelsCss = readFileSync("src/ui/panels/panels.css", "utf-8");
    expect(panelsCss).toMatch(/\.topbar-actions\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(panelsCss).toMatch(/\.topbar-actions\[data-open="false"\]\s*\{[^}]*display:\s*none/);
    expect(panelsCss).toMatch(/\.topbar-actions\[data-mobile="false"\]\s*\{[^}]*flex-wrap:\s*nowrap/);
    expect(panelsCss).toMatch(/\.topbar-actions\[data-mobile="true"\]\s*\{[^}]*overflow-y:\s*auto/);
    expect(panelsCss).toMatch(/\.topbar-brand\s*\{[^}]*flex:\s*0 1 auto;[^}]*overflow:\s*hidden/);
    expect(panelsCss).toMatch(/\.topbar-center\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-width:\s*0/);
    expect(panelsCss).not.toMatch(/\.topbar-version-btn\s*\{/);
    expect(panelsCss).toMatch(/\.topbar-title\s*\{[^}]*font-size:\s*var\(--fs-sm\)/);
    expect(panelsCss).toMatch(/\.topbar-clock\s*\{[^}]*font-size:\s*var\(--fs-sm\)/);
  });
});

describe("LeftPanel NPC anger status", () => {
  it("renders the shared anger line with its existing color and attempt count", () => {
    const html = renderToStaticMarkup(createElement(NpcAngerLine, {
      angerState: {
        active: true,
        reason: "偷窃未遂",
        turnsLeft: 2,
        attempts: [{}, {}, {}],
      },
    }));

    expect(html).toContain("⚡ 气头上（偷窃未遂），还剩 2 回合 · 已求和 3 次");
    expect(html).toContain("color:var(--qb-versus)");
  });

  it("does not render an inactive anger line", () => {
    expect(renderToStaticMarkup(createElement(NpcAngerLine, {
      angerState: { active: false, attempts: [] },
    }))).toBe("");
  });
});
