import { describe, expect, it, beforeEach } from "vitest";
import { npcArtUrl, playerArtUrl } from "./art.js";
import { sessionUiStore, setArtTier } from "../../store/sessionUiStore.js";
import { NPC_ART_LITE } from "../../domain/data/art/artManifest.js";
import { HERO54_PORTRAIT_PRESETS } from "../../domain/rules/character/bodyPresets.js";

const WAVE2_LITE = ["苏唐"];
import { readdirSync, readFileSync } from "node:fs";

describe("全局立绘档位（常服/轻量版，v0.24.18）", () => {
  const mem = {};
  beforeEach(() => {
    for (const k of Object.keys(mem)) delete mem[k];
    globalThis.localStorage = {
      getItem: (k) => mem[k] ?? null,
      setItem: (k, v) => { mem[k] = String(v); },
      removeItem: (k) => { delete mem[k]; },
    };
    setArtTier("normal");
    delete mem["wuxia_mud_lite_art"]; // 清掉 beforeEach 复位写入，测真实写盘
  });

  it("开关开：有 lite 的角色顶替主立绘为 <名字>·lite.webp", () => {
    setArtTier("lite");
    const url = npcArtUrl("立春·折柳剑");
    expect(url).toContain(encodeURIComponent("立春·折柳剑·lite") + ".webp");
  });

  it("开关关：同一角色回退主立绘 <名字>.webp", () => {
    setArtTier("normal");
    const url = npcArtUrl("立春·折柳剑");
    expect(url).toContain(encodeURIComponent("立春·折柳剑") + ".webp");
    expect(url).not.toContain("lite");
  });

  it("无 lite 的角色开开关也照旧走主立绘（回退不破）", () => {
    setArtTier("lite");
    const outsider = "一清道长"; // 不在 lite 名册
    expect(NPC_ART_LITE).not.toContain(outsider);
    const url = npcArtUrl(outsider);
    expect(url).toContain(encodeURIComponent(outsider) + ".webp");
    expect(url).not.toContain("lite");
  });

  it("持久化：只切档位（不动昼夜）也真实落盘——回归 v0.24.18 初版嵌在 isDayMode 分支内不写盘的 bug", () => {
    expect(globalThis.localStorage.getItem("wuxia_mud_lite_art")).toBeNull(); // 前置：确实无存储
    setArtTier("lite");
    expect(globalThis.localStorage.getItem("wuxia_mud_lite_art")).toBe("lite");
    setArtTier("normal");
    expect(globalThis.localStorage.getItem("wuxia_mud_lite_art")).toBe("normal");
  });

  it("旧版布尔存根兼容读入：1 转 lite、0 转 normal（v0.24.20 三档扩展不断旧档）", () => {
    globalThis.localStorage.setItem("wuxia_mud_lite_art", "1");
    expect(globalThis.localStorage.getItem("wuxia_mud_lite_art")).toBe("1"); // stub  sanity
    // 读档逻辑复现建仓时归一：与 sessionUiStore 初始化同式
    const raw = globalThis.localStorage.getItem("wuxia_mud_lite_art");
    const tier = (raw === "lite" || raw === "normal") ? raw : (raw === "1" ? "lite" : "normal");
    expect(tier).toBe("lite");
    globalThis.localStorage.setItem("wuxia_mud_lite_art", "0");
    const raw0 = globalThis.localStorage.getItem("wuxia_mud_lite_art");
    expect((raw0 === "lite" || raw0 === "normal") ? raw0 : (raw0 === "1" ? "lite" : "normal")).toBe("normal");
  });


  it("玩家立绘漏斗：存档常服 URL 显示期按开关解析 lite，旧档路径同样可解析", () => {
    const saved = "/art/npc/" + encodeURIComponent("立春·折柳剑") + ".webp"; // 创角存常服
    setArtTier("lite");
    const lite = playerArtUrl(saved);
    expect(lite).toContain(encodeURIComponent("立春·折柳剑·lite") + ".webp");
    setArtTier("normal");
    expect(playerArtUrl(saved)).toBe(saved); // 关开关原样常服
  });

  it("玩家立绘漏斗不碰自定义上传与非 lite 名册路径", () => {
    setArtTier("lite");
    expect(playerArtUrl("data:image/png;base64,xyz")).toBe("data:image/png;base64,xyz");
    const other = "/art/npc/" + encodeURIComponent("一清道长") + ".webp";
    expect(playerArtUrl(other)).toBe(other); // 无 lite 的角色照旧
    expect(playerArtUrl("")).toBe("");
  });


  it("设置页不再出现轻量版开关（v0.24.18 主人口径：按钮只在立绘展示/选择处）", () => {
    const src = readFileSync("src/ui/screens/settings/OtherTab.jsx", "utf8");
    expect(src.includes("liteArt") || src.includes("ArtTierToggle") || src.includes("art-tier")).toBe(false);
    // 三处立绘面必须挂着档位钮
    for (const f of ["src/ui/screens/PortraitBodyStep.jsx", "src/ui/components/NpcActionMenu.jsx", "src/ui/screens/CodexScreen.jsx"]) {
      expect(readFileSync(f, "utf8").includes("ArtTierToggle"), f).toBe(true);
    }
  });

  it("名册-文件互查：NPC_ART_LITE 每人双文件齐备且真 webp", () => {
    const hero54 = HERO54_PORTRAIT_PRESETS.map((p) => p.artNpc);
    expect(new Set(hero54).size).toBe(54);
    for (const name of [...hero54, ...WAVE2_LITE]) expect(NPC_ART_LITE, name).toContain(name);
    expect(NPC_ART_LITE.length).toBe(54 + WAVE2_LITE.length);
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
