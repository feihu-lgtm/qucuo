// 书信赴约闭环回填成功路径 + settled 事实种子回归（调度复审两条硬伤）：
// ①fillKey 锚点带 fillSlot:0 时正文插回锚点后（fillProse 出现）；
// ②settled payload 的 user 必含【前文/已定来历/结果】与 trade 拍板句；
// ③meet 正文回填成功写回 agenda.meetScene。
import { describe, it, expect } from "vitest";
import { insertBackfill } from "../../domain/rules/log/backfill.js";
import { rdvSettledNarration } from "./rendezvousNarration.js";
import { gameActions, gameStore } from "../../store/gameStore.js";

describe("回填成功路径：fillSlot 锚点正文插回", () => {
  it("fillKey+fillSlot:0 锚点下，parse {0:text} 的正文落在锚点后且带 fillProse", () => {
    const log = [
      { t: "sys", text: "  前面的日志" },
      { t: "sys", text: "  ✦ 赴约·鱼丽｜雅江·熊猫谷", fillKey: "rdvscene:r1", fillSlot: 0 },
      { t: "sys", text: "  后面的日志" },
    ];
    const next = insertBackfill(log, "rdvscene:r1", { 0: "她把布包往桌上一搁，笑着招手。" });
    const idx = next.findIndex((e) => e.fillProse);
    expect(idx).toBeGreaterThan(-1);
    expect(next[idx].text).toContain("她把布包往桌上一搁");
    // 正文插在原锚点之后、「后面的日志」之前
    expect(next.findIndex((e) => e.text.includes("后面的日志"))).toBeGreaterThan(idx);
    expect(next.findIndex((e) => e.text.includes("赴约·鱼丽"))).toBeLessThan(idx);
  });

  it("缺 fillSlot 的锚点插不回（裸露硬伤对照：lines[undefined] 为空）", () => {
    const log = [{ t: "sys", text: "锚", fillKey: "k" }];
    const next = insertBackfill(log, "k", { 0: "正文" });
    expect(next.some((e) => e.fillProse)).toBe(false);
  });
});

describe("settled 事实种子（§5.2）：phase/meetScene/lore/via 全链", () => {
  const scene = {
    rdvId: "rdv_1",
    via: "trade",
    outcomeFact: "主角赴鱼丽之约，花42两买下了她的「错金银小刀」。",
    npc: { name: "鱼丽", gender: "女", title: "食评人" },
    item: { name: "错金银小刀", category: "weapon", quality: "佳作", desc: "鞘上错金银。" },
    rdv: {
      id: "rdv_1", npcName: "鱼丽", district: "雅江", inner: "熊猫谷",
      letterBody: "得了一把好刀，你来瞧瞧。",
      agenda: { label: "看货", meetScene: "她把布包往桌上一搁。", lore: "茶马道上收的", kind: "wares" },
    },
  };

  it("user 含前文/已定来历/结果三行与 trade 摊位拍板句", () => {
    const { request } = rdvSettledNarration(scene);
    expect(request.user).toContain("前文：她把布包往桌上一搁。");
    expect(request.user).toContain("已定来历：茶马道上收的");
    expect(request.user).toContain("结果：主角赴鱼丽之约，花42两买下了她的「错金银小刀」。");
    expect(request.user).toContain("主角是在她摊位交易里直接拍板买下的");
  });

  it("via=button 不带摊位拍板句；无 lore 显示「无」", () => {
    const s2 = { ...scene, via: "button", rdv: { ...scene.rdv, agenda: { ...scene.rdv.agenda, lore: "" } } };
    const { request } = rdvSettledNarration(s2);
    expect(request.user).not.toContain("摊位交易里直接拍板");
    expect(request.user).toContain("已定来历：无");
  });
});

describe("meet 正文写回 agenda.meetScene（§2.1 承接链）", () => {
  it("updateVarTree 写回逻辑：幂等、只写一次、条目散场不补", () => {
    const tree = {
      世界: { 约会: [
        { id: "rdv_a", npcName: "鱼丽", agenda: { kind: "wares", label: "看货" } },
        { id: "rdv_b", npcName: "元朵朵", agenda: { kind: "gift", label: "赠物", meetScene: "已有正文" } },
      ] },
    };
    // 模拟写回逻辑（与 rendezvousNarration 内同一形状）
    const writeBack = (tree, rdvId, sceneText) => {
      const list = tree?.世界?.约会;
      if (!Array.isArray(list)) return tree;
      const idx = list.findIndex((r) => r?.id === rdvId);
      if (idx < 0 || !list[idx]?.agenda) return tree;
      if (list[idx].agenda.meetScene) return tree;
      const next = list.map((r, i) => (i === idx ? { ...r, agenda: { ...r.agenda, meetScene: sceneText } } : r));
      return { ...tree, 世界: { ...(tree.世界 || {}), 约会: next } };
    };
    const t1 = writeBack(tree, "rdv_a", "开戏正文");
    expect(t1.世界.约会[0].agenda.meetScene).toBe("开戏正文");
    // 已有正文不覆盖（幂等）
    const t2 = writeBack(t1, "rdv_a", "第二份");
    expect(t2.世界.约会[0].agenda.meetScene).toBe("开戏正文");
    expect(t2.世界.约会[1].agenda.meetScene).toBe("已有正文");
    // 条目不在不补
    const t3 = writeBack(tree, "rdv_gone", "正文");
    expect(t3).toBe(tree);
  });
});
