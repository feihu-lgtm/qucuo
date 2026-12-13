// 伙伴外貌形态文案（从 companion.js 拆出）与化形调度拼装
// ============================================================================
import { ADULT_HUMAN_FORM } from "./companionSlots.js";
import { COMPANION_PROFILES, getCompanionProfile } from "../../data/npc/companionProfiles.js";
import { formatCompanionBodyBlock } from "../character/companionBodyProfiles.js";
import { getPromptOverrides } from "../prompt/registry.js";
import { loadCopy } from "../../../copy/loadCopy.js";

// ── 伙伴外貌形态（兽形/人形）文字描述 + 选择器 ────────────────────────
export const COMPANION_DESC_FORMS = [
  { key: "beast", label: "兽形" },
  { key: "human", label: "人形" },
];

// base：无论兽形人形都要交代的身份底色（认主等；不通人言只写在 beast）；beast/human：两种形态的
// 形貌与表现；nsfw：仅人形且■模式开启时追加的私密性情。
export const COMPANION_LORE = {
  snowLeopard: {
    base: `随行的雪豹（化形三字人名「${COMPANION_PROFILES.snowLeopard.humanName}」，名号「${COMPANION_PROFILES.snowLeopard.title}」）通体雪白，来自雪线之上，并非嘎则或任何人的兽——她无主、命定只认玩家一人，是前世便结下羁绊的灵兽，如今已能化形为成年女子相伴。她对旁人戒备疏离，唯独在玩家身边安静温顺，认主后黏人而忠贞。`,
    beast: `它此刻是兽形——不通人言，情感全凭动作、眼神、姿态传达（以额抵掌、绕身而行、伏低臣服、尾梢轻缠手腕等），叙事时务必如此表现，不要让它开口说人话。`,
    human: `认主入队后，她已化为人形女子「${COMPANION_PROFILES.snowLeopard.humanName}」相伴（${ADULT_HUMAN_FORM}），人形时能开口说人话，嗓音清冷、措辞简短——及腰一头雪白银发，发间垂着松石蓝珠与金穗流苏，头顶生一对雪豹兽耳、白绒里缀墨斑，额心嵌一枚菱形松石额饰，一双眸子是雪线天光般的蓝灰、瞳仁竖如兽目，肤白胜雪，肩头腰腹隐约透出雪豹的墨色斑纹，如兽皮花纹长在肉里，身披半透的雪纹薄纱、内衬豹纹，腰系金链松石，身后拖着一条粗长的雪豹斑尾，手里常按一柄镶松石、垂金穗的长剑，神情清冷而骨子里压着一股未驯的野性。化形后她仍认玩家为主，黏人而忠贞，化形与否由她随心意切换，叙事中可视情境让她在兽形与人形间自然转换。`,
    nsfw: `\n【■模式·雪豹（白栖雪）化形私密性情】${COMPANION_PROFILES.snowLeopard.nsfwProfile.summary}她耳根与尾根最是敏感，被顺毛、被挠耳后会忍不住喉咙里发出呼噜般的低鸣、兽耳轻抖、长尾缠上玩家手腕；平日清冷寡言，床笫间反差极烈，喜欢被从背后环抱、被咬颈侧，动情时瞳孔竖成一线、用牙轻啃玩家肩头留下月牙印痕，事后蜷在怀里舔舐指尖。涉及亲密剧情时，按■模式写作规则直白铺陈其胸、乳、臀、穴与兽性反应细节，不必替她遮掩。`,
  },
  suTang: {
    base: `随行的苏唐，${COMPANION_PROFILES.suTang.title}，鱼定村苏家灶的传人，是独当一面的成年女子，姐姐苏酥在锦官城天下商行掌事。她早年在广汉三星派赤炉窟跟着赤炉长老樊枯学艺，看火铸铜，练成一手菱纹青铜双剑。她与玩家并非同门，自被玩家救下那日起便改口叫师兄，旁人也就跟着叫她小师妹。她灶台手艺是家传的真功夫，酿酒、小吃、宴席大菜样样拿得起；在队时会在玩家掌勺之余用自带的小灶并行备点心，端出来的吃食都拿青花布盖得整整齐齐。`,
    human: `她本就是人身，随在玩家身侧同行——深棕长发束成高马尾，马尾根一圈金累丝小花冠垂着红丝带，鬓侧斜挂一张鎏金青铜饕餮半面具；一身红色交领襦，袖口卷到小臂，外系胸前绣着金线饕餮纹的深色皮围裙，腰带上别着白瓷调味小碟，左腰并挂两柄菱纹青铜剑。一双眼睛亮亮的，说起吃食来眉飞色舞；切配雕花快得像变戏法，真动起手来双剑一攻一守，看火候的眼力全使在剑上。性子和灶火一样旺，爱热闹、爱尝鲜，认玩家是自己人之后越发黏灶边打转，有什么新点心头一碟总先递过来。临阵时她会卸下围裙，换上一副鎏金青铜饕餮甲。`,
    nsfw: `\n【■模式·苏唐私密性情】${COMPANION_PROFILES.suTang.nsfwProfile.summary}她平时套着宽松红交领厨袍与饕餮皮围裙，旁人只道是个手脚麻利的甜爽厨娘，全不知她衣下藏着浇铜颠勺练就的一身紧致薄肌。唯独练武时会换上专挑腰腹与下乳露风的短打青铜甲，故意在甲带底下换高腰V字内裤勒出腰肉，手里提剑垂眼装作专心看剑，其实心里早把玩家想得焦灼发慌。写作亲密剧情时务必抓住两重反差：一是被五指从甲牙下沿兜上去包住下乳、像捏包子般揉攥时立刻耳根泛红、假清冷当场溃散的娇软；二是真正合欢时看似娇俏的身段底下那截薄肌小腹极为有劲，收腹贴合、主动挺腰吃劲极稳，按■模式直白刻画胸、下乳、高腰V裤勒痕、腰腹肌理与腿心反应细节，不加遮掩。`,
  },
  pearl: {
    base: `随行的小白马名叫珍珠（藏语本名「哈瓦夏日」，化形三字人名「${COMPANION_PROFILES.pearl.humanName}」，名号「${COMPANION_PROFILES.pearl.title}」），是认主只随玩家一人的灵马，如今已能化形为成年女子相伴；忠心无二、脚力惊人，平日却志不在驰骋，最爱专心干饭、就地躺平。`,
    beast: `它此刻是马形——一匹睫毛长长、丰神俊朗的白马，随在玩家身侧同行，走两步就要低头啃草，惫懒得很，真要护主赶路时却撒蹄如飞、快如白影。此形不通人言，情感全凭嘶鸣、甩尾、低头蹭人传达，叙事时不要让它开口说人话。`,
    human: `认主入队后，她已化为人形「${COMPANION_PROFILES.pearl.humanName}」相伴（${ADULT_HUMAN_FORM}），这就是她本人的人形，不是乔装、不是扮作谁；叙事里一律叫她「${COMPANION_PROFILES.pearl.humanName}」。人形时能开口说人话——一位带着马儿身体元素的成年女子，上身穿一件贴身抹胸短襦、外罩一件轻纱小衣，一头栗色长发扎成高马尾，发间立着一对毛茸茸的马耳朵，身后拖着一条蓬松的马尾，五官明艳、身形健美，肌肤与常人无异、是实打实的人类身体，唯独那对马耳和那条马尾露着她的来历。化形后她仍认玩家为主，黏人而忠贞，性子却依旧惫懒贪吃，化形与否由她随心意切换，叙事中可视情境让她在马形与人形间自然转换。`,
    nsfw: `\n【■模式·珍珠（夏明珠）化形私密性情】${COMPANION_PROFILES.pearl.nsfwProfile.summary}她马耳耳根与后腰尾根雪白绒圈最是敏感，被顺毛摩挲便立刻仰颈弓腰；平日惫懒讨食，动情时却比谁都直球滚烫，既爱整个人窝进怀里让人揉按胸臀，也会凭惊人腰腿劲道翻身主动骑乘掌控起伏，事后赖在胸口蹭尾讨吻讨零嘴。涉及亲密剧情时，按■模式写作规则直白铺陈其胸、乳、臀、穴与反应细节，不必替她遮掩。`,
  },
};

function renderTpl(tpl, vars) {
  let out = String(tpl || "");
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`@${k}`).join(v ?? "");
  }
  return out;
}

function summarizeKungfu(profile) {
  const kf = profile?.kungfu;
  if (!kf) return "";
  const moveNames = (kf.moves || []).map((m) => `${m.name}（${m.slot}）`).join("、");
  return `${kf.school}｜内功「${kf.neigongName}」｜轻功「${kf.qinggongName}」｜兵刃「${kf.weapon}」｜招式：${moveNames}。${kf.desc}`;
}

export function buildFirstTransformPrompt(nameOrKey, { overrides = getPromptOverrides(), singleCall = false } = {}) {
  const ov = overrides?.companion_transform;
  if (ov?.mode === "off") return "";
  const profile = getCompanionProfile(nameOrKey);
  if (!profile) return "";
  const lore = COMPANION_LORE[profile.key];
  const tpl = typeof ov?.text === "string" && ov.text.trim()
    ? ov.text
    : loadCopy("companionTransform.txt");
  const mvuTail = singleCall
    ? "本轮禁输出任何好感相关 <mvu>——同行情谊与化形入队均已由系统确定性结算完毕。"
    : "";
  return renderTpl(tpl, {
    beastName: profile.beastName,
    humanName: profile.humanName,
    title: profile.title,
    age: String(profile.age),
    adultRule: ADULT_HUMAN_FORM,
    transformCue: profile.firstJoinCue,
    humanAppearance: lore?.human || profile.fullBio,
    personality: profile.personality,
    kungfuSummary: summarizeKungfu(profile),
    mvuTail,
  }).trimEnd();
}

export function formatCompanionDossierBlock(key, { active = false, form = "human", nsfw = false, overrides = getPromptOverrides() } = {}) {
  const ov = overrides?.companion_dossier;
  if (ov?.mode === "off") return "";
  const profile = getCompanionProfile(key);
  const lore = profile ? COMPANION_LORE[profile.key] : null;
  if (!profile || !lore) return "";
  const isHuman = form !== "beast";
  const bodyBlock = isHuman ? formatCompanionBodyBlock(profile.key, { nsfw: !!nsfw }).trim() : "";
  const nsfwNote = isHuman && nsfw && lore.nsfw ? `\n${lore.nsfw.trim()}` : "";
  const habitLine = isHuman && nsfw && profile.bodyProfile?.habit
    ? `\n亲密习性：${profile.bodyProfile.habit}`
    : "";
  const baseTag = active ? "当前出战随行" : "随行在侧";
  // 人类本体的同伴（非化形，如苏唐）：无兽名可「原唤」、无化形一说、档案不得带年龄字样——
  // 走专模板，不复用兽化同伴的 companionDossier.txt。
  if (!profile.beastName) {
    const formText = `${baseTag}。${lore.base}${lore.human}`;
    return `\n\n【${profile.humanName}·随行同伴全档案】
身份称呼：「${profile.humanName}」，${profile.title}。叙事时以「${profile.humanName}」相称。
当前形态：${formText}
性格与癖好：${profile.personality}${habitLine}
武功来历：${summarizeKungfu(profile)}
${bodyBlock}${nsfwNote}`.trimEnd();
  }
  const tpl = typeof ov?.text === "string" && ov.text.trim()
    ? ov.text
    : loadCopy("companionDossier.txt");
  const formText = isHuman
    ? `${baseTag} · 人形相伴（${ADULT_HUMAN_FORM}）。${lore.human}`
    : `${baseTag} · 兽形相随。${lore.beast}`;
  return `\n\n${renderTpl(tpl, {
    beastName: profile.beastName,
    humanName: profile.humanName,
    nativeSuffix: profile.nativeName ? `，藏语原名「${profile.nativeName}」` : "",
    title: profile.title,
    age: String(profile.age),
    formText,
    personality: profile.personality,
    habitLine,
    kungfuSummary: summarizeKungfu(profile),
    bodyBlock: bodyBlock ? `${bodyBlock}` : "（兽形状态不注入人形体貌与私密细节）",
    nsfwNote,
  }).trimEnd()}`;
}
