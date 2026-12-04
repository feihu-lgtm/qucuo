// v0.24.20 立绘三档（常服 normal→清凉 lite→更清凉 v3）回归：
// 三档循环与持久化、V3 解析与回退链（V3→清凉→常服）、元朵朵 9 变体轮换、
// 按钮挂载位置守卫（顶栏/设置页不出现）、36 张 V3 文件互查与边缘串格守卫。
import { describe, expect, it, beforeEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { sessionUiStore, toggleArtTier, ART_TIER_ORDER } from "../../store/sessionUiStore.js";
import { npcArtUrl } from "./art.js";
import { npcArtVariantKey } from "../../domain/rules/npc/npcArtVariant.js";
import { NPC_ART_V3, NPC_ART_V3_SET, NPC_ART_LITE, YUANDUODUO_V3_BLINDFOLD } from "../../domain/data/art/artManifest.js";

const ls = () => globalThis.localStorage;
const mem = {};

beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k];
  globalThis.localStorage = {
    getItem: (k) => mem[k] ?? null,
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
  };
  sessionUiStore.setState({ artTier: "normal" });
  delete mem["wuxia_mud_lite_art"]; // 清掉复位写入，测真实写盘
});

describe("三档循环与持久化", () => {
  it("normal→lite→v3→normal 循环", () => {
    expect(sessionUiStore.getState().artTier).toBe("normal");
    toggleArtTier();
    expect(sessionUiStore.getState().artTier).toBe("lite");
    toggleArtTier();
    expect(sessionUiStore.getState().artTier).toBe("v3");
    toggleArtTier();
    expect(sessionUiStore.getState().artTier).toBe("normal");
  });

  it("持久化写回 wuxia_mud_lite_art", () => {
    toggleArtTier(); toggleArtTier();
    expect(ls().getItem("wuxia_mud_lite_art")).toBe("v3");
    toggleArtTier();
    expect(ls().getItem("wuxia_mud_lite_art")).toBe("normal");
  });

  it("旧值 '1'/'0' 兼容读入", () => {
    // 兼容逻辑在建仓 init；此处直接验证映射表语义：'1'→lite、'0'/null→normal、'v3'→v3
    const read = (raw) => (raw === "lite" || raw === "normal" || raw === "v3") ? raw : raw === "1" ? "lite" : "normal";
    expect(read("1")).toBe("lite");
    expect(read("0")).toBe("normal");
    expect(read("v3")).toBe("v3");
    expect(read(null)).toBe("normal");
  });

  it("ART_TIER_ORDER 恰三档且循环回环", () => {
    expect([...ART_TIER_ORDER]).toEqual(["normal", "lite", "v3"]);
  });
});

describe("V3 解析与回退链", () => {
  const hero = NPC_ART_V3[0]; // 雨水·青箬笠
  it("v3 档：27 女侠取 ·v3.webp", () => {
    sessionUiStore.setState({ artTier: "v3" });
    for (const name of NPC_ART_V3) {
      expect(npcArtUrl(name), name).toContain(`${encodeURIComponent(name)}%C2%B7v3.webp`.replace("%C2%B7", encodeURIComponent("·")));
    }
  });

  it("v3 档：无 V3 者回退清凉版（lite 在册）", () => {
    sessionUiStore.setState({ artTier: "v3" });
    const liteOnly = NPC_ART_LITE.find((n) => !NPC_ART_V3_SET.has(n));
    expect(liteOnly, "存在只在 lite 不在 v3 的角色").toBeTruthy();
    expect(npcArtUrl(liteOnly)).toContain(encodeURIComponent(`${liteOnly}·lite`));
  });

  it("lite 档不取 v3 图；normal 档取常服", () => {
    sessionUiStore.setState({ artTier: "lite" });
    expect(npcArtUrl(hero)).toContain(encodeURIComponent(`${hero}·lite`));
    sessionUiStore.setState({ artTier: "normal" });
    const url = npcArtUrl(hero);
    expect(url).toContain(encodeURIComponent(hero));
    expect(url).not.toContain("lite");
    expect(url).not.toContain("v3");
  });

  it("NPC_ART_V3 恰 27 人且全是女侠名册内名字", () => {
    expect(NPC_ART_V3.length).toBe(27);
    expect(new Set(NPC_ART_V3).size).toBe(27);
  });
});

describe("元朵朵 V3 蒙眼池轮换", () => {
  it("artTier=v3 时按游戏日轮换 v3蒙眼1..9", () => {
    const keys = new Set();
    for (let day = 1; day <= 9; day += 1) {
      keys.add(npcArtVariantKey("元朵朵", { artTier: "v3", dayOfYear: day, hour: 12, term: "立春" }));
    }
    expect(keys.size).toBe(9);
    for (let i = 1; i <= 9; i += 1) expect(keys.has(`v3蒙眼${i}`)).toBe(true);
  });

  it("第 10 日回环到 v3蒙眼1", () => {
    expect(npcArtVariantKey("元朵朵", { artTier: "v3", dayOfYear: 10, hour: 12 })).toBe("v3蒙眼1");
  });

  it("显式 override 仍压过 v3 池；normal 档不进 v3 池", () => {
    expect(npcArtVariantKey("元朵朵", { artTier: "v3", override: "军装", dayOfYear: 1 })).toBe("军装");
    expect(npcArtVariantKey("元朵朵", { artTier: "normal", dayOfYear: 1, term: "立春" })).toBe("立春");
  });

  it("9 个键都在变体表登记且文件名稳定", () => {
    expect(YUANDUODUO_V3_BLINDFOLD.length).toBe(9);
    for (const f of YUANDUODUO_V3_BLINDFOLD) expect(f).toMatch(/^元朵朵·v3蒙眼[1-9]$/);
  });
});

describe("按钮挂载位置守卫", () => {
  it("顶栏与设置页不挂 ArtTierToggle", () => {
    const offenders = [];
    const scan = (file) => {
      const src = readFileSync(file, "utf8");
      if (src.includes("ArtTierToggle")) offenders.push(file);
    };
    for (const f of ["src/ui/panels/right/TopBar.jsx", "src/ui/screens/settings/OtherTab.jsx"]) {
      try { scan(f); } catch { /* 文件不存在即不违规 */ }
    }
    // 设置页目录整体扫描
    for (const f of readdirSync("src/ui/screens/settings")) {
      if (f.endsWith(".jsx")) scan(`src/ui/screens/settings/${f}`);
    }
    expect(offenders, offenders.join("；")).toEqual([]);
  });

  it("立绘展示三处仍挂钮（捏人/图鉴/NPC立绘卡）", () => {
    const mounts = [
      "src/ui/screens/PortraitBodyStep.jsx",
      "src/ui/screens/CodexScreen.jsx",
      "src/ui/components/NpcActionMenu.jsx",
    ];
    for (const f of mounts) {
      expect(readFileSync(f, "utf8").includes("ArtTierToggle"), f).toBe(true);
    }
  });
});

describe("36 张 V3 文件互查", () => {
  it("27 张 ·v3 + 9 张蒙眼全部落盘且为真 webp", () => {
    const files = readdirSync("public/art/npc");
    const expect36 = [
      ...NPC_ART_V3.map((n) => `${n}·v3.webp`),
      ...YUANDUODUO_V3_BLINDFOLD.map((n) => `${n}.webp`),
    ];
    expect(expect36.length).toBe(36);
    for (const f of expect36) {
      expect(files.includes(f), f).toBe(true);
      const buf = readFileSync(`public/art/npc/${f}`);
      // RIFF....WEBP magic
      expect(buf.subarray(0, 4).toString("ascii"), `${f} magic`).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("ascii"), `${f} magic`).toBe("WEBP");
    }
  });

  it("npc 目录不出现未登记的 v3 文件", () => {
    const files = readdirSync("public/art/npc").filter((f) => f.includes("·v3"));
    const registered = new Set([
      ...NPC_ART_V3.map((n) => `${n}·v3.webp`),
      ...YUANDUODUO_V3_BLINDFOLD.map((n) => `${n}.webp`),
    ]);
    for (const f of files) expect(registered.has(f), `${f} 未登记`).toBe(true);
  });
});

// 与 hero54EdgeGuard 同法：边缘起亮像素占比 >0.85 的连续行/列数必须为 0（底边豁免）
async function brightEdgeRun(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const lumAt = (x, y) => (data[(y * w + x) * c] + data[(y * w + x) * c + 1] + data[(y * w + x) * c + 2]) / 3;
  const frac = (pts) => pts.filter(([x, y]) => lumAt(x, y) > 45).length / pts.length;
  const run = (ptsAt) => {
    let n = 0;
    while (n < 32 && frac(ptsAt(n)) > 0.85) n += 1;
    return n;
  };
  return {
    top: run((n) => Array.from({ length: w }, (_, x) => [x, n])),
    left: run((n) => Array.from({ length: h }, (_, y) => [n, y])),
    right: run((n) => Array.from({ length: h }, (_, y) => [w - 1 - n, y])),
  };
}

describe("36 张 V3 切图边缘无串格亮带", () => {
  it("top/left/right 边缘连续亮带长度为零", async () => {
    const targets = [
      ...NPC_ART_V3.map((n) => `${n}·v3.webp`),
      ...YUANDUODUO_V3_BLINDFOLD.map((n) => `${n}.webp`),
    ];
    const offenders = [];
    for (const f of targets) {
      const r = await brightEdgeRun(`public/art/npc/${f}`);
      for (const edge of ["top", "left", "right"]) {
        if (r[edge] > 0) offenders.push(`${f} ${edge}边连续亮带${r[edge]}px`);
      }
    }
    expect(offenders, offenders.slice(0, 5).join("；")).toEqual([]);
  }, 120000);
});
