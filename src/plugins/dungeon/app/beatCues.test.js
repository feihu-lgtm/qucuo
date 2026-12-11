// 地宫说书预制提示词：十二宫都有风物与忌讳，各时刻、房型、节点都有写法；
// 写法只进 dungeon.beat 提示词，AI 写不出时日志只落系统事实，从不落写法与笔料。
import { describe, expect, it, vi } from "vitest";
import {
  DUNGEON_PALETTES, MOMENT_CUES, NODE_TYPE_CUES, ROOM_KIND_CUES, beatCueFor, envMeterLine, fightEndMoment,
} from "./beatCues.js";
import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { DUNGEON_NODE_TYPE } from "../data/catalog.js";
import { ROOM_KIND_LABEL, narrateDungeonScene } from "./dungeonNarrator.js";
import { getPromptDef } from "../../../domain/rules/prompt/registry.js";
import "../../../domain/rules/prompt/calls/beatCalls.js";

describe("风物与写法齐全（新加地宫、房型、节点时这里会拦）", () => {
  it("每座地宫都有气味、声响、光色、手感、常见人物与忌讳", () => {
    for (const key of Object.keys(DUNGEON_DISTRICTS_ALL)) {
      const p = DUNGEON_PALETTES[key];
      expect(p, key).toBeTruthy();
      for (const f of ["气", "声", "光", "触", "人", "忌"]) expect(String(p[f] || "").length, `${key}.${f}`).toBeGreaterThan(1);
    }
  });
  it("除平常通廊外每种房型、每种旧层节点都有专门写法", () => {
    for (const kind of Object.keys(ROOM_KIND_LABEL).filter((k) => k !== "neutral")) expect(ROOM_KIND_CUES[kind], kind).toBeTruthy();
    for (const type of Object.values(DUNGEON_NODE_TYPE)) expect(NODE_TYPE_CUES[type], type).toBeTruthy();
  });
  it("进宫、接着上回、进房、细看、动作、交手、战罢三种、出宫、节点，各有任务、篇幅与写法要点", () => {
    for (const m of ["enter", "resume", "room", "look", "action", "fight_start", "fight_won", "fight_lost", "fight_fled", "exit", "node"]) {
      expect(MOMENT_CUES[m]?.task, m).toBeTruthy();
      expect(MOMENT_CUES[m].len, m).toMatch(/不超过 \d+ 字/);
      expect(MOMENT_CUES[m].how.length, m).toBeGreaterThan(1);
    }
  });
});

describe("beatCueFor", () => {
  it("进宫：白塔的笔料与忌讳、篇幅放宽、入口房型叠加、同伴给一个小动作", () => {
    const cue = beatCueFor({ moment: "enter", districtKey: "白塔地宫", roomKind: "entry", companionName: "雪豹" });
    expect(cue).toMatchObject({ moment: "enter", task: "写玩家跨进地宫的这一步", lengthHint: "三到四句，不超过 140 字" });
    expect(cue.palette).toContain("酥油");
    expect(cue.avoid).toContain("不写神佛显灵");
    expect(cue.howLines.join("\n")).toContain(ROOM_KIND_CUES.entry);
    expect(cue.howLines.at(-1)).toContain("随行的雪豹");
  });
  it("进首领之室先写人；封堵出口写被堵死；节点按类型；未知时刻退回动作", () => {
    expect(beatCueFor({ moment: "room", roomKind: "boss" }).howLines).toContain(ROOM_KIND_CUES.boss);
    expect(beatCueFor({ moment: "room", exitState: "封堵出口" }).howLines.join()).toContain("被堵死");
    expect(beatCueFor({ moment: "node", nodeType: "trap" }).howLines).toContain(NODE_TYPE_CUES.trap);
    expect(beatCueFor({ moment: "bogus" }).moment).toBe("action");
    expect(beatCueFor({ moment: "fight_start", roomKind: "boss" }).howLines.join()).toContain("首领一战");
    // 房型写法只在进房类时刻叠加，战罢不叠
    expect(beatCueFor({ moment: "fight_won", roomKind: "boss" }).howLines).not.toContain(ROOM_KIND_CUES.boss);
  });
  it("战罢：胜按收势、脱身按抽身、其余按落败", () => {
    expect(fightEndMoment("win")).toBe("fight_won");
    expect(fightEndMoment("escape")).toBe("fight_fled");
    expect(fightEndMoment("lose")).toBe("fight_lost");
  });
  it("宫中动静：计量逼近上限时提醒写得更紧，没有计量不写", () => {
    expect(envMeterLine({ districtKey: "断鞍古驿", envTags: { spore: { level: 4 } } })).toBe("风声警觉 4/5，已逼近上限，字里要透出暗处的动静越来越近");
    expect(envMeterLine({ districtKey: "断鞍古驿", envTags: { spore: { level: 1 } } })).toBe("风声警觉 1/5");
    expect(envMeterLine({ districtKey: "断鞍古驿" })).toBe("");
  });
});

describe("进提示词，不进正文", () => {
  const RUN = {
    districtKey: "白塔地宫", displayName: "白塔地宫", seed: "s", runId: "r1", current: "明王石室", visited: [],
    map: { anchor: "塔底佛殿", rooms: { 明王石室: { desc: "香火混着石灰味。", roomKind: "boss", exits: {}, residentNpcName: "守塔首座·罗布桑" } } },
    log: [],
  };

  it("dungeon.beat 提示词带上笔料、忌讳、同伴、写法要点与按时刻的篇幅", async () => {
    let beat = null;
    await narrateDungeonScene({
      kind: "scene", moment: "look", facts: "玩家细看明王石室", mapRun: RUN, addLog: () => {}, companionName: "雪豹",
      narrateOverride: async (b) => { beat = b; return { ok: true, text: "正文" }; },
    });
    expect(beat).toMatchObject({ moment: "look", roomKind: "boss", companionName: "雪豹" });
    const user = getPromptDef("block", "dungeon.beat.user").text({ beat });
    expect(user).toContain("随行同伴：雪豹");
    expect(user).toMatch(/笔料：气味酥油/);
    expect(user).toContain("忌讳：不写神佛显灵");
    expect(user).toContain(`· ${ROOM_KIND_CUES.boss}`);
    expect(user.trim().split("\n").at(-1)).toBe("请写玩家停下脚步细看这间房，两到三句，不超过 110 字。");
    expect(getPromptDef("block", "dungeon.beat.sys").text()).toContain("篇幅照任务里给的");
  });

  it("没有写法字段的旧调用照旧收尾", () => {
    const user = getPromptDef("block", "dungeon.beat.user").text({ beat: { kind: "scene", prompt: "事实" } });
    expect(user.trim().split("\n").at(-1)).toBe("请把这件事写成正文。");
  });

  it("AI 写不出：日志只落系统事实摘要，写法与笔料一个字都不落", async () => {
    const addLog = vi.fn();
    await narrateDungeonScene({
      kind: "scene", moment: "look", facts: "玩家细看明王石室", mapRun: RUN, addLog,
      narrateOverride: async () => ({ ok: false }),
    });
    const text = addLog.mock.calls.flat(2).map((l) => l.text).join("\n");
    expect(text).toBe("  【地宫】玩家细看明王石室");
    expect(text).not.toMatch(/酥油|先写人后写房|停下脚步/);
  });
});
