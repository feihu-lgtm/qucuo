// 余味酒楼夜窗构图：各视口下 cover 铺满不露边，脸、银鱼发簪与唇边竹箸落在标题与主菜单之间的黄金视区；
// 底部栏杆玉佩允许随视口自然裁切。版位常数取自无头 Chromium 实测（390×844：一行小题底边 68px，主菜单顶边中文 440 / 英文 410）。
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  YUWEI_FOCUS, YUWEI_KEY_POINTS as K, computeYuweiLayout, yuweiBgVars, yuweiLayoutForViewport, yuweiPortraitZoom, yuweiStageTarget,
} from "./yuweiStageLayout.js";
import { STAGE_W, STAGE_H, canvasToContainer, layoutForViewport } from "./yuanStageLayout.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(join(HERE, "screens.css"), "utf-8");
const at = (vw, vh, key) => {
  const { rect, layout } = yuweiLayoutForViewport(vw, vh);
  const [x, y] = canvasToContainer(layout, K[key][0], K[key][1]);
  return [x + rect.left, y + rect.top];
};

describe("cover 不露边", () => {
  const sizes = [[390, 844], [375, 667], [430, 932], [360, 740], [844, 390], [667, 375], [1440, 900], [1024, 768], [768, 1024], [2560, 1080], [800, 1280]];
  for (const [vw, vh] of sizes) {
    it(`${vw}×${vh}`, () => {
      const { rect, layout: L } = yuweiLayoutForViewport(vw, vh);
      expect(L.cw).toBe(rect.width); expect(L.ch).toBe(rect.height);
      expect(L.ox).toBeLessThanOrEqual(0); expect(L.oy).toBeLessThanOrEqual(0);
      expect(L.ox + STAGE_W * L.s).toBeGreaterThanOrEqual(L.cw - 1e-6);
      expect(L.oy + STAGE_H * L.s).toBeGreaterThanOrEqual(L.ch - 1e-6);
      // 容器矩形与元朵朵完全一致（侧栏、断点同口径），两版首图与余味切换时背景框不跳
      expect(rect).toEqual(layoutForViewport(vw, vh).rect);
    });
  }
  it("零尺寸容器不炸", () => {
    expect(computeYuweiLayout(0, 0)).toMatchObject({ s: 1, ox: 0, oy: 0, cw: 0, ch: 0 });
    expect(yuweiBgVars(computeYuweiLayout(0, 0))).toEqual({});
  });
});

describe("手机竖屏黄金视区", () => {
  it("390×844：画面顶边贴屏顶，放大 1.15；发簪在一行小题（底边 68）之下，脸与竹箸在主菜单（≥ 410）之上，左右不出屏", () => {
    expect(yuweiPortraitZoom(844)).toBe(1.15);
    const { layout } = yuweiLayoutForViewport(390, 844);
    expect(layout.mode).toBe("portrait");
    expect(layout.oy).toBe(0);
    const pin = at(390, 844, "hairpin"), face = at(390, 844, "face"), tip = at(390, 844, "chopstickTip");
    expect(pin[1]).toBeGreaterThan(68 + 30); // 鱼身中线离小题至少 30px
    for (const p of [pin, face, tip]) { expect(p[0]).toBeGreaterThan(40); expect(p[0]).toBeLessThan(350); }
    expect(face[1]).toBeGreaterThan(200); expect(face[1]).toBeLessThan(360);
    expect(tip[1]).toBeLessThan(410 - 12);
    expect(at(390, 844, "chopstickHand")[0]).toBeGreaterThanOrEqual(0); // 执箸的手贴左缘还在画内
  });
  it("430×932 与 360×740 同样成立；矮竖屏（≤ 700 高）不放大，优先保脸", () => {
    expect(at(430, 932, "hairpin")[1]).toBeGreaterThan(98);
    expect(at(430, 932, "chopstickTip")[1]).toBeLessThan(498 - 12);
    expect(yuweiPortraitZoom(740)).toBe(1.1);
    expect(at(360, 740, "hairpin")[1]).toBeGreaterThan(68 + 15);
    expect(at(360, 740, "chopstickTip")[1]).toBeLessThan(336);
    expect(yuweiPortraitZoom(667)).toBe(1);
    const face = at(375, 667, "face");
    expect(face[1]).toBeGreaterThan(63 + 60); expect(face[1]).toBeLessThan(263);
  });
  it("竖屏以三者中线横向居中：发簪、脸、竹箸尖对屏幕中线大致对称", () => {
    const t = yuweiStageTarget("portrait", 390, 844);
    expect(t.fx * STAGE_W).toBeGreaterThan(K.hairpin[0]);
    expect(t.fx * STAGE_W).toBeLessThan(K.face[0]);
    expect(t.fy).toBe(0);
  });
});

describe("矮横屏与桌面", () => {
  for (const [vw, vh] of [[844, 390], [667, 375], [932, 430]]) {
    it(`${vw}×${vh}：脸与竹箸在左列空区（菜单列之左），发簪在左上小标题右侧`, () => {
      const menuLeft = vw - 16 - Math.min(300, 0.42 * vw);
      const titleRight = 16 + Math.min(220, 0.3 * vw);
      const face = at(vw, vh, "face"), tip = at(vw, vh, "chopstickTip"), pin = at(vw, vh, "hairpin");
      for (const p of [face, tip]) { expect(p[0]).toBeLessThan(menuLeft - 8); expect(p[1]).toBeGreaterThan(0); expect(p[1]).toBeLessThan(vh); }
      expect(pin[0]).toBeGreaterThan(titleRight);
      expect(pin[1]).toBeGreaterThan(0);
    });
  }
  it("桌面：画面从侧栏右缘铺开，脸、发簪、竹箸、玉佩全部在画内（侧栏不挡）", () => {
    for (const [vw, vh] of [[1440, 900], [1024, 768], [1920, 1080], [768, 1024]]) {
      // 竖放平板（768×1024）画面只剩侧栏右侧 368px 宽，执箸的手允许藏到侧栏后，竹箸尖仍露出
      const keys = vw > vh ? ["face", "hairpin", "chopstickTip", "chopstickHand", "pendant"] : ["face", "hairpin", "chopstickTip", "pendant"];
      for (const k of keys) {
        const [x, y] = at(vw, vh, k);
        expect(x, `${vw}×${vh} ${k}`).toBeGreaterThan(400); expect(x).toBeLessThan(vw);
        expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(vh);
      }
    }
    expect(YUWEI_FOCUS.x).toBeCloseTo(0.5, 2);
  });
});

describe("静态底图跟同一构图", () => {
  it("yuweiBgVars 输出 px 尺寸与偏移，且与动态层布局一致", () => {
    const { layout } = yuweiLayoutForViewport(390, 844);
    const v = yuweiBgVars(layout);
    expect(v["--yuwei-bg-size"]).toBe(`${Math.round(STAGE_W * layout.s * 100) / 100}px ${Math.round(STAGE_H * layout.s * 100) / 100}px`);
    expect(v["--yuwei-bg-pos"]).toBe(`${Math.round(layout.ox * 100) / 100}px 0px`);
  });
  it("screens.css：余味底图读 --yuwei-bg-*；手机竖屏的小题与收起规则全部限定在 data-scene=\"yuwei\" 下，不碰默认首页与「切换」按钮", () => {
    expect(CSS).toMatch(/\.start-screen-backdrop\[data-bg="yuwei"\] \{\s*background-size: var\(--yuwei-bg-size, cover\);\s*background-position: var\(--yuwei-bg-pos, center\);/);
    const start = CSS.indexOf("/* 余味夜窗画面的手机竖屏");
    expect(start).toBeGreaterThan(-1);
    const block = CSS.slice(CSS.indexOf("@media", start), CSS.indexOf("\n}\n", start) + 2);
    expect(block.startsWith("@media (max-width: 767px) and (orientation: portrait) {")).toBe(true);
    const selectors = block.split("\n").filter((l) => /^\s+\.[^{]*[{,]\s*$/.test(l) || /^\s+\.[^{]*\{/.test(l));
    expect(selectors.length).toBeGreaterThan(3);
    for (const l of selectors) expect(l.trim().startsWith('.start-screen-root[data-scene="yuwei"]'), l).toBe(true);
    expect(block).not.toContain("start-bg-toggle");
    expect(block).not.toContain("start-screen-footer");
    expect(block).toMatch(/\.start-screen-menu-item \{ min-height: 44px;/);
  });
});
