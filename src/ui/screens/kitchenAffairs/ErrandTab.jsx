// COOK-7/8 灶事簿 · 请厨差事与围炉夜话（纯展示，喂 errandView 一帧即可渲染、可单测）。
// 接单 → 筹备（在发布处亲手做满三道）→ 交付（自己上席或苏唐全包代劳）→ 复命，四步都走 handleFoodNetwork
// （叙事先行、后端重裁）；灶王称号与苏唐全包只作提示与判门，不在界面里改账。
import React from "react";
import { ERRAND_DISHES, ZAOWANG_REP_MULT } from "../../../store/kitchenAffairsView.js";

function Act({ label, block, onClick, primary = false }) {
  return (
    <span className="ka-act">
      <button type="button" className="ka-btn" data-variant={primary ? "primary" : undefined} disabled={Boolean(block)} onClick={onClick}>{label}</button>
      {block && <small className="ka-dim">{block}</small>}
    </span>
  );
}

const STEPS = [["take", "接单"], ["prepare", "筹备三道"], ["deliver", "上席交付"], ["report", "复命领赏"]];
// 步骤态：接单一律已过；当前步之前已过，当前步高亮，其后未到。
const phaseOf = (key, at) => {
  const i = STEPS.findIndex((s) => s[0] === key);
  return key === "take" || i < at ? "done" : i === at ? "current" : "upcoming";
};
const placeOf = (c) => `${c.district}${c.inner ? `·${c.inner}` : ""}`;

function CurrentErrand({ c, suTangProxy, onFood }) {
  const at = STEPS.findIndex(([k]) => k === c.step);
  return (
    <section className="ka-sec" aria-label="手上的差事">
      <h3 className="ka-sec-label">手上的差事 · {c.kind}<span>{c.npcName}{c.strict ? " · 全席忌荤酒" : ""}</span></h3>
      <div className="ka-steps">{STEPS.map(step => <span key={step[0]} className="ka-step" data-phase={phaseOf(step[0], at)}>{step[1]}</span>)}</div>
      <div className="ka-sub">在{placeOf(c)}亲手做的菜：{c.made.length} / {c.need}{c.made.length ? `（${c.made.map((d) => `${d.name} ${d.score}`).join("、")}）` : ""}</div>
      {c.step === "prepare" && <p className="ka-note">到{placeOf(c)}的灶上亲手做满 {ERRAND_DISHES} 道菜，三菜之外{c.strict ? "不上酒" : "还要一壶酒"}。</p>}
      {c.step !== "report" && (
        <div className="ka-line">
          <Act label="自己上席" block={c.deliverSelf} onClick={() => onFood?.("errandDeliver", { delegate: false })} primary />
          <Act label="苏唐全包代劳" block={suTangProxy ? c.deliverSuTang : "苏唐全包未解锁或不在灶边"} onClick={() => onFood?.("errandDeliver", { delegate: true })} />
        </div>
      )}
      {c.delivered && <div className="ka-sub">已上席：均分 {Math.round(c.delivered.avg)}{c.delivered.offendedNames?.length ? `，${c.delivered.offendedNames.join("、")}犯了忌口` : ""}</div>}
      {c.step === "report" && <Act label="回去复命" block={c.report} onClick={() => onFood?.("errandReport", {})} primary />}
    </section>
  );
}

function ErrandTab({ view, onFood }) {
  return (
    <div className="ka-tab">
      {view.current
        ? <CurrentErrand c={view.current} suTangProxy={view.suTangProxy} onFood={onFood} />
        : (
          <section className="ka-sec" aria-label="请厨差事板">
            <h3 className="ka-sec-label">请厨差事板 · 每位发布者每周一单<span>{view.board.length} 单</span></h3>
            {view.board.length === 0 && <p className="ka-dim">这一周的差事都接过了。</p>}
            {view.board.map(e => (
              <div key={e.id} className="ka-errand">
                <div className="ka-row-h"><span>{e.kind} · {e.npcName}</span><span className="ka-dim">{e.pointer ? "红白喜事指引" : `酬 ${e.pay} 两`}{e.strict ? " · 全席忌荤酒" : ""}</span></div>
                <div className="ka-sub">{e.pointer ? `${e.host || "主家"}在${e.district}办盛事——去席上掌勺走宴事三巡` : `${e.district}${e.inner ? `·${e.inner}` : ""}`}</div>
                {!e.pointer && <Act label="当面接单" block={e.block} onClick={() => onFood?.("errandTake", { errandId: e.id })} />}
              </div>
            ))}
          </section>
        )}
      <section className="ka-sec" aria-label="帮手">
        <h3 className="ka-sec-label">帮手</h3>
        <div className="ka-sub">{view.zaowang ? `灶王称号在身：复命声誉 ×${ZAOWANG_REP_MULT}` : "集齐十八口锅得灶王称号，复命声誉再加两成"}</div>
        <div className="ka-sub">{view.suTangProxy ? "苏唐全包已解锁：料够时可由她代做三道上席" : "苏唐好感到 40、人在灶边，才接得了全包"}</div>
        <div className="ka-sub">点将明日 {view.draft.length} / {view.draftCap}{view.draft.length ? `：${view.draft.join("、")}` : ""}{view.kitchenActive ? "（在天地栏「食客」面点将）" : "（开灶驻灶后在天地栏「食客」面点将）"}</div>
      </section>
      <section className="ka-sec" aria-label="围炉夜话">
        <h3 className="ka-sec-label">围炉夜话 · 打烊后邀熟人<span>已听 {view.fireside.toldCount} 条</span></h3>
        <p className="ka-note">今日在此灶亲手出的菜合口味、壶里有蓝品以上的好酒，熟人话匣子才打得开：锅具下落与黑市秘货。</p>
        <Act label="围炉" block={view.fireside.block} onClick={() => onFood?.("fireside", {})} primary />
        {view.fireside.last.map(c => (
          <div key={c.id} className="ka-clue">{c.type === "锅具下落" ? `锅具「${c.name}」（${c.quality}品）：${c.place}，${c.how}` : `黑市秘货「${c.name}」：${c.place}，要价 ${c.price} 两`}</div>
        ))}
      </section>
    </div>
  );
}

export { ErrandTab };
