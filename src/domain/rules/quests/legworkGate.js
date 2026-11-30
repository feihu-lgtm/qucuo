// 复命闸统一出口（审查实证：分支路无闸点一下就过、❢ 路闸不过也写「任务推进」）。
// 面板 ❢ 与分支按钮共用同一道闸——闸不过：不写推进日志、不 act、不发奖。
// 口径与 features/quest/logic.js forceAdvanceQuest 内部拒收条件一一对应：
//   collect 物未齐 / deliver 物不在包 / deliver 收件人不在当前内层房间 / flag 不属于本阶段。
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";

const normList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

const itemInHand = (inv, wanted) => (inv || []).some((entry) => {
  const n = typeof entry === "string" ? entry : entry?.name;
  return !!n && (n === wanted || n.includes(wanted) || wanted.includes(n));
});

const recipientHere = (state, name) => (state?.room?.npcs || []).some(
  (n) => n.name === name && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, n),
);

// 返回 null=放行；{ text }=拦截理由（直接当系统提示写给玩家）。
export function questAdvanceBlocker(state, quest, stage, targetFlag) {
  if (!stage) return null;
  const flags = normList(stage.completionFlag);
  if (targetFlag && flags.length && !flags.includes(targetFlag)) {
    return { text: `  「${quest.title}」这一步还不该这样走。` };
  }
  for (const c of normList(stage.collect)) {
    if (c?.item && !itemInHand(state?.inv, c.item)) {
      return { text: `  「${quest.title}」还差「${c.item}」没到手${c.at ? `——去${c.at}取` : ""}。` };
    }
  }
  const delivery = stage.deliver;
  if (delivery) {
    if (!itemInHand(state?.inv, delivery.item)) {
      return { text: `  「${quest.title}」要把「${delivery.item}」亲手交给${delivery.to}——先去把东西备齐。` };
    }
    if (!recipientHere(state, delivery.to)) {
      return { text: `  「${quest.title}」要把「${delivery.item}」亲手交给${delivery.to}——得到他跟前再送。` };
    }
  }
  return null;
}
