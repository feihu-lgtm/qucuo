import { describe, it, expect, vi } from "vitest";
import {
  COMPANION_CHATTER_CHANCE,
  STRONG_EVENT_WEIGHTS,
  eventChatterWeight,
  CHATTER_COOLDOWN_TURNS,
  CHATTER_GAP_TURNS,
  createChatterMemory,
  eligibleChatters,
  pickChatter,
  companionChatterTick,
  companionReunionLine,
} from "./companionChatter.js";

const mkCs = (entries) => ({ ...entries });
const c = (name, opts = {}) => ({ unlocked: true, label: name, data: { name, personality: opts.personality || "" }, beast: !!opts.beast, stationed: opts.stationed });
const fakeAsk = () => vi.fn(async (_sys, user) => {
  if (user.includes("同伴甲：")) {
    const a = user.match(/同伴甲：([^（\n]+)/)?.[1]?.trim() || "甲";
    const b = user.match(/同伴乙：([^（\n]+)/)?.[1]?.trim() || "乙";
    return JSON.stringify({ lines: { [a]: "前面风大。", [b]: "跟紧些。" }, bondDelta: 1 });
  }
  return "这趟走得挺顺。";
});

const FOLL = {
  a: c("元朵朵", { personality: "迷之自信·商业奇才妄想、娇憨仗义" }),
  b: c("雪豹", { beast: true }),
};

describe("eligibleChatters：随行=解锁且未留守", () => {
  it("留守同伴不进插话池，随行/兽类/随从都在", () => {
    const cs = mkCs({ ...FOLL, s: { ...c("阿香"), stationed: { district: "天都镇", roomId: "客栈" } } });
    const names = eligibleChatters(cs).map((w) => w.name).sort();
    expect(names).toEqual(["元朵朵", "雪豹"]);
  });
});

describe("pickChatter：概率触发可打桩", () => {
  it("rng 打桩：低于阈值才开口", () => {
    const cs = mkCs(FOLL);
    expect(pickChatter(cs, { rng: () => COMPANION_CHATTER_CHANCE + 0.01 })).toBeNull();
    expect(pickChatter(cs, { rng: () => 0.01 }).name).toBe("元朵朵");
  });
});

describe("companionChatterTick：评价玩家活动，AI 现写，写不成不说话", () => {
  it("AI 句原样产出 {speaker,line}", async () => {
    const ask = vi.fn(async () => "这次买卖分红可别忘了本小姐！");
    const out = await companionChatterTick({
      companionState: mkCs({ a: FOLL.a }), roomName: "天都镇", memory: createChatterMemory(),
      activity: { text: "打劫货商", intent: "STEAL" }, ask, rng: () => 0,
    });
    expect(out).toMatchObject({ speaker: "元朵朵", line: "这次买卖分红可别忘了本小姐！" });
    expect(ask).toHaveBeenCalledOnce();
  });

  it("没配 AI 或 AI 返回空时同伴不插话（返回 null，不走预制池）", async () => {
    const noAi = await companionChatterTick({
      companionState: mkCs({ a: FOLL.a }), memory: createChatterMemory(),
      activity: { text: "偷她荷包", intent: "STEAL" }, rng: () => 0,
    });
    expect(noAi).toBeNull();

    const emptyAi = await companionChatterTick({
      companionState: mkCs({ a: FOLL.a }), memory: createChatterMemory(),
      activity: { text: "偷她荷包", intent: "STEAL" }, ask: vi.fn(async () => "  "), rng: () => 0,
    });
    expect(emptyAi).toBeNull();
  });

  it("雪豹/珍珠已化形：按人说话，走 AI，人设写入提示词", async () => {
    const ask = vi.fn(async () => "前面有风。");
    const cs = mkCs({ snowLeopard: c("雪豹", { beast: true }) });
    const out = await companionChatterTick({ companionState: cs, activity: {}, ask, rng: () => 0, memory: createChatterMemory() });
    expect(ask).toHaveBeenCalledOnce();
    expect(out).toMatchObject({ speaker: "雪豹", line: "前面有风。" });
    expect(ask.mock.calls[0][1]).toMatch(/雪豹化形/);

    const pearl = eligibleChatters(mkCs({ pearl: c("珍珠", { beast: true }) }))[0];
    expect(pearl.voice).toBe("human");
    expect(pearl.personality).toMatch(/小白马珍珠化形/);
  });

  it("不会说人话的同伴也走 AI，提示词写清开口方式", async () => {
    const cases = [
      ["墨团", { beast: true }, /灵兽/],
      ["铁伯", { mute: true }, /机关造物/],
      ["哑奴", { voice: "silent" }, /哑巴/],
    ];
    for (const [name, slot, rule] of cases) {
      const ask = vi.fn(async () => "（比划了一下。）");
      const cs = mkCs({ k: { ...c(name, { beast: slot.beast }), ...slot } });
      const out = await companionChatterTick({ companionState: cs, activity: {}, ask, rng: () => 0, memory: createChatterMemory() });
      expect(ask, name).toHaveBeenCalledOnce();
      expect(ask.mock.calls[0][0], name).toMatch(rule);
      expect(out).toMatchObject({ speaker: name, line: "（比划了一下。）" });
    }
  });

  it("没配 AI 时：兽、机关与哑巴随从都不插话", async () => {
    const tick = (slot) => companionChatterTick({ companionState: mkCs({ k: slot }), activity: {}, rng: () => 0, memory: createChatterMemory() });
    expect(await tick(c("墨团", { beast: true }))).toBeNull();
    expect(await tick({ ...c("铁伯"), mute: true })).toBeNull();
    expect(await tick({ ...c("哑奴"), voice: "silent" })).toBeNull();
  });

  it("没人随行/概率未中 → null", async () => {
    const ask = fakeAsk();
    expect(await companionChatterTick({ companionState: {}, ask, rng: () => 0, memory: createChatterMemory() })).toBeNull();
    expect(await companionChatterTick({ companionState: mkCs(FOLL), ask, rng: () => 0.99, memory: createChatterMemory() })).toBeNull();
  });
});

describe("开口节奏：只从随行队友里抽，全队间隔 + 个人冷却", () => {
  const tick = (cs, memory, ask, rng = () => 0) => companionChatterTick({ companionState: cs, activity: {}, ask, rng, memory });

  it("留守的永远不开口", async () => {
    const cs = mkCs({ a: c("元朵朵"), s: { ...c("阿香"), stationed: { district: "天都镇" } } });
    const memory = createChatterMemory();
    const ask = fakeAsk();
    const speakers = new Set();
    for (let i = 0; i < 60; i++) {
      const out = await tick(cs, memory, ask);
      if (out) speakers.add(out.speaker);
    }
    expect([...speakers]).toEqual(["元朵朵"]);
  });

  it("同一人两次开口至少隔 COOLDOWN 回合，全队任意两句至少隔 GAP 回合", async () => {
    const cs = mkCs({ a: c("元朵朵"), b: c("阿香") });
    const memory = createChatterMemory();
    const ask = fakeAsk();
    const spoke = [];
    // 用确定性序列让单人抽签命中且跳过双人互怼（0.05 过概率，0.9 避开 0.35 双人阈值）
    for (let turn = 1; turn <= 80; turn++) {
      const seq = [0.05, 0.05, 0.9];
      let idx = 0;
      const out = await tick(cs, memory, ask, () => seq[idx++ % seq.length]);
      if (out) spoke.push({ turn, who: out.speaker });
    }
    expect(spoke.length).toBeGreaterThan(2);
    for (let i = 1; i < spoke.length; i++) {
      expect(spoke[i].turn - spoke[i - 1].turn).toBeGreaterThanOrEqual(CHATTER_GAP_TURNS);
    }
    for (const who of ["元朵朵", "阿香"]) {
      const turns = spoke.filter((s) => s.who === who).map((s) => s.turn);
      for (let i = 1; i < turns.length; i++) expect(turns[i] - turns[i - 1]).toBeGreaterThanOrEqual(CHATTER_COOLDOWN_TURNS);
    }
  });

  it("冷却中的人不会被抽到：只剩一位且在冷却里 → 无人开口", () => {
    const cs = mkCs({ a: c("元朵朵") });
    const memory = { turn: 5, lastAny: 5 - CHATTER_GAP_TURNS, last: { a: 5 - CHATTER_COOLDOWN_TURNS + 1 } };
    expect(pickChatter(cs, { rng: () => 0, memory })).toBeNull();
    memory.last.a = 5 - CHATTER_COOLDOWN_TURNS;
    expect(pickChatter(cs, { rng: () => 0, memory })?.name).toBe("元朵朵");
  });
});

describe("V7b 事件加权+双人互怼（验收）", () => {
  it("强事件权重生效：切磋/赠送/偷盗权重 0.55~0.75，普通走路维持 0.2", () => {
    expect(eventChatterWeight({ intent: "DUEL" })).toBe(0.75);
    expect(eventChatterWeight({ intent: "GIFT" })).toBe(0.7);
    expect(eventChatterWeight({ intent: "STEAL" })).toBe(0.65);
    expect(eventChatterWeight({ intent: "TRADE" })).toBe(0.6);
    expect(eventChatterWeight({ intent: "COMBAT" })).toBe(0.55);
    expect(eventChatterWeight({ intent: "MOVE" })).toBe(COMPANION_CHATTER_CHANCE);
    expect(eventChatterWeight({ intent: "MOVE", newPlace: true })).toBe(0.65);
    expect(eventChatterWeight({ intent: "MOVE", setback: true })).toBe(0.6);
    // 权重落到实处：0.3 的 rng 在普通回合不开口，切磋回合开口
    const cs = mkCs({ a: FOLL.a });
    expect(pickChatter(cs, { rng: () => 0.3 })).toBeNull();
    expect(pickChatter(cs, { rng: () => 0.3, chance: STRONG_EVENT_WEIGHTS.DUEL })?.name).toBe("元朵朵");
  });

  it("双人接茬：装配两人关系档位与互涉心账进提示词，输出两句往来", async () => {
    let captured = "";
    const ask = vi.fn(async (sys, user) => {
      captured = user;
      return JSON.stringify({ lines: { 珍珠: "开饭了吗？", 雪豹: "闭嘴，有风。" }, bondDelta: 2 });
    });
    const cs = mkCs({
      pearl: c("珍珠", { beast: true }),
      snowLeopard: c("雪豹", { beast: true }),
    });
    cs.pearl.carriedItems = [];
    cs.snowLeopard.carriedItems = [];
    const state = { varTree: { 角色: {
      珍珠: { 心账: [{ summary: "与雪豹：抢食拌嘴" }] },
      雪豹: { 心账: [] },
    } } };
    const out = await companionChatterTick({
      companionState: cs, roomName: "鱼定村", memory: createChatterMemory(),
      activity: { text: "赶路", intent: "MOVE" }, ask, rng: () => 0, state,
    });
    expect(out.duo).toBe(true);
    expect(out.lines).toMatchObject([
      { speaker: "珍珠", text: "开饭了吗？" },
      { speaker: "雪豹", text: "闭嘴，有风。" },
    ]);
    expect(out.outcome.bondDelta).toBe(2);
    expect(captured).toMatch(/两人关系：生分/);
    expect(captured).toMatch(/抢食拌嘴/);
  });

  it("transfer 硬拦截：模型报的物品不在 from 携物里——applyDuoOutcome 拒绝且不造物", async () => {
    const { applyDuoOutcome } = await import("../../domain/rules/companion/companionBonds.js");
    const cs = {
      pearl: { label: "珍珠", data: { carriedItems: [{ name: "一袋青稞精料" }] } },
      snowLeopard: { label: "雪豹", data: { carriedItems: [] } },
    };
    const outcome = {
      bondDelta: 1,
      transfer: { from: "珍珠", to: "雪豹", itemName: "龙涎香" },
    };
    const res = applyDuoOutcome(cs, {}, "珍珠", "雪豹", outcome, {});
    expect(res.transferApplied).toBeNull();
    expect(res.transferRejected).toContain("不许凭空造物");
    // 绑定装备同样拦截
    const res2 = applyDuoOutcome(
      { pearl: { label: "珍珠", data: { carriedItems: [{ name: "藏纹小马鞍", bound: true }] } }, snowLeopard: { label: "雪豹", data: { carriedItems: [] } } },
      {}, "珍珠", "雪豹",
      { transfer: { from: "珍珠", to: "雪豹", itemName: "藏纹小马鞍" } }, {},
    );
    expect(res2.transferApplied).toBeNull();
    expect(res2.transferRejected).toContain("绑定装备");
  });

  it("双人无 API 或 AI 解析失败时不插话（返回 null）", async () => {
    const cs = mkCs({ pearl: c("珍珠", { beast: true }), snowLeopard: c("雪豹", { beast: true }) });
    const outNoAi = await companionChatterTick({
      companionState: cs, memory: createChatterMemory(),
      activity: { text: "赶路", intent: "MOVE" }, rng: () => 0,
    });
    expect(outNoAi).toBeNull();

    const outBadJson = await companionChatterTick({
      companionState: cs, memory: createChatterMemory(),
      activity: { text: "赶路", intent: "MOVE" }, ask: vi.fn(async () => "不是JSON"), rng: () => 0,
    });
    expect(outBadJson).toBeNull();
  });

  it("W3 回归：并发在途请求占位防绕过好感冷却，失败/拒绝释放占位且不记冷却", async () => {
    const cs = mkCs({ pearl: c("珍珠", { beast: true }), snowLeopard: c("雪豹", { beast: true }) });
    const memory = createChatterMemory();
    let resolveFirst;
    const ask = vi.fn(() => new Promise((r) => { resolveFirst = r; }));

    // 第 1 轮发起双人互怼（挂起中）
    const p1 = companionChatterTick({
      companionState: cs, memory, activity: { text: "赶路", intent: "MOVE" }, ask, rng: () => 0,
    });
    // 第 2 轮紧接到来时第 1 轮尚未回包，应直接跳过，不重复发起 AI 请求
    const p2 = companionChatterTick({
      companionState: cs, memory, activity: { text: "赶路", intent: "MOVE" }, ask, rng: () => 0,
    });
    expect(await p2).toBeNull();
    expect(ask).toHaveBeenCalledTimes(1);

    resolveFirst(JSON.stringify({ lines: { 珍珠: "前面风大。", 雪豹: "跟紧些。" }, bondDelta: 5 }));
    const out1 = await p1;
    expect(out1?.duo).toBe(true);
    expect(out1?.outcome?.bondDelta).toBe(5);

    // 失败/拒绝时释放占位，且不写冷却，下一合法回合可立即再开口
    const mem2 = createChatterMemory();
    let rejectFirst;
    const askFail = vi.fn(() => new Promise((_, rej) => { rejectFirst = rej; }));
    const f1 = companionChatterTick({
      companionState: mkCs({ a: FOLL.a }), memory: mem2, activity: { text: "赶路" }, ask: askFail, rng: () => 0,
    });
    const f2 = companionChatterTick({
      companionState: mkCs({ a: FOLL.a }), memory: mem2, activity: { text: "赶路" }, ask: askFail, rng: () => 0,
    });
    expect(await f2).toBeNull();
    rejectFirst(new Error("network"));
    await expect(f1).rejects.toThrow("network");

    const okAsk = vi.fn(async () => "这回总算说上了话。");
    const nextOut = await companionChatterTick({
      companionState: mkCs({ a: FOLL.a }), memory: mem2, activity: { text: "赶路" }, ask: okAsk, rng: () => 0,
    });
    expect(nextOut).toMatchObject({ speaker: "元朵朵", line: "这回总算说上了话。" });
  });
});

describe("companionReunionLine：留守时长+好感演开口第一句", () => {
  const stationedCs = (since) => mkCs({ a: { ...FOLL.a, stationed: { district: "天都镇", roomId: "客栈", since } } });

  it("丢久了把幽怨基调与天数喂给 AI", async () => {
    const ask = vi.fn(async () => "五天不见人影，亏你还记得我。");
    const out = await companionReunionLine({ companionState: stationedCs(0), slotKey: "a", favor: 80, now: 24 * 5, ask });
    expect(out.dayCount).toBe(5);
    expect(out.line).toContain("五天");
    expect(ask.mock.calls[0][0]).toMatch(/又幽又嗔/);
  });

  it("刚留守把开心基调喂给 AI；没配 AI 时不说话", async () => {
    const ask = vi.fn(async () => "回来啦？走罢！");
    const out = await companionReunionLine({ companionState: stationedCs(99), slotKey: "a", favor: 80, now: 99, ask });
    expect(out.dayCount).toBe(0);
    expect(out.line).toContain("回来");
    expect(ask.mock.calls[0][0]).toMatch(/开心/);

    expect(await companionReunionLine({ companionState: stationedCs(99), slotKey: "a", favor: 80, now: 99 })).toBeNull();
  });

  it("AI 句携带留守天数与好感进上下文", async () => {
    const ask = vi.fn(async () => "哼，五天不见人影，亏你还记得我。");
    const out = await companionReunionLine({ companionState: stationedCs(10), slotKey: "a", favor: 55, now: 10 + 24 * 5, ask });
    expect(out.line).toBe("哼，五天不见人影，亏你还记得我。");
    expect(ask.mock.calls[0][1]).toMatch(/5天.*55/s);
  });

  it("未解锁槽位 → null", async () => {
    expect(await companionReunionLine({ companionState: {}, slotKey: "a", favor: 0, now: 0, ask: fakeAsk() })).toBeNull();
  });
});

describe("冒险者和随从入队后两个人都会插话", () => {
  it("主人与随从都在插话池里，开口方式按随从类型", async () => {
    const { unlockImportedCompanion, unlockFollowerCompanion } = await import("../../domain/rules/companion/companion.js");
    const { ADVENTURER_POOL } = await import("../../domain/data/adventurers/adventurers.js");
    const { ADVENTURER_POOL_IP } = await import("../../domain/data/adventurers/adventurersIP.js");
    const pool = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP];
    const voices = {};
    for (const followerName of ["铁伯", "阿财", "哑奴", "醉花"]) {
      const owner = pool.find((a) => a.follower?.name === followerName);
      const cs = unlockFollowerCompanion(unlockImportedCompanion({}, { name: owner.name, levelCap: 1 }), owner);
      const chatters = eligibleChatters(cs);
      expect(chatters.map((w) => w.name).sort()).toEqual([owner.name, followerName].sort());
      voices[followerName] = chatters.find((w) => w.name === followerName).voice;
    }
    expect(voices).toEqual({ 铁伯: "mechanical", 阿财: "beast", 哑奴: "silent", 醉花: "human" });
  });
});

describe("「」只装人话（同伴闲话统一口径）", () => {
  it("兽形、机括同伴落成叙述；整句括起来的动作也落成叙述；会说话的照常进「」", async () => {
    const { chatterLogText, chatterNoteText } = await import("./companionChatter.js");
    expect(chatterLogText("阿雪", "喉间呜呜低咽，甩甩湿尾巴，嫌弃地朝断竹索旁踱了两步。", "beast")).toBe("阿雪喉间呜呜低咽，甩甩湿尾巴，嫌弃地朝断竹索旁踱了两步。");
    expect(chatterLogText("阿雪", "「喉间呜呜低咽」", "beast")).toBe("阿雪喉间呜呜低咽。");
    expect(chatterLogText("铁伯", "（机括咔哒一响）", "mechanical")).toBe("铁伯机括咔哒一响。");
    expect(chatterLogText("珍珠", "（打了个哈欠）", "human")).toBe("珍珠打了个哈欠。");
    expect(chatterLogText("夏明珠", "主子捡铁疙瘩就算了！", "human")).toBe("夏明珠：「主子捡铁疙瘩就算了！」");
    expect(chatterNoteText("阿雪", "甩甩尾巴", "beast")).toBe("阿雪甩甩尾巴。");
    expect(chatterNoteText("夏明珠", "走罢", "human")).toBe("夏明珠见状说道：“走罢”");
  });

  it("双人互怼里有兽：提示词写明它只写动作，回来的每句都带上开口方式", async () => {
    const { companionChatterTick } = await import("./companionChatter.js");
    const cs = {
      pearl: { unlocked: true, active: true, label: "珍珠", data: { name: "夏明珠" } },
      axue: { unlocked: true, active: false, beast: true, label: "瑶池玉的阿雪", data: { name: "瑶池玉的阿雪", beast: true } },
    };
    let prompt = "";
    const ask = async (sys) => { prompt = sys; return JSON.stringify({ lines: { 夏明珠: "你这雪团子！", 瑶池玉的阿雪: "抖了抖毛" }, bondDelta: 0 }); };
    let out = null;
    for (let i = 0; i < 60 && !out?.duo; i++) out = await companionChatterTick({ companionState: cs, roomName: "鱼定村", activity: { text: "捡起竹索" }, state: {}, rng: () => 0.01, ask, memory: { turn: i * 10, lastAny: -Infinity, last: {}, pending: false } });
    if (!out?.duo) return;
    expect(prompt).toContain("不会说人话");
    const beastLine = out.lines.find((l) => l.speaker !== "夏明珠" && l.speaker !== "珍珠");
    expect(beastLine?.voice).toBe("beast");
  });
});
