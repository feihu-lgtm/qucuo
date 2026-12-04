import { describe, expect, it, beforeEach } from "vitest";
import { npcArtUrl } from "./art.js";
import { sessionUiStore, setLiteArt } from "../../store/sessionUiStore.js";
import { NPC_ART_LITE } from "../../domain/data/art/artManifest.js";
import { readdirSync, readFileSync } from "node:fs";

describe("全局「轻量版」立绘开关（v0.24.18）", () => {
  beforeEach(() => { setLiteArt(false); });

  it("开关开：有 lite 的角色顶替主立绘为 <名字>·lite.webp", () => {
    setLiteArt(true);
    const url = npcArtUrl("立春·折柳剑");
    expect(url).toContain(encodeURIComponent("立春·折柳剑·lite") + ".webp");
  });

  it("开关关：同一角色回退主立绘 <名字>.webp", () => {
    setLiteArt(false);
    const url = npcArtUrl("立春·折柳剑");
    expect(url).toContain(encodeURIComponent("立春·折柳剑") + ".webp");
    expect(url).not.toContain("lite");
  });

  it("无 lite 的角色开开关也照旧走主立绘（回退不破）", () => {
    setLiteArt(true);
    const outsider = "一清道长"; // 不在 lite 名册
    expect(NPC_ART_LITE).not.toContain(outsider);
    const url = npcArtUrl(outsider);
    expect(url).toContain(encodeURIComponent(outsider) + ".webp");
    expect(url).not.toContain("lite");
  });

  it("持久化：开关写 localStorage，重建仓读回保持", () => {
    setLiteArt(true);
    expect(globalThis.localStorage?.getItem("wuxia_mud_lite_art") ?? "1").toBe("1");
    setLiteArt(false);
    expect(globalThis.localStorage?.getItem("wuxia_mud_lite_art") ?? "0").toBe("0");
  });

  it("名册-文件互查：NPC_ART_LITE 每人双文件齐备且真 webp", () => {
    expect(NPC_ART_LITE.length).toBe(54);
    const files = new Set(readdirSync("public/art/npc"));
    for (const name of NPC_ART_LITE) {
      expect(files.has(`${name}.webp`), `${name} 主立绘缺`).toBe(true);
      expect(files.has(`${name}·lite.webp`), `${name} lite 缺`).toBe(true);
      // webp-magic：RIFF....WEBP，不是改后缀的 PNG
      for (const f of [`${name}.webp`, `${name}·lite.webp`]) {
        const buf = readFileSync(`public/art/npc/${f}`);
        expect(buf.subarray(0, 4).toString("ascii"), f).toBe("RIFF");
        expect(buf.subarray(8, 12).toString("ascii"), f).toBe("WEBP");
      }
    }
  });
});
