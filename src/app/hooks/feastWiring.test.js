// 合龙自查接线行为回归：FEAST-4 礼账台两件 / FEAST-5 白事三件入口真达 probe——
// 到场闸生效、拒绝零状态（银两/生死簿/盛事账分毫不动）、handlers 命令已登记。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFeastVariantBeat } from "./feastVariantBeat.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { buildFuneralConfig, FUNERAL_KIND } from "../../plugins/dungeon/rules/funeralVariants.js";
import { buildVariantConfig } from "../../plugins/dungeon/rules/feastVariants.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const FID = "funeral_鱼定村_9";
const SID = "shou_鱼定村_1";
const okNarrate = async () => ({ ok: true, text: "灵堂上白幡低垂，哭声一片。" });
const failNarrate = async () => ({ ok: false });

const mkFuneral = () => {
  const config = buildFuneralConfig({ id: FID, district: "鱼定村" });
  return {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { kind: FUNERAL_KIND, district: "鱼定村", deceased: "老更夫", mourner: "更夫婆娘", guests: ["宾客甲"] },
  };
};
const mkShou = () => {
  const config = buildVariantConfig("shou", { id: SID, district: "鱼定村" });
  return {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { kind: "shou", protagonist: "老张头", guests: ["宾客甲"], district: "鱼定村", dishSeqMark: 0 },
  };
};
const prep = ({ room = "鱼定村", money = 300, feasts } = {}) => {
  gameStore.setState({
    time: 5,
    room: { name: room, npcs: [] },
    char: { name: "主角", money, hp: [80, 100], special: { 体魄: 5, 悟性: 5, 口才: 8, 魅力: 8 } },
    varTree: { 世界: { 盛事: feasts, 灶艺: { dishes: [], dishSeq: 0 } } },
    inv: [], skills: [],
  });
};
const snap = () => JSON.stringify(gameStore.getState().varTree);
const VALID_CONFIG = {
  规格: "大宴", 预算: { 垫付: 50 }, 规矩: "川西汉人", 席面: "九大碗",
  礼乐: "唢呐班", 宾客座次: [], 安保: "镖局护院",
  招商外售: [{ kind: "席位", price: 5 }],
};

describe("合龙接线：白事三件+礼账台两件 handler→probe 真达", () => {
  it("funeralMourn：到场吊唁落账（mourned+耗时），不到场拒绝零状态", async () => {
    prep({ feasts: { [FID]: mkFuneral() } });
    await narrateFeastVariantBeat({ kind: "funeralMourn", payload: { id: FID }, narrateOverride: okNarrate, roomName: "鱼定村" });
    const inst = gameStore.getState().varTree.世界.盛事[FID];
    expect(inst.cast.mourned).toBe(true); // probe 真达并落账
    expect(gameStore.getState().time).toBe(6); // 耗时 1 时辰
    // 不到场：probe 拒零状态
    prep({ room: "锦官城", feasts: { [FID]: mkFuneral() } });
    const before = snap();
    await narrateFeastVariantBeat({ kind: "funeralMourn", payload: { id: FID }, narrateOverride: okNarrate, roomName: "锦官城" });
    expect(snap()).toBe(before);
    expect(gameStore.getState().time).toBe(5);
  });
  it("inheritance：到场宣读遗产真达落账 estateSettled；不到场拒绝零状态", async () => {
    prep({ feasts: { [FID]: mkFuneral() } });
    await narrateFeastVariantBeat({ kind: "inheritance", payload: { id: FID }, narrateOverride: okNarrate, roomName: "鱼定村" });
    // probe 真达：遗产结算标记落账（空遗产也记 count:0——宣读动作本身生效）
    expect(gameStore.getState().varTree.世界.盛事[FID].cast.estateSettled).toBeTruthy();
    // 不到场：probe 拒零状态
    prep({ room: "锦官城", feasts: { [FID]: mkFuneral() } });
    const before = snap();
    await narrateFeastVariantBeat({ kind: "inheritance", payload: { id: FID }, narrateOverride: okNarrate, roomName: "锦官城" });
    expect(snap()).toBe(before);
  });
  it("feudFight：修罗场未触发（feudSparked 空）probe 拒零状态", async () => {
    prep({ feasts: { [FID]: mkFuneral() } });
    const before = snap();
    await narrateFeastVariantBeat({ kind: "feudFight", payload: { id: FID }, narrateOverride: okNarrate, roomName: "鱼定村" });
    expect(snap()).toBe(before);
    expect(gameStore.getState().time).toBe(5);
  });
  it("organizerSetup：到场+合法配置落后台账扣垫付，AI 失败零扣银", async () => {
    prep({ feasts: { [SID]: mkShou() } });
    // AI 失败：零落账零扣银（叙事先行铁律）
    prep({ feasts: { [SID]: mkShou() } });
    const before = snap();
    await narrateFeastVariantBeat({ kind: "organizerSetup", payload: { id: SID, config: VALID_CONFIG }, narrateOverride: failNarrate, roomName: "鱼定村" });
    expect(snap()).toBe(before);
    expect(gameStore.getState().char.money).toBe(300);
    // AI 成功：后台落账+垫付真扣
    await narrateFeastVariantBeat({ kind: "organizerSetup", payload: { id: SID, config: VALID_CONFIG }, narrateOverride: okNarrate, roomName: "鱼定村" });
    expect(gameStore.getState().varTree.世界.盛事[SID].后台?.configured).toBe(true);
    expect(gameStore.getState().char.money).toBe(250);
    // 不到场：拒绝零状态
    prep({ room: "锦官城", feasts: { [SID]: mkShou() } });
    const b2 = snap();
    await narrateFeastVariantBeat({ kind: "organizerSetup", payload: { id: SID, config: VALID_CONFIG }, narrateOverride: okNarrate, roomName: "锦官城" });
    expect(snap()).toBe(b2);
    expect(gameStore.getState().char.money).toBe(300);
  });
  it("organizerVendors：未设后台拒绝零状态", async () => {
    prep({ feasts: { [SID]: mkShou() } });
    const before = snap();
    await narrateFeastVariantBeat({ kind: "organizerVendors", payload: { id: SID }, narrateOverride: okNarrate, roomName: "鱼定村" });
    expect(snap()).toBe(before);
  });
  it("命令注册：variant 九件+regards 入 hooks 与 infra 登记表", async () => {
    const { HOOK_ENTRIES } = await import("../../engine/commands/hooks.js");
    const variant = HOOK_ENTRIES.find((e) => e.id === "variant");
    for (const h of ["handleOrganizerSetup", "handleOrganizerVendors", "handleFuneralMourn", "handleInheritance", "handleFeudFight"]) {
      expect(variant.hooks.useBuildingHandlers, h).toContain(h);
    }
    const regards = HOOK_ENTRIES.find((e) => e.id === "regards");
    expect(regards?.hooks.useBuildingHandlers).toContain("handleSendRegards");
    const infra = (await import("../../infra/commands.js")).default ?? null;
    // infra/commands.js 导出形态：数组或注册表——只锁 regards 在册
    const src = await import("node:fs").then((fs) => fs.readFileSync(new URL("../../infra/commands.js", import.meta.url), "utf8"));
    expect(src).toContain('"regards"');
    void infra;
  });
});
