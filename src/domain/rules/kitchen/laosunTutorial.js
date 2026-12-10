// 起灶统一 · 线 6（QZ-6.4）老孙饭馆教学线：跟老孙学灶，起灶、做一道、上一道、收功离灶四步。
// 纯函数、只读不写 store；只写线 6 自己的账（世界.借灶.tutorial、世界.借灶.borrowed）与出师时老孙的一点好感。
// 进度全凭门面能读到的事实推进（人在不在老孙灶前、出菜流水号、上菜流水、菜库份数、黄历当日页），
// 每一步开始时记一份基线，只认基线之后、在老孙灶前发生的事；人不在老孙灶前时只挪基线、不推进，
// 别处做的菜不会被算到老孙头上。旧档没有这棵账就读作没开始，不影响任何非教学场景。
import { BORROW_PATH, readAlmanac, readBorrow, readStove } from "./qizaoLedger.js";
import { grantBorrow } from "./kitchenBorrow.js";
import { cookLedgerOf } from "../economy/cookArt.js";
import { dayOfTime } from "../economy/pouch.js";

export const LAOSUN = Object.freeze({
  kitchenId: "kitchen_laosun",
  district: "鱼定村",
  front: "老孙饭馆",
  stoveRoom: "老孙饭馆·灶房",
  npc: "老孙",
});

export const TUTORIAL_STATUS = Object.freeze({ NONE: "none", ACTIVE: "active", SKIPPED: "skipped", DONE: "done" });
const STATUS_VALUES = new Set(Object.values(TUTORIAL_STATUS));

// 四步帖：label 是步名，hint 是灶前帖上那一行指点（照灶上的说法写，不写界面术语）
export const TUTORIAL_STEPS = Object.freeze([
  Object.freeze({ key: "stove", label: "起灶", hint: "下到后厨灶口，开灶迎客，人便站到老孙这口溪边旧铁锅跟前。" }),
  Object.freeze({ key: "cook", label: "做一道", hint: "掀开主厨，挑两三样料，定下技法与味型便开火，出锅的菜先搁进菜库。" }),
  Object.freeze({ key: "serve", label: "上一道", hint: "从备餐里端一道给在座的客人，或自己尝一口、分给旁人，看这道菜落进人嘴里是什么分量。" }),
  Object.freeze({ key: "close", label: "收功离灶", hint: "翻开黄历把今日的进项对一对，再熄火出灶，把灶口还给老孙。" }),
]);
const STEP_KEYS = TUTORIAL_STEPS.map((s) => s.key);
export const TUTORIAL_DONE_STEP = "done";
export const GRADUATE_FAVOR = 5;
export const TUTORIAL_BORROW_VIA = "laosun_tutorial";

const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const intOr = (v, d) => (Number.isFinite(v) ? Math.floor(v) : d);

export function tutorialStepOf(key) {
  return TUTORIAL_STEPS.find((s) => s.key === key) || null;
}

function normalizeMarks(raw) {
  const m = obj(raw);
  const portions = Object.fromEntries(Object.entries(obj(m.portions))
    .filter(([, n]) => Number.isFinite(n) && n > 0).map(([k, n]) => [String(k), Math.floor(n)]));
  return {
    dishSeq: intOr(m.dishSeq, 0),
    roundLog: intOr(m.roundLog, 0),
    portions,
    almanac: typeof m.almanac === "string" ? m.almanac : "",
  };
}

/** 读教学账：没有就是没开始；坏值一律兜成默认，旧档不炸 */
export function readLaosunTutorial(varTree) {
  const raw = obj(varTree?.世界?.借灶?.tutorial);
  const status = STATUS_VALUES.has(raw.status) ? raw.status : TUTORIAL_STATUS.NONE;
  const step = status === TUTORIAL_STATUS.DONE
    ? TUTORIAL_DONE_STEP
    : (STEP_KEYS.includes(raw.step) ? raw.step : STEP_KEYS[0]);
  return {
    status,
    step,
    startDay: Number.isFinite(raw.startDay) ? Math.floor(raw.startDay) : null,
    doneDay: Number.isFinite(raw.doneDay) ? Math.floor(raw.doneDay) : null,
    marks: normalizeMarks(raw.marks),
  };
}

/** 把教学账写回 世界.借灶.tutorial，借灶账里其他键原样保留 */
export function writeLaosunTutorial(varTree, tutorial) {
  const [worldKey, borrowKey] = BORROW_PATH;
  const base = varTree && typeof varTree === "object" ? varTree : {};
  const world = obj(base[worldKey]);
  const borrow = obj(world[borrowKey]);
  return { ...base, [worldKey]: { ...world, [borrowKey]: { ...borrow, tutorial } } };
}

function almanacSignature(varTree) {
  const pages = readAlmanac(varTree).pages;
  const last = pages[pages.length - 1];
  if (!last) return "";
  const dishes = Array.isArray(last.dishes) ? last.dishes.length : 0;
  return `${intOr(last.day, 0)}|${intOr(last.served, 0)}|${intOr(last.revenue, 0)}|${dishes}`;
}

/** 此刻与教学线有关的事实（只读） */
export function laosunTutorialFacts(state) {
  const stove = readStove(state?.varTree);
  const district = state?.room?.name || null;
  const inner = state?.innerRoomName || null;
  const inYuding = district === LAOSUN.district;
  const inFront = inYuding && inner === LAOSUN.front;
  const inStoveRoom = inYuding && inner === LAOSUN.stoveRoom;
  const npcs = state?.room?.npcs;
  const laosunAround = inYuding && (!Array.isArray(npcs) || npcs.some((n) => n?.name === LAOSUN.npc));
  const atLaosunStove = stove.atStove && (inStoveRoom || (inFront && stove.venueId === LAOSUN.kitchenId));
  return {
    inYuding,
    inFront,
    inStoveRoom,
    inPlace: inFront || inStoveRoom,
    laosunAround,
    atStove: stove.atStove,
    atLaosunStove,
    dishSeq: intOr(cookLedgerOf(state).dishSeq, 0),
    roundLog: stove.roundLog.length,
    portions: Object.fromEntries(stove.dishStore.map((d) => [String(d.seq), d.portions])),
    almanac: almanacSignature(state?.varTree),
  };
}

export const marksOfFacts = (facts) => normalizeMarks({
  dishSeq: facts.dishSeq, roundLog: facts.roundLog, portions: facts.portions, almanac: facts.almanac,
});

const sameMarks = (a, b) => JSON.stringify(normalizeMarks(a)) === JSON.stringify(normalizeMarks(b));

/** 能不能在此刻跟老孙学灶（或接着学）：只在鱼定村老孙饭馆前屋或后厨、老孙还在村里时开口 */
export function probeLaosunTutorialOffer(state) {
  const t = readLaosunTutorial(state?.varTree);
  if (t.status === TUTORIAL_STATUS.ACTIVE) return { ok: false, reason: "正跟着老孙学灶" };
  if (t.status === TUTORIAL_STATUS.DONE) return { ok: false, reason: "已在老孙灶上出了师" };
  const facts = laosunTutorialFacts(state);
  if (!facts.inPlace) return { ok: false, reason: "得到鱼定村老孙饭馆去找老孙" };
  if (!facts.laosunAround) return { ok: false, reason: "老孙眼下不在饭馆里" };
  return { ok: true, resume: t.status === TUTORIAL_STATUS.SKIPPED, step: t.step };
}

const writeFn = (fn) => (prev) => fn(prev && typeof prev === "object" ? prev : {});

/** 拜灶学艺或接着学：从原步续上、重记基线；老孙这口灶顺带借下，往后借灶门槛也卡不住学灶 */
export function acceptLaosunTutorial(state) {
  const probe = probeLaosunTutorialOffer(state);
  if (!probe.ok) return { ok: false, reason: probe.reason };
  const t = readLaosunTutorial(state?.varTree);
  const day = dayOfTime(state?.time);
  const facts = laosunTutorialFacts(state);
  const tutorial = {
    status: TUTORIAL_STATUS.ACTIVE,
    step: probe.resume ? t.step : STEP_KEYS[0],
    startDay: t.startDay ?? day,
    marks: marksOfFacts(facts),
  };
  const alreadyBorrowed = Boolean(readBorrow(state?.varTree).borrowed[LAOSUN.kitchenId]);
  return {
    ok: true,
    resumed: probe.resume,
    step: tutorial.step,
    lent: !alreadyBorrowed,
    tutorial,
    write: writeFn((prev) => {
      const lent = readBorrow(prev).borrowed[LAOSUN.kitchenId]
        ? prev
        : grantBorrow(prev, LAOSUN.kitchenId, { day, via: TUTORIAL_BORROW_VIA });
      return writeLaosunTutorial(lent, tutorial);
    }),
  };
}

/** 暂且搁下：保留走到的那一步，回头再来从原处接上 */
export function skipLaosunTutorial(state) {
  const t = readLaosunTutorial(state?.varTree);
  if (t.status !== TUTORIAL_STATUS.ACTIVE) return { ok: false, reason: "眼下没在跟老孙学灶" };
  const raw = obj(state?.varTree?.世界?.借灶?.tutorial);
  const tutorial = { ...raw, status: TUTORIAL_STATUS.SKIPPED, step: t.step };
  return { ok: true, step: t.step, tutorial, write: writeFn((prev) => writeLaosunTutorial(prev, tutorial)) };
}

const clampFavor = (n) => Math.max(-100, Math.min(100, n));
const withLaosunFavor = (vt, delta) => {
  const base = Number(vt?.角色?.[LAOSUN.npc]?.好感度);
  const cur = Number.isFinite(base) ? base : 0;
  return {
    ...vt,
    角色: { ...obj(vt?.角色), [LAOSUN.npc]: { ...obj(vt?.角色?.[LAOSUN.npc]), 好感度: clampFavor(cur + delta) } },
  };
};

function stepDone(step, facts, marks) {
  if (step === "stove") return facts.atLaosunStove;
  if (step === "cook") return facts.atLaosunStove && facts.dishSeq > marks.dishSeq;
  if (step === "serve") {
    if (!facts.atLaosunStove) return false;
    if (facts.roundLog > marks.roundLog) return true;
    return Object.entries(marks.portions).some(([seq, n]) => (facts.portions[seq] ?? 0) < n);
  }
  if (step === "close") return !facts.atStove || (facts.almanac !== "" && facts.almanac !== marks.almanac);
  return false;
}

/**
 * 推进教学线：按事实把当前步（可连走几步）勾掉，必要时只挪基线。没有可写的就返回 null（幂等）。
 * 返回 { reached: [步键], graduated, tutorial, write(prevVarTree) }。
 */
export function advanceLaosunTutorial(state) {
  const t = readLaosunTutorial(state?.varTree);
  if (t.status !== TUTORIAL_STATUS.ACTIVE) return null;
  const facts = laosunTutorialFacts(state);
  let step = t.step;
  let marks = t.marks;
  const reached = [];
  for (let guard = 0; guard < STEP_KEYS.length; guard += 1) {
    if (stepDone(step, facts, marks)) {
      reached.push(step);
      const next = STEP_KEYS[STEP_KEYS.indexOf(step) + 1];
      marks = marksOfFacts(facts);
      if (!next) { step = TUTORIAL_DONE_STEP; break; }
      step = next;
      continue;
    }
    // 人不在老孙灶前：做菜、上菜两步的基线跟着事实挪，别处的动作不算数
    if ((step === "cook" || step === "serve") && !facts.atLaosunStove) marks = marksOfFacts(facts);
    break;
  }
  if (!reached.length && sameMarks(marks, t.marks)) return null;
  const graduated = step === TUTORIAL_DONE_STEP;
  const raw = obj(state?.varTree?.世界?.借灶?.tutorial);
  const tutorial = graduated
    ? { ...raw, status: TUTORIAL_STATUS.DONE, step: TUTORIAL_DONE_STEP, doneDay: dayOfTime(state?.time), marks }
    : { ...raw, status: TUTORIAL_STATUS.ACTIVE, step, marks };
  return {
    reached,
    graduated,
    tutorial,
    write: writeFn((prev) => {
      const written = writeLaosunTutorial(prev, tutorial);
      return graduated ? withLaosunFavor(written, GRADUATE_FAVOR) : written;
    }),
  };
}
