// 亲密互动·按人设的好感门槛（docs/_archive/设计_亲密互动好感门槛.md）。
// 系统裁决过没过线，AI 只写场景：每个有名有姓的角色按 archetype 有默认线，
// 数据层可用 intimacy{threshold,style,forbidden} 逐条覆盖。


// 拒词腔调与好感扣分按 archetype（§2）：侠义扣最狠，合欢系几乎不恼。
export { ARCHETYPE_INTIMACY, intimacyGate, readBondTier, INTIMACY_LEVELS, INTIMACY_LEVEL_RANK, INTIMACY_LEVEL_LABEL, ARCHETYPE_INTIMACY_TIERS, ARCHETYPE_INTIMATE_PSYCH, INTIMATE_STAGES, intimatePsychLine, intimacyThresholdsOf, unlockedIntimateLevel, capIntimateStage, normalizeIntimateScene, evaluateIntimacyGate, intimacyDeclineNote, intimacyNoticeLine, intimacyPassNoteLeaf } from "./intimacyGateLeaf.js";
import { intimacyGate, intimacyThresholdsOf, intimatePsychLine, INTIMATE_STAGES, intimacyPassNoteLeaf, unlockedIntimateLevel } from "./intimacyGateLeaf.js";
const REFUSAL = {
  lustful:    { loss: [1, 2], line: (n) => `${n}吃吃地笑，指尖在你掌心一勾又松开：「急什么，火候还没到呢。」` },
  opportunist:{ loss: [2, 4], line: (n) => `${n}眼珠一转笑着拍开你的手：「想白占便宜？先拿出点诚意来。」` },
  eccentric:  { loss: [1, 3], line: (n) => `${n}歪头打量你半晌，忽然咯咯一笑：「诶？我们不是在做买卖吗？」` },
  gentle:     { loss: [2, 4], line: (n) => `${n}耳根一红轻轻推开你，垂着眼低声道：「别这样……再容我些时日。」` },
  chivalrous: { loss: [3, 8], line: (n) => `${n}脸色一沉拂袖退开半步，厉声道：「阁下请自重！」` },
  proud:      { loss: [3, 6], line: (n) => `${n}眸光骤冷，一缕寒意掠过：「就凭你也配？」` },
  devoted:    { loss: [4, 8], line: (n) => `${n}勃然变色一把推开你，眼中含霜：「放肆！」` },
  none:       { loss: [2, 5], line: (n) => `${n}不悦地退开半步，眉头微蹙：「你逾矩了。」` },
};


// V5（10.4-1）代词回落纯函数：targetName 空且 cmd 无显式人名时——可见非随行 NPC
// 仅 1 人回落唯一在场者；多人且含代词回落 convo 里最后一个仍在场的说话者。
export function resolveIntimateTarget({ targetName = "", cmd = "", npcs = [], convo = [], allNpcs = null } = {}) {
  // Review修：显名检测按全据点花名册（allNpcs，缺省回落在场名单）——玩家点名
  // 别屋 NPC 时绝不能把唯一在场者顶包进门禁（好感扣错人）。点名不在场维持原样
  // 不回落：gate 找不到人自然不触发，与 V5 前口径一致。
  // 夜班三单串人修：显名搜索池=npcs（在场含随行同伴）∪allNpcs（据点花名册）——
  // 同伴不收进 room.npcs，只搜花名册会漏掉被点名的跟随同伴（Review 0001）。
  const rosterMap = new Map();
  for (const n of [...(allNpcs || []), ...(npcs || [])]) if (n?.name && !rosterMap.has(n.name)) rosterMap.set(n.name, n);
  const roster = [...rosterMap.values()];
  const namesOf = (n) => [...new Set([n?.name, n?.displayName, n?.humanName].filter(Boolean))];
  const cmdText = String(cmd);
  const visibleNames = new Set((npcs || []).map((n) => n?.name).filter(Boolean));
  const resolvedTargetName = (() => {
    // intake 用「无」表示未给出对象：与空值同口径，交回后续显名/唯一在场回落。
    if (!targetName || targetName === "无") return "";
    if (visibleNames.has(targetName)) return targetName;
    const byAlias = (npcs || []).find((n) => namesOf(n).includes(targetName));
    return byAlias?.name || targetName;
  })();
  const firstMatchIdx = (n) => {
    let best = Infinity;
    for (const alias of namesOf(n)) {
      const idx = cmdText.indexOf(alias);
      if (idx >= 0 && idx < best) best = idx;
    }
    return best;
  };
  const explicitHit = roster
    .map((n) => ({ n, idx: firstMatchIdx(n) }))
    .filter((x) => Number.isFinite(x.idx))
    .sort((a, b) => a.idx - b.idx)[0]?.n || null;
  // 证据优先级（Review 0002 修）：intake 的 targetName 若有 cmd 字面证据且在场——信 intake
  // （它读对了谁是被亲的人；「跟甲打招呼又抱住乙」乙在 cmd 里就是铁证，不能按出现序错绑甲）。
  // targetName 无字面证据（代词错猜/幻觉人名）时，cmd 显名在场者才压过它（fuzz#192）。
  if (resolvedTargetName && resolvedTargetName !== "无" && visibleNames.has(resolvedTargetName)) {
    const matched = rosterMap.get(resolvedTargetName);
    if (matched && namesOf(matched).some((alias) => cmdText.includes(alias))) {
      return { targetName: resolvedTargetName, explicitHit: matched };
    }
  }
  // 显名压 targetName 只在被点者确实在场（visible npcs）时——点名别屋者维持旧口径
  // targetName 不动、不顶包（gate 找不到人自然不触发），explicitHit 仅供排查参考。
  const hitVisible = explicitHit && visibleNames.has(explicitHit.name);
  if (hitVisible) return { targetName: explicitHit.name, explicitHit };
  if (resolvedTargetName || explicitHit) return { targetName: resolvedTargetName, explicitHit };
  const visible = (npcs || []).filter((n) => n?.name && n.companion !== true);
  if (visible.length === 1) return { targetName: visible[0].name, explicitHit: null };
  if (visible.length > 1 && /她|他|凑上去|对方/.test(String(cmd))) {
    // Review修：convo 说话者真实存法是 respondedNpcs 数组（appendConvo 落条），
    // 兼容旧 npc 单名字段——找不到时不能说找不到人就不检门禁。
    const speakerOf = (c) => [c?.npc, ...(Array.isArray(c?.respondedNpcs) ? c.respondedNpcs : [])].filter(Boolean);
    const lastSpoke = [...(convo || [])].reverse()
      .flatMap((c) => speakerOf(c))
      .find((nm) => visible.some((n) => namesOf(n).includes(nm)));
    if (lastSpoke) {
      const matched = visible.find((n) => namesOf(n).includes(lastSpoke));
      return { targetName: matched?.name || lastSpoke, explicitHit: null };
    }
  }
  return { targetName: "", explicitHit: null };
}

import { random } from "../../../utils/rng.js";

// 未过线的拒词事件：性格化拒词一句 + 好感微降（按 archetype 定区间）。
export function intimacyRefusal(npc = {}) {
  const name = ((npc.companion || npc.party) && npc.humanName) || npc.name || "对方";
  if (npc.intimacy?.forbidden) {
    return { line: `${name}是具不通人情的造物，木然站着，只当你说了句听不懂的话。`, loss: 0 };
  }
  // 已同行的同伴：情分已在，只是时候未到——软推一下，不扣好感，不说「逾矩」这类生分话
  if (npc.companion || npc.party) {
    return { line: `${name}脸上一热，轻轻把手抽了回去，嗔了你一眼：「急什么，日子长着呢。」`, loss: 0 };
  }
  const key = REFUSAL[npc.archetype] ? npc.archetype : "none";
  const r = REFUSAL[key];
  const [lo, hi] = r.loss;
  return { line: r.line(name), loss: lo + Math.floor(random() * (hi - lo + 1)) };
}

import { ADVENTURER_IP_BY_NAME } from "../../data/adventurers/adventurersIP.js";

// 同一个人换了来路（导入角色卡 imported_元朵朵、随从槽位副本……）时，槽位数据里常常没有
// intimacy / archetype / nsfw 三项，门槛会掉回「无 archetype 通用人」60——元朵朵原本 40，
// 好感 47.5 已过线，却被判成未过线，背包里有卡就被自动烧掉、按「闺房被迫」扣 3 点（小狐狸实测）。
// 这里按名字（含化名）回到名册原档补齐缺项；槽位自带的字段一律优先，不覆盖。
export function withCanonicalIntimacy(npc = {}) {
  if (!npc || typeof npc !== "object") return npc;
  if (npc.intimacy && npc.archetype && npc.nsfw !== undefined) return npc;
  const names = [npc.name, npc.humanName, npc.displayName].filter(Boolean);
  const base = names.map((n) => ADVENTURER_IP_BY_NAME[n]).find(Boolean);
  if (!base) return npc;
  return {
    ...npc,
    intimacy: npc.intimacy || base.intimacy,
    archetype: npc.archetype || base.archetype,
    nsfw: npc.nsfw !== undefined && npc.nsfw !== null ? npc.nsfw : base.nsfw,
  };
}

// 玩家这一句是不是明说要亮那张卡：卡只在玩家当回合点名要用时才烧，
// 不再「背包里有卡 + 好感没过线」就替玩家自动亮出。
const TICKET_USE_RE = /一次卡|女眷[^，。]{0,4}卡|不可拒绝|(?:亮|用|掏|出示|拿出)[^，。]{0,4}(?:那张|这张)?卡/;
export function isTicketUseCommand(cmd = "") {
  return TICKET_USE_RE.test(String(cmd || ""));
}

// 「女眷一次卡·不可拒绝」强开档：§八.4 起不再另写独立注记，统一复用本句所请层级的放行模板。
export function intimateTicketNote(npc = {}, level = "penetration") {
  return intimacyPassNote(npc, 0, level, { ticket: true });
}

// 好感上下文注入（§4）：已亲密身份行；过线后附 nsfw 段 + style 提示给 AI。
export function intimacyPromptNote(npc, affection, options = null) {
  if (!npc?.name) return "";
  const gate = intimacyGate(npc, affection, options);
  const head = `[亲密门槛] ${npc.name} 好感 ${Number(affection) || 0}/${gate.threshold}`;
  if (gate.forbidden) return `${head}（从不——任何亲密举动只写不解风情，不写暧昧）`;
  if (!gate.unlocked) return `${head}（未亲密——玩家若有亲密举动，写符合其性情的婉拒，不写擦边）`;
  const style = gate.style ? `，性情：${gate.style}` : "";
  const tag = gate.bondTier === "soulmate" ? "已定情·心心相印" : "已亲密";
  const body = npc.nsfw ? `\n${npc.nsfw}` : "";
  return `${head}（${tag}${style}）${body}`;
}


// 私密现场实况只在同一场缠绵未收束时注入；afterglow 之后不再拼接，下一拍重开。
export function intimateSceneLiveNote(scene = null) {
  if (!scene || typeof scene !== "object" || scene.stage === "afterglow") return "";
  const stage = INTIMATE_STAGES[scene.stage];
  if (!stage || !scene.posture || !scene.attire || !scene.freezeFrame) return "";
  return `\n[私密现场实况]\n阶段：${stage.label}\n姿势：${scene.posture}\n衣着：${scene.attire}\n定格：${scene.freezeFrame}`;
}

// 分级放行注入（《缠绵长篇展开》§六.1 + §八.4/§八.5）：
// 本轮放行到哪一级写哪一级；凭卡只替换括号读数，不另拼 ticket 注记；角色 style 降为性情注脚。
export function intimacyPassNote(npc, affection, level, options = null) {
  if (!npc?.name) return "";
  const thresholds = intimacyThresholdsOf(npc);
  const aff = Number(affection) || 0;
  const name = npc.name || "对方";
  const psych = `心理底盘：${intimatePsychLine(npc)}${npc.intimacy?.style ? `；性情：${npc.intimacy.style}` : ""}`;
  const readout = (threshold) => options?.ticket
    ? "凭「女眷一次卡·不可拒绝」强开，这一次无从推拒，仍按其性情落笔"
    : `好感 ${aff}/${threshold}`;
  const scene = options?.sceneSnapshot || null;
  const templateLevel = options?.ticket
    ? level
    : unlockedIntimateLevel(npc, affection, { varTree: options?.varTree || null });
  const leaf = intimacyPassNoteLeaf(npc, affection, templateLevel, options);
  if (leaf) return `${leaf}${intimateSceneLiveNote(scene)}`;
  const stageLabel = scene?.stage && scene.stage !== "afterglow" && INTIMATE_STAGES[scene.stage]
    ? INTIMATE_STAGES[scene.stage].label
    : "预热";
  const head = `[亲密放行·全开] 对象：${name}（${readout(thresholds.penetration)}）。全六阶段开放，上拍停在：${stageLabel}，本轮自判当前阶段，只展开一个阶段。${psych}`;
  const body = npc.nsfw ? `\n${npc.nsfw}` : "";
  return `${head}${body}${intimateSceneLiveNote(scene)}`;
}

import { stationedCompanions } from "../companion/companion.js";
import { add, applyWrite } from "../state/applyWrite.js";

// ── 留守好感衰减（§3）：每日一结算，留守队友好感 -1；已亲密者减半（-0.5）——
// 她舍不得。走 changes.varTree 更新函数，数值截断交给 applyWrite。
const FOLLOW_FAVOR_GAIN = 0.5;
// 随行同伴的好感小漂移：一起赶路涉险，处久了自然亲——涨幅刻意压小（每天0.5），
// 大头仍靠送礼/事件，别让"挂机涨好感"喧宾夺主。
export const followFavorDriftRule = {
  id: "npc.follow-favor-drift",
  deps: (state) => [Math.floor((state.time || 0) / 24)],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const following = Object.entries(state.companionState || {})
      .filter(([, c]) => c?.unlocked && c?.data && !c?.stationed)
      .map(([key, c]) => c.label || c.data?.name || key);
    if (!following.length) return null;
    return {
      changes: {
        varTree: (prev) => following.reduce((vt, name) => {
          const cur = Number(vt?.角色?.[name]?.好感度);
          if (!cur || cur >= 100) return vt; // 没有好感轨道或已满的不动
          return applyWrite({ ...state, varTree: vt }, add(["角色", name, "好感度"], FOLLOW_FAVOR_GAIN)).state.varTree;
        }, prev),
      },
    };
  },
};

const STATIONED_FAVOR_LOSS = 1;
export const stationedFavorDecayRule = {
  id: "npc.stationed-favor-decay",
  deps: (state) => [Math.floor((state.time || 0) / 24)],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const stationed = stationedCompanions(state.companionState);
    if (!stationed.length) return null;
    return {
      changes: {
        varTree: (prev) => stationed.reduce((vt, c) => {
          const cur = Number(vt?.角色?.[c.label]?.好感度);
          if (!cur) return vt;
          const loss = vt?.角色?.[c.label]?.已亲密 ? STATIONED_FAVOR_LOSS / 2 : STATIONED_FAVOR_LOSS;
          return applyWrite({ ...state, varTree: vt }, add(["角色", c.label, "好感度"], -loss)).state.varTree;
        }, prev),
      },
    };
  },
};
