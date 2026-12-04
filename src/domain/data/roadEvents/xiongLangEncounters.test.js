// 熊山口/大草甸深处/狼曲河谷遭遇表 · 行为测试（总纲 §1 提示词承诺兑现）。
//   ① 遭遇按路线/条件命中：进大草甸、鱼定村、玉泉寨时按谓词分档入池
//   ② AI 失败零状态：结算事实由系统确定性产出，与旁白有无完全解耦
//   ③ 条目不预制正文：seed 只作说书人提示词种子，功能层不得直写日志
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROAD_EVENT_BY_ID } from "./index.js";
import { isEligible, eligibleEvents, resolveRoadEvent } from "../../rules/livingWorld/roadEvents.js";

const XIONG_IDS = ["L21", "L22", "L23", "L24", "L25", "L26", "L27", "L28"];
const LANGQU_IDS = ["J21", "J22", "J23", "J24"];

function makeState({ rep = 0, time = 24 * 30 + 10 } = {}) {
  return {
    time,
    flags: [],
    char: { special: { 体魄: 7, 智谋: 7, 悟性: 7, 身法: 7, 气运: 5, 魅力: 5 } },
    companionState: {},
    varTree: { 世界: { 势力声誉: { 黑风寨: rep }, 事件录: [], 游走册: {} } },
    worldTension: {},
  };
}

describe("熊山/狼曲遭遇表 · 按路线与条件命中", () => {
  it("十二条目全部入库，编号/类别归属正确", () => {
    for (const id of [...XIONG_IDS, ...LANGQU_IDS]) {
      expect(ROAD_EVENT_BY_ID[id], id).toBeTruthy();
    }
    expect(ROAD_EVENT_BY_ID.L25.cat).toBe("L");
    expect(ROAD_EVENT_BY_ID.J23.cat).toBe("J");
  });

  it("熊山口兽遇在进大草甸/鱼定村时入池，不进无关城镇", () => {
    const state = makeState();
    for (const node of ["大草甸", "鱼定村"]) {
      const pool = eligibleEvents(state, node).map((e) => e.id);
      expect(pool, `${node} 应含 L21`).toContain("L21");
      expect(pool, `${node} 应含 L25`).toContain("L25");
    }
    const tiandu = eligibleEvents(state, "天都镇").map((e) => e.id);
    for (const id of XIONG_IDS) expect(tiandu, `天都镇不应含 ${id}`).not.toContain(id);
  });

  it("大草甸深处兽遇只在大草甸入池", () => {
    const state = makeState();
    const pool = eligibleEvents(state, "大草甸").map((e) => e.id);
    expect(pool).toContain("L26");
    expect(pool).toContain("L27");
    const yuding = eligibleEvents(state, "鱼定村").map((e) => e.id);
    expect(yuding).not.toContain("L26");
  });

  it("狼曲游哨在进大草甸/玉泉寨时入池，声誉分档互斥", () => {
    for (const node of ["大草甸", "玉泉寨"]) {
      const neutral = eligibleEvents(makeState({ rep: 0 }), node).map((e) => e.id);
      expect(neutral, `${node} 中立含 J21`).toContain("J21"); // rep=0 在中立窗口 [-10,10) 内
      expect(neutral).toContain("J24");
      expect(neutral, "中立不含熟脸 J22").not.toContain("J22");
      expect(neutral, "中立不含交恶 J23").not.toContain("J23");

      const friendly = eligibleEvents(makeState({ rep: 15 }), node).map((e) => e.id);
      expect(friendly, "交好含熟脸 J22").toContain("J22");
      expect(friendly, "交好不再被盘查收买路钱 J21").not.toContain("J21");
      expect(friendly, "交好不含交恶 J23").not.toContain("J23");

      const hostile = eligibleEvents(makeState({ rep: -30 }), node).map((e) => e.id);
      expect(hostile, "交恶含盯梢 J23").toContain("J23");
      expect(hostile, "交恶不走中立盘查 J21").not.toContain("J21");
      expect(hostile, "交恶不含熟脸 J22").not.toContain("J22");
    }
    const tiandu = eligibleEvents(makeState({ rep: 15 }), "天都镇").map((e) => e.id);
    for (const id of LANGQU_IDS) expect(tiandu).not.toContain(id);
  });

  it("中立边界：rep=9 不算熟脸，rep=-10 不算交恶（含边界值语义）", () => {
    const almostFriendly = eligibleEvents(makeState({ rep: 9 }), "大草甸").map((e) => e.id);
    expect(almostFriendly).not.toContain("J22");
    const boundary = eligibleEvents(makeState({ rep: -10 }), "大草甸").map((e) => e.id);
    expect(boundary).not.toContain("J23"); // rep=-10 满足 factionRepGte(-10)，not 取反 → 交恶盯梢不触发（须 strict 更恶）
  });
});

describe("熊山/狼曲遭遇表 · 结算与旁白解耦（WO-25Q 既有链路如实测）", () => {
  const fixedRng = () => 0.01; // 必成
  const roll = (id) => ({
    eventId: id, destNode: "大草甸", day: 30, turn: 720,
    cast: { kind: "role", faction: "黑风寨", role: "巡山人", name: "测试哨" },
    options: [],
  });

  it("结算事实完全由系统产出：同一 rng 两次结算逐字节全等，不接收任何旁白输入", () => {
    for (const id of ["L21", "L25", "J21", "J23"]) {
      const a = resolveRoadEvent(roll(id), "main", makeState(), { rng: fixedRng });
      const b = resolveRoadEvent(roll(id), "main", makeState(), { rng: fixedRng });
      expect(a.facts).toEqual(b.facts);
      expect(a.facts.length).toBeGreaterThan(0);
    }
  });

  // 口径如实（Review 退回修正）：本条测的是 leave 选项零事实。现链路为 WO-25Q 设计——
  // 确定性事实先落账、说书人演绎异步后发，AI 失败不回滚已落事实（既有设计，另立单）。
  it("离开选项零事实——抽身时银两、气血、物品、时间一律不动", () => {
    for (const id of [...XIONG_IDS, ...LANGQU_IDS]) {
      const out = resolveRoadEvent(roll(id), "leave", makeState(), { rng: fixedRng });
      expect(out.facts, `${id} leave 须零事实`).toEqual([]);
    }
  });

  it("成败两路事实均为系统码解析产物，数值确定（无 AI 填空位）", () => {
    const win = resolveRoadEvent(roll("L21"), "main", makeState(), { rng: () => 0.01 });
    const lose = resolveRoadEvent(roll("L21"), "main", makeState(), { rng: () => 0.99 });
    expect(win.success).toBe(true);
    expect(lose.success).toBe(false);
    const winOps = win.facts.map((f) => f.op);
    const loseOps = lose.facts.map((f) => f.op);
    expect(winOps).toContain("PROGRESS_CULTIVATION");
    expect(loseOps).toContain("CHANGE_VITALS_SILVER");
    // 失败路只扣气血/挂状态，绝不含奖励位
    expect(loseOps).not.toContain("GRANT_ITEM");
    expect(loseOps).not.toContain("COMPANION_CANDIDATE");
  });

  it("虎王/白虎/狼王/白马等稀有遇只遇一次标记齐备", () => {
    for (const id of ["L23", "L25", "L26", "L27"]) {
      expect(ROAD_EVENT_BY_ID[id].once, id).toBe(true);
    }
  });
});



describe("熊山/狼曲遭遇表 · 天机券挂账（AI 未演绎不直接入背包）", () => {
  it("item: 券在结算时只进 roadPendingWarrants 挂账，背包零直接授予", async () => {
    const { settleRoadEventChoice } = await import("../../../features/roadevent/settle.js");
    const roll = {
      eventId: "L21", destNode: "大草甸", day: 30, turn: 720,
      cast: null,
      options: [
        { key: "main", label: "近前周旋" },
        { key: "alt", label: "以食诱之" },
        { key: "leave", label: "悄然退开" },
      ],
    };
    // rng 必成 → win 含 item:杂物:roll 天机券
    const settled = settleRoadEventChoice({ roll, optionKey: "main", state: makeState(), rng: () => 0.01, luck: 5 });
    expect(settled.heldWarrants.length, "win 应挂起至少一张天机券").toBeGreaterThan(0);
    // varTree 更新器须把券账写进 roadPendingWarrants（演绎/读档后补结的凭据）
    expect(typeof settled.changes.varTree).toBe("function");
    const vt = settled.changes.varTree({});
    expect(vt.roadPendingWarrants?.L21_720?.heldWarrants?.length).toBeGreaterThan(0);
    // 背包直授通道零发生：plain facts 里不得有 GRANT_ITEM（券已被 synthesize 摘出挂账）
    const grantLogs = (settled.logs || []).filter((l) => /收入背包|获得「/.test(l?.text || ""));
    expect(grantLogs, "AI 未演绎前不得有实物入背包日志").toEqual([]);
  });
});


describe("熊山/狼曲遭遇表 · 兽伴入队归真（Review BUG 修）", () => {
  it("beast NPC 入队保兽籍：beast 标记与野兽战斗性格，不套人档", async () => {
    const { unlockImportedCompanion } = await import("../../rules/companion/companion.js");
    const next = unlockImportedCompanion({}, { name: "白虎", beast: true, role: "兽伴", levelCap: 3 });
    const key = "imported_白虎";
    expect(next[key].beast, "槽位 beast 标记").toBe(true);
    expect(next[key].data.beast, "战斗数据 beast").toBe(true);
    expect(next[key].data.profile.moveWeights.攻击).toBeCloseTo(0.55);
    // 人档对照：普通 NPC 不受影响
    const human = unlockImportedCompanion({}, { name: "测试人", levelCap: 3 });
    expect(human.imported_测试人.data.beast).toBe(false);
    expect(human.imported_测试人.data.profile.moveWeights.攻击).toBeCloseTo(0.45);
  });
});


  it("入队兽伴的房内条目仍保好感轨道（礼物不落野生兽错账）", async () => {
    const { unlockImportedCompanion, companionNpcEntry } = await import("../../rules/companion/companion.js");
    const { hasNoAffectionTrack } = await import("../../rules/npc/npcTrack.js");
    const state = unlockImportedCompanion({}, { name: "白虎", beast: true, role: "兽伴", levelCap: 3 });
    const entry = companionNpcEntry(state, "imported_白虎");
    expect(entry.beast).toBe(true);
    expect(entry.companionCandidate, "入队兽伴须保命定同伴旗").toBe(true);
    expect(hasNoAffectionTrack(entry), "入队兽伴不得被判无好感轨道").toBe(false);
    // 野生兽对照：无 candidate 旗的普通兽仍无轨道
    expect(hasNoAffectionTrack({ beast: true, name: "野鸡" })).toBe(true);
  });
describe("熊山/狼曲遭遇表 · 零年龄红线", () => {
  it("J21–J24 新条目 cast 不含年纪段", () => {
    for (const id of LANGQU_IDS) {
      const cast = ROAD_EVENT_BY_ID[id].cast || "";
      const parts = cast.split(":");
      expect(parts.length, `${id} cast=${cast} 不得带年纪段`).toBeLessThanOrEqual(3);
    }
  });

  it("年纪缺省时提示词不拼「岁上下」、无 undefined", async () => {
    const { parseCast } = await import("../../rules/livingWorld/roadEvents.js");
    const slot = parseCast("黑风寨:巡山人:男");
    expect(slot.age).toBeUndefined();
    // describe 拼接逻辑复刻：age 缺省则不出现岁字（对 roadEvents.js:276 行为的契约测试）
    const { buildRoadEventNote } = await import("../../rules/livingWorld/roadEvents.js");
    const note = buildRoadEventNote({
      eventId: "J21", destNode: "大草甸", day: 30, turn: 720,
      cast: { kind: "role", faction: "黑风寨", role: "巡山人", gender: "男", name: "测试哨" },
      situations: [], options: [],
    }, makeState());
    const text = typeof note === "string" ? note : JSON.stringify(note);
    expect(text).not.toContain("undefined");
    expect(text).not.toContain("岁上下");
  });
});

describe("熊山/狼曲遭遇表 · 不预制正文", () => {
  function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path, out);
      else if (/\.(js|jsx)$/.test(name) && !/\.test\./.test(name)) out.push(path);
    }
    return out;
  }

  it("功能层不得把路遇事件 seed 直接写进日志正文（seed 只进提示词）", () => {
    const SEED_LOG_RE = /\b(?:text|log|content)\s*[:+][^,}\n]*\.seed\b/;
    const hits = ["src/features", "src/app", "src/engine", "src/ui"]
      .flatMap((root) => walk(root))
      .flatMap((file) =>
        readFileSync(file, "utf8").split("\n")
          .map((line, i) => (SEED_LOG_RE.test(line) ? `${file}:${i + 1}` : null))
          .filter(Boolean));
    expect(hits).toEqual([]);
  });

  it("条目 seed 是情节核而非成稿：不含结局裁定词（成败由系统掷检）", () => {
    for (const id of [...XIONG_IDS, ...LANGQU_IDS]) {
      const seed = ROAD_EVENT_BY_ID[id].seed;
      expect(seed.includes("你成功")).toBe(false);
      expect(seed.includes("你失败")).toBe(false);
      expect(seed.includes("主角成功")).toBe(false);
    }
  });
});
