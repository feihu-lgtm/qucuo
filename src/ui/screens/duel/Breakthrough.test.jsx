import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BreakthroughCutIn, HeartFire } from "./Breakthrough.jsx";

describe("心火与入相过场", () => {
  it("心火按每二十点亮一盏，满五盏标记 full", () => {
    const html = renderToStaticMarkup(<HeartFire value={60} />);
    expect((html.match(/data-lit="true"/g) || []).length).toBe(3);
    expect(renderToStaticMarkup(<HeartFire value={100} />)).toContain('data-full="true"');
  });
  it("入相后不再显示心火，改显相名", () => {
    expect(renderToStaticMarkup(<HeartFire value={0} form="金刚怒目" />)).toContain("金刚怒目");
  });
  it("过场写相名，分敌我两侧", () => {
    const html = renderToStaticMarkup(<BreakthroughCutIn cutIn={{ side: "npc", name: "菩萨低眉" }} />);
    expect(html).toContain("菩萨低眉");
    expect(html).toContain('data-side="npc"');
  });
});
