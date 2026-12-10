// 起灶统一 · 线 5（W2-3 · QZ-5.1 + QZ-5.2）副厨小吃下拉面板：
//   - 登记到 stoveRegistry 的 "snack" 面板位；
//   - 右栏菜单项固定使用 key: "snack"、label: "副厨"、order: 30、hotkey: "K"、panel: "snack"；
//   - 读 suTangView.js 门面与 suTangRules.js 纯规则，展示小吃库 snackStore（单样上限 12 份）、
//     1d4 掷骰定数备小吃、分发食客与消耗，并内嵌苏唐全包独立组件 SuTangFullServiceSlot。
// 零内联样式、零 emoji。
import React, { useMemo, useState } from "react";
import { registerStoveMenuItem, registerStovePanel } from "./stoveRegistry.js";
import { useKitchenState } from "./useKitchenMode.js";
import { suTangLedgerView } from "../../../store/kitchen/suTangView.js";
import {
  SNACK_DICE_MAX,
  SNACK_DICE_MIN,
  SNACK_STORE_ITEM_CAP,
  snackStoreTotal,
} from "../../../domain/rules/kitchen/suTangRules.js";
import { SU_TANG_SNACKS } from "../../../domain/rules/companion/suTangKitchen.js";
import { SuTangFullServiceSlot } from "./SuTangFullServiceSlot.jsx";
import "./snackPanel.css";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

export const SNACK_MENU_ITEM = Object.freeze({
  key: "snack",
  label: "副厨",
  order: 30,
  hotkey: "K",
  panel: "snack",
  enabledOf: (ctx) => (ctx?.view?.suTang?.present ? true : "苏唐眼下不在灶边"),
});

function SnackPanel({ ctx, onDone }) {
  const state = useKitchenState();
  const ledger = useMemo(() => suTangLedgerView(state), [state]);
  const guests = ctx?.view?.guests || [];
  const [guestName, setGuestName] = useState("");
  const [feedback, setFeedback] = useState(null);

  const selectedGuest = guestName && guests.some((g) => g.name === guestName)
    ? guestName
    : (guests[0]?.name || "");
  const totalCount = snackStoreTotal(ledger.snacks);
  const allFull = SU_TANG_SNACKS.every((s) => (ledger.snacks[s.name] || 0) >= SNACK_STORE_ITEM_CAP);

  const onPrepare = (snackName) => {
    const res = ctx?.handlers?.handleSnackPrepare?.(snackName ? { snackName } : {});
    if (!res) return;
    if (res.ok) {
      setFeedback({
        tone: "info",
        text: `1d4 掷出 ${res.rolled} 点，苏唐备好「${res.snack.name}」×${res.added} 入库（现存 ${res.total} / ${SNACK_STORE_ITEM_CAP} 份）。`,
      });
    } else {
      const text = res.reason === "snack_store_full"
        ? `「${res.snack?.name || snackName || "该小吃"}」已达上限 ${SNACK_STORE_ITEM_CAP} 份。`
        : "苏唐眼下不在灶边，没法备小吃。";
      setFeedback({ tone: "warn", text });
    }
  };

  const onDistribute = (snackName) => {
    const res = ctx?.handlers?.handleSnackDistribute?.({ snackName, count: 1, guestName: selectedGuest || undefined });
    if (!res) return;
    if (res.ok) {
      const target = selectedGuest ? `给${selectedGuest}` : "给在座食客";
      setFeedback({ tone: "info", text: `已分发「${snackName}」×${res.taken} ${target}（余 ${res.remaining} 份）。` });
    } else {
      setFeedback({ tone: "warn", text: `「${snackName}」库存不足，没法分发。` });
    }
  };

  const onConsume = (snackName) => {
    const res = ctx?.handlers?.handleSnackConsume?.({ snackName, count: 1 });
    if (!res) return;
    if (res.ok) {
      setFeedback({ tone: "info", text: `已消耗「${snackName}」×${res.taken}（余 ${res.remaining} 份）。` });
    } else {
      setFeedback({ tone: "warn", text: `「${snackName}」库存不足，没法消耗。` });
    }
  };

  return (
    <div className="snack-panel" aria-label="副厨小吃面板">
      <section className="km-sec" aria-label="小吃库">
        <h3 className="km-sec-label">
          副厨小吃库
          <span className="km-sec-sub">共 {totalCount} 份 · 单样上限 {SNACK_STORE_ITEM_CAP} 份</span>
        </h3>
        <div className="snack-toolbar">
          <span className="km-sub">
            {ledger.present
              ? `苏唐在副灶候命，每次备小吃掷 1d4（${SNACK_DICE_MIN}–${SNACK_DICE_MAX} 份）入库。`
              : "苏唐眼下不在灶边，暂不能新备小吃，已有库存仍可分发或消耗。"}
          </span>
          <button
            type="button"
            className="km-btn"
            data-action="prepare-random"
            disabled={!ledger.present || allFull}
            onClick={() => onPrepare(null)}
          >
            苏唐顺手备一款（1d4）
          </button>
        </div>

        {guests.length > 0 && (
          <label className="km-field">
            分发对象
            <select
              className="km-select"
              aria-label="小吃分发对象"
              value={selectedGuest}
              onChange={(e) => setGuestName(e.target.value)}
            >
              {guests.map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
            </select>
          </label>
        )}

        <div className="snack-list">
          {SU_TANG_SNACKS.map((s) => {
            const count = ledger.snacks[s.name] || 0;
            const full = count >= SNACK_STORE_ITEM_CAP;
            return (
              <div key={s.name} className="snack-card" data-snack={s.name} data-full={full}>
                <div className="snack-card-head">
                  <div className="snack-tags">
                    <span className="km-name">{s.name}</span>
                    <span className="km-chip">{tierNameOf("ingredient", tierOfQuality(s.quality))}</span>
                    {s.pairsRiceWine && <span className="km-chip" data-tone="info">配米酒甜</span>}
                  </div>
                  <span className={full ? "km-good" : count > 0 ? "km-gold" : "km-dim"}>
                    {count} / {SNACK_STORE_ITEM_CAP} 份{full ? "（已满）" : ""}
                  </span>
                </div>
                <p className="km-sub">{s.desc}</p>
                <div className="snack-actions">
                  <button
                    type="button"
                    className="km-btn"
                    data-action="prepare"
                    disabled={!ledger.present || full}
                    onClick={() => onPrepare(s.name)}
                  >
                    掷 1d4 备「{s.name}」
                  </button>
                  <button
                    type="button"
                    className="km-btn"
                    data-action="distribute"
                    disabled={count <= 0}
                    onClick={() => onDistribute(s.name)}
                  >
                    {selectedGuest ? `分发给${selectedGuest}` : "分发食客"}
                  </button>
                  <button
                    type="button"
                    className="km-btn"
                    data-action="consume"
                    disabled={count <= 0}
                    onClick={() => onConsume(s.name)}
                  >
                    消耗一份
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {feedback && (
          <p className="snack-feedback" data-tone={feedback.tone} role="status">{feedback.text}</p>
        )}
      </section>

      <SuTangFullServiceSlot ctx={ctx} onDone={onDone} />
    </div>
  );
}

export function registerSnackStoveEntry() {
  registerStovePanel("snack", SnackPanel);
  registerStoveMenuItem(SNACK_MENU_ITEM);
}

export { SnackPanel };
