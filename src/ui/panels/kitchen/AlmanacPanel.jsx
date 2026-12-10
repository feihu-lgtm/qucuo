// 黄历下拉对账与收功面板（起灶统一 W2-4 · QZ-5.3）：
//   1. 收功与 40 日总览：展示累计待客/营收/小吃消耗，支持触发当日收功落黄历页；
//   2. 黄历按日翻阅对账：按日下拉选择或前后翻页，查看营收、待客、菜品清单与苏唐总评；
//   3. 邀请闲坐与围炉夜话：挑选在场熟人邀坐围炉，展示可否开炉与已得线索；
//   4. 点将明日：调用 updateSuTangDraft 写入世界.驻灶.draft，至多点将 3 位。
// 零内联样式、零 emoji，颜色与字号全部取 tokens。
import React, { useMemo, useState } from "react";
import { ALMANAC_DAYS, ROUND_GUESTS, SERVICE } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { almanacSummary, pruneAlmanacPages } from "../../../domain/rules/kitchen/suTangRules.js";
import { firesideLedgerOf } from "../../../domain/rules/kitchen/firesideClues.js";
import { isNpcKnown } from "../../../domain/rules/npc/npcAwareness.js";
import { dailyShopDayKey } from "../../../domain/rules/npc/dailyShop.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import { suTangLedgerView } from "../../../store/kitchen/suTangView.js";
import { presentGuestsOf, probeFireside } from "../../../store/kitchenView.js";
import { useKitchenState } from "./useKitchenMode.js";
import { registerStoveMenuItem, registerStovePanel } from "./stoveRegistry.js";
import "./almanacPanel.css";

export const ALMANAC_MENU_ITEM = Object.freeze({
  key: "almanac",
  label: "黄历",
  order: 40,
  hotkey: "A",
  panel: "almanac",
});

const SERVICE_LABELS = Object.freeze({
  [SERVICE.CLOSED]: "已打烊",
  [SERVICE.OPEN]: "营业中",
  [SERVICE.CLOSING]: "收尾中",
});

const FULL_SERVICE_LABELS = Object.freeze({
  prep: "代劳备餐",
  train: "指挥练外功",
});

export function AlmanacPanel({ ctx }) {
  const state = useKitchenState();
  const session = useMemo(() => stoveSessionView(state), [state]);
  const su = useMemo(() => suTangLedgerView(state), [state]);
  const pages = useMemo(() => pruneAlmanacPages(su.almanac).slice().reverse(), [su.almanac]);
  const summary = useMemo(() => almanacSummary(su.almanac), [su.almanac]);
  const firesideLedger = useMemo(() => firesideLedgerOf(state?.varTree), [state?.varTree]);
  const firesideLast = useMemo(() => {
    const raw = state?.varTree?.世界?.围炉夜话?.last;
    return Array.isArray(raw) ? raw : [];
  }, [state?.varTree]);

  const [selectedDay, setSelectedDay] = useState(null);
  const [invitees, setInvitees] = useState([]);

  const activeIndex = useMemo(() => {
    if (!pages.length) return -1;
    if (selectedDay === null) return 0;
    const found = pages.findIndex((p) => p.day === selectedDay);
    return found >= 0 ? found : 0;
  }, [pages, selectedDay]);

  const activePage = activeIndex >= 0 ? pages[activeIndex] : null;

  const presentAcquaintances = useMemo(() => {
    const present = presentGuestsOf(state).filter(
      (n) => n?.name && n.gender !== "雄" && n.gender !== "雌" && isNpcKnown(state?.varTree || {}, n.name),
    );
    return present.map((n) => n.name);
  }, [state]);

  const draftCandidates = useMemo(() => {
    const presentNames = presentGuestsOf(state)
      .filter((n) => n?.name && n.gender !== "雄" && n.gender !== "雌")
      .map((n) => n.name);
    return [...new Set([...session.queue, ...presentNames, ...su.draft])];
  }, [state, session.queue, su.draft]);

  const validInvitees = useMemo(
    () => invitees.filter((name) => presentAcquaintances.includes(name)).slice(0, ROUND_GUESTS),
    [invitees, presentAcquaintances],
  );

  const dayKey = dailyShopDayKey();
  const firesideProbe = useMemo(
    () => probeFireside(state, { guests: validInvitees.length ? validInvitees : undefined, dayKey }),
    [state, validInvitees, dayKey],
  );

  const toggleInvitee = (name) => {
    setInvitees((prev) => {
      const cleaned = prev.filter((n) => presentAcquaintances.includes(n));
      if (cleaned.includes(name)) return cleaned.filter((n) => n !== name);
      if (cleaned.length >= ROUND_GUESTS) return cleaned;
      return [...cleaned, name];
    });
  };

  const toggleDraft = (name) => {
    const current = su.draft;
    const next = current.includes(name)
      ? current.filter((n) => n !== name)
      : [...current, name].slice(0, ROUND_GUESTS);
    ctx?.handlers?.handleAlmanacDraft?.(next);
  };

  const handleCloseToday = () => {
    ctx?.handlers?.handleAlmanacClose?.();
    setSelectedDay(null);
  };

  const handleFireside = () => {
    ctx?.handlers?.handleAlmanacFireside?.({
      guests: validInvitees.length ? validInvitees : undefined,
      dayKey,
    });
  };

  return (
    <div className="alm-root">
      <section className="km-sec" aria-label="收功与黄历总览">
        <h3 className="km-sec-label">
          收功与对账总览
          <span className="km-sec-sub">
            {SERVICE_LABELS[session.service] || "已打烊"} · 留存 {summary.days} / {ALMANAC_DAYS} 日
          </span>
        </h3>
        <div className="alm-summary">
          <div className="alm-stat">
            <span className="alm-stat-label">累计待客</span>
            <span className="alm-stat-val">{summary.totalServed} 位</span>
          </div>
          <div className="alm-stat">
            <span className="alm-stat-label">累计营收</span>
            <span className="alm-stat-val km-gold">{summary.totalRevenue} 两</span>
          </div>
          <div className="alm-stat">
            <span className="alm-stat-label">小吃消耗</span>
            <span className="alm-stat-val">{summary.totalSnacksUsed} 份</span>
          </div>
        </div>
        <div className="alm-actions">
          <button type="button" className="km-btn" data-variant="primary" onClick={handleCloseToday}>
            今日收功落页
          </button>
        </div>
      </section>

      <section className="km-sec" aria-label="黄历按日翻阅">
        <h3 className="km-sec-label">
          黄历按日对账
          <span className="km-sec-sub">{pages.length ? `共 ${pages.length} 页` : "尚无记页"}</span>
        </h3>
        {!activePage ? (
          <p className="km-empty">
            黄历尚无记页。打烊收功后，苏唐会在此记下当日营收、菜品与总评（留存最近 {ALMANAC_DAYS} 日）。
          </p>
        ) : (
          <>
            <div className="alm-pager">
              <button
                type="button"
                className="alm-pager-btn"
                disabled={activeIndex >= pages.length - 1}
                onClick={() => setSelectedDay(pages[activeIndex + 1].day)}
              >
                前一日
              </button>
              <select
                className="km-select"
                aria-label="选择黄历日期"
                value={activePage.day}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
              >
                {pages.map((p) => (
                  <option key={p.day} value={p.day}>
                    第 {p.day} 日 · 营收 {p.revenue} 两（待客 {p.served}）
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="alm-pager-btn"
                disabled={activeIndex <= 0}
                onClick={() => setSelectedDay(pages[activeIndex - 1].day)}
              >
                后一日
              </button>
            </div>
            <div className="km-row km-row-h">
              <span className="km-dim">灶口</span>
              <span>{activePage.venueId || "自设灶口"}</span>
            </div>
            <div className="km-row km-row-h">
              <span className="km-dim">当日营收</span>
              <span className="km-gold">{activePage.revenue} 两</span>
            </div>
            <div className="km-row km-row-h">
              <span className="km-dim">当日待客</span>
              <span>{activePage.served} 位 · 小吃 {activePage.snacksUsed} 份</span>
            </div>
            <div className="km-row km-row-h">
              <span className="km-dim">苏唐全包</span>
              <span>{activePage.fullService ? FULL_SERVICE_LABELS[activePage.fullService] : "无"}</span>
            </div>
            <div className="km-row">
              <div className="km-dim">当日菜品</div>
              <div className="km-sub">
                {activePage.dishes.length ? activePage.dishes.join("、") : "当日无出菜记录"}
              </div>
            </div>
            <div className="km-pi">
              <div className="km-row-h">
                <span className="km-sec-sub">苏唐总评</span>
                <span className="km-lotus">{activePage.mood}</span>
              </div>
              <p className="km-pi-text">{activePage.note || "今日收功未留评语。"}</p>
            </div>
          </>
        )}
      </section>

      <section className="km-sec" aria-label="邀请闲坐与围炉">
        <h3 className="km-sec-label">
          邀请闲坐与围炉
          <span className="km-sec-sub">已听线索 {firesideLedger.told.length} 条</span>
        </h3>
        {presentAcquaintances.length === 0 ? (
          <p className="km-empty">眼下灶房里没有在场的熟人可邀闲坐。</p>
        ) : (
          <>
            <div className="km-sub">点选要邀来围炉闲坐的熟人（至多 {ROUND_GUESTS} 位；不选则邀全部在场熟人）：</div>
            <div className="alm-tags">
              {presentAcquaintances.map((name) => {
                const picked = validInvitees.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    className="alm-tag"
                    aria-pressed={picked}
                    disabled={!picked && validInvitees.length >= ROUND_GUESTS}
                    onClick={() => toggleInvitee(name)}
                  >
                    {name}{picked ? " · 已邀" : ""}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="alm-actions">
          <button
            type="button"
            className="km-btn"
            disabled={!firesideProbe.pass}
            onClick={handleFireside}
          >
            邀人围炉闲坐
          </button>
          {!firesideProbe.pass && <span className="km-note">{firesideProbe.refuse}</span>}
        </div>
        {firesideLast.map((c) => (
          <div key={c.id} className="alm-clue">
            {c.type === "锅具下落"
              ? `锅具「${c.name}」（${c.quality}品）：${c.place}，${c.how}`
              : `黑市秘货「${c.name}」：${c.place}，要价 ${c.price} 两`}
          </div>
        ))}
      </section>

      <section className="km-sec" aria-label="点将明日">
        <h3 className="km-sec-label">
          点将明日
          <span className="km-sec-sub">{su.draft.length} / {ROUND_GUESTS} 位</span>
        </h3>
        {draftCandidates.length === 0 ? (
          <p className="km-empty">暂无可点将的食客。迎客或有熟人在场时可在此点将明日优先入座。</p>
        ) : (
          <div className="alm-tags">
            {draftCandidates.map((name) => {
              const drafted = su.draft.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  className="alm-tag"
                  aria-pressed={drafted}
                  disabled={!drafted && su.draft.length >= ROUND_GUESTS}
                  onClick={() => toggleDraft(name)}
                >
                  {name}{drafted ? " · 已点将" : ""}
                </button>
              );
            })}
          </div>
        )}
        <div className="alm-actions">
          <span className="km-note">
            明日名单：{su.draft.length ? su.draft.join("、") : "未点将"}
          </span>
          {su.draft.length > 0 && (
            <button
              type="button"
              className="km-link"
              onClick={() => ctx?.handlers?.handleAlmanacDraft?.([])}
            >
              清空点将
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export function registerAlmanacEntry() {
  registerStovePanel("almanac", AlmanacPanel);
  registerStoveMenuItem(ALMANAC_MENU_ITEM);
}
