// 起灶统一 W3-2（QZ-7.2）：斗厨叫阵、评委品鉴与三城大赛的武侠江湖文案与叙事提示词。
// 铁律：只产出「事实种子 + 叙事提示词 + 简短江湖播报行」，绝不预制长段正文、不含任何年龄措辞。
// 所有分数、胜负、名次、彩头均为外部确定性结算传入的事实，提示词明确约束说书人不得篡改账面数字。

export const COOKOFF_CITY_FLAVOR = Object.freeze({
  jinguan: Object.freeze({
    district: "锦官城",
    title: "天府百味大比",
    banner: "锦江百味争锋，刀工火候一勺定高下",
    venueCue: "锦官城彩棚临街高搭，蜀地老饕与各路掌勺围得里三层外三层，案上青瓷白盘一字排开。",
    judgingFocus: "锦官评委最挑复合味型与刀工细作，盘面利落、味有层次者方能压席。",
  }),
  tiandu: Object.freeze({
    district: "天都镇",
    title: "三江药膳奇厨赛",
    banner: "三江药香入灶，君臣佐使一鼎见功力",
    venueCue: "天都镇临水高台药雾氤氲，三江舟楫往来不绝，灶间砂罐铜釜齐沸，草木鲜香漫过长街。",
    judgingFocus: "天都评委最重药膳配伍与奇味相生，火候差一息则药气散、鲜味折。",
  }),
  dajianlu: Object.freeze({
    district: "打箭炉",
    title: "康巴烈火茶马宴",
    banner: "雪风烈火铜锅沸，一盘硬菜镇茶马",
    venueCue: "打箭炉锅庄坪上炭火映雪，茶马商队与康巴汉子簇拥灶台，铜锅烈焰冲天，肉香混着酥油茶气直扑檐角。",
    judgingFocus: "打箭炉评委最看硬菜底气、锅具火功与厚重锅气，轻飘花哨难入法眼。",
  }),
});

export const COOKOFF_STAGE_COPY = Object.freeze({
  chu: Object.freeze({
    label: "初赛",
    tag: "初赛试火",
    tension: "群厨同台试火，须先稳住前三甲，方有资格叩响正赛之门。",
  }),
  zheng: Object.freeze({
    label: "正赛",
    tag: "正赛逐鹿",
    tension: "各路名厨亮出压箱绝活，唯有挤进前二，方能踏上决赛高台。",
  }),
  jue: Object.freeze({
    label: "决赛",
    tag: "决赛定鼎",
    tension: "首席评委坐镇压秤，一盘定魁首，成败俱在箸尖落定之时。",
  }),
});

const BIAS_LABEL = Object.freeze({
  ext: "刀工火候",
  int: "内功控火",
  diff: "技法难度",
  syn: "配伍协和",
  pot: "锅具锅气",
  creative: "立意巧思",
});

const DUEL_TIER_STANCE = Object.freeze({
  1: "灶头切磋，虽是初阵试勺，规矩却半点不含糊",
  2: "坊间立名之战，围观食客早把灶口围了半圈",
  3: "江湖名厨过招，一铲一勺皆见门派火功",
  4: "一方守擂好手压阵，锅气未起已带几分凌厉杀气",
  5: "厨行宗师坐镇擂台，举箸落筷皆是泰山压顶的气度",
});

/** 按净胜分返回简洁的江湖胜负签（纯短语标签，非长段预制正文） */
export function duelVerdictTagOf(won, margin) {
  const diff = Number(margin) || 0;
  if (won) return diff >= 15 ? "一勺破擂" : "半火压阵";
  return diff >= -10 ? "差之毫厘" : "火候未足";
}

/** 构造单个评委的品鉴提示词种子（防千人一腔，严格锚定单评委实分与偏重） */
export function judgeCritiqueCueOf(judge, score, { hits = [], violations = [] } = {}) {
  const name = judge?.name || "席间评委";
  const weight = Number(judge?.profile?.judgeWeight) || 1;
  const seatTitle = weight >= 2 ? "首席评委" : weight >= 1.5 ? "特邀评委" : "席间评委";
  const voice = judge?.profile?.critiqueVoice || "味不正则席不立";
  const biasKeys = Object.entries(judge?.profile?.scoringBias || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([k]) => BIAS_LABEL[k] || k);
  const focus = biasKeys.length ? `偏重${biasKeys.join("、")}` : "五味均衡品评";
  const detailParts = [];
  if (hits.length) detailParts.push(`合口处：${hits.join("、")}`);
  if (violations.length) detailParts.push(`失着处：${violations.join("、")}`);
  return `${name}（${seatTitle}｜${focus}｜口癖「${voice}」｜亮分 ${score} 分${detailParts.length ? `｜${detailParts.join("；")}` : ""}）`;
}

/** 斗厨叫阵叙事提示词：接战/亮灶前喂给说书人写叫阵起势 */
export function buildChefDuelChallengePrompt({ chef, district, room, minScore, playerName = "你" } = {}) {
  const name = chef?.name || "擂主";
  const epithet = chef?.epithet ? `「${chef.epithet}」` : "";
  const cap = Number(chef?.cap) || 2;
  const stance = DUEL_TIER_STANCE[cap] || DUEL_TIER_STANCE[2];
  const styleParts = [
    chef?.cuisine ? `${chef.cuisine}一路` : null,
    chef?.flavor ? `善${chef.flavor}` : null,
    chef?.techniques ? `精于${chef.techniques}` : null,
    chef?.cookware ? `本命灶具为${chef.cookware}` : null,
  ].filter(Boolean);
  const place = [district || chef?.district, room || chef?.room].filter(Boolean).join("·") || "江湖灶棚";

  const facts = [
    `场合：${place} · 斗厨叫阵`,
    `擂主：${name}${epithet}（${styleParts.join("，") || "灶上好手"}）`,
    `气势：${stance}`,
    `守擂底线：灶上综合实评须达 ${minScore} 分以上，方算压过其锋芒。`,
    chef?.hook ? `人物引子：${chef.hook}` : null,
  ].filter(Boolean).join("\n");

  const systemPrompt = [
    "你是《曲措》的江湖说书人，专写川康藏武侠烟火与灶台过招。",
    "笔法要求：写叫阵起势、铁铲叩锅、炭火蹿苗与围观食客起哄的鲜活画面；句式干净利落，带江湖气与锅气，忌现代腔、忌浮夸网文套话、忌出现任何年龄词。",
    "硬约束：严格遵守下方系统事实与守擂分数线，只写叫阵与立约起势，不得提前写出胜负结果或篡改数字。",
  ].join("\n");

  const userPrompt = [
    `${playerName}登门向${name}${epithet}下帖斗厨，请据以下事实写一段斗厨叫阵场景（120~200字）：`,
    facts,
  ].join("\n");

  return {
    kind: "chefDuel.challenge",
    scene: place,
    title: `斗厨叫阵 · ${name}`,
    systemPrompt,
    userPrompt,
    facts,
  };
}

/** 斗厨品鉴与胜负揭晓叙事提示词：呈菜结算后喂给说书人写尝评与认栽/留话柄 */
export function buildChefDuelVerdictPrompt({
  chef, dish, score, minScore, won, margin, hits = [], violations = [], renownGain = 0,
} = {}) {
  const name = chef?.name || "擂主";
  const epithet = chef?.epithet ? `「${chef.epithet}」` : "";
  const dishName = dish?.name || "无名菜";
  const tag = duelVerdictTagOf(won, margin);
  const mats = (dish?.materials || []).join("、") || "寻常时蔬";
  const style = [dish?.techniqueId, dish?.flavorId].filter(Boolean).join("·") || "家常火候";

  const facts = [
    `场合：斗厨品鉴 · ${name}${epithet}当场举箸试味`,
    `呈上菜品：「${dishName}」（用料：${mats}；路数：${style}；底分 ${dish?.base ?? score}）`,
    `系统事实：综合实评 ${score} 分 vs 守擂线 ${minScore} 分（净差 ${margin >= 0 ? `+${margin}` : margin}，判签：${tag}）。`,
    hits.length ? `对味亮点：${hits.join("、")}。` : null,
    violations.length ? `失着犯忌：${violations.join("、")}。` : null,
    won
      ? `胜负落账：破擂得胜！${name}心服收为常客${renownGain ? `，厨名 +${renownGain}` : ""}，后续可令其认栽赔银掏看家料。`
      : `胜负落账：惜未压线，${name}守擂成功，留作下酒话柄，待日后火候更纯再来过招。`,
  ].filter(Boolean).join("\n");

  const systemPrompt = [
    "你是《曲措》的江湖说书人，写斗厨亮菜后的举箸品鉴与当场决胜。",
    "笔法要求：先写揭盖香气、色泽与入口层次，再写擂主神色变化与点评，紧扣对味亮点或犯忌失着，落笔干脆有武侠余韵；忌现代腔、忌年龄词。",
    "硬约束：不得更改系统实评分数、守擂线与胜负归属，只做现场叙事。",
  ].join("\n");

  const userPrompt = [
    `请依据以下斗厨实结事实，写一段品鉴与揭榜叙事（150~240字）：`,
    facts,
  ].join("\n");

  return {
    kind: "chefDuel.verdict",
    verdictTag: tag,
    title: `斗厨揭榜 · ${tag}`,
    systemPrompt,
    userPrompt,
    facts,
  };
}

/** 评委品鉴提示词：汇总评委席逐人亮分、口癖与偏重点 */
export function buildJudgeTastingPrompt({ dish, judgeScores = [], final = false } = {}) {
  const dishName = dish?.name || "无名菜";
  const cues = judgeScores.map((js) => judgeCritiqueCueOf(js.judge, js.score, {
    hits: js.hits,
    violations: js.violations,
  }));
  const facts = [
    `呈评菜品：「${dishName}」（底分 ${dish?.base ?? dish?.score ?? 0}${dish?.materials?.length ? `，用料：${dish.materials.join("、")}` : ""}）`,
    `计分规矩：${final ? "决赛按评委席权重加权定鼎，首席评委一锤压秤" : "本轮由评委席均分定高低"}。`,
    `评委席逐人实评：\n- ${cues.join("\n- ") || "评委席尚未落座"}`,
  ].join("\n");

  return {
    kind: "cookoff.judgeTasting",
    cues,
    facts,
    instruction: "请让每位评委各出一句贴合自身口癖与偏重维度的品鉴短评，先尝后评，切忌千人一腔，不得改动亮分。",
  };
}

/** 三城厨艺大赛完整叙事提示词：融汇三城风物、赛段张力、评委品鉴与榜上彩头 */
export function buildCookoffNarrativePrompt({
  cityKey, stageId, dish, score, rank, judgeScores = [], opponents = [], prize = null, starAwarded = false,
} = {}) {
  const city = COOKOFF_CITY_FLAVOR[cityKey] || {
    district: "赛场",
    title: "三城厨艺大赛",
    banner: "百味争锋，灶上见真章",
    venueCue: "赛场彩棚高搭，炉火正旺，四方食客翘首以待。",
    judgingFocus: "评委席依色香味火功细细品评。",
  };
  const stage = COOKOFF_STAGE_COPY[stageId] || COOKOFF_STAGE_COPY.chu;
  const tasting = buildJudgeTastingPrompt({ dish, judgeScores, final: stageId === "jue" });
  const oppLine = opponents.length
    ? opponents.map((o) => `${o.name} ${o.score} 分`).join("、")
    : "同台诸厨";
  const prizeLine = prize
    ? `夺魁落账：荣登本场榜首！彩头银两 ${prize.silver} 两、厨名 +${prize.renown}${starAwarded ? "，首席评委余味当场授下鱼尾银簪" : ""}。`
    : `名次落账：本场暂列第 ${rank} 名，炉火未歇，仍可砥砺再战。`;

  const facts = [
    `赛场：${city.district} · ${city.title} · ${stage.label}（${stage.tag}）`,
    `风物气氛：${city.venueCue}`,
    `赛段气口：${stage.tension}`,
    `品评风向：${city.judgingFocus}`,
    tasting.facts,
    `群雄榜面：玩家「${dish?.name || "无名菜"}」综合席评 ${score} 分，位列第 ${rank} 名（同场对手：${oppLine}）。`,
    prizeLine,
  ].join("\n");

  const systemPrompt = [
    "你是《曲措》的江湖说书人，正播报三城厨艺大赛呈菜品鉴与放榜盛况。",
    "笔法要求：写出三城各自的地域烟火与赛场紧绷气口，着重写盘菜揭盖瞬间、评委依次举箸品鉴（每人须贴合口癖与偏重点，防千人一腔）以及铜锣唱名揭榜的武侠豪气；忌现代腔、忌年龄词。",
    "硬约束：所有评委分数、综合席评、名次、对手分数与彩头均为确定性实账，严禁增删或改写数字。",
  ].join("\n");

  const userPrompt = [
    `请据以下三城大赛实结事实，写一段评委品鉴与放榜叙事（200~300字）：`,
    facts,
    tasting.instruction,
  ].join("\n");

  return {
    kind: "cookoff.narrative",
    cityAtmosphere: city.banner,
    stageTag: stage.tag,
    title: `${city.district}·${city.title}·${stage.label}`,
    systemPrompt,
    userPrompt,
    facts,
    tasting,
  };
}

/** 斗厨实结系统播报行（纯事实、武侠江湖口吻、不预制长段正文） */
export function formatChefDuelLog({ chef, dish, score, minScore, won, margin, renownGain = 0 }) {
  const name = chef?.name || "擂主";
  const tag = duelVerdictTagOf(won, margin);
  const outcome = won
    ? `破擂得胜（${tag}）· 收为常客${renownGain ? ` · 厨名 +${renownGain}` : ""}`
    : `未过守擂线（${tag}）`;
  return `  ✦ 斗厨亮灶：「${dish?.name || "无名菜"}」对阵${name} · 实评 ${score} / 守擂 ${minScore} · ${outcome}`;
}

/** 三城大赛实结系统播报行（纯事实、武侠江湖口吻、不预制长段正文） */
export function formatCookoffLog({ cityKey, stageId, dish, score, rank, prize = null, starAwarded = false }) {
  const city = COOKOFF_CITY_FLAVOR[cityKey];
  const stage = COOKOFF_STAGE_COPY[stageId] || COOKOFF_STAGE_COPY.chu;
  const header = city ? `${city.district}·${city.title}` : "三城大赛";
  const reward = prize
    ? ` · 夺魁彩头 ${prize.silver} 两 / 厨名 +${prize.renown}${starAwarded ? " / 鱼尾银簪授星" : ""}`
    : "";
  return `  ✦ ${header}（${stage.label}）：呈「${dish?.name || "无名菜"}」· 席评 ${score} · 第 ${rank} 名${reward}`;
}
