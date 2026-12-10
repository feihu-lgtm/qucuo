// 私密胜景专属交互栏（设计稿第四节第 3 小节，K6 小尾巴）：进了 secludedRomantic 房间、身边有出战同伴时亮出。
//   并肩赏景：歇一个时辰，回一成气血，同伴好感 +2（事实行交说书人写景）
//   倾心私语：交给对话流，对着同伴说心里话（不在这里落账）
//   开启专属 CG：同伴已有定情记录（varTree.世界.定情[npcId].cgId）才亮
// 「相依亲密」牵涉亲密门槛与表里双轨，留给亲密系统那一侧，这里不做。
import { getInnerRoom } from "../../domain/rules/map/innerMap.js";
import { activeCompanion } from "../../domain/rules/companion/companion.js";
import { add, applyWrite } from "../../domain/rules/state/applyWrite.js";

export const ADMIRE_FAVOR = 2;

/** 此刻所在的私密胜景与身边的同伴；不在胜景里返回 null */
export function secludedSpotView(state = {}) {
  const district = state.room?.name;
  const inner = state.innerRoomName;
  const room = district && inner ? getInnerRoom(district, inner) : null;
  if (!room?.secludedRomantic) return null;
  const mate = activeCompanion(state.companionState || {});
  const name = mate?.label || null;
  const records = Object.entries(state.varTree?.世界?.定情 || {});
  const hit = name ? records.find(([id, r]) => r?.cgId && (id === mate.key || id === mate.data?.id || r.name === name || id === name)) : null;
  return {
    district, room: inner, scenicTags: room.scenicTags || [], ambientSeed: room.ambientSeed || "",
    mate: name, cg: hit ? { npcId: hit[0], cgId: hit[1].cgId } : null,
  };
}

export function admireTogether(state = {}) {
  const v = secludedSpotView(state);
  if (!v?.mate) return { logs: [{ t: "sys", text: "  身边没人，赏景也只是一个人的事。" }] };
  const hp = Array.isArray(state.char?.hp) ? state.char.hp : null;
  const healed = hp ? [Math.min(hp[1], hp[0] + Math.ceil(hp[1] * 0.1)), hp[1]] : null;
  const varTree = applyWrite(state, add(["角色", v.mate, "好感度"], ADMIRE_FAVOR)).state.varTree;
  return {
    changes: { varTree, ...(healed ? { char: { ...state.char, hp: healed } } : {}) },
    settle: `与${v.mate}在${v.district}·${v.room}并肩赏景，歇了一个时辰${v.ambientSeed ? `（${v.ambientSeed}）` : ""}；气血回了一成，${v.mate}好感 +${ADMIRE_FAVOR}`,
  };
}
