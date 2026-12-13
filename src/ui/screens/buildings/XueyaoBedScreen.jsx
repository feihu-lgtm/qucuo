import { potWord } from "../../../store/martialView.js";
import React from "react";
import { Overlay, Header } from "./common.jsx";
import { useSessionUi } from "../../../store/sessionUiStore.js";

// WO-27C 雪瑶寒榻面板：三卡纯展示——视图模型由 features buildXueyaoView 算好传入。
// 两态芯片皆可点：未过线走正坐护法（pot+20/好感+3/双方回满/无同契 buff），
// 已过线走寒榻同契（pot+45/瑶台同契）；forbidden 已在view层剔除绝不上屏。
export default function XueyaoBedScreen({ building, char, onClose, inline, xueyaoView, onXueyaoService }) {
  const nsfwOn = useSessionUi((s) => s.nsfwOn);
  const view = xueyaoView || { solo: {}, dual: { chips: [] }, refine: { items: [] } };
  const { solo, dual, refine } = view;
  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building.name} onClose={onClose} />
      <div className="xueyao-wrap">
        <div className="xueyao-desc">
          {building.desc}
        </div>

        <div className="xueyao-card">
          <div className="xueyao-card-head">
            <span className="xueyao-card-name">独卧寒玉·凝神伐髓</span>
            <span className="xueyao-card-side">今日可用 {solo.done ? "0/1" : "1/1"}</span>
          </div>
          <div className="xueyao-card-desc">
            {solo.weak
              ? `当前内功 ${solo.neigong} 级 · 体魄 ${solo.tibu}——强卧恐受寒毒反噬`
              : "真气充沛 · 可安然运功"}
            （耗 4 时辰，{potWord()}+25，雪山派弟子+35）
          </div>
          <button type="button" className="xueyao-btn" disabled={solo.done} onClick={() => onXueyaoService?.("solo")}>
            {solo.done ? "今日已修过" : "登榻运功"}
          </button>
        </div>

        <div className="xueyao-card">
          <div className="xueyao-card-head">
            <span className="xueyao-card-name">{nsfwOn ? "雪瑶交颈双修" : "抵掌周天合气"}</span>
            <span className="xueyao-card-side">今日可用 {dual.done ? "0/1" : "1/1"}</span>
          </div>
          <div className="xueyao-card-desc">邀一名同榻可亲密的同伴（耗 6 时辰，每日一回）；未过线正坐护法，已过线寒榻同契。</div>
          <div className="venue-dual-chips">
            {(dual.chips || []).length === 0 && <span className="xueyao-card-desc">同屋暂无可邀之人。</span>}
            {(dual.chips || []).map((c) => (
              <button
                key={c.name}
                type="button"
                className={`venue-dual-chip${c.unlocked ? "" : " venue-dual-chip-locked"}`}
                disabled={dual.done}
                onClick={() => onXueyaoService?.("dual", c)}
              >
                {c.name} · 好感 {c.favor}/{c.threshold}{c.unlocked ? "〔寒榻同契〕" : "〔正坐护法〕"}
              </button>
            ))}
          </div>
        </div>

        {(refine.items || []).length > 0 && (
          <div className="xueyao-card">
            <div className="xueyao-card-head">
              <span className="xueyao-card-name">温髓炼药·奇物锻脉</span>
              <span className="xueyao-card-side">耗 2 时辰</span>
            </div>
            <div className="xueyao-card-desc">寒玉逼压药力入骨髓——每味奇物终生限炼一回，气血上限永久 +5。</div>
            <div className="venue-dual-chips">
              {refine.items.map((it) => (
                <button
                  key={it.name}
                  type="button"
                  className="venue-dual-chip"
                  disabled={it.used}
                  onClick={() => onXueyaoService?.("refine", it)}
                >
                  {it.name}{it.used ? "〔已炼过〕" : ""}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Overlay>
  );
}
