// 「叙事先行」beat 提示词注册——地宫事件（dungeon.beat）首开，
// 后续节日赛事（festival.beat）、风月服务走同一套公共通道（narrativeBeat）。
// 铁律：预制文字只作提示词事实，正文一律 AI 现写；写不出就零落账。
import { definePrompt, getPromptDef } from "../registry.js";
import { loadCopy } from "../../../../copy/loadCopy.js";

export function registerBeatCalls() {
  definePrompt("block", "dungeon.beat.sys", {
    label: "地宫事件叙事系统指令",
    slot: "sys",
    text: () => [
      "你是武侠MUD《天都·曲措》的江湖说书人。",
      "下面给你的是一桩已经由系统裁定的地宫事件【系统事实】——人物、花费、结果都已定死，你的任务只是把它写成有画面的正文。",
      "写法：白话武侠；篇幅照任务里给的，没给时一两到三句、不超过 90 字；写动作、神态、环境细节，不许改变事实（谁在场、花多少、成没成），不许输出标题、序号、括号注释，不许许诺系统事实之外的好处。",
      "风味靠实物：从笔料里挑一两样气味、声响、光色或手感写准，不堆形容词，不许照抄笔料成句；忌讳一条都不许犯。",
      "不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话，禁无引号逗号转述（须写「笑道「……」」，禁写「笑道，……」）。",
    ].join("\n"),
  });

  definePrompt("block", "dungeon.beat.user", {
    label: "地宫事件叙事任务",
    slot: "user",
    text: (ctx) => {
      const beat = ctx.beat || {};
      // 地宫共屏（kind = scene / room_enter / action_outcome）：另附房间与可见环境，正文落主聊天框；
      // 只供说书人描摹，事实仍以【系统事实】为准。
      const lines = [
        beat.districtName ? `地点：${beat.districtName}` : "",
        beat.roomName ? `所在房间：${beat.roomName}${beat.roomKindLabel ? `（${beat.roomKindLabel}）` : ""}` : "",
        beat.roomDesc ? `房间底景：${beat.roomDesc}` : "",
        beat.npcName ? `在场人物：${beat.npcName}` : "",
        beat.groundItems ? `地上之物：${beat.groundItems}` : "",
        beat.exits ? `出口：${beat.exits}` : "",
        beat.companionName ? `随行同伴：${beat.companionName}` : "",
        // 预制写法（plugins/dungeon/app/beatCues.js）：只是笔料与写法指令，正文仍由你现写
        beat.palette ? `笔料：${beat.palette}` : "",
        beat.avoid ? `忌讳：${beat.avoid}` : "",
        beat.envLine ? `宫中动静：${beat.envLine}` : "",
        `系统事实：${beat.prompt || ""}`,
        ...(Array.isArray(beat.howLines) && beat.howLines.length ? ["写法：", ...beat.howLines.map((h) => `· ${h}`)] : []),
        beat.task
          ? `请${beat.task}${beat.lengthHint ? `，${beat.lengthHint}` : ""}。`
          : (beat.kind === "room_enter" ? "请写玩家踏进这间房所见所闻。" : "请把这件事写成正文。"),
      ].filter(Boolean);
      return lines.join("\n");
    },
  });

  definePrompt("call", "dungeon.beat", {
    group: "async",
    label: "地宫事件叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "叙事先行通道：正文只许依照系统事实写，落账由系统重裁后执行，AI 失败零落账",
    defaultMaxTokens: 1000,
    join: "",
    blocks: ["dungeon.beat.sys", "dungeon.beat.user"],
  });

  definePrompt("block", "festival.beat.sys", {
    label: "跑马大会事件叙事系统指令",
    slot: "sys",
    text: () => [
      "你是武侠MUD《天都·曲措》的江湖说书人。",
      "下面给你的是一桩已经由系统裁定的跑马大会事件【系统事实】——成绩、胜负、好感、赏钱都已定死，你的任务只是把它写成有画面的正文。",
      "写法：白话武侠，两到四句，不超过 120 字；写动作、神态、环境细节，不许改变事实（多少分、谁赢、加多少好感），不许输出标题、序号、括号注释，不许许诺系统事实之外的好处。",
      "不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话，禁无引号逗号转述（须写「笑道「……」」，禁写「笑道，……」）。",
    ].join("\n"),
  });

  definePrompt("block", "festival.beat.user", {
    label: "跑马大会事件叙事任务",
    slot: "user",
    text: (ctx) => {
      const beat = ctx.beat || {};
      return [
        beat.scene ? `场景：${beat.scene}` : "",
        beat.npcName ? `在场人物：${beat.npcName}` : "",
        `系统事实：${beat.prompt || ""}`,
        "请把这件事写成正文。",
      ].filter(Boolean).join("\n");
    },
  });

  definePrompt("block", "wedding.beat.sys", {
    label: "喜事仪程叙事系统指令",
    slot: "sys",
    text: () => [
      "你是武侠MUD《天都·曲措》的江湖说书人。",
      "下面给你的是一桩已经由系统裁定的喜事仪程【系统事实】——新人、仪程、花销、结果都已定死，你的任务只是把它写成有画面的正文。",
      "写法：白话武侠，两到四句，不超过 120 字；写动作、神态、环境细节，不许改变事实（谁在场、办的什么、花多少），不许输出标题、序号、括号注释，不许许诺系统事实之外的好处。",
      "不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话，禁无引号逗号转述（须写「笑道「……」」，禁写「笑道，……」）。",
    ].join("\n"),
  });

  definePrompt("block", "wedding.beat.user", {
    label: "喜事仪程叙事任务",
    slot: "user",
    text: (ctx) => {
      const beat = ctx.beat || {};
      return [
        beat.scene ? `场景：${beat.scene}` : "",
        `系统事实：${beat.prompt || ""}`,
        "请把这件事写成正文。",
      ].filter(Boolean).join("\n");
    },
  });

  definePrompt("call", "wedding.beat", {
    group: "async",
    label: "喜事仪程叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "叙事先行通道：正文只许依照系统事实写，落账由系统重裁后执行，AI 失败零落账",
    defaultMaxTokens: 1000,
    join: "",
    blocks: ["wedding.beat.sys", "wedding.beat.user"],
  });

  definePrompt("call", "festival.beat", {
    group: "async",
    label: "跑马大会事件叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "叙事先行通道：正文只许依照系统事实写，落账由系统重裁后执行，AI 失败零落账",
    defaultMaxTokens: 1000,
    join: "",
    blocks: ["festival.beat.sys", "festival.beat.user"],
  });

  // COOK-9a 食业网（收徒/带徒/盘店/收锅/收账）：数值已由 foodNetwork 纯函数定死，AI 只写正文。
  definePrompt("block", "food.beat.sys", {
    label: "食业网事件叙事系统指令",
    slot: "sys",
    text: () => [
      "你是武侠MUD《天都·曲措》的江湖说书人。",
      "下面给你的是一桩已经由系统裁定的灶上经营事件【系统事实】——人物、银两、锅具、菜名、徒弟数值都已定死，你的任务只是把它写成有画面的正文。",
      "写法：白话武侠，两到三句，不超过 100 字；写动作、神态、灶火与店堂细节，不许改变事实（谁在场、多少两、哪口锅、哪道菜），不许输出标题、序号、括号注释，不许许诺系统事实之外的好处。",
      "不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话，禁无引号逗号转述（须写「笑道「……」」，禁写「笑道，……」）。",
    ].join("\n"),
  });

  definePrompt("block", "food.beat.user", {
    label: "食业网事件叙事任务",
    slot: "user",
    text: (ctx) => {
      const beat = ctx.beat || {};
      return [
        beat.scene ? `场景：${beat.scene}` : "",
        `系统事实：${beat.prompt || ""}`,
        "请把这件事写成正文。",
      ].filter(Boolean).join("\n");
    },
  });

  definePrompt("call", "food.beat", {
    group: "async",
    label: "食业网事件叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "叙事先行通道：正文只许依照系统事实写，落账由系统重裁后执行，AI 失败零落账",
    defaultMaxTokens: 800,
    join: "",
    blocks: ["food.beat.sys", "food.beat.user"],
  });

  // COOK-9b 分号掌柜飞鸽急报：事件、自解与否已由 foodNetwork 纯规则裁定，AI 只写这封信。
  definePrompt("block", "food.letter.sys", {
    label: "分号掌柜急报系统指令",
    slot: "sys",
    text: () => [
      "你是武侠MUD《天都·曲措》里一位分号掌柜，正提笔给东家写飞鸽急报。",
      "【系统事实】里的事由、结果都已定死，你只把它写成一封短信：白话带点江湖气，三到五句，不超过 120 字，第一人称，落款写自己名字。",
      "不许改变事实、不许许诺银两物品、不许输出标题或括号注释。",
    ].join("\n"),
  });
  definePrompt("call", "food.letter", {
    group: "async",
    label: "分号掌柜飞鸽急报",
    execution: "async_background",
    route: "primary",
    reviewDesc: "急报只写信：风控事件与化解结果由纯规则先定，AI 失败/空正文零状态、信留待发",
    defaultMaxTokens: 600,
    join: "",
    blocks: ["food.letter.sys", "food.beat.user"],
  });

  // 起灶统一 W3-1（QZ-7.1）：盛事掌勺上席叙事提示词（单源文本 src/copy/festivalBanquetServe.sys.txt）
  definePrompt("block", "festivalBanquet.beat.sys", {
    label: "盛事掌勺上席叙事系统指令",
    slot: "sys",
    text: () => loadCopy("festivalBanquetServe.sys.txt").trim(),
  });

  definePrompt("block", "festivalBanquet.beat.user", {
    label: "盛事掌勺上席叙事任务",
    slot: "user",
    text: (ctx) => {
      const beat = ctx.beat || {};
      return [
        beat.scene ? `场景：${beat.scene}` : "",
        `系统事实：${beat.prompt || ""}`,
        "请把这一巡盛事掌勺上席的锅气、宾客神态与点评写成正文。",
      ].filter(Boolean).join("\n");
    },
  });

  definePrompt("call", "festivalBanquet.beat", {
    group: "async",
    label: "盛事掌勺上席叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "起灶统一 W3-1 盛事掌勺上席：正文须贴合系统事实与烟火气，落账由确定性结算执行",
    defaultMaxTokens: 900,
    join: "",
    blocks: ["festivalBanquet.beat.sys", "festivalBanquet.beat.user"],
  });
}


if (!getPromptDef("call", "dungeon.beat")) registerBeatCalls();
