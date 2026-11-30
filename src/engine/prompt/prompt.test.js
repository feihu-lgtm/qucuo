import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { buildPresence, buildNpcContext, buildQuestStageNote, buildForcedEventNote, buildArrivalNote, createPromptContext, assemblePrompt } from "./index.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getDistrictAnchor } from "../../domain/rules/map/innerMap.js";
import { callMainOnce } from "../act/actCall.js";
import { emptyBodyProfile } from "../../domain/rules/character/bodyProfile.js";
import { initialNarratorState } from "../../domain/rules/narrator/narrator.js";
import { defaultConfig } from "../../infra/apiConfig.js";
import { classifyIntent } from "../../domain/rules/prompt/inputIntent.js";
import { createMockAi } from "../ports/ai.js";
import { COMPANION_LORE } from "../../domain/rules/companion/companion.js";
import { getCompanionDescForm } from "../../domain/rules/companion/companionForms.js";

function fixture() {
  return {
    room: { name: "荒野", npcs: [{ name: "故人" }], items: [], exits: [] },
    char: { name: "少侠", hp: [100, 100] }, inv: [], skills: [],
    dao: { karma: 0, jie: 0 }, flags: [], questProgress: {},
    varTree: { 世界: { 已认识人物: ["故人"], 上次同框回合: { 故人: 0 } } },
    preset: { scenario: "江湖往事", npcLore: [{ name: "故人", entry: "旧时的朋友" }] },
    convo: [{ role: "assistant", content: "故人还在等你。" }],
    companionState: {}, time: 300, nsfwOn: false, gm: false, isTalk: false,
  };
}

describe("pure prompt builders", () => {
  it("adds the selected ground-item note only when an item is selected", () => {
    const state = { ...fixture(), activeGroundItem: "界石" };
    const prompt = createPromptContext(state, {
      apiCfg: defaultConfig(),
      intent: classifyIntent("查看地上的石头"),
    });
    const assembled = assemblePrompt({ prompt }, "查看地上的石头", {}, state.convo, state.convo, "", state.convo);
    const note = "玩家本轮行动涉及地上的「界石」（仍在地上，尚未拾取）。叙事围绕玩家对它的举动展开；除非玩家明确说要拾取或拿走，它仍留在原处，不得写成已入囊。";
    expect(assembled.ctx).toContain(`[涉及物品] ${note}`);

    const withoutItem = assemblePrompt({
      prompt: { ...prompt, activeGroundItem: null },
    }, "查看地上的石头", {}, state.convo, state.convo, "", state.convo);
    expect(withoutItem.ctx).not.toContain("[涉及物品]");
  });

  it("preserves caller values and uses the explicit tally time across a day boundary", () => {
    const state = {
      ...fixture(), time: 24, timeForToday: 23,
      categoryLabel: { misc: "自定义分类" }, quality: ["自定义品阶"],
      varTree: { 世界: { 起居注: { today: { meditate: 2 }, dayStamp: 0 } } },
    };
    const args = { apiCfg: defaultConfig(), intent: classifyIntent("你好") };
    const prompt = createPromptContext(state, args);
    for (const [key, value] of Object.entries(state)) {
      expect(prompt[key]).toBe(value);
    }
    const assembled = assemblePrompt({ prompt }, "你好", {}, [], [], "", []);
    expect(assembled.ctx).toContain("[今日行迹] 打坐调息2次");
    expect(createPromptContext({ ...state, timeForToday: undefined }).timeForToday).toBe(24);
    expect(createPromptContext({ ...state, timeForToday: null }).timeForToday).toBe(24);
    expect(createPromptContext({ ...state, timeForToday: 0 }).timeForToday).toBe(0);
    expect(createPromptContext(state, { timeForToday: 48, quality: ["覆盖"] })).toMatchObject({
      timeForToday: 48, quality: ["覆盖"],
    });
    const customBuilder = () => "自定义";
    expect(createPromptContext({ ...state, describeEquipment: customBuilder }).describeEquipment).toBe(customBuilder);
  });

  it("uses human as the unset or unavailable appearance fallback for all lore companions", () => {
    const state = fixture();
    const keys = Object.keys(COMPANION_LORE);
    for (const getItem of [() => null, () => { throw new Error("unavailable"); }]) {
      vi.stubGlobal("localStorage", { getItem });
      try {
        for (const key of keys) {
          expect(getCompanionDescForm(key)).toBe("human");
          const args = {
            ...state, cmd: "", visibleNpcs: [],
            companionState: { [key]: { unlocked: true, active: true, data: { name: key } } },
          };
          expect(buildNpcContext(args)).toEqual(buildNpcContext({
            ...args, companionForms: { [key]: getCompanionDescForm(key) },
          }));
        }
      } finally {
        vi.unstubAllGlobals();
      }
    }
    // web 端提示词装配随四段式下沉到 engine/turn/turnContext.js。
    const webSource = readFileSync(new URL("../turn/turnContext.js", import.meta.url), "utf8");
    expect(webSource).toContain("Object.keys(COMPANION_LORE).map(key => [key, getCompanionDescForm(key)])");
  });

  it("filters inner rooms, bypasses filtering on arrival, and includes companions without mutating state", () => {
    const state = fixture();
    state.room.name = "鱼定村";
    const innerRoomName = getDistrictAnchor(state.room.name);
    state.room.npcs = [{ name: "外客", innerRoom: "别处" }];
    const companionState = { snowLeopard: { unlocked: true, active: true, data: { name: "雪豹" } } };
    const input = { ...state, innerRoomName, companionState };
    const before = structuredClone(input);
    const presence = buildPresence(input);
    expect(presence.visibleNpcs).toEqual([]);
    // D2 旗标口径：并入同伴必带 companion:true；D6：条目走 companionNpcEntry 形状。
    expect(presence.visibleNpcsForAI).toHaveLength(1);
    expect(presence.visibleNpcsForAI[0]).toMatchObject({ name: "雪豹", companion: true, party: true });
    // D6：同据点别房的人进附近组，不进在场名单。
    expect(presence.nearbyNpcs).toEqual([{ name: "外客", innerRoom: "别处" }]);
    const moving = buildPresence({ ...input, lockedDestName: "远方" });
    expect(moving.visibleNpcs).toEqual(state.room.npcs);
    // D6：移动轮不算附近组（目的地内层未定，arrivalNote 负责）。
    expect(moving.nearbyNpcs).toEqual([]);
    expect(buildPresence({ ...input, isTalk: true, lockedDestName: "远方" }).visibleNpcs).toEqual([]);
    expect(input).toEqual(before);
    expect(() => buildPresence({})).toThrow();
  });

  it("D6: merges ALL following companions, skips stationed ones, dedupes same-name locals", () => {
    const state = fixture();
    state.room.name = "鱼定村";
    const innerRoomName = getDistrictAnchor(state.room.name);
    state.room.npcs = [{ name: "本地户" }];
    const companionState = {
      snowLeopard: { unlocked: true, active: true, data: { name: "雪豹" } },
      pearl: { unlocked: true, active: false, data: { name: "珍珠" } },
      asuka: { unlocked: true, active: false, data: { name: "明日香" }, stationed: { district: "鱼定村", roomName: "某处" } },
    };
    const presence = buildPresence({ ...state, innerRoomName, companionState });
    const names = presence.visibleNpcsForAI.map((n) => n.name);
    // 出战与非出战的跟随同伴都在场；留守的不在。
    expect(names).toContain("雪豹");
    expect(names).toContain("珍珠");
    expect(names).not.toContain("明日香");
    expect(names).toContain("本地户");
    // 同伴条目都带 companion:true 旗标（D2 口径）。
    for (const n of presence.visibleNpcsForAI.filter((x) => ["雪豹", "珍珠"].includes(x.name))) {
      expect(n.companion).toBe(true);
    }
    // 同名本地条目被同伴条目顶掉，不重复出现。
    state.room.npcs = [{ name: "雪豹" }];
    const dup = buildPresence({ ...state, innerRoomName, companionState });
    expect(dup.visibleNpcsForAI.filter((n) => n.name === "雪豹")).toHaveLength(1);
  });

  it("builds NPC lore, imported lore, quest relationships, reunion notes, and explicit companion forms", () => {
    const state = fixture();
    const quest = QUCUO_QUESTS.find(q => q.giver && q.stages?.length);
    state.room.npcs.push({ name: quest.giver });
    state.questProgress[quest.id] = { status: "completed" };
    const args = { ...state, cmd: "你好", visibleNpcs: state.room.npcs };
    const result = buildNpcContext({ ...args, importedNpcLore: [{ name: "故人", entry: "导入的人设" }] });
    expect(result.lastAiText).toBe("故人还在等你。");
    expect(result.npcLoreBlockWithQuest).toContain("旧时的朋友");
    expect(result.npcLoreBlockWithQuest).toContain("导入的人设");
    expect(result.npcLoreBlockWithQuest).toContain("玩家已经完成过");
    expect(result.reunionBlock).toContain("300回合");
    const beast = { snowLeopard: { unlocked: true, active: true, data: { name: "雪豹" } } };
    const animal = buildNpcContext({ ...args, companionState: beast });
    const human = buildNpcContext({ ...args, companionState: beast, companionForms: { snowLeopard: "human" }, nsfwOn: true });
    expect(human.npcLoreBlockWithQuest).not.toBe(animal.npcLoreBlockWithQuest);
    // 存档里写了形态就以存档为准：浏览器残留的 beast 偏好不再盖过已化形的人形同伴。
    const savedHuman = { snowLeopard: { ...beast.snowLeopard, form: "human" } };
    const stalePref = buildNpcContext({ ...args, companionState: savedHuman, companionForms: { snowLeopard: "beast" }, nsfwOn: true });
    const noPref = buildNpcContext({ ...args, companionState: savedHuman, nsfwOn: true });
    expect(stalePref.npcLoreBlockWithQuest).toBe(noPref.npcLoreBlockWithQuest);
    expect(stalePref.npcLoreBlockWithQuest).toBe(human.npcLoreBlockWithQuest);
    const empty = buildNpcContext({ ...args, convo: [], preset: {}, room: { npcs: [] }, visibleNpcs: [], cmd: "", varTree: {} });
    expect(empty).toEqual({ lastAiText: "", npcLoreBlockWithQuest: "", reunionBlock: "" });
    expect(() => buildNpcContext({})).toThrow();
  });

  it("builds active quest stage instructions and handles empty progress", () => {
    const state = fixture();
    expect(buildQuestStageNote(state)).toBe("");
    const quest = QUCUO_QUESTS.find(q => q.id !== "snow_leopard_quest" && q.stages?.length && !q.exclusiveGroup && !q.requires);
    const note = buildQuestStageNote({
      ...state, questProgress: { [quest.id]: { status: "active", currentStageIndex: 0 } },
    });
    expect(note).toContain("[任务阶段]");
    expect(note).not.toContain("[说服判定]");
    expect(() => buildQuestStageNote({})).toThrow();
  });

  it("builds forced-event instructions only when supplied", () => {
    expect(buildForcedEventNote(null)).toBe("");
    expect(buildForcedEventNote("交信", "故人", 500)).toContain("交信（关键人物：故人）");
    expect(buildForcedEventNote("交信", null, 500)).not.toContain("关键人物");
  });

  it("builds arrival and departure transit notes only for movement", () => {
    const args = { isTalk: false, movingDir: "north", lockedDestName: "鱼定村" };
    expect(buildArrivalNote(args)).toContain(getDistrictAnchor("鱼定村"));
    expect(buildArrivalNote({ ...args, outerDepart: { fromDistrict: "旧城", fromInner: "小屋", fromAnchor: "门口" } })).toContain("旧城·小屋");
    expect(buildArrivalNote({ ...args, isTalk: true })).toBe("");
    expect(buildArrivalNote({})).toBe("");
  });

  it("injects the road encounter pool for known routes, both directions", () => {
    const move = { isTalk: false, movingDir: "north" };
    const there = buildArrivalNote({ ...move, lockedDestName: "大草甸", room: { name: "鱼定村" } });
    expect(there).toContain("熊山口");
    expect(there).toContain("吊睛虎王");
    const back = buildArrivalNote({ ...move, lockedDestName: "鱼定村", room: { name: "大草甸" } });
    expect(back).toContain("熊山口");
    const langqu = buildArrivalNote({ ...move, lockedDestName: "玉泉寨", room: { name: "大草甸" } });
    expect(langqu).toContain("狼曲河谷");
    expect(langqu).toContain("黑风寨山贼");
    const other = buildArrivalNote({ ...move, lockedDestName: "锦官城", room: { name: "天都镇" } });
    expect(other).not.toContain("路途遭遇池");
  });
});

it("assembles complete prompts through web wiring, including lore and reunions", async () => {
  const state = fixture();
  const cmd = "你好";
  const apiCfg = { ...defaultConfig(), extractionEnabled: false, streamEnabled: false };
  const explicit = { apiCfg, intent: classifyIntent(cmd), importedNpcLore: [{ name: "故人", entry: "导入旧事" }] };
  const web = createPromptContext(state, explicit);
  const mainConvo = [...state.convo, { role: "user", content: cmd }];
  const assembled = assemblePrompt({ prompt: web }, cmd, {}, state.convo, mainConvo, "", mainConvo);
  expect(assembled.npcLoreBlockWithQuest).toContain("导入旧事");
  expect(assembled.reunionBlock).toContain("300回合");
  let request;
  const ai = createMockAi(["{}"], { onRequest: (messages, opts) => { request = { messages, systemPrompt: opts.systemPrompt }; } });
  await callMainOnce(null, false, {
    ...assembled, varTree: state.varTree, gm: false, isSettle: false, isTalk: false,
    intent: explicit.intent, apiCfg, narrator: initialNarratorState(), scenario: state.preset.scenario,
    charName: state.char.name, charBodyProfile: emptyBodyProfile(), convo: state.convo,
    nsfwOn: false, ai, addLog: () => {}, setLog: () => {},
  });
  const text = JSON.stringify(request);
  expect(text).toContain("旧时的朋友");
  expect(text).toContain("300回合");
  const webSource = readFileSync(new URL("../turn/turnContext.js", import.meta.url), "utf8");
  expect(webSource).toContain("prompt: createPromptContext({");
});

it("handles absent prompt wiring and rejects incomplete required state", () => {
  expect(assemblePrompt({}, "你好", {}, [], [], "", [])).toEqual({
    cmd: "你好", newConvo: [], mainConvo: [], hist: "",
  });
  expect(() => assemblePrompt({ prompt: createPromptContext({}) }, "", {}, [], [], "", [])).toThrow();
});

describe("WO-25O 路遇照面注入", () => {
  it("roadRoll 在场时照面段用 buildRoadEventNote 且只写到抉择之前，势力过路人被顶替", async () => {
    const { rollRoadEvent } = await import("../../domain/rules/livingWorld/roadEvents.js");
    const state = {
      ...fixture(),
      time: 100,
      char: { ...fixture().char, special: { 气运: 5 } },
      varTree: { 世界: {} },
    };
    const roll = rollRoadEvent(state, "打箭炉", { rng: () => 0.5, luck: 5 });
    expect(roll).toBeTruthy();
    const prompt = createPromptContext(state, {
      apiCfg: defaultConfig(),
      intent: classifyIntent("北"),
      roadRoll: roll,
      encounter: { factionKey: "x", faction: { label: "不应出现势力" }, passer: null },
      movingDir: "n",
      lockedDestName: "打箭炉",
    });
    const assembled = assemblePrompt({ prompt }, "北", {}, state.convo, state.convo, "", state.convo);
    expect(assembled.ctx).toContain("触发路遇");
    expect(assembled.ctx).toContain("只写到抉择之前");
    // B14 修：选项不再由说书人列——note 严禁自列且不含选项原文
    expect(assembled.ctx).toContain("严禁在正文里自行列举可行之事");
    expect(assembled.ctx).not.toContain("不应出现势力");

    const factionOnly = assemblePrompt({
      prompt: { ...prompt, roadRoll: null },
    }, "北", {}, state.convo, state.convo, "", state.convo);
    expect(factionOnly.ctx).not.toContain("只写到抉择之前");
  });
});
