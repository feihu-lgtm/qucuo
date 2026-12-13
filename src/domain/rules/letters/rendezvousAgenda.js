// 约定要真开出事情来：书信里的约（⟦约:据点·房间|几日后|事由|类型⟧）落地时由系统定下「这一约到底干什么」，
// 见面那一刻在底部抉择栏落成真的状态变化，不靠说书人自由发挥。五种：
//   托付（errand）    托你把一件东西捎给一位常驻的人——收件人与东西以信里写的为准（信里点到的常驻者、「把X捎/送…」），
//                    信里没写清才由系统挑；接下即入包一件托付之物，对那人点「对话」交付，领酬银
//   赠物（gift）      当面送你一件亲手做的小物件，收下入包
//   同游（outing）    约你去该据点真实可达的公共去处走一走——同去耗一个时辰，好感涨，记一段共同往事
//   切磋（spar）      找你过几招——应下即开一场点到为止的切磋，打完才算赴了这一约，取消切磋事务仍待表态
//   看货（wares）     拿出一件新收来的货，按七折让给你——买下实扣银两、入包
// 赠物与看货的东西是新做、新收来的，不从她身上的家当里挪：常驻者散约回家时按名册与买卖台账重建随身物，
// 从赴约副本身上挪走的东西会在家里重新长出来（Devin Review 实证），所以这两类一律不动她的家当。
// 两类东西都经 economy/equipment 的 makeItem 按品阶出攻防与买卖价（能装备、能卖回铺子），只把 id 钉成稳定值；
// 看货的标价取 makeItem 同一把尺子的买价打七折，立约时写进事由的价钱与见面时的实扣一致。
// 类型优先取标记第四段，其次按事由用词推断，都推不出按（写信人, 落地时刻）种子挑一种，同档重放结果不变。
// 存档：约会条目上挂 agenda（kind/text/params）与 agendaStatus（open 待表态 / done 已办 / declined 推辞）；
// 托付单 varTree.世界.托付：[{ id, from, to, toDistrict, item, itemId, reward, since, status }]。
import { seededRand } from "../../../utils/seededRandom.js";
import { getTimeStr } from "../../../utils/mudHelpers.js";
import { add, updateField } from "../state/applyWrite.js";
import { systemAffectionDelta } from "../state/affection.js";
import { registerFact } from "../prompt/knowledge.js";
import { findNpcObject } from "../npc/npcLookup.js";
import { getDistrictAnchor, getPublicInnerRoomNames } from "../map/innerMap.js";
import { makeItem, priceForQuality } from "../economy/equipment.js";
import { itemFactBeat, itemFactLines } from "../prompt/itemFacts.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { QUCUO_MAP } from "../../data/map/qucuoMap.js";

export const AGENDA_KINDS = Object.freeze({
  errand: { label: "托付差事", hint: "托付" },
  gift: { label: "当面赠物", hint: "赠物" },
  outing: { label: "同游", hint: "同游" },
  spar: { label: "切磋讨教", hint: "切磋" },
  wares: { label: "看稀奇货", hint: "看货" },
});
const KIND_ORDER = ["errand", "gift", "outing", "spar", "wares"];
const HINT_TO_KIND = Object.fromEntries(Object.entries(AGENDA_KINDS).map(([k, v]) => [v.hint, k]));
const KEYWORDS = [
  ["spar", /切磋|过招|比试|讨教|较量|过几招|试试身手/],
  ["errand", /送到|送去|捎给|捎去|转交|托你|跑一趟|押送|护送|带给|交给/],
  ["gift", /送你|赠你|给你带|谢礼|回礼|礼物|心意/],
  ["wares", /货|稀奇|宝贝|买|卖|淘|新收|让给你/],
  ["outing", /走走|赏|逛|同游|看雪|看花|喝一杯|散心|陪我|一道去|吃一顿/],
];
const ERRAND_ITEMS = ["一包伤药", "一封家书", "一坛青稞酒", "一匣胭脂", "一块茶砖", "一卷经文抄本", "一只铜手炉", "一袋盐巴", "一副新打的马镫", "一包川椒"];
const WARES = [
  { name: "错金银小刀", category: "weapon", quality: "绿", desc: "刀身短小，刀背错着细细的金银丝。" },
  { name: "老蜜蜡串子", category: "accessory", quality: "绿", desc: "一串油润的老蜜蜡，颗颗大小不一。" },
  { name: "牦牛角鼻烟壶", category: "misc", quality: "白", desc: "牦牛角磨成的鼻烟壶，塞子是一颗小绿松石。" },
  { name: "铜鎏金小佛龛", category: "misc", quality: "绿", desc: "巴掌大的随身佛龛，鎏金已磨淡了几处。" },
  { name: "嵌珊瑚火镰", category: "accessory", quality: "白", desc: "皮面火镰，铁口锃亮，扣上嵌一粒红珊瑚。" },
];
const KEEPSAKES = [
  { name: "亲手缝的香囊", category: "accessory", desc: "针脚细密的香囊，里头塞着晒干的格桑花。" },
  { name: "开过光的平安符", category: "accessory", desc: "红布包着的平安符，边角已被摩挲得发软。" },
  { name: "手抄的小方子", category: "misc", desc: "一张折得方方正正的纸，抄着几味家常方子。" },
  { name: "一包炒青稞", category: "misc", desc: "油纸包着的炒青稞，还带着锅气。" },
];

const pronOf = (state, name) => (findNpcObject(state, name)?.gender === "女" ? "她" : "他");
const placeLabel = (district, inner) => (inner ? `${district}·${inner}` : district);
const waresPrice = (ware) => Math.max(1, Math.round(priceForQuality(ware.category, ware.quality).buyPrice * 0.7));
const stableItem = (spec, id) => ({ ...makeItem(spec), id });
const escapeRe = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DELIVER_VERB_SRC = "(?:交给|送给|捎给|带给|转交给|转交|递给|送到|送去|送至|捎到|捎去|捎至|带到|带去|带至|交至|转至)";
const ITEM_BA_DELIVER_RE = new RegExp(`(?:把|将)([^，。！？、；\\n]{1,12}?)${DELIVER_VERB_SRC}`);
const ITEM_BA_RE = /(?:把|将)([^，。！？、；\n]{1,10}?)(?:捎|送|带|交|转|递)/;
const ITEM_VERB_RE = /(?:捎|送|带|转交|递|交给)(?:去|过去)?([^，。！？、；\n给到去至]{1,10}?)(?:交给|转交给|转交|送到|送去|送至|带给|捎给|递给|给|去|到|至)/;
const NON_ITEM_RE = /^(?:一趟|个话|过来|过去|你|我|他|她|它|这|那)$/;

function cleanItemText(raw, recipientName = "") {
  let s = String(raw || "").trim().replace(/(?:过去|过来|一下|去|来)$/, "").trim();
  if (!s || NON_ITEM_RE.test(s) || s === recipientName) return null;
  return s;
}

// 从事由或正文中提取托付物品：优先匹配带收件人/完整交付动词的「把/将X送给Y」，再回退「送X给Y」「给Y送X」等句式。
function itemFromText(texts, recipientName = "") {
  const esc = recipientName ? escapeRe(recipientName) : "";
  const baToRecipientRe = esc
    ? new RegExp(`(?:把|将)([^，。！？、；\\n]{1,12}?)(?:${DELIVER_VERB_SRC}|给)[^，。！？、；\\n]{0,6}?${esc}`)
    : null;
  const giveToRe = esc
    ? new RegExp(`(?:给|替|帮|向)${esc}(?:捎|送|带|转交|交|递)(?:去|过去)?([^，。！？、；\\n]{1,10})`)
    : null;
  const patterns = [
    ...(baToRecipientRe ? [baToRecipientRe] : []),
    ITEM_BA_DELIVER_RE,
    ITEM_VERB_RE,
    ...(giveToRe ? [giveToRe] : []),
    ITEM_BA_RE,
  ];
  for (const rawText of texts) {
    const text = String(rawText || "");
    if (!text) continue;
    for (const re of patterns) {
      const m = text.match(re);
      const cleaned = cleanItemText(m?.[1], recipientName);
      if (cleaned) return cleaned;
    }
  }
  return null;
}

// 信里写明的事由优先：事由里点了「切磋」就是切磋，模型给的 hint 只在事由读不出来时兜底
// （苏唐信里写「考考神树踏枝步的步子」，约会册却登记成老桥头同游的实证）。
export function inferAgendaKind(matter = "", hint = "") {
  const text = String(matter || "");
  const fromMatter = KEYWORDS.find(([, re]) => re.test(text))?.[0] || null;
  if (fromMatter) return fromMatter;
  const h = String(hint || "").trim();
  if (HINT_TO_KIND[h]) return HINT_TO_KIND[h];
  if (AGENDA_KINDS[h]) return h;
  return null;
}

function validResidents(state, from) {
  const flags = state?.flags || [];
  return Object.entries(RESIDENT_NPCS || {})
    .filter(([d]) => QUCUO_MAP[d])
    .flatMap(([d, list]) => (list || []).map((n) => ({ d, n })))
    .filter(({ n }) => n?.name && n.name !== from && !n.beast && !(n.goneFlags || []).some((f) => flags.includes(f)));
}

// 托付的收件人：别处一位常驻的人（有据点、不是写信人、不是兽、没有离场标记），找不到别处就同处。
function pickRecipient(state, from, district, rng) {
  const pool = validResidents(state, from);
  const away = pool.filter(({ d }) => d !== district);
  const list = away.length ? away : pool;
  return list.length ? list[Math.floor(rng() * list.length)] : null;
}

// 信里点到名的常驻者（按 texts 顺序先解事由再解正文：每段优先匹配明确收件语境，其次该段唯一点名的常驻者），当托付的收件人。
function recipientFromText(state, from, texts) {
  const residents = validResidents(state, from);
  const sorted = [...residents].sort((a, b) => b.n.name.length - a.n.name.length);
  for (const rawText of texts) {
    const text = String(rawText || "");
    if (!text) continue;
    const targeted = sorted.find(({ n }) => {
      const esc = escapeRe(n.name);
      return new RegExp(`(?:${DELIVER_VERB_SRC}|给)[^，。！？、；\\n]{0,6}?${esc}`).test(text)
        || new RegExp(`${esc}(?:手上|手里|那里|那儿|处|亲启)`).test(text);
    });
    if (targeted) return targeted;
    const mentioned = [];
    for (const r of sorted) {
      if (text.includes(r.n.name) && !mentioned.some((m) => m.n.name.includes(r.n.name))) {
        mentioned.push(r);
      }
    }
    if (mentioned.length === 1) return mentioned[0];
  }
  for (const rawText of texts) {
    const text = String(rawText || "");
    if (!text) continue;
    const hit = sorted.find(({ n }) => text.includes(n.name));
    if (hit) return hit;
  }
  return null;
}

// 约定落地时定下事务（不需要见面时的现场就能算的部分）。
export function planAgenda(state, { npcName, district, matter = "", hint = "", letterText = "", seedTime = 0 } = {}) {
  const rng = seededRand(Number(seedTime) || 0, `rdv-agenda:${npcName}`);
  let kind = inferAgendaKind(matter, hint) || KIND_ORDER[Math.floor(rng() * KIND_ORDER.length)];
  const pron = pronOf(state, npcName);
  if (kind === "errand") {
    const to = recipientFromText(state, npcName, [matter, letterText]) || pickRecipient(state, npcName, district, rng);
    if (!to) kind = "gift";
    else {
      const named = itemFromText([matter, letterText], to.n.name);
      const item = named || ERRAND_ITEMS[Math.floor(rng() * ERRAND_ITEMS.length)];
      const reward = 20 + 5 * Math.floor(rng() * 9);
      return { kind, label: AGENDA_KINDS.errand.label, params: { to: to.n.name, toDistrict: to.d, item, reward },
        text: `托你把${item}捎到${to.d}，交到${to.n.name}手上，事成酬银${reward}两` };
    }
  }
  if (kind === "gift") return { kind, label: AGENDA_KINDS.gift.label, params: {}, text: `当面送你一件${pron}的心意` };
  if (kind === "outing") {
    // 同游去处从该据点真实公共内层房里挑，不再凭空拼接不存在的「寺前转经道」等地名。
    const spots = getPublicInnerRoomNames(district);
    const spot = spots.length ? spots[Math.floor(rng() * spots.length)] : null;
    return {
      kind,
      label: AGENDA_KINDS.outing.label,
      params: { spot: spot || "附近" },
      text: spot ? `约你去${district}·${spot}走一走，说说话` : `约你在${district}附近走一走，说说话`,
    };
  }
  if (kind === "spar") return { kind, label: AGENDA_KINDS.spar.label, params: {}, text: "找你过几招，点到为止，看看你的身手" };
  const ware = WARES[Math.floor(rng() * WARES.length)];
  // 价格三字段立约即定死（书信赴约闭环）：开价七折、现价跟随砍价（PR2）、底价取原价五成硬下限。
  const buyPrice = priceForQuality(ware.category, ware.quality).buyPrice;
  const basePrice = waresPrice(ware);
  return { kind: "wares", label: AGENDA_KINDS.wares.label,
    params: { ware, basePrice, currentPrice: basePrice, floorPrice: Math.max(1, Math.round(buyPrice * 0.5)) },
    text: `把${pron}新收来的${ware.name}拿给你看，按七折${basePrice}两让给你` };
}

// ── 见面后的现场抉择 ──

const listOf = (varTree) => (Array.isArray(varTree?.世界?.约会) ? varTree.世界.约会 : []);
const playerAt = (state, r) => state?.room?.name === r.district
  && (state.innerRoomName || getDistrictAnchor(r.district) || null) === (r.inner || getDistrictAnchor(r.district) || null);

// 看货：新收来的货（立约时定下，旧约没有就按约会 id 种子补一件），七折。
export function waresOffer(rdv) {
  const ware = rdv?.agenda?.params?.ware
    || WARES[Math.floor(seededRand(Number(rdv?.arriveAt) || 0, `rdv-wares:${rdv?.npcName}`)() * WARES.length)];
  const { name, category, quality, desc } = ware;
  const item = stableItem({ name, category, quality, desc }, `rdv_ware_${rdv.id}`);
  const params = rdv?.agenda?.params || {};
  // 旧存档兜底（§6）：缺 currentPrice 按七折开价、缺 floorPrice 按原价五成
  const basePrice = Number.isFinite(params.basePrice) ? params.basePrice : waresPrice(ware);
  const currentPrice = Number.isFinite(params.currentPrice) ? params.currentPrice : basePrice;
  const floorPrice = Number.isFinite(params.floorPrice) ? params.floorPrice : Math.max(1, Math.round((item.buyPrice || 1) * 0.5));
  return { item, price: currentPrice, basePrice, currentPrice, floorPrice };
}
function giftPick(rdv) {
  const rng = seededRand(Number(rdv?.metAt ?? rdv?.arriveAt) || 0, `rdv-gift:${rdv?.npcName}`);
  const k = KEEPSAKES[Math.floor(rng() * KEEPSAKES.length)];
  return stableItem({ name: `${rdv.npcName}${k.name}`, category: k.category, quality: "白", desc: k.desc }, `rdv_gift_${rdv.id}`);
}

// 底部抉择栏要显示的现场：玩家在约定处、人在场、事务待表态。
export function agendaScene(state) {
  const npcs = state?.room?.npcs || [];
  for (const r of listOf(state?.varTree)) {
    if (r?.status !== "met" || !r.agenda || r.agendaStatus !== "open" || !playerAt(state, r)) continue;
    const npc = npcs.find((n) => n?.name === r.npcName);
    if (!npc) continue;
    const offer = r.agenda.kind === "wares" ? waresOffer(r) : null;
    return { rdv: r, npc, agenda: r.agenda, offer, money: Number(state?.char?.money) || 0 };
  }
  return null;
}

export const AGENDA_CHOICES = Object.freeze({ ACCEPT: "accept", DECLINE: "decline" });

// 抉择的按钮文案（UI 经 store 视图读，不直连本文件）
export function agendaButtons(scene) {
  if (!scene) return [];
  const { agenda, offer, money } = scene;
  const accept = {
    errand: "接下差事", gift: "收下", outing: "同去", spar: "应下切磋",
    wares: offer ? `买下${offer.item.name}（${offer.price}两）` : "看看货",
  }[agenda.kind];
  const decline = { errand: "推辞", gift: "婉拒", outing: "改日", spar: "改日", wares: "不要" }[agenda.kind];
  return [
    { key: AGENDA_CHOICES.ACCEPT, label: accept, disabled: agenda.kind === "wares" && offer && money < offer.price },
    { key: AGENDA_CHOICES.DECLINE, label: decline },
  ];
}

const markAgenda = (id, status, extra = {}) => (tree) => ({
  ...tree, 世界: { ...(tree?.世界 || {}), 约会: listOf(tree).map((r) => (r.id === id ? { ...r, agendaStatus: status, ...extra } : r)) },
});
const toInv = (item, extra = {}) => (inv) => [...(inv || []), { ...item, equipped: false, ...extra }];

// 物件事实压成一行（拾物同一份 itemFactLines，分号连接），供本步已定情节与对话注入引用
const itemFactInline = (item) => itemFactLines(itemFactBeat(item)).join("；");

// 见面这一拍的「本步已定情节」：主回合原有的 forcedEvent 变体，只给事实与收束点，正文由说书人现写。
// 人设、在场名册、文风规则都由主回合原有上下文负责（池档案直读、按内层房过滤的在场名册）。
export function meetForcedEvent(state, rdv) {
  if (!rdv?.agenda) return "";
  const name = rdv.npcName;
  const pron = pronOf(state, name);
  const parts = [`${name}依信在${placeLabel(rdv.district, rdv.inner)}等到了你，这一约是要${rdv.agenda.text}。`];
  if (rdv.agenda.kind === "wares") {
    const offer = waresOffer(rdv);
    const enough = (Number(state?.char?.money) || 0) >= offer.price;
    parts.push(`东西在${pron}手上（${itemFactInline(offer.item)}），${pron}亲口报一次价，七折${offer.price}两，你身上的银两${enough ? "付得起" : "付不起"}。前信里若提过别的货色或件数，以眼前这一件为准，由${pron}顺口一句圆过去。不讲这件东西的收货来路。`);
  }
  if (rdv.agenda.kind === "spar") parts.push("切磋要等你在底栏应下才开打，这一段不写交手。");
  parts.push(`${pron}当面把这件事讲明白，不卖关子；写到${pron}把话说完、等你答话为止，要不要由你下一句定，正文不写成交。`);
  return parts.join("");
}

// 结算一次表态。返回 applyResult 结果；spar 应下另带 sparNpc 交给上层开切磋。
// narrationPrompt：表态后那一拍的「本步已定情节」事实（narrateBeat 叙事先行用），outcome 记进约会条目供对话注入。
// opts.via：button 底栏 / trade 交易叠加 / talk 言语表态。
export function settleAgenda(state, rdvId, choice, opts = {}) {
  const scene = agendaScene(state);
  if (!scene || scene.rdv.id !== rdvId) return null;
  const { rdv, npc, agenda } = scene;
  const name = rdv.npcName;
  const pron = pronOf(state, name);
  const time = Number(state?.time) || 0;
  const charm = state?.char?.special?.魅力 ?? 5;
  const place = placeLabel(rdv.district, rdv.inner);
  if (choice === AGENDA_CHOICES.DECLINE) {
    const handsBack = agenda.kind === "wares" || agenda.kind === "gift";
    return {
      changes: { varTree: markAgenda(rdv.id, "declined", { outcome: `主角推辞了「${agenda.label}」` }) },
      logs: [{ t: "sys", text: `  ✦ 推辞了${name}的「${agenda.label}」` }],
      narrationPrompt: `你回绝了${name}「${agenda.label}」这件事，${pron}${handsBack ? "把东西收了回去" : "把话收住"}；不翻脸结仇，${agenda.kind === "wares" ? "也不再兜售第二回" : "这件事也不再提第二回"}。`,
    };
  }
  const fact = (摘要) => ({ id: `rdv_agenda_${rdv.id}`, 摘要, 标签: "赴约", 知晓者: [{ name, 途径: "亲历" }] });
  const aff = (delta) => (tree) => systemAffectionDelta(tree, name, delta, { charm, time }).tree;
  const affPreview = (delta) => systemAffectionDelta(state.varTree || {}, name, delta, { charm, time }).delta;
  if (agenda.kind === "errand") {
    const { to, toDistrict, item, reward } = agenda.params || {};
    const id = `errand_${rdv.id}`;
    const itemName = `${name}托付的${String(item || "包裹").replace(/^一[包封坛匣块卷只袋副]/, "")}`;
    return {
      changes: {
        inv: toInv({ id: `${id}_item`, name: itemName, category: "misc", quality: "白", desc: `${name}托你捎给${toDistrict}${to}的${item}，包得严严实实。`, errandId: id, noSell: true }),
        varTree: (prev) => {
          const tree = markAgenda(rdv.id, "done", { outcome: `主角应下了把${item}捎到${toDistrict}交给${to}的差事` })(prev);
          const 世界 = { ...(tree.世界 || {}), 托付: [...(tree.世界?.托付 || []).filter((e) => e.id !== id), { id, from: name, to, toDistrict, item, itemId: `${id}_item`, reward, since: time, status: "carrying" }] };
          return registerFact({ ...tree, 世界 }, fact(`${name}托主角把${item}捎到${toDistrict}交给${to}，事成酬银${reward}两。`), time);
        },
      },
      logs: [
        { t: "sys", text: `  ✦ 接下托付：把${item}捎到${toDistrict}交给${to}` },
        { t: "item", text: `  📦 「${itemName}」已入行囊。到${toDistrict}找${to}，点${to}的「对话」即可交付，酬银${reward}两。` },
      ],
      narrationPrompt: `你应下了${name}托付的事，要把${item}捎到${toDistrict}交给${to}，${pron}把东西交到你手上。`,
    };
  }
  if (agenda.kind === "gift") {
    const item = giftPick(rdv);
    const delta = affPreview(2);
    return {
      changes: {
        inv: toInv(item),
        varTree: (prev) => registerFact(aff(2)(markAgenda(rdv.id, "done", { outcome: `主角收下了${pron}送的「${item.name}」` })(prev)), fact(`${name}在赴约时当面送了主角「${item.name}」。`), time),
      },
      logs: [
        { t: "sys", text: `  ✦ 收下${name}所赠「${item.name}」` },
        { t: "item", text: `  🎁 「${item.name}」已入行囊。` },
        ...(delta > 0 ? [{ t: "affection", text: `  💗 ${name} 好感度 +${delta}` }] : []),
      ],
      narrationPrompt: `你收下了${name}当面送的「${item.name}」（${itemFactInline(item)}）。`,
    };
  }
  if (agenda.kind === "outing") {
    const spot = agenda.params?.spot || "附近";
    const where = spot === "附近" ? `${rdv.district}附近` : `${rdv.district}·${spot}`;
    const delta = affPreview(4);
    return {
      changes: {
        time: time + 2,
        varTree: (prev) => registerFact(aff(4)(markAgenda(rdv.id, "done", { outcome: `两人同去${where}走了一个时辰` })(prev)), fact(`主角赴${name}之约，同${pron}去${where}走了一个时辰，说了好些话。`), time),
      },
      logs: [
        { t: "sys", text: `  ✦ 与${name}同游${where}，耗一个时辰` },
        ...(delta > 0 ? [{ t: "affection", text: `  💗 ${name} 好感度 +${delta}` }] : []),
      ],
      narrationPrompt: `你答应与${name}同去${where}，两人在那里走了一个时辰，说了好些话。`,
    };
  }
  if (agenda.kind === "spar") {
    // 不在这里记「切磋过了」：确认框可以取消，打完由 completeSparAgenda 落账（Devin Review）
    return { logs: [{ t: "sys", text: `  ✦ 应下${name}的切磋` }], sparNpc: npc, sparAgendaId: rdv.id };
  }
  // wares：按现价实扣（砍价松口后是 currentPrice）；入囊物品写 provenance 来历（买后端详读它）
  const offer = scene.offer;
  if (!offer) {
    return { changes: { varTree: markAgenda(rdv.id, "done") }, logs: [{ t: "sys", text: `  ${name}那件货已经不在了` }] };
  }
  if ((Number(state?.char?.money) || 0) < offer.price) return { logs: [{ t: "sys", text: `  银两不足${offer.price}两` }] };
  const lore = typeof rdv.agenda?.lore === "string" ? rdv.agenda.lore : "";
  const provenance = {
    source: "rendezvous",
    from: name,
    place,
    timeLabel: getTimeStr(time).split("·").slice(0, 2).join(""),
    price: offer.price,
    lore,
  };
  const outcomeFact = `主角赴${name}之约，花${offer.price}两买下了${pron}的「${offer.item.name}」${lore ? `（${lore}）` : ""}。`;
  return {
    changes: {
      char: updateField("char", add("char.money", -offer.price)),
      inv: toInv(offer.item, { provenance }),
      varTree: (prev) => registerFact(markAgenda(rdv.id, "done", { outcome: `主角花${offer.price}两买下了「${offer.item.name}」` })(prev), fact(outcomeFact), time),
    },
    logs: [
      { t: "sys", text: `  ✦ 从${name}手里买下「${offer.item.name}」` },
      { t: "item", text: `  💰 银两 −${offer.price}，「${offer.item.name}」已入行囊。` },
    ],
    narrationPrompt: `你在${place}${opts.via === "trade" ? `从${name}的摊上` : "当面"}花${offer.price}两买下了${name}的「${offer.item.name}」，钱货两清。${lore ? `${pron}讲过它的来路：${lore}。` : ""}`,
  };
}

// ── 言语表态：说书人在正文末尾附 <agenda>{id,choice,price,lore}</agenda>（与赌石 <deal> 同一种尾标），
// 系统按现场重裁：编号要对上待表态的那一约，价钱不低于底价，来路只认头一回，钱不够不成交。
// 校验不过的成交写一条纠偏，下一拍对话注入里让说书人圆回来；纠偏只活一拍。
const LORE_MAX = 40;
const withoutCorrection = (tree) => ({
  ...tree, 世界: { ...(tree?.世界 || {}), 约会: listOf(tree).map((r) => {
    if (!r?.agendaCorrection) return r;
    const { agendaCorrection: _drop, ...rest } = r;
    return rest;
  }) },
});
const patchRdv = (id, fn) => (tree) => ({
  ...tree, 世界: { ...(tree?.世界 || {}), 约会: listOf(tree).map((r) => (r.id === id ? fn(r) : r)) },
});

export function applyAgendaTag(state, tag) {
  const hadCorrection = listOf(state?.varTree).some((r) => r?.agendaCorrection);
  const clearOnly = hadCorrection ? { changes: { varTree: withoutCorrection } } : null;
  const scene = agendaScene(state);
  if (!tag || typeof tag !== "object" || !scene || tag.id !== scene.rdv.id) return clearOnly;
  const { rdv, agenda, offer } = scene;
  const name = rdv.npcName;
  const pron = pronOf(state, name);
  const logs = [];
  let correction = "";
  // 来路：头一回讲才记
  const loreIn = typeof tag.lore === "string" ? tag.lore.trim().slice(0, LORE_MAX) : "";
  const newLore = loreIn && !agenda.lore ? loreIn : "";
  // 砍价：只认看货、整数、不低于底价且比现价低
  let newPrice = 0;
  const askPrice = Number(tag.price);
  if (agenda.kind === "wares" && offer && Number.isInteger(askPrice) && askPrice > 0 && askPrice !== offer.price) {
    if (askPrice >= offer.floorPrice && askPrice < offer.price) {
      newPrice = askPrice;
      logs.push({ t: "sys", text: `  🤝 ${name}松口：「${offer.item.name}」让到${askPrice}两` });
    } else if (askPrice < offer.floorPrice) {
      correction = `${pron}最低只肯让到${offer.floorPrice}两，现价仍是${offer.price}两`;
    }
  }
  const touch = (tree) => {
    let next = withoutCorrection(tree);
    if (!newLore && !newPrice) return next;
    next = patchRdv(rdv.id, (r) => ({
      ...r,
      agenda: {
        ...r.agenda,
        ...(newLore ? { lore: newLore } : {}),
        ...(newPrice ? { params: { ...(r.agenda?.params || {}), currentPrice: newPrice } } : {}),
      },
    }))(next);
    return next;
  };
  const choice = tag.choice === AGENDA_CHOICES.ACCEPT || tag.choice === AGENDA_CHOICES.DECLINE ? tag.choice : "";
  // 切磋只在底栏应下开打；言语里的应下不算数
  if (choice && !(agenda.kind === "spar" && choice === AGENDA_CHOICES.ACCEPT)) {
    const settledState = { ...state, varTree: touch(state.varTree || {}) };
    const res = settleAgenda(settledState, rdv.id, choice, { via: "talk" });
    if (res?.changes && Object.keys(res.changes).length) {
      const { varTree: settleTree, ...rest } = res.changes;
      return {
        changes: { ...rest, varTree: (prev) => (settleTree ? settleTree(touch(prev)) : touch(prev)) },
        logs: [...logs, ...(res.logs || [])],
      };
    }
    if (choice === AGENDA_CHOICES.ACCEPT) {
      const price = newPrice || offer?.price;
      correction = agenda.kind === "wares" && offer
        ? `主角身上银两不够${price}两，这桩买卖没成，「${offer.item.name}」还在${pron}手上，银两一文没动`
        : `这件事没办成，仍等主角表态`;
      if (res?.logs) logs.push(...res.logs);
    }
  }
  if (!newLore && !newPrice && !correction) return clearOnly ? { ...clearOnly, logs } : (logs.length ? { logs } : null);
  return {
    changes: { varTree: (prev) => (correction ? patchRdv(rdv.id, (r) => ({ ...r, agendaCorrection: correction }))(touch(prev)) : touch(prev)) },
    ...(logs.length ? { logs } : {}),
  };
}

// 挂着约会 id 的切磋，确认开打时这一约还得是待表态（推辞过就不许再打成「赴约切磋」）。
export function sparAgendaStillOpen(state, rdvId) {
  return listOf(state?.varTree).some((r) => r?.id === rdvId && r.status === "met" && r.agendaStatus === "open");
}

// 赴约切磋真打完了才算这一约办成（取消切磋则事务仍待表态）。
export function completeSparAgenda(state, rdvId, outcome) {
  const rdv = listOf(state?.varTree).find((r) => r?.id === rdvId && r.agendaStatus === "open");
  if (!rdv) return null;
  const time = Number(state?.time) || 0;
  const pron = pronOf(state, rdv.npcName);
  const how = outcome === "win" ? "你占了上风" : outcome === "lose" ? `${pron}技高一筹` : "两人不分高下";
  return {
    changes: { varTree: (prev) => registerFact(markAgenda(rdv.id, "done", { outcome: `两人切磋了一场，${how}` })(prev), { id: `rdv_agenda_${rdv.id}`, 摘要: `主角赴${rdv.npcName}之约，与${pron}切磋了一场，${how}。`, 标签: "赴约", 知晓者: [{ name: rdv.npcName, 途径: "亲历" }] }, time) },
    logs: [],
  };
}

// 托付交付：玩家在收件人据点对他点「对话」。
export function errandDeliveryResult(state, npc) {
  const list = state?.varTree?.世界?.托付 || [];
  const errand = list.find((e) => e.status === "carrying" && e.to === npc?.name && e.toDistrict === state?.room?.name);
  if (!errand) return null;
  const inv = state?.inv || [];
  if (!inv.some((it) => it?.id === errand.itemId)) return null;
  const time = Number(state?.time) || 0;
  const charm = state?.char?.special?.魅力 ?? 5;
  const fromDelta = systemAffectionDelta(state.varTree || {}, errand.from, 5, { charm, time }).delta;
  return {
    changes: {
      inv: (prev) => (prev || []).filter((it) => it?.id !== errand.itemId),
      char: updateField("char", add("char.money", errand.reward)),
      varTree: (prev) => {
        let tree = systemAffectionDelta(prev || {}, errand.from, 5, { charm, time }).tree;
        tree = systemAffectionDelta(tree, errand.to, 2, { charm, time }).tree;
        tree = { ...tree, 世界: { ...(tree.世界 || {}), 托付: (tree.世界?.托付 || []).map((e) => (e.id === errand.id ? { ...e, status: "done", doneAt: time } : e)) } };
        return registerFact(tree, { id: `${errand.id}_done`, 摘要: `主角把${errand.from}托付的${errand.item}交到了${errand.to}手上。`, 标签: "托付", 知晓者: [{ name: errand.to, 途径: "亲历" }, { name: errand.from, 途径: "告知" }] }, time);
      },
    },
    logs: [
      { t: "sys", text: `  ✦ 托付交割：${errand.from}的${errand.item}已交到${errand.to}手上` },
      { t: "item", text: `  💰 酬银 +${errand.reward}` },
      ...(fromDelta > 0 ? [{ t: "affection", text: `  💗 ${errand.from} 好感度 +${fromDelta}（托付办妥）` }] : []),
    ],
    completedEscort: true,
  };
}

// ── 对话注入：在场者与主角的约，照系统账说，不许自行判定失约或守约 ──
export const RECENT_MISSED_TICKS = 48;
// ctx：{ state, money, allowTag }——state 供人称与现场，money 定付不付得起；allowTag=false（本步已定情节回合）
// 时不点亮 <agenda> 尾标说明，那一拍的结果系统已定，说书人只管写。
// 红绿灯：见面后待表态那几行只在约主在场且状态对得上时点亮，其余状态维持原有一句现状。
export function buildRendezvousInjectBlock(varTree, presentNames = [], time = 0, ctx = {}) {
  const present = new Set((presentNames || []).filter(Boolean));
  const state = ctx.state || { varTree };
  const money = Number(ctx.money ?? state?.char?.money) || 0;
  const lines = [];
  for (const r of listOf(varTree)) {
    if (!r || r.shopKey || !present.has(r.npcName)) continue;
    const when = getTimeStr(Number(r.arriveAt) || 0).split("·").slice(0, 2).join("");
    const what = r.agenda?.text ? `，为的是${r.agenda.text}` : r.note ? `，为的是${r.note}` : "";
    const head = `${r.npcName}：约主角${when}在${placeLabel(r.district, r.inner)}相见${what}`;
    let state_ = "";
    if (r.status === "pending") state_ = r.answer === "decline" ? "" : "还没到约定时辰，说起这约只能是提醒或期待，不许说主角失约";
    else if (r.status === "arrived") state_ = "已到约定处等着主角，主角还在约定时限之内，不算失约";
    else if (r.status === "met" && r.agendaStatus === "open") state_ = openAgendaLines(state, r, money, ctx.allowTag !== false);
    else if (r.status === "met") state_ = `这一约已经办完${r.outcome ? `，${r.outcome}` : ""}；再提起照此说，不再兜售第二回`;
    else if (r.status === "parting") state_ = "约好的这一日到了时候，对方已委婉说过该回去了，正等主角回话；走不走由主角在底栏定，正文不写对方自己走了，也不写对方改口不走";
    else if (r.status === "missed" && time - (Number(r.endedAt ?? r.leaveAt) || 0) <= RECENT_MISSED_TICKS) state_ = "主角真的没赴约，白等了一场，可以埋怨";
    if (state_) lines.push(`- ${head}；现状：${state_}。`);
  }
  return lines.length ? `【与在场者的约（系统账，照此说，不得自行判定主角守约或失约）】\n${lines.join("\n")}` : "";
}

function openAgendaLines(state, r, money, allowTag) {
  const pron = pronOf(state, r.npcName);
  const kind = r.agenda?.kind;
  const offer = kind === "wares" ? waresOffer(r) : null;
  const parts = ["已经见上面，这件事主角还没表态。"];
  if (offer) parts.push(`东西还在${pron}手上（${itemFactInline(offer.item)}），开价${offer.price}两，主角${money >= offer.price ? "付得起" : "付不起"}；`);
  parts.push(`开口就把这件事讲明白，不卖关子；主角没明说要或不要之前，不写成交${r.agenda?.lore ? "" : "，也不先讲收货来路，主角问起再讲"}`);
  if (r.agenda?.lore) parts.push(`。${pron}讲过这件东西的来路：${r.agenda.lore}，再提照此说，不许改口`);
  if (r.agendaCorrection) parts.push(`。上一拍正文写到的事没有成：${r.agendaCorrection}；这一拍开头用一两句自然圆回来，不许当作已经成了`);
  if (kind === "spar") parts.push("。切磋要等主角在底栏应下才开打，正文不写交手");
  if (allowTag) {
    const choiceRule = kind === "spar"
      ? "主角明确推辞时 choice 写 decline，其余一律写 none"
      : `主角明确说要、收下、应下或同去时 choice 写 accept，明确不要、推辞或改日时写 decline；只问价、问来历、凑近看、讨价还价、犹豫或话里带条件都写 none${offer && money < offer.price ? "；主角眼下付不起，choice 不许写 accept" : ""}`;
    const priceRule = offer ? `讨价还价时按${pron}的性情决定让不让，肯让就在 price 写最后答应的整数两（最低${offer.floorPrice}两），不让写 0；` : "price 写 0；";
    const loreRule = r.agenda?.lore ? "lore 写空串" : `主角问起来路而${pron}头一回讲时，把来路概括成不超过三十字的一句事实写进 lore，其余时候写空串`;
    parts.push(`。正文写完后另起一行附<agenda>{"id":"${r.id}","choice":"none","price":0,"lore":""}</agenda>：${choiceRule}；${priceRule}${loreRule}。成交与否、扣钱入囊都由系统按这个标签结算，不要在 delta、items_add 或 char 里自己扣银两、加物件；标签只给系统看，玩家看不到`);
  }
  return parts.join("");
}

// 真失约（近两日内）的人，交谈不涨好感。
export function recentlyStoodUp(varTree, name, time = 0) {
  return listOf(varTree).some((r) => r?.npcName === name && r.status === "missed" && !r.shopKey
    && (Number(time) || 0) - (Number(r.endedAt ?? r.leaveAt) || 0) <= RECENT_MISSED_TICKS);
}
