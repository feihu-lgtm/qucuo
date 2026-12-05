import { describe, expect, it } from "vitest";
import { tidyProse } from "./tidyProse.js";
import { stampLogEntries } from "./logTypes.js";
import { labeledGear } from "../npc/npcLookBrief.js";

describe("8.33 排版清洗", () => {
  it("标点前空格、三连空行、说话动词后补冒号", () => {
    expect(tidyProse("呼出一口热气 。她笑了")).toBe("呼出一口热气。她笑了");
    expect(tidyProse("展信佳。\n\n\n——元朵朵手书")).toBe("展信佳。\n\n——元朵朵手书");
    expect(tidyProse("她低声道「别闹。」")).toBe("她低声道：「别闹。」");
    expect(tidyProse("拖着慢悠悠的调子嘟囔道「站得我都犯困了。」")).toBe("拖着慢悠悠的调子嘟囔道：「站得我都犯困了。」");
    expect(tidyProse("她答：「好。」")).toBe("她答：「好。」");
    expect(tidyProse("那块写着「曲措乡」的界石")).toBe("那块写着「曲措乡」的界石");
  });

  it("只清洗描写与书信，系统行原样", () => {
    const [desc, sys] = stampLogEntries([{ t: "desc", text: "  热气 。" }, { t: "sys", text: "  气血 0 → 15" }], 10);
    expect(desc.text).toBe("  热气。");
    expect(sys.text).toBe("  气血 0 → 15");
  });
});

describe("8.34 装束带品类", () => {
  it("兵器、衣甲、饰物标出来，未知的原样", () => {
    const npc = { carriedItems: [{ name: "大漠金纱刺", category: "weapon" }, { name: "驼色纱衣", category: "armor" }, { name: "兰沙随身符", category: "accessory" }] };
    expect(labeledGear(npc, ["大漠金纱刺", "驼色纱衣", "兰沙随身符", "怪东西"])).toEqual(["大漠金纱刺（兵器）", "驼色纱衣（衣甲）", "兰沙随身符（饰物）", "怪东西"]);
  });
});
