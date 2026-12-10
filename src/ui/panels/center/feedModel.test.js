import { describe, expect, it } from "vitest";
import { createClockMarker, createMapNoteFilter, foldFailedRuns, groupReplies, isRuleHint, isSystemFailure, ledgerText, RENDER_TEXT_BUDGET, capGroupsByText } from "./feedModel.js";

describe("时辰戳只标变化", () => {
  it("换时辰写全，同一时辰只写回合号，时间没走不写", () => {
    const mark = createClockMarker();
    expect(mark({ turn: 56 })).toEqual({ full: true, text: "第3日·辰初　第56回合" });
    expect(mark({ turn: 57 })).toEqual({ full: false, text: "第57回合" });
    expect(mark({ turn: 57 })).toBeNull();
    expect(mark({ turn: 58 })).toEqual({ full: true, text: "第3日·巳初　第58回合" });
    expect(mark({ text: "没有时间" })).toBeNull();
  });
});

describe("账目合行", () => {
  it("连着的得物、数值、好感行合成一个账目单元，正文单独成行", () => {
    const units = groupReplies([
      { t: "desc", text: "  正文" },
      { t: "item", text: "  你得到了「半袋青稞」" },
      { t: "affection", text: "  💗 珍珠 好感度 -2（36 → 34）" },
      { t: "sys", text: "  ※ 新人物出现 雪豹" },
      { t: "stat", text: "  气血 -12" },
    ]);
    expect(units.map((u) => u.kind)).toEqual(["entry", "ledger", "entry", "ledger"]);
    expect(units[1].entries).toHaveLength(2);
  });

  it("带操作、回执或流式中的条目不并入账目；战斗结算横条也不并", () => {
    const units = groupReplies([
      { t: "item", text: "  可点的物品", action: "看看" },
      { t: "affection", text: "  ◈ 雪豹 切磋 · 战斗结算" },
    ]);
    expect(units.every((u) => u.kind === "entry")).toBe(true);
  });

  it("账目文字去掉前导空白和装饰符号", () => {
    expect(ledgerText({ text: "  💗 珍珠 好感度 -2（36 → 34）" })).toBe("珍珠 好感度 -2（36 → 34）");
    expect(ledgerText({ text: "  ※ 得到「铜铃」" })).toBe("得到「铜铃」");
  });
});

describe("报错分两种", () => {
  it("带 kind 的是系统故障，不带的是玩法提示", () => {
    expect(isSystemFailure({ t: "err", kind: "quota" })).toBe(true);
    expect(isRuleHint({ t: "err", text: "潜能不足" })).toBe(true);
    expect(isSystemFailure({ t: "err", text: "潜能不足" })).toBe(false);
  });
});


describe("进房描写去重", () => {
  it("同一间房的固定描写与同一据点的远处只印第一次，到达与四周每次都留", () => {
    const show = createMapNoteFilter();
    const enter = () => [
      { t: "desc", text: "  你自「马车行」向西，来到此处。", mapNote: "arrive" },
      { t: "desc", text: "  村里的客栈，往来行商都在此落脚。", mapNote: "roomDesc" },
      { t: "sys", text: "  四周：西·村口　东·马车行", mapNote: "near" },
      { t: "sys", text: "  远处：西·鱼定土司　北·喇嘛庙", mapNote: "far" },
    ];
    expect(enter().filter(show)).toHaveLength(4);
    expect(enter().filter(show).map((e) => e.mapNote)).toEqual(["arrive", "near"]);
  });

  it("旧存档没有标记的「远处」按文字认出来", () => {
    const show = createMapNoteFilter();
    expect(show({ t: "sys", text: "  远处：东·雅江" })).toBe(true);
    expect(show({ t: "sys", text: "  远处：东·雅江" })).toBe(false);
  });
});

describe("连续失败的行动折叠", () => {
  const cmd = (text) => ({ t: "cmd", text: `> ${text}` });
  const fail = { t: "err", kind: "quota", count: 3, text: "  天机不畅（接口额度已尽），本轮未计入。" };

  it("一串没有回音的行动加最后一组系统故障，收成一组", () => {
    const groups = [
      { cmd: cmd("先前"), replies: [{ t: "desc", text: "  正文" }] },
      { cmd: cmd("一"), replies: [] },
      { cmd: cmd("二"), replies: [] },
      { cmd: cmd("三"), replies: [fail] },
    ];
    const out = foldFailedRuns(groups);
    expect(out).toHaveLength(2);
    expect(out[1].cmd.text).toBe("> 三");
    expect(out[1].foldedCmds.map((c) => c.text)).toEqual(["> 一", "> 二"]);
  });

  it("后面不是系统故障就原样保留，进行中的回合不折", () => {
    const groups = [{ cmd: cmd("一"), replies: [] }, { cmd: cmd("二"), replies: [{ t: "desc", text: "  正文" }] }, { cmd: cmd("三"), replies: [] }];
    expect(foldFailedRuns(groups)).toEqual(groups);
  });
});

describe("进场横幅", () => {
  it("据点变了才放横幅，同一据点内的内层走动不放", async () => {
    const { createArrivalMarker } = await import("./feedModel.js");
    const { districtOfRoomLine } = await import("../../art/art.js");
    const arrive = createArrivalMarker(districtOfRoomLine);
    expect(arrive({ t: "room", text: "    鱼定村" })).toBe("鱼定村");
    expect(arrive({ t: "room", text: "    鱼定村·歇马居" })).toBeNull();
    expect(arrive({ t: "room", text: "" })).toBeNull();
    expect(arrive({ t: "desc", text: "  正文" })).toBeNull();
    expect(arrive({ t: "room", text: "    天都镇（马车）" })).toBe("天都镇");
    expect(arrive({ t: "room", text: "    鱼定村" })).toBe("鱼定村");
  });
});

describe("主栏渲染文本量上限", () => {
  const group = (n) => ({ cmd: { t: "cmd", text: "> 走" }, replies: [{ t: "desc", text: "字".repeat(n) }] });

  it("总字数没超上限：全部渲染", () => {
    const groups = [group(100), group(100)];
    expect(capGroupsByText(groups, 1000)).toEqual({ groups, hiddenCount: 0 });
  });

  it("超了上限：只留最近的整组，更早的计入 hiddenCount", () => {
    const groups = [group(400), group(400), group(400), group(400)];
    const capped = capGroupsByText(groups, 1000);
    expect(capped.groups).toEqual(groups.slice(2));
    expect(capped.hiddenCount).toBe(2);
  });

  it("最新一组自己就超上限也照样渲染", () => {
    const groups = [group(10), group(5000)];
    expect(capGroupsByText(groups, 1000)).toEqual({ groups: groups.slice(1), hiddenCount: 1 });
  });

  it("地名等独立行也计字数；默认上限是 3 万字", () => {
    const groups = [{ standalone: { t: "room", text: "字".repeat(RENDER_TEXT_BUDGET) } }, group(10)];
    expect(capGroupsByText(groups).hiddenCount).toBe(1);
  });
});

describe("战报正文 ⇄ 招式账变换单元", () => {
  it("回填正文后紧随的同 key 招式账行合成 swap 单元", async () => {
    const { groupReplies } = await import("./feedModel.js");
    const prose = { t: "desc", text: "  正文", fillKey: "duel-1", fillProse: true };
    const folded = { t: "sys", text: "  第1回合 打了12点", fillKey: "duel-1", folded: true };
    const units = groupReplies([prose, folded, { t: "desc", text: "  别的" }]);
    expect(units[0]).toEqual({ kind: "swap", entries: [prose, folded] });
    expect(units[1].kind).toBe("entry");
  });
  it("配不上对的招式账行照旧单独成行", async () => {
    const { groupReplies } = await import("./feedModel.js");
    const units = groupReplies([{ t: "sys", text: "  第1回合", fillKey: "duel-2", folded: true }]);
    expect(units[0].kind).toBe("entry");
  });
});

describe("记忆账只进卷宗，主栏回合末落一行风闻", () => {
  it("知晓与心账从正文里抽走，并成回合末一条 rumor 单元；其余账行照旧合并", async () => {
    const { groupReplies, rumorLine } = await import("./feedModel.js");
    const replies = [
      { t: "desc", text: "正文" },
      { t: "stat", memory: "know", knowers: ["郭三", "赵铁山"], text: "  📒 郭三、赵铁山知道了：……" },
      { t: "item", text: "  得到 止血散" },
      { t: "stat", memory: "know", knowers: ["郭三", "扎巴"], text: "  📒 郭三、扎巴知道了：……" },
      { t: "stat", memory: "heart", who: "珍珠", text: "  📒 珍珠记下一笔〔恩〕" },
    ];
    const units = groupReplies(replies);
    expect(units.map((u) => u.kind)).toEqual(["entry", "ledger", "rumor"]);
    expect(units[2].entries).toHaveLength(3);
    expect(rumorLine(units[2].entries)).toBe("〔风闻〕二桩事已入三人之耳；珍珠记下一笔。");
  });

  it("文言数字与多人心账：十一人、各记一笔；老存档没有名单时只说传开", async () => {
    const { rumorLine, cnCount } = await import("./feedModel.js");
    expect(cnCount(11)).toBe("十一");
    expect(cnCount(21)).toBe("二十一");
    expect(rumorLine([{ memory: "heart", who: "甲" }, { memory: "heart", who: "乙" }, { memory: "heart", who: "丙" }])).toBe("〔风闻〕甲、乙等各记一笔。");
    expect(rumorLine([{ memory: "know", text: "x" }])).toBe("〔风闻〕一桩事已然传开。");
  });
});
