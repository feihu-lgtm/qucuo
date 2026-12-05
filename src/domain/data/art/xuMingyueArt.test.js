// 许明月立绘挂回守卫：登记命中+角色卡立绘链路取到真图不走兜底+文件是真 WebP。
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { NPC_ART } from "./artManifest.js";
import { npcArtUrl } from "../../../ui/art/art.js";
import { FIXED_OC_REGISTRY } from "../adventurers/adventurersIP.js";

describe("许明月立绘挂回", () => {
  it("NPC_ART 登记且文件在 public/art/npc（RIFF WebP 不是 PNG）", () => {
    expect(NPC_ART).toContain("许明月");
    const buf = readFileSync("public/art/npc/许明月.webp");
    expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(buf.subarray(0, 2).toString("hex")).not.toBe("8950"); // PNG 魔数
  });

  it("npcArtUrl(许明月) 命中登记图不走兜底", () => {
    const url = npcArtUrl("许明月");
    expect(url).toContain("npc/");
    expect(url).toContain(encodeURIComponent("许明月"));
  });

  it("adv_xu_mingyue 角色卡链路：显示名许明月取到同一张图", () => {
    const card = FIXED_OC_REGISTRY.find((a) => a.id === "adv_xu_mingyue");
    expect(card?.name).toBe("许明月");
    expect(npcArtUrl(card.name)).toBe(npcArtUrl("许明月"));
  });
});
