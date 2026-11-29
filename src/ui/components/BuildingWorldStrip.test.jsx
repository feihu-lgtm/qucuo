// 建筑屏共用「此地活世界」条的展示：有内容才渲染，三栏各自按需出现。
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BuildingWorldStripView } from "./BuildingWorldStrip.jsx";

const lens = (over = {}) => ({ situations: [], rumors: [], people: [], ...over });

describe("BuildingWorldStripView", () => {
  it("透镜为空时不渲染", () => {
    expect(renderToStaticMarkup(<BuildingWorldStripView lens={lens()} />)).toBe("");
    expect(renderToStaticMarkup(<BuildingWorldStripView lens={null} />)).toBe("");
  });

  it("局势、风声、此间人物按需出现", () => {
    const html = renderToStaticMarkup(<BuildingWorldStripView lens={lens({
      situations: [{ id: "sit_herb_shortage", label: "伤药紧俏", hint: "金疮药格外紧俏" }],
      rumors: ["黑风寨游骑在草甸上劫了茶队"],
      people: [{ name: "格桑", title: "马帮锅头", squadName: "康巴茶马帮" }],
    })} />);
    expect(html).toContain("此地局势");
    expect(html).toContain("伤药紧俏");
    expect(html).toContain("近来风声");
    expect(html).toContain("此间人物");
    expect(html).toContain("格桑");
    const onlyPeople = renderToStaticMarkup(<BuildingWorldStripView lens={lens({ people: [{ name: "格桑", title: "" }] })} />);
    expect(onlyPeople).not.toContain("此地局势");
  });
});
