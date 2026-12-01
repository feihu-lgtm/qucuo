// WO-27B 风月服务 narrateBeat 结构保证（app 层——features 层禁令不得反依赖 app）。
import { describe, expect, it } from "vitest";
import { narrateBeat } from "./narrativeBeat.js";
import { settleBrothelService } from "../../features/buildings/brothel.js";

const baseChar = {
  money: 300, hp: [50, 100], special: { 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5, 气运: 5 },
  conditions: [],
};
const lamu = { name: "拉姆曲珍", id: "resident_lamuquzhen" };
function stateIn(buildingId, npcs = []) {
  return {
    char: { ...baseChar }, skills: {}, inv: [], flags: [], time: 500, pot: 0,
    varTree: {}, room: { name: "天都镇", buildingId, npcs }, questProgress: {}, world: {},
  };
}

describe("③ narrateBeat 结构保证：AI 失败/空正文/闸不过零扣零发", () => {
  it("AI 失败 → 不落账，只一行 failText", async () => {
    const applied = [];
    const logs = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: false }),
      failText: "  天机暂阻",
      notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0); // 零落账
    expect(logs.some((l) => l.text.includes("天机暂阻"))).toBe(true);
  });

  it("闸不过（人走了）→ 不落账，notYetText", async () => {
    const applied = [];
    const logs = [];
    const st = stateIn("bath_tiandu_huachi", []); // 人不在
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: true }),
      failText: "  天机暂阻",
      notYetText: "  这会子办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
    expect(logs.some((l) => l.text.includes("办不成"))).toBe(true);
  });

  it("AI 成功 → 重裁落账一次且 settle/innerSettle 可剥离不二次派发", async () => {
    const applied = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    const strip = (r) => { const { settle, innerSettle, ...rest } = r; return rest; };
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: true }),
      failText: "x", notYetText: "y",
      apply: (post) => applied.push(strip(post)),
    });
    expect(applied).toHaveLength(1);
    expect(applied[0].settle).toBeUndefined(); // 剥离——applyResult 不再二次派发叙事
    expect(applied[0].changes.char.money).toBe(265);
  });
});
import { venueActWithDropGuard } from "./useBuildingHandlers.js";
import { gameStore, initGameStore } from "../../store/gameStore.js";

describe("③ 面板 act 换房/切档守卫：飞行期间走人或读档 → drop 零扣钱", () => {
  const roomState = (name) => ({
    room: { name, desc: "", exits: [], npcs: [] }, char: { money: 300 }, inv: [], flags: [], time: 500, varTree: {},
  });
  it("act 飞行期间换房 → {drop:true}（narrateBeat 整条丢弃零落账）", async () => {
    initGameStore(roomState("天都镇"));
    const act = async () => {
      gameStore.setState(roomState("锦官城")); // 叙事飞行中玩家走人
      return { ok: true, narrated: true };
    };
    const r = await venueActWithDropGuard(act, "prompt", "huachi_bath");
    expect(r.drop).toBe(true);
  });
  it("房间未变 → 原样透传 act 结果", async () => {
    initGameStore(roomState("天都镇"));
    const act = async () => ({ ok: true, narrated: true });
    const r = await venueActWithDropGuard(act, "prompt", "huachi_bath");
    expect(r.ok).toBe(true);
    expect(r.drop).toBeUndefined();
  });
  it("drop 结果进 narrateBeat → 零 apply 零 failText（丢弃不是失败）", async () => {
    const applied = [];
    const logs = [];
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(stateIn("bath_tiandu_huachi", [lamu]), "huachi_bath"),
      narrate: async () => ({ drop: true }),
      failText: "  天机暂阻", notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
    expect(logs).toHaveLength(0); // 丢弃静默——不写进新场景
  });
});

describe("④ act(settle) 通道：失败/空正文零落账的结构证明", () => {
  it("act 返回 ok:false → narrateBeat 零 apply（钱是 feature 账，不过手 act）", async () => {
    const applied = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: false, narrated: false }), // act 失败回执形状
      failText: "  天机暂阻", notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0); // 钱/属性/好感/时辰全在 changes 里——不 apply 即全不变
  });
  it("act 返回 narrated:false（空正文）→ 同样零 apply", async () => {
    const applied = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: false }),
      failText: "  天机暂阻", notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
  });
});
import { soloMeditateOnXueyao, refineMedicineOnXueyao } from "../../domain/rules/judge/rules/xueyaoBedRules.js";

describe("① 雪瑶寒榻叙事先行闸：AI 失败/空正文/切档零扣次数零发奖零耗奇物", () => {
  const xueyaoState = () => ({
    char: { money: 100, hp: [60, 100], neigong: 5, special: { 体魄: 5, 魅力: 5 }, conditions: [] },
    skills: {}, inv: [{ name: "千年冰魄莲" }], flags: [], time: 500, pot: 0,
    varTree: {}, room: { name: "雪山派", buildingId: "xueyao_bed_xueshan", npcs: [{ name: "玄女", id: "resident_xuannv" }] }, questProgress: {}, world: {},
  });
  it("solo AI 失败 → 不落账（日次数/潜能分毫未动）", async () => {
    const applied = [];
    const st = xueyaoState();
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => soloMeditateOnXueyao(st),
      narrate: async () => ({ ok: false }),
      failText: "  天机暂阻", notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0); // 不 apply 即 flags 无日戳、pot 无账——次数潜能全未动
  });
  it("refine 空正文 → 不落账（奇物不耗、终生旗不置）", async () => {
    const applied = [];
    const st = xueyaoState();
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => refineMedicineOnXueyao(st, "千年冰魄莲"),
      narrate: async () => ({ ok: true, narrated: false }),
      failText: "  天机暂阻", notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
  });
  it("切档 drop → 静默零落账", async () => {
    const applied = [];
    const logs = [];
    const st = xueyaoState();
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => soloMeditateOnXueyao(st),
      narrate: async () => ({ drop: true }),
      failText: "  天机暂阻", notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
    expect(logs).toHaveLength(0);
  });
});
