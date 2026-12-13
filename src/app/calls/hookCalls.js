import { definePrompt } from "../../domain/rules/prompt/registry.js";
import "../../domain/rules/prompt/calls/sideCalls.js";
import { buildDaySummaryRequest } from "../../domain/rules/memory/daySummary.js";
import { buildOutfitRequest } from "../../domain/rules/character/bodyProfile.js";
import { effectBrief } from "../../domain/rules/economy/itemEffectText.js";
import { buildSquarePrompt } from "../../domain/rules/map/mapSquares.js";
import { buildExtractionCfg } from "../../domain/rules/prompt/structuredCallCfg.js";
import { EGG_PRIZE_SCHEMA, eggPrizePrompt } from "../../domain/rules/npc/goldenEgg.js";
import { itemTierFact } from "../../domain/data/items/tierNames.js";

const INSPECT_KIND_LABEL = { skill: "武学", item: "物品", pigeon: "信鸽" };
const INSPECT_KIND_NOUN = { skill: "武学功法", item: "随身物品", pigeon: "信鸽（用于飞鸽传书的鸟）" };

// 注册 app 层 hooks 迁入 withAI 的提示词块与调用定义
export function registerHookCalls() {
  definePrompt("block", "day.summary.sys", {
    label: "日总结系统指令",
    slot: "sys",
    text: (ctx) => buildDaySummaryRequest(ctx.dayLabel, ctx.materialLines).system,
  });

  definePrompt("block", "day.summary.user", {
    label: "日总结事记原料",
    slot: "user",
    text: (ctx) => buildDaySummaryRequest(ctx.dayLabel, ctx.materialLines).messages[0].content,
  });

  definePrompt("call", "day.summary", {
    group: "async",
    label: "日总结",
    execution: "async_background",
    route: "primary",
    reviewDesc: "受 sessionEpoch 与回退令牌双重门禁保护，跨天撤销后永久作废",
    tokenLimitKey: "daySummary",
    defaultMaxTokens: 2000,
    join: "",
    blocks: ["day.summary.sys", "day.summary.user"],
  });

  definePrompt("block", "outfit.advice.sys", {
    label: "按体貌荐装系统指令",
    slot: "sys",
    text: (ctx) => buildOutfitRequest(ctx.profile, ctx.pool).system,
  });

  definePrompt("block", "outfit.advice.user", {
    label: "按体貌荐装体貌与货架",
    slot: "user",
    text: (ctx) => buildOutfitRequest(ctx.profile, ctx.pool).user,
  });

  definePrompt("call", "outfit.advice", {
    group: "async",
    label: "按体貌荐装",
    execution: "sync_pipeline",
    route: "light",
    reviewDesc: "按身材预设与货架白名单挑选装备 ID，禁止自造物品",
    tokenLimitKey: "inspect",
    defaultMaxTokens: 4000,
    join: "",
    blocks: ["outfit.advice.sys", "outfit.advice.user"],
  });

  definePrompt("block", "inspect.describe.sys", {
    label: "查看端详系统指令",
    slot: "sys",
    text: (ctx) => {
      const kindLabel = INSPECT_KIND_LABEL[ctx.kind] || "物品";
      const kindNoun = INSPECT_KIND_NOUN[ctx.kind] || "随身物品";
      return `你是曲措乡这个武侠世界的说书人，现在玩家想仔细端详一件${kindNoun}。
用 3-5 句话、章回说书人口吻描述这个${kindLabel}的来历、外观或效用，符合当前世界观（澜湄雪域、曲措乡）。不需要 JSON，不需要更新任何状态，纯文本即可。
如果给出了品质和数值信息，请在描述里自然地体现这个品阶应有的分量感（品质越高描述越有气势），但不要机械地报数字。不用冒号破折号，若有人物开口一律用直角引号「」直接包住原话，禁无引号逗号转述。`;
    },
  });

  definePrompt("block", "inspect.describe.user", {
    label: "查看端详对象信息",
    slot: "user",
    text: (ctx) => {
      const { kind, name, extra, itemObj } = ctx;
      let prompt = kind === "skill"
        ? `功法名称：${name}${extra ? `，当前修炼进度：${extra}` : ""}`
        : kind === "pigeon"
          ? `信鸽${extra ? `，${extra}` : ""}`
          : `物品名称：${name}`;
      if (itemObj && typeof itemObj === "object") {
        const statBits = [];
        if (itemObj.atk != null) statBits.push(`攻击力${itemObj.atk}`);
        if (itemObj.def != null) statBits.push(`防御力${itemObj.def}`);
        if (itemObj.sixDim) statBits.push(Object.entries(itemObj.sixDim).map(([k, v]) => `${k}+${v}`).join("，"));
        if (itemObj.effect) { const t = effectBrief(itemObj.effect, null); if (t) statBits.push(`特效：${t}`); }
        prompt += `，品阶：${itemTierFact(itemObj)}${statBits.length ? `，${statBits.join("，")}` : ""}${itemObj.desc ? `，已知描述：${itemObj.desc}` : ""}`;
        // 书信赴约买下的物件带 provenance：得来经过与约主讲过的来路一并喂入，端详时揉进一两句
        const prov = itemObj.provenance;
        if (prov?.source === "rendezvous" && prov.from) {
          const shichen = String(prov.timeLabel || "").replace(/^第\d+日/, "");
          prompt += `。得来经过：${shichen ? `${shichen}时分` : ""}在${prov.place || "约定处"}从${prov.from}手里花${prov.price}两买下${prov.lore ? `；${prov.from}讲过它的来路：${prov.lore}` : ""}（端详时自然揉进一两句，不改已知描述与成色）`;
        }
      }
      return prompt;
    },
  });

  definePrompt("call", "inspect.describe", {
    group: "async",
    label: "查看端详",
    execution: "async_background",
    route: "primary",
    reviewDesc: "纯文本 3-5 句描写来历效用，禁止改写状态与报空数值",
    tokenLimitKey: "inspect",
    defaultMaxTokens: 4000,
    modelOptions: (ctx) => ({ turn: ctx.turn }),
    join: "",
    blocks: ["inspect.describe.sys", "inspect.describe.user"],
  });

  definePrompt("block", "crafting.appraise.sys", {
    label: "赌石相石系统指令",
    slot: "sys",
    text: `你是曲措乡这个武侠世界的说书人。玩家在天都镇玉石料场端详一块未开的赌石，请一位老师傅的口吻看皮相石。用3-5句章回说书人口吻，把下面的看皮线索演成一段相石评语（可用"雾""砂""蟒带"等行话），只说表象与吉凶暗示，绝不断言内里种水成色，绝不编造线索之外的判断。不用冒号破折号，若老师傅开口说话一律用直角引号「」直接包住原话，禁无引号逗号转述。纯文本，不要JSON。`,
  });

  definePrompt("block", "crafting.appraise.user", {
    label: "赌石看皮线索",
    slot: "user",
    text: (ctx) => {
      const clue = ctx.clue || {};
      return [
        `皮壳：${clue.skinLabel}——${clue.skinClue}`,
        clue.changKouHint ? `场口眼力：${clue.changKouHint}` : "（认不出场口来历，悟性眼力未及）",
        clue.mistHint ? `雾象：${clue.mistHint}` : "",
      ].filter(Boolean).join("\n");
    },
  });

  definePrompt("call", "crafting.appraise", {
    group: "async",
    label: "赌石相石",
    execution: "async_background",
    route: "primary",
    reviewDesc: "只据皮壳/场口/雾象线索写相石评语，禁止断言内部成色",
    tokenLimitKey: "inspect",
    defaultMaxTokens: 4000,
    join: "",
    blocks: ["crafting.appraise.sys", "crafting.appraise.user"],
  });

  definePrompt("block", "map.prerun.sys", {
    label: "地图预跑系统指令",
    slot: "sys",
    text: (ctx) => buildSquarePrompt(ctx.batch).system,
  });

  definePrompt("block", "map.prerun.user", {
    label: "地图预跑据点批次",
    slot: "user",
    text: (ctx) => buildSquarePrompt(ctx.batch).user,
  });

  definePrompt("call", "map.prerun", {
    group: "async",
    label: "地图预跑",
    execution: "async_background",
    route: "extraction",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "批量写入当日据点到达/拾取文案，单批失败记控制台警告并在下次移动自愈",
    // 三个据点各写到达、环顾、拾取与路遇四段，中文 JSON 在 1500 处常被截断在第三个据点中间
    defaultMaxTokens: 2400,
    cfg: (apiCfg) => buildExtractionCfg("SQUARE_PRERUN", apiCfg),
    join: "",
    blocks: ["map.prerun.sys", "map.prerun.user"],
  });
  definePrompt("block", "goldenEgg.prize.sys", {
    label: "金鸟金蛋开奖系统指令",
    slot: "sys",
    text: (ctx) => eggPrizePrompt(ctx).sys,
  });

  definePrompt("block", "goldenEgg.prize.user", {
    label: "金鸟金蛋品阶与现成物件",
    slot: "user",
    text: (ctx) => eggPrizePrompt(ctx).user,
  });

  definePrompt("call", "goldenEgg.prize", {
    group: "async",
    label: "金鸟金蛋开奖",
    execution: "async_background",
    route: "light",
    reviewDesc: "AI 自由随机一件实物（名字/类别/描述/朵朵反应），品阶由系统按气运先掷定，数值价格由 makeItem 按品阶算；失败退回加权奖池",
    tokenLimitKey: "inspect",
    defaultMaxTokens: 1200,
    join: "",
    blocks: ["goldenEgg.prize.sys", "goldenEgg.prize.user"],
    schema: EGG_PRIZE_SCHEMA,
  });

  // BATTLE-2 市井恶行现场与收场：事实种子与双方人设由 streetCrime.crimeNarrationRequest 拼好，
  // 说书人只写正文，按回填槽原位插到系统标头下；无 API 或失败只留标头。
  definePrompt("block", "crime.scene.sys", {
    label: "市井恶行说书指令",
    slot: "sys",
    text: (ctx) => ctx.request?.sys || "",
  });

  definePrompt("block", "crime.scene.user", {
    label: "市井恶行事实种子",
    slot: "user",
    text: (ctx) => ctx.request?.user || "",
  });

  definePrompt("call", "crime.scene", {
    group: "async",
    label: "市井恶行现场",
    execution: "async_background",
    route: "primary",
    reviewDesc: "恶行开场与收场各写一段，回填到系统标头下；作废时只留标头",
    defaultMaxTokens: 600,
    join: "",
    blocks: ["crime.scene.sys", "crime.scene.user"],
  });
}

registerHookCalls();
