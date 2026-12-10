// 借灶线门面（起灶统一·契约 / 线 6）：这口灶借到没有、门槛差事接了没有、前屋是谁、是否站在溪边酒窖灶区，
// 以及老孙饭馆教学线走到哪一步。
// 只读，空档给默认值。
import { readBorrow } from "../../domain/rules/kitchen/qizaoLedger.js";
import { atCellar } from "../../domain/rules/kitchen/cellarBrewing.js";
import { borrowRuleOf, frontRoomOf, probeBorrow } from "../../domain/rules/kitchen/kitchenBorrow.js";
import {
  TUTORIAL_STATUS, TUTORIAL_STEPS, laosunTutorialFacts, probeLaosunTutorialOffer, readLaosunTutorial,
} from "../../domain/rules/kitchen/laosunTutorial.js";

export function borrowStateView(state, kitchenId) {
  const b = readBorrow(state?.varTree);
  const id = typeof kitchenId === "string" ? kitchenId : "";
  return { borrowed: Boolean(id && b.borrowed[id]), pending: Boolean(id && b.pending[id]) };
}

export function borrowDetailView(state, kitchenId) {
  const base = borrowStateView(state, kitchenId);
  const rule = borrowRuleOf(kitchenId);
  const probe = probeBorrow(state, kitchenId);
  return { ...base, rule, probe };
}

export function frontRoomView(buildingOrId, districtName = null) {
  return frontRoomOf(buildingOrId, districtName);
}

export function atCellarView(state) {
  return atCellar(state);
}

// 老孙饭馆教学线（QZ-6.4）门面：教学进行到哪一步、此刻能不能开口、该不该把灶前帖摆出来。只读，空档给默认值。
export function laosunTutorialView(state) {
  const t = readLaosunTutorial(state?.varTree);
  const facts = laosunTutorialFacts(state);
  const offer = probeLaosunTutorialOffer(state);
  const curIndex = t.status === TUTORIAL_STATUS.DONE ? TUTORIAL_STEPS.length : TUTORIAL_STEPS.findIndex((s) => s.key === t.step);
  const steps = TUTORIAL_STEPS.map((s, i) => ({
    key: s.key,
    label: s.label,
    hint: s.hint,
    state: i < curIndex ? "done" : (i === curIndex && t.status === TUTORIAL_STATUS.ACTIVE ? "current" : "todo"),
  }));
  const current = t.status === TUTORIAL_STATUS.ACTIVE ? steps[curIndex] || null : null;
  return {
    status: t.status,
    step: t.step,
    active: t.status === TUTORIAL_STATUS.ACTIVE,
    skipped: t.status === TUTORIAL_STATUS.SKIPPED,
    done: t.status === TUTORIAL_STATUS.DONE,
    offer: offer.ok ? { resume: Boolean(offer.resume) } : null,
    steps,
    current,
    inPlace: facts.inPlace,
    atLaosunStove: facts.atLaosunStove,
    // 灶前帖只在老孙饭馆前屋或后厨摆出来；出了师就收起
    show: facts.inPlace && t.status !== TUTORIAL_STATUS.DONE && (t.status === TUTORIAL_STATUS.ACTIVE || offer.ok),
  };
}
