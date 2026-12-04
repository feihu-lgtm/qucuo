// @vitest-environment jsdom
// 开局「图鉴」：zh/en 菜单文案、分批加载、检索、分类、点缩略图弹大图灯箱。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import ArtGalleryModal, { GALLERY_PAGE } from "./ArtGalleryModal.jsx";
import { GALLERY_ENTRIES } from "../art/galleryCatalog.js";
import { ENTRY_COPY } from "../i18n/entryCopy.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("开局图鉴", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });
  const btn = (text) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(text));
  const thumbs = () => document.querySelectorAll(".gallery-thumb");

  it("菜单文案 zh「图鉴」en「Gallery」", () => {
    expect(ENTRY_COPY.zh.gallery).toBe("图鉴");
    expect(ENTRY_COPY.en.gallery).toBe("Gallery");
    expect(ENTRY_COPY.en.gallerySub).toBeTruthy();
  });

  it("首屏只渲 60 张，加载更多 / 展开全部；缩略图懒加载", () => {
    act(() => root.render(<ArtGalleryModal onClose={() => {}} />));
    expect(document.body.textContent).toContain("全图图鉴");
    expect(document.body.textContent).toContain(`共 ${GALLERY_ENTRIES.length} 张`);
    expect(thumbs()).toHaveLength(GALLERY_PAGE);
    const img = document.querySelector(".gallery-thumb img");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("decoding")).toBe("async");
    act(() => btn("加载更多").click());
    expect(thumbs()).toHaveLength(GALLERY_PAGE * 2);
    act(() => btn("展开全部").click());
    expect(thumbs()).toHaveLength(GALLERY_ENTRIES.length);
  });

  it("检索 + 分类，点缩略图弹灯箱并可翻页", () => {
    act(() => root.render(<ArtGalleryModal onClose={() => {}} />));
    act(() => btn("人物立绘").click());
    const input = document.querySelector(".gallery-search");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "雪满弓");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(thumbs()).toHaveLength(1);
    act(() => thumbs()[0].click());
    expect(document.querySelector(".image-lightbox-img").getAttribute("alt")).toBe("雪满弓");
    expect(document.querySelector(".image-lightbox-count").textContent).toBe("1 / 1");
    const variants = [...document.querySelectorAll(".image-lightbox-variants button")].map((b) => b.textContent);
    expect(variants).toEqual(["常服", "清凉", "更清凉"]);
    act(() => btn("更清凉").click());
    expect(document.querySelector(".image-lightbox-img").getAttribute("src")).toContain(encodeURIComponent("雪满弓·v3"));
  });
});
