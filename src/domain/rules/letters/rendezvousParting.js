// 赴约告别：约定的这一日到了时候，人不再一声不吭地散场。系统把这一约转入「辞行」，
// 由说书人写一段对方委婉开口说该回去了、等你答话；底栏给两条路——「告别」（对方作别离开，
// 下一拍从约定处撤走）或「再留一会」（选一个时长，到点再辞行一次）。你也可以直接打字跟人说话，
// 辞行期间对方一直在，直到你点告别、选再留，或者自己走开（人随之散场）。
// 纯函数，零 AI；写戏走主回合「本步已定情节」（forcedEvent），与见面戏同一通道。
import { findNpcObject } from "../npc/npcLookup.js";
import { getDistrictAnchor } from "../map/innerMap.js";

export const PARTING_STATUS = "parting";

// 再留一会的时长（1 格 = 半个时辰；与约会等候的 earlyArrivalTicks 同口径）
export const LINGER_OPTIONS = Object.freeze([
  { key: "linger_2", ticks: 2, label: "一个时辰" },
  { key: "linger_4", ticks: 4, label: "两个时辰" },
  { key: "linger_6", ticks: 6, label: "三个时辰" },
  { key: "linger_12", ticks: 12, label: "半日" },
]);
export const FAREWELL = "farewell";

const listOf = (varTree) => (Array.isArray(varTree?.世界?.约会) ? varTree.世界.约会 : []);
const pronOf = (state, name) => (findNpcObject(state, name)?.gender === "女" ? "她" : "他");
const innerOf = (r) => r.inner || getDistrictAnchor(r.district) || null;
const placeOf = (r) => (innerOf(r) ? `${r.district}·${innerOf(r)}` : r.district);
export const playerAtRdv = (state, r) => state?.room?.name === r.district
  && (state.innerRoomName || getDistrictAnchor(r.district) || null) === innerOf(r);

// 到点时：见上面了、人还在一处、不是同行者、没有已点过告别 → 转入辞行
// 挂着任务的邀约（questId）照旧走 questInviteRule 的到点结算，不在这里另起辞行。
export function shouldStartParting(state, r) {
  return r?.status === "met" && !r.farewell && !r.together && !r.questId && playerAtRdv(state, r);
}

// 底栏辞行条读这个：玩家此刻在约定处、对方正在辞行
export function partingScene(state) {
  const npcs = state?.room?.npcs || [];
  for (const r of listOf(state?.varTree)) {
    if (r?.status !== PARTING_STATUS || !playerAtRdv(state, r)) continue;
    if (!npcs.some((n) => n?.name === r.npcName)) continue;
    return { rdv: r };
  }
  return null;
}

// 辞行那一拍的情节要点：委婉开口、说出合身份的由头、写到等你答话为止，不写真的走了
export function partingForcedEvent(state, r) {
  const pron = pronOf(state, r.npcName);
  const done = r.outcome ? `这一约办的事：${r.outcome}。` : r.agenda?.text ? `这一约原是为了${r.agenda.text}。` : "";
  return `${r.npcName}应约在${placeOf(r)}陪了你这一阵，约好的这一日到了时候。${done}写${pron}委婉地开口说该回去了，由头合${pron}的身份与眼下的事（家里、铺子里、山上、门派里有什么在等着），带一两句道谢或舍不得的话；写到${pron}等你回话为止，不写${pron}真的走了，走不走由你定。`;
}

// 表态：告别 / 再留一会（choice 为 FAREWELL 或 LINGER_OPTIONS[].key）。返回 applyResult 结果加 narrationPrompt。
export function settleParting(state, rdvId, choice) {
  const scene = partingScene(state);
  if (!scene || scene.rdv.id !== rdvId) return null;
  const r = scene.rdv;
  const pron = pronOf(state, r.npcName);
  const time = Number(state?.time) || 0;
  const patchRdv = (patch) => (prev) => {
    const tree = prev || {};
    const list = listOf(tree).map((x) => (x.id === rdvId ? { ...x, ...patch } : x));
    return { ...tree, 世界: { ...(tree.世界 || {}), 约会: list, ...(patch.lock != null ? { 驻足锁: { ...(tree.世界?.驻足锁 || {}), [r.npcName]: patch.lock } } : {}) } };
  };
  if (choice === FAREWELL) {
    // 回到 met、截止时刻已过、记下告别：下一拍约会规则把人从约定处撤走（就此散场）
    return {
      changes: { varTree: patchRdv({ status: "met", farewell: true, leaveAt: Math.min(Number(r.leaveAt) || time, time) }) },
      logs: [],
      narrationPrompt: `你向${r.npcName}道别。写你们在${placeOf(r)}作别的一两句话，${pron}转身离去的背影，写到人走远为止。`,
    };
  }
  const opt = LINGER_OPTIONS.find((o) => o.key === choice);
  if (!opt) return null;
  const leaveAt = time + opt.ticks;
  return {
    changes: { varTree: (prev) => { const next = patchRdv({ status: "met", leaveAt, partingAt: null, lock: leaveAt })(prev); return next; } },
    logs: [{ t: "sys", text: `  你留${r.npcName}再待${opt.label}。` }],
    narrationPrompt: `你开口留${r.npcName}再待${opt.label}，${pron}应下了。写${pron}听了这话的反应，合${pron}的性情，写到你们接着相处、等你下一句为止。`,
  };
}

// 底栏视图（UI 经 store 视图读）：谁在辞行、两条路的按钮
export function partingView(state) {
  const scene = partingScene(state);
  if (!scene) return null;
  return {
    id: scene.rdv.id,
    npc: scene.rdv.npcName,
    farewell: { key: FAREWELL, label: "告别" },
    linger: LINGER_OPTIONS.map(({ key, label }) => ({ key, label })),
  };
}
