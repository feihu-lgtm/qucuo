import { describe, expect, it } from "vitest";

describe("斜向方位一律中文", () => {
  it("西北、东南、东北不再显示 nw/se/ne", async () => {
    const { DIRS } = await import("./mapNarration.js");
    expect([DIRS.nw, DIRS.se, DIRS.ne, DIRS.sw]).toEqual(["西北", "东南", "东北", "西南"]);
  });
});
