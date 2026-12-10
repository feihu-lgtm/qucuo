// 起灶统一 · 线 6（W3-5 · QZ-6.4）老孙饭馆教学线的灶前帖：
//   入灶前——老孙饭馆后厨的灶房面板里，摆在「开灶迎客」上头，拜灶学艺或接着学；
//   灶上——起灶外壳右栏附卡，四步帖勾到哪一步、这一步怎么做，可暂且搁下。
// 只经 store/kitchen/borrowView 门面读，写入一律走 kitchenHandlers（useLaosunTutorialLineHandlers）。
// 帖上只有指点，老孙说的话由说书人写进正文。零内联样式、零 emoji，沿用灶房既有样式类。
import React, { useMemo } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { laosunTutorialView } from "../../../store/kitchen/borrowView.js";
import { registerStoveAside } from "./stoveRegistry.js";

export const LAOSUN_KITCHEN_ID = "kitchen_laosun";
export const LAOSUN_TUTORIAL_ASIDE = Object.freeze({ key: "laosunTutorial", order: 10 });

function useLaosunTutorialView() {
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const time = useGameStore((s) => s.time);
  return useMemo(() => laosunTutorialView({ varTree, room, innerRoomName, time }), [varTree, room, innerRoomName, time]);
}

const STEP_MARK = { done: "已过", current: "眼下", todo: "" };

/** 灶前帖本体（纯展示）：view 来自 laosunTutorialView，handlers 是合并后的 kitchenHandlers */
export function LaosunTutorialCard({ view, handlers }) {
  if (!view?.show) return null;
  const accept = handlers?.handleLaosunTutorialAccept;
  const skip = handlers?.handleLaosunTutorialSkip;
  if (!view.active) {
    return (
      <section className="stove-su-card" aria-label="跟老孙学灶">
        <div className="km-row-h"><span className="km-name">跟老孙学灶</span>{view.offer?.resume && <span className="km-dim">搁在{view.steps.find((s) => s.key === view.step)?.label}</span>}</div>
        <p className="km-sub">
          {view.offer?.resume
            ? "学灶先前搁下了，走到哪一步老孙都记着，回来便从那里接上。"
            : "老孙肯把后厨这口灶借你使，从起灶带到收功，灶上的规矩手把手过一遍。"}
        </p>
        <button type="button" className="km-btn" disabled={typeof accept !== "function"} onClick={() => accept?.()}>
          {view.offer?.resume ? "接着跟老孙学" : "拜灶学艺"}
        </button>
      </section>
    );
  }
  return (
    <section className="stove-su-card" aria-label="学灶帖">
      <div className="km-row-h"><span className="km-name">学灶帖</span><span className="km-dim">老孙饭馆</span></div>
      <ol className="km-sub">
        {view.steps.map((s) => (
          <li key={s.key} data-state={s.state} className={s.state === "current" ? "km-gold" : (s.state === "done" ? "km-dim" : undefined)}>
            {s.label}{STEP_MARK[s.state] ? ` · ${STEP_MARK[s.state]}` : ""}
          </li>
        ))}
      </ol>
      {view.current && <p className="km-sub">{view.current.hint}</p>}
      <button type="button" className="km-link" disabled={typeof skip !== "function"} onClick={() => skip?.()}>暂且搁下</button>
    </section>
  );
}

/** 起灶外壳右栏附卡：人在老孙饭馆前屋或后厨才摆出来 */
export function LaosunTutorialAside({ ctx }) {
  const view = useLaosunTutorialView();
  return <LaosunTutorialCard view={view} handlers={ctx?.handlers} />;
}

/** 入灶前：老孙饭馆后厨灶房面板里的帖子；别家的灶不摆 */
export function LaosunTutorialLead({ building, handlers }) {
  const view = useLaosunTutorialView();
  if (building?.id !== LAOSUN_KITCHEN_ID) return null;
  return <LaosunTutorialCard view={view} handlers={handlers} />;
}

export function registerLaosunTutorialEntry() {
  registerStoveAside({ ...LAOSUN_TUTORIAL_ASIDE, Component: LaosunTutorialAside });
}
