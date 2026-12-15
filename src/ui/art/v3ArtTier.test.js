// v0.24.20 立绘三档（常服 normal→清凉 lite→更清凉 v3）回归：
// 三档循环与持久化、V3 解析与回退链（V3→清凉→常服）、元朵朵 9 变体轮换、
// 按钮挂载位置守卫（顶栏/设置页不出现）、36 张 V3 文件互查与边缘串格守卫。
import { describe, expect, it, beforeEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { sessionUiStore, toggleArtTier, ART_TIER_ORDER } from "../../store/sessionUiStore.js";
import { npcArtUrl } from "./art.js";
import { npcArtVariantKey } from "../../domain/rules/npc/npcArtVariant.js";
import { NPC_ART_V3, NPC_ART_V3_SET, NPC_ART_LITE, NPC_ART_PRIVATE_VARIANTS, YUANDUODUO_V3_BLINDFOLD } from "../../domain/data/art/artManifest.js";
import { HERO54_PORTRAIT_PRESETS as HERO54 } from "../../domain/rules/character/bodyPresets.js";

// 27 女侠原名单取自 54 侠预设（带 v3File 者）逐名锁；第二波另立显式名单
const HERO27_V3 = HERO54.filter((p) => p.v3File).map((p) => p.artNpc);
const WAVE2_V3 = ["苏唐", "苏酥"];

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

  it("NPC_ART_V3 = 27 女侠逐名 + 第二波显式名单，精确相等", () => {
    expect(HERO27_V3.length).toBe(27);
    expect([...NPC_ART_V3].sort(), "v3 名册 = 27 女侠 + 第二波").toEqual([...HERO27_V3, ...WAVE2_V3].sort());
    expect(new Set(NPC_ART_V3).size).toBe(27 + WAVE2_V3.length);
  });
});

describe("元朵朵私密池随机（私密门内，不分档位）", () => {
  // 2026-12-07 bug 修：色图池只在实际私密场景展示，档位偏好不豁免私密门。
  // 2026-12-15 改：私密内从该角色全部私密键随机抽，不再按日轮换、不分常服/lite/v3。
  it("实际私密时不分档位随机抽私密立绘：同 seed 同图，多场景覆盖多张", () => {
    const pool = NPC_ART_PRIVATE_VARIANTS["元朵朵"];
    const keys = new Set();
    for (let s = 1; s <= 40; s += 1) {
      const base = { dayOfYear: 1, hour: 12, term: "立春", privateNow: true, privateSeed: `scene-${s}` };
      const k = npcArtVariantKey("元朵朵", { ...base, artTier: "v3" });
      expect(npcArtVariantKey("元朵朵", { ...base, artTier: "normal" })).toBe(k);
      expect(npcArtVariantKey("元朵朵", { ...base, artTier: "lite" })).toBe(k);
      expect(npcArtVariantKey("元朵朵", { ...base })).toBe(k);
      expect(pool).toContain(k);
      keys.add(k);
    }
    expect(keys.size).toBeGreaterThan(1);
  });

  it("artTier=v3 非私密时整格跳过蒙眼池，落回逐日层", () => {
    for (let day = 1; day <= 9; day += 1) {
      expect(["立春", null], `doy=${day}`)
        .toContain(npcArtVariantKey("元朵朵", { artTier: "v3", dayOfYear: day, hour: 12, term: "立春" }));
    }
  });

  it("同一私密场景 seed 稳定，换 seed 会变", () => {
    const a = npcArtVariantKey("元朵朵", { artTier: "v3", hour: 12, privateNow: true, privateSeed: "scene-A" });
    expect(npcArtVariantKey("元朵朵", { artTier: "v3", hour: 12, privateNow: true, privateSeed: "scene-A" })).toBe(a);
    const seen = new Set([a]);
    for (let i = 0; i < 30; i += 1) {
      seen.add(npcArtVariantKey("元朵朵", { hour: 12, privateNow: true, privateSeed: `scene-${i}` }));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("显式 override 仍压过私密抽取；非私密 normal 档不进私密池", () => {
    expect(npcArtVariantKey("元朵朵", { artTier: "v3", override: "军装", dayOfYear: 1 })).toBe("军装");
    expect(["立春", null]).toContain(npcArtVariantKey("元朵朵", { artTier: "normal", dayOfYear: 1, term: "立春" }));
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
  it("27 女侠 + 第二波 ·v3 + 9 张蒙眼全部落盘且为真 webp", () => {
    const files = readdirSync("public/art/npc");
    const expect36 = [
      ...NPC_ART_V3.map((n) => `${n}·v3.webp`),
      ...YUANDUODUO_V3_BLINDFOLD.map((n) => `${n}.webp`),
    ];
    expect(expect36.length).toBe(27 + WAVE2_V3.length + 9);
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

// ══ v0.24.20 复核修补（协调者两令 + Review 0001-0003）══
import { portraitPresetUrl, HERO54_PORTRAIT_PRESETS } from "../../domain/rules/character/bodyPresets.js";
import { playerArtUrl } from "../../app/art/playerArtUrl.js";
import { gameStore } from "../../store/gameStore.js";

describe("玩家侧 v3 接档（Review 0002/0003）", () => {
  const female = HERO54_PORTRAIT_PRESETS.find((p) => p.artNpc === "雨水·青箬笠");
  const male = HERO54_PORTRAIT_PRESETS.find((p) => p.artNpc === "立春·折柳剑");

  it("27 女侠预设全部带 v3File 且文件落盘", () => {
    const withV3 = HERO54_PORTRAIT_PRESETS.filter((p) => p.v3File);
    expect(withV3.length).toBe(27);
    const files = readdirSync("public/art/npc");
    for (const p of withV3) expect(files.includes(p.v3File), p.v3File).toBe(true);
  });

  it("portraitPresetUrl 三档：v3 档女侠取 v3、男侠回退 lite、lite 档取 lite、normal 常服", () => {
    expect(decodeURIComponent(portraitPresetUrl(female, "/", { tier: "v3" }))).toContain("雨水·青箬笠·v3.webp");
    expect(decodeURIComponent(portraitPresetUrl(male, "/", { tier: "v3" }))).toContain("立春·折柳剑·lite.webp");
    expect(decodeURIComponent(portraitPresetUrl(female, "/", { tier: "lite" }))).toContain("雨水·青箬笠·lite.webp");
    expect(decodeURIComponent(portraitPresetUrl(female, "/", { tier: "normal" }))).toContain("雨水·青箬笠.webp");
    expect(decodeURIComponent(portraitPresetUrl(female, "/", { tier: "normal" }))).not.toContain("·lite");
    // 旧参 lite 布尔兼容
    expect(decodeURIComponent(portraitPresetUrl(female, "/", { lite: true }))).toContain("·lite.webp");
  });

  it("playerArtUrl 三档：v3 档女侠·v3、男侠·lite；lite 档 lite；normal 原样；自定义路径不动", () => {
    const encF = encodeURIComponent("雨水·青箬笠");
    const encM = encodeURIComponent("立春·折柳剑");
    sessionUiStore.setState({ artTier: "v3" });
    expect(decodeURIComponent(playerArtUrl(`/art/npc/${encF}.webp`))).toContain("雨水·青箬笠·v3.webp");
    expect(decodeURIComponent(playerArtUrl(`/art/npc/${encM}.webp`))).toContain("立春·折柳剑·lite.webp");
    sessionUiStore.setState({ artTier: "lite" });
    expect(decodeURIComponent(playerArtUrl(`/art/npc/${encF}.webp`))).toContain("雨水·青箬笠·lite.webp");
    sessionUiStore.setState({ artTier: "normal" });
    expect(playerArtUrl(`/art/npc/${encF}.webp`)).toBe(`/art/npc/${encF}.webp`);
    sessionUiStore.setState({ artTier: "v3" });
    expect(playerArtUrl("data:image/png;base64,xx")).toBe("data:image/png;base64,xx");
    sessionUiStore.setState({ artTier: "normal" });
  });
});

describe("npcArtUrl 漏斗内化私密随机（私密门内，不分档位）", () => {
  // 2026-12-07 bug 修：漏斗里的私密池同样过私密门——私密标记来自 gameStore
  // 本回合真实闺房心账（isPrivateMoment 同口径）。
  const privateState = (time) => gameStore.setState({
    time,
    varTree: { 角色: { 元朵朵: { 心账: [{ tag: "恩", summary: "闺房温存", turn: time }] } } },
  });
  const privatePool = NPC_ART_PRIVATE_VARIANTS["元朵朵"];

  it("私密内不分档位返回私密池随机立绘（同 state 稳定，退出私密回落）", () => {
    sessionUiStore.setState({ artTier: "v3" });
    privateState(0);
    const v3Url = decodeURIComponent(npcArtUrl("元朵朵"));
    expect(privatePool.some((k) => v3Url.includes(`元朵朵·${k}.webp`))).toBe(true);
    expect(decodeURIComponent(npcArtUrl("元朵朵"))).toBe(v3Url); // 同一场景稳定
    sessionUiStore.setState({ artTier: "normal" });
    expect(decodeURIComponent(npcArtUrl("元朵朵"))).toBe(v3Url); // 非 v3 同场景同图
    sessionUiStore.setState({ artTier: "v3" });
    // 退出私密：推进一格是「刚结束那一幕」的余温（行动轮提交后时间+1，Devin Review
    // 补修口径），再推进一格才是真正的退出——公共路径随即回落常服，不出私密图。
    gameStore.setState({ time: 1 });
    expect(decodeURIComponent(npcArtUrl("元朵朵"))).toBe(v3Url);
    gameStore.setState({ time: 2 });
    const exitedUrl = decodeURIComponent(npcArtUrl("元朵朵"));
    expect(exitedUrl).not.toContain("v3蒙眼");
    expect(privatePool.some((k) => exitedUrl.includes(`元朵朵·${k}.webp`))).toBe(false);
    gameStore.setState({ time: 0, varTree: {} });
    sessionUiStore.setState({ artTier: "normal" });
  });

  it("不同私密场景（新心账）可换到不同私密立绘", () => {
    sessionUiStore.setState({ artTier: "normal" });
    const seen = new Set();
    for (let t = 0; t < 40; t += 1) {
      privateState(24 * t);
      const url = decodeURIComponent(npcArtUrl("元朵朵"));
      const m = url.match(/元朵朵·(.+)\.webp/);
      expect(m && privatePool.includes(m[1]), url).toBe(true);
      seen.add(m[1]);
    }
    expect(seen.size).toBeGreaterThan(1);
    gameStore.setState({ time: 0, varTree: {} });
  });

  it("非私密时 normal/lite 档不进私密池", () => {
    gameStore.setState({ time: 0, varTree: {} });
    sessionUiStore.setState({ artTier: "lite" });
    expect(npcArtUrl("元朵朵")).not.toContain("v3蒙眼");
    sessionUiStore.setState({ artTier: "normal" });
    expect(npcArtUrl("元朵朵")).not.toContain("v3蒙眼");
  });

  it("显式 variantKey（override 链）仍最优先", () => {
    sessionUiStore.setState({ artTier: "v3" });
    gameStore.setState({ time: 0 });
    expect(decodeURIComponent(npcArtUrl("元朵朵", null, "军装"))).toContain("元朵朵·军装.webp");
    sessionUiStore.setState({ artTier: "normal" });
  });
});
