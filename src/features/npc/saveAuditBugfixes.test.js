// 存档审计核心修复回归测试（纯 features / domain 层，不越界引用 app 或 plugins）：
// 1. 书信发/回/来信写入 convo + 丧讯替换字面"玩家"
// 2. 杀恶徒加侠名（威望）、不发丧讯
// 3. 恶徒击杀掉落按实力档给绿/蓝/紫品，不再全白
// 4. 书信约定全局上限 + world_event/已带行程信不叠约
// 5. 随行同伴 / 禽畜 / 同室 NPC 不发江湖大事信
// 6. 已死恶徒不在市井恶行中复活
// 7. 双武器仅记录主武器进器物谱
import { describe, expect, it } from "vitest";
import { sendPigeonLetter, applyPigeonReply } from "../pigeon/logic.js";
import { applyInboundLetter } from "../pigeon/inbound.js";
import { MAX_OPEN_LETTER_RDV, promiseFromLetter } from "../pigeon/letterPromises.js";
import { scanWorldNewsReasons } from "../../domain/rules/letters/worldNews.js";
import { settleNpcDuel } from "./settleDuel.js";
import { OUTLAW_GROUPS, isOutlawName } from "../../domain/data/livingWorld/outlawGroups.js";
import { maybeStartCrime } from "../../domain/rules/livingWorld/streetCrime.js";

const T = (day, hour = 10) => day * 24 + hour;

describe("存档审计修复回归", () => {
  it("1. 书信发信/回信/来信全部写入 convo，且丧讯不出现字面「玩家」", () => {
    const base = {
      time: T(10),
      char: { name: "陈狐", pigeons: 5 },
      room: { name: "鱼定村", npcs: [] },
      inv: [],
      flags: [],
      varTree: { 世界: { 已认识人物: ["元朵朵", "苏唐"], 飞鸽待回: [], 来信待发: [], 来信箱: [] }, 角色: { 元朵朵: { 好感度: 50 }, 苏唐: { 好感度: 60 } } },
    };

    const sent = sendPigeonLetter(base, "元朵朵", "不要不开心");
    expect(typeof sent.changes.convo).toBe("function");
    const sentConvo = sent.changes.convo([]);
    expect(sentConvo).toHaveLength(1);
    expect(sentConvo[0]).toMatchObject({ role: "user", kind: "letter", npcName: "元朵朵" });
    expect(sentConvo[0].content).toContain("不要不开心");

    const reply = applyPigeonReply(base, { id: "L1", npcName: "元朵朵", arriveTime: T(10) + 4, giftName: null }, "谁不开心了？");
    const replyConvo = reply.changes.convo(sentConvo);
    expect(replyConvo).toHaveLength(2);
    expect(replyConvo[1]).toMatchObject({ role: "assistant", kind: "letter", npcName: "元朵朵" });
    expect(replyConvo[1].content).toContain("谁不开心了");

    const inbound = applyInboundLetter(base, { id: "IN1", npcName: "苏唐", arriveTime: T(10) }, "师兄安好。");
    const inboundConvo = inbound.changes.convo([]);
    expect(inboundConvo).toHaveLength(1);
    expect(inboundConvo[0]).toMatchObject({ role: "assistant", kind: "letter", npcName: "苏唐" });

    const obitState = {
      ...base,
      varTree: {
        ...base.varTree,
        世界: {
          ...base.varTree.世界,
          生死: { 老孙: { status: "dead", turn: T(9), place: "鱼定村", violent: true, killer: "玩家" } },
        },
      },
    };
    const obits = scanWorldNewsReasons(obitState).filter((c) => c.reason === "obituary");
    expect(obits.length).toBeGreaterThan(0);
    expect(obits[0].facts.summary).toContain("陈狐");
    expect(obits[0].facts.summary).not.toContain("玩家");
  });

  it("2. 斩杀恶徒增加江湖威望（侠名），且不触发丧讯", () => {
    const villainNpc = {
      id: "outlaw_1",
      name: "乌拉鬼·阿旺疯狗",
      outlawGroup: "wulagui",
      transientOutlaw: true,
      hostile: true,
      levelCap: 3,
      carriedItems: [],
    };
    const state = {
      time: T(12),
      char: { name: "陈狐", hp: [100, 100], money: 10, special: { 气运: 5 } },
      room: { name: "鱼定村", npcs: [villainNpc] },
      inv: [],
      flags: [],
      pot: 0,
      questProgress: {},
      varTree: { 世界: { 威望: 10, 生死: {}, 已认识人物: ["苏唐", "元朵朵"] }, 角色: { 苏唐: { 好感度: 60 }, 元朵朵: { 好感度: 60 } } },
    };
    const res = settleNpcDuel(state, villainNpc, { outcome: "win", lethal: true, spare: false, rng: () => 0.2 });
    const nextTree = res.changes.varTree(state.varTree);
    expect(nextTree.世界.生死["乌拉鬼·阿旺疯狗"].villain).toBe(true);
    expect(nextTree.世界.威望).toBeGreaterThan(10);
    expect(res.logs.some((l) => l.text.includes("除暴安良"))).toBe(true);

    const obits = scanWorldNewsReasons({ ...state, varTree: nextTree }).filter((c) => c.reason === "obituary");
    expect(obits).toEqual([]);
    expect(isOutlawName("疯背篼·王独眼")).toBe(true);
    expect(isOutlawName("老孙")).toBe(false);
  });

  it("3. 恶徒配置与击杀掉落不再全是白品", () => {
    for (const g of OUTLAW_GROUPS.filter((x) => x.levelCap >= 2)) {
      expect(g.carry.some((it) => it.quality && it.quality !== "白"), g.id).toBe(true);
    }
    const villainNpc = {
      id: "outlaw_2",
      name: "疯背篼·王独眼",
      outlawGroup: "fengbeidou",
      hostile: true,
      levelCap: 3,
      carriedItems: [],
    };
    const state = {
      time: T(12),
      char: { name: "陈狐", hp: [100, 100], money: 10, special: { 气运: 5 } },
      room: { name: "打箭炉", npcs: [villainNpc] },
      inv: [],
      flags: [],
      pot: 0,
      questProgress: {},
      varTree: { 世界: { 生死: {} }, 角色: {} },
    };
    const res = settleNpcDuel(state, villainNpc, { outcome: "win", lethal: true, rng: () => 0.1 });
    const nextInv = res.changes.inv([]);
    expect(nextInv.some((it) => it.quality === "蓝")).toBe(true);
  });

  it("4. 书信约定受全局上限约束，且江湖大事/已带行程来信不叠立额外约定", () => {
    const existing = Array.from({ length: MAX_OPEN_LETTER_RDV }, (_, i) => ({
      id: `r_${i}`, npcName: `路人${i}`, status: "pending", origin: "letter",
    }));
    const cappedState = {
      time: T(10),
      char: { name: "陈狐", pigeons: 3 },
      room: { name: "鱼定村", npcs: [] },
      varTree: { 世界: { 约会: existing }, 角色: {} },
    };
    expect(promiseFromLetter(cappedState, "元朵朵", { place: "鱼定村", days: 1, matter: "喝茶" })).toBeNull();

    const freshState = { ...cappedState, varTree: { 世界: { 约会: [], 来信待发: [], 来信箱: [] }, 角色: {} } };
    const worldEventRes = applyInboundLetter(
      freshState,
      { id: "WE1", npcName: "苏唐", arriveTime: T(10), channel: "world_event", reason: "obituary" },
      "明日来喝茶。\n⟦约:鱼定村|1|喝茶⟧",
    );
    const tree = worldEventRes.changes.varTree(freshState.varTree);
    expect(tree.世界.约会 || []).toHaveLength(0);
  });

  it("5. 随行同伴、禽畜与同室 NPC 不发送江湖大事来信", () => {
    const state = {
      time: T(10),
      char: { name: "陈狐" },
      room: { name: "鱼定村", npcs: [{ name: "同室好友" }] },
      companionState: { chen: { unlocked: true, active: true, label: "陈狐飞" } },
      flags: [],
      varTree: {
        世界: {
          已认识人物: ["陈狐飞", "大公鸡", "雪豹", "同室好友", "远方故人"],
          生死: { 老孙: { status: "dead", turn: T(9), place: "鱼定村" } },
        },
        角色: {
          陈狐飞: { 好感度: 90 },
          大公鸡: { 好感度: 80 },
          雪豹: { 好感度: 80 },
          同室好友: { 好感度: 80 },
          远方故人: { 好感度: 40 },
        },
      },
    };
    const obits = scanWorldNewsReasons(state).filter((c) => c.reason === "obituary");
    expect(obits.map((c) => c.npcName)).toEqual(["远方故人"]);
  });

  it("6. 已死 NPC 不会被市井恶行选中复用", () => {
    const deadVillain = { id: "v1", name: "歪签子·谭麻子", outlawGroup: "waiqianzi", hostile: true, levelCap: 2 };
    const victim = { id: "u1", name: "卖花阿婆", gender: "女" };
    for (let t = 0; t < 40; t++) {
      const state = {
        time: t,
        room: { name: "天都镇", npcs: [deadVillain, victim] },
        varTree: { 世界: { 生死: { "歪签子·谭麻子": { status: "dead", turn: 1 } }, 市井恶行: {} } },
      };
      const started = maybeStartCrime(state);
      if (started?.changes?.varTree) {
        const active = started.changes.varTree(state.varTree)?.世界?.市井恶行?.active;
        if (active) {
          expect(active.perp).not.toBe("歪签子·谭麻子");
          expect((active.gang || []).includes("歪签子·谭麻子")).toBe(false);
        }
      }
    }
  });

  it("7. 双武器同时装备时，器物谱仅记录主武器一把", () => {
    const w1 = { id: "w_main", name: "青锋剑", category: "weapon", equipped: true, quality: "蓝" };
    const w2 = { id: "w_off", name: "柳叶刀", category: "weapon", equipped: true, quality: "绿" };
    const npc = { id: "n1", name: "青城弟子", levelCap: 2 };
    const state = {
      time: T(5),
      char: { name: "陈狐", hp: [100, 100], money: 0, special: { 气运: 5 } },
      room: { name: "锦官城", npcs: [npc] },
      inv: [w1, w2],
      flags: [],
      pot: 0,
      questProgress: {},
      varTree: { 世界: {}, 角色: {} },
    };
    const res = settleNpcDuel(state, npc, { outcome: "win", rng: () => 0.99 });
    const nextTree = res.changes.varTree(state.varTree);
    expect(Object.keys(nextTree.世界.器物谱 || {})).toEqual(["w_main"]);
  });
});

describe("二轮存档审计补修（死人通讯录 / 死人结仇 / 婚丧嫁娶月限 / 重要NPC不乱成亲 / 老档自动清洗）", () => {
  it("1. 通讯录排除已身故/垂死 NPC（buildContacts + 生死簿口径）", async () => {
    const { buildContacts } = await import("../../domain/rules/letters/threads.js");
    const vt = {
      角色: {},
      世界: {
        已认识人物: ["元朵朵", "疯背篼·王独眼", "歪签子·谭麻子"],
        生死: {
          "疯背篼·王独眼": { status: "dying", turn: 311, killer: "玩家" },
          "歪签子·谭麻子": { status: "dead", turn: 305, killer: "玩家" },
        },
      },
    };
    const dead = Object.entries(vt.世界.生死)
      .filter(([, rec]) => rec && !rec.returnedAt && (rec.status === "dead" || rec.status === "dying" || rec.fakeDead))
      .map(([name]) => name);
    const contacts = buildContacts(vt, { extraNames: vt.世界.已认识人物, exclude: dead });
    expect(contacts.map((c) => c.name)).toEqual(["元朵朵"]);
  });

  it("2. 恶徒已在生死搏中伏诛时，closeCrime 不再写入 grudges 与「结了仇」事件录", async () => {
    const { closeCrime } = await import("../../domain/rules/livingWorld/streetCrime.js");
    const state = {
      time: 312,
      room: { name: "打箭炉", npcs: [] },
      char: { name: "陈狐" },
      varTree: {
        世界: {
          生死: { "疯背篼·王独眼": { status: "dying", turn: 311, killer: "玩家", villain: true } },
          市井恶行: { grudges: [] },
          事件录: [],
        },
        角色: {},
      },
    };
    const active = {
      id: "crime_打箭炉_311",
      type: "ruffian",
      district: "打箭炉",
      perp: "疯背篼·王独眼",
      victim: "守关把总赵铁山",
      transient: true,
    };
    const res = closeCrime(state, active, { outcome: "brave_win" });
    const nextVt = res.changes.varTree(state.varTree);
    expect(nextVt.世界.市井恶行.grudges).toHaveLength(0);
    expect(nextVt.世界.事件录[0].text).not.toContain("结了仇");
    expect(res.logs[0].text).toContain("已伏诛");
  });

  it("3. 重要/可攻略 NPC（才旦、老孙、周铭章）不再标记 marriageable", async () => {
    const { RESIDENT_NPCS } = await import("../../domain/data/npc/residentNpcs.js");
    const yuding = RESIDENT_NPCS["鱼定村"] || [];
    for (const name of ["才旦", "老孙", "周铭章"]) {
      const npc = yuding.find((n) => n.name === name);
      expect(npc).toBeTruthy();
      expect(npc.marriageable).not.toBe(true);
    }
  });

  it("5. migrateLegacySnapshot 自动清洗老档恶徒白事、兽类/恶徒丧讯约定与死人结仇，但不动多装备穿戴", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const legacy = {
      inv: [
        { id: "w1", name: "鱼定枪", category: "weapon", equipped: true },
        { id: "w2", name: "青锋剑", category: "weapon", equipped: true },
      ],
      varTree: {
        世界: {
          生死: { "疯背篼·王独眼": { status: "dying", turn: 311, killer: "玩家" } },
          盛事: {
            "funeral_疯背篼·王独眼": { status: "running", cast: { kind: "funeral", deceased: "疯背篼·王独眼" } },
          },
          约会: [
            { id: "itinerary_letter_in_珍珠_312", npcName: "珍珠", kind: "funeral", origin: "obituary", note: "疯背篼·王独眼吊唁", status: "open" },
            { id: "rdv_元朵朵_320", npcName: "元朵朵", kind: "date", origin: "letter", note: "喝茶", status: "open" },
          ],
          市井恶行: {
            grudges: [
              { a: "疯背篼·王独眼", b: "守关把总赵铁山", crimeId: "crime_打箭炉_311", since: 312 },
              { a: "张三", b: "李四", crimeId: "crime_鱼定村_100", since: 101 },
            ],
          },
        },
      },
    };
    const once = migrateLegacySnapshot(legacy);
    expect(once.varTree.世界.盛事["funeral_疯背篼·王独眼"].status).toBe("ended");
    expect(once.varTree.世界.约会[0].status).toBe("declined");
    expect(once.varTree.世界.约会[1].status).toBe("open");
    expect(once.varTree.世界.市井恶行.grudges).toHaveLength(1);
    expect(once.varTree.世界.市井恶行.grudges[0].a).toBe("张三");
    // 特色保留：多件装备不拆
    expect(once.inv.every((i) => i.equipped)).toBe(true);
    // 幂等
    const twice = migrateLegacySnapshot(once);
    expect(twice).toEqual(once);
  });
});
