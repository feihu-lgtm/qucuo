// 起灶统一 W2-5（QZ-8.5）：小屋五坊（酒窖/菜畦/檐下晾腊/灶角老卤/冷窖乳酪甜品）× 50 工艺大类自由下料面板。
// 登记到 stoveRegistry 的 "workshop" 面板位；右栏菜单固定 key:"workshop"、label:"工坊"、order:50、hotkey:"W"、panel:"workshop"。
// 营业禁下料闸只经 stoveSessionView 读营业态（service === "open" 时禁用下料并明示）；零内联样式、零 emoji、不直引 domain/rules。
import React, { useMemo, useState } from "react";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import {
  workshopCatalogView,
  workshopInventoryView,
  workshopPreviewView,
  workshopSummaryView,
} from "../../../store/kitchen/workshopView.js";
import { registerStoveMenuItem, registerStovePanel } from "./stoveRegistry.js";
import { useKitchenState } from "./useKitchenMode.js";
import "./workshopPanel.css";

const SERVICE_OPEN_HINT = "当前正在营业，工坊暂禁开槽下料（可照料、运功、起名与收取成品；打烊后可继续下料）。";

export const WORKSHOP_MENU_ITEM = Object.freeze({
  key: "workshop",
  label: "工坊",
  order: 50,
  hotkey: "W",
  panel: "workshop",
});

function countSelected(selected) {
  const counts = new Map();
  for (const name of selected) counts.set(name, (counts.get(name) || 0) + 1);
  return counts;
}

function SlotCard({ slot, workshop, handlers, busySlotId, onRunAsync }) {
  const { beatStatus, sweetSpot, canTend, canChannel, canHarvest, fallbackName, scoreCard } = slot;
  const isBusy = busySlotId === slot.id;
  const displayName = slot.aiNaming?.name || fallbackName;
  const displayStars = slot.aiNaming?.stars || scoreCard?.baseStars || 1;
  const displayQuality = slot.aiNaming?.quality || scoreCard?.quality || "白";
  const materialText = (slot.materials || []).map((m) => (typeof m === "object" ? m.name : m)).join("、");

  return (
    <div
      className="ws-slot"
      data-slot-id={slot.id}
      data-ready={beatStatus.ready ? "true" : "false"}
      data-sweet={sweetSpot ? "true" : "false"}
    >
      <div className="ws-slot-top">
        <span className="ws-slot-name">{slot.craftName}</span>
        <span className="ws-slot-phase" data-ready={beatStatus.ready ? "true" : "false"}>
          {beatStatus.ready
            ? (beatStatus.extraBeats > 0 ? `${beatStatus.phase} · 陈化 +${beatStatus.agingBonus}` : `${beatStatus.phase} · 可起收`)
            : `${beatStatus.phase} · ${beatStatus.beatsDone}/${beatStatus.targetBeats} ${workshop.beatUnit}`}
        </span>
      </div>

      <progress
        className="ws-progress"
        data-ready={beatStatus.ready ? "true" : "false"}
        value={Math.min(beatStatus.beatsDone, Math.max(1, beatStatus.targetBeats))}
        max={Math.max(1, beatStatus.targetBeats)}
      />

      <div className="ws-slot-meta">
        投料：{materialText || "无"} · 契合 {slot.fitScore ?? 0} · 照料 {slot.rhythmHits || 0} 次
        {slot.cellarMatch ? ` · 命中古方「${slot.cellarMatch.canonicalResult}」` : ""}
      </div>

      <div className="ws-slot-naming">
        <div>
          成货名号：<strong>{displayName}</strong>（{displayStars} 星 · {displayQuality}品
          {slot.aiNaming?.source === "ai" ? " · 说书人赐名" : " · 规则定名"}）
        </div>
        {slot.aiNaming?.tastingNote && <p className="ws-slot-note">{slot.aiNaming.tastingNote}</p>}
        {slot.aiNaming?.flavorTags?.length > 0 && (
          <div className="ws-badges">
            {slot.aiNaming.flavorTags.map((flavor, idx) => (
              <span key={`${flavor}-${idx}`} className="ws-badge">{flavor}</span>
            ))}
          </div>
        )}
      </div>

      <div className="ws-slot-actions">
        {!beatStatus.ready && (
          <>
            <button
              type="button"
              className="km-btn"
              disabled={!canTend.pass || isBusy}
              title={canTend.pass ? (sweetSpot ? "正中节拍窗，推进 1 拍" : workshop.tendVerb) : canTend.refuse}
              onClick={() => handlers?.handleWorkshopTend?.({ slotId: slot.id })}
            >
              {sweetSpot ? `节拍${workshop.tendVerb}` : workshop.tendVerb}
            </button>
            <button
              type="button"
              className="km-btn"
              disabled={!canChannel.pass || isBusy}
              title={canChannel.pass ? "以内功催熟此槽" : canChannel.refuse}
              onClick={() => handlers?.handleWorkshopChannel?.({ slotId: slot.id })}
            >
              运功催熟
            </button>
          </>
        )}
        {beatStatus.ready && (
          <>
            <button
              type="button"
              className="km-btn"
              disabled={isBusy}
              onClick={() => onRunAsync(slot.id, () => handlers?.handleWorkshopName?.({ slotId: slot.id }))}
            >
              {isBusy ? "起名中…" : (slot.aiNaming ? "说书人重拟名号" : "说书人起名")}
            </button>
            <button
              type="button"
              className="km-btn"
              data-variant="primary"
              disabled={!canHarvest.pass || isBusy}
              title={canHarvest.pass ? "起收成货入背包" : canHarvest.refuse}
              onClick={() => onRunAsync(slot.id, () => handlers?.handleWorkshopHarvest?.({ slotId: slot.id }))}
            >
              {isBusy ? "起收中…" : "起收成货"}
            </button>
          </>
        )}
        <button
          type="button"
          className="km-btn"
          disabled={isBusy}
          onClick={() => handlers?.handleWorkshopCancel?.({ slotId: slot.id })}
        >
          清槽
        </button>
      </div>
    </div>
  );
}

export function WorkshopPanel({ ctx }) {
  const state = useKitchenState();
  const catalog = useMemo(() => workshopCatalogView(), []);
  const session = useMemo(() => stoveSessionView(state), [state]);
  const summary = useMemo(() => workshopSummaryView(state), [state]);
  const inventory = useMemo(() => workshopInventoryView(state), [state]);

  const serviceOpen = session.service === "open";
  const handlers = ctx?.handlers || {};

  const [activeWorkshopId, setActiveWorkshopId] = useState(catalog.workshops[0].id);
  const activeWorkshop = catalog.workshopOf(activeWorkshopId) || catalog.workshops[0];
  const crafts = catalog.craftsOfWorkshop(activeWorkshop.id);

  const [selectedCraftId, setSelectedCraftId] = useState(crafts[0]?.id || "");
  const [craftQuery, setCraftQuery] = useState("");
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [busySlotId, setBusySlotId] = useState(null);

  const activeCraft = useMemo(() => {
    const found = crafts.find((c) => c.id === selectedCraftId);
    return found || crafts[0] || null;
  }, [crafts, selectedCraftId]);

  const filteredCrafts = useMemo(() => {
    const q = craftQuery.trim();
    if (!q) return crafts;
    return crafts.filter((c) => (
      c.name.includes(q)
      || c.keywords.some((k) => k.includes(q))
      || c.preferredZones.some((z) => z.includes(q))
    ));
  }, [crafts, craftQuery]);

  const preview = useMemo(
    () => workshopPreviewView(state, {
      workshopId: activeWorkshop.id,
      craftId: activeCraft?.id,
      materials: selectedMaterials,
    }),
    [state, activeWorkshop.id, activeCraft?.id, selectedMaterials],
  );

  const wsSummary = summary.byWorkshop[activeWorkshop.id];
  const selectedCounts = useMemo(() => countSelected(selectedMaterials), [selectedMaterials]);
  const maxMaterials = activeCraft?.maxMaterials ?? 4;

  const switchWorkshop = (wsId) => {
    setActiveWorkshopId(wsId);
    const nextCrafts = catalog.craftsOfWorkshop(wsId);
    setSelectedCraftId(nextCrafts[0]?.id || "");
    setSelectedMaterials([]);
    setCraftQuery("");
  };

  const selectCraft = (craftId) => {
    setSelectedCraftId(craftId);
    setSelectedMaterials([]);
  };

  const addMaterial = (name) => {
    if (selectedMaterials.length >= maxMaterials) return;
    setSelectedMaterials((prev) => [...prev, name]);
  };

  const removeMaterialAt = (index) => {
    setSelectedMaterials((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStart = () => {
    if (serviceOpen || !activeCraft || !preview.probe.pass) return;
    const res = handlers.handleWorkshopStart?.({
      workshopId: activeWorkshop.id,
      craftId: activeCraft.id,
      materials: selectedMaterials,
    });
    if (res?.slot) setSelectedMaterials([]);
  };

  const runAsync = async (slotId, task) => {
    setBusySlotId(slotId);
    try {
      await task();
    } finally {
      setBusySlotId((cur) => (cur === slotId ? null : cur));
    }
  };

  const startDisabled = serviceOpen || !preview.probe.pass;
  const startRefuseText = serviceOpen
    ? "营业中禁下料，打烊后开放开槽"
    : (!preview.probe.pass ? preview.probe.refuse : null);

  return (
    <div className="ws-panel" aria-label="五坊工坊">
      {serviceOpen && (
        <div className="ws-gate-banner" role="status" data-service-gate="open">
          {SERVICE_OPEN_HINT}
        </div>
      )}

      <div className="ws-tabs" role="tablist" aria-label="五坊切换">
        {catalog.workshops.map((ws) => {
          const info = summary.byWorkshop[ws.id];
          const selected = ws.id === activeWorkshop.id;
          return (
            <button
              key={ws.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className="ws-tab"
              onClick={() => switchWorkshop(ws.id)}
            >
              <span>{ws.name}</span>
              <span className="ws-tab-count">{info.count}/{info.cap}</span>
              {info.readyCount > 0 && <span className="ws-tab-ready">可收 {info.readyCount}</span>}
            </button>
          );
        })}
      </div>

      <div className="ws-head">
        <div className="ws-head-row">
          <h3 className="ws-title">{activeWorkshop.name}</h3>
          <span className="ws-sec-meta">
            槽位 {wsSummary.count}/{wsSummary.cap} · 总熟槽 {summary.readyTotal}
          </span>
        </div>
        <p className="ws-desc">{activeWorkshop.desc}</p>
        {!wsSummary.atHere && (
          <div className="ws-location-note">
            当前不在溪边小屋{activeWorkshop.name}旁，仅可浏览工艺与进度，开槽/照料/起收需回对应工坊。
          </div>
        )}
      </div>

      <section className="ws-sec" aria-label="工坊槽位进度">
        <h4 className="ws-sec-head">
          <span>在槽与待收</span>
          <span className="ws-sec-meta">{wsSummary.count} / {wsSummary.cap}</span>
        </h4>
        {wsSummary.slots.length === 0 ? (
          <p className="km-empty">{activeWorkshop.name}槽位空着。从下方选一门工艺自由下料开槽。</p>
        ) : (
          <div className="ws-slot-list">
            {wsSummary.slots.map((slot) => (
              <SlotCard
                key={slot.id}
                slot={slot}
                workshop={activeWorkshop}
                handlers={handlers}
                busySlotId={busySlotId}
                onRunAsync={runAsync}
              />
            ))}
          </div>
        )}
      </section>

      <section className="ws-sec" aria-label="工艺大类浏览">
        <h4 className="ws-sec-head">
          <span>{activeWorkshop.shortName}工艺大类</span>
          <span className="ws-sec-meta">本坊 {crafts.length} 门 · 五坊共 50 门</span>
        </h4>
        <div className="ws-craft-toolbar">
          <input
            type="text"
            className="ws-search"
            value={craftQuery}
            onChange={(e) => setCraftQuery(e.target.value)}
            placeholder="按工艺名、料类或关键词筛选…"
            aria-label="筛选工艺大类"
          />
        </div>
        <div className="ws-craft-grid" role="listbox" aria-label="工艺大类列表">
          {filteredCrafts.map((c) => {
            const isSelected = activeCraft?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected ? "true" : "false"}
                className="ws-craft-card"
                onClick={() => selectCraft(c.id)}
              >
                <div className="ws-craft-top">
                  <span>{c.name}</span>
                  <span className="ws-craft-sub">{c.baseBeats} {activeWorkshop.beatUnit}</span>
                </div>
                <div className="ws-craft-sub">
                  投料 {c.minMaterials}~{c.maxMaterials} 份 · 偏好 {c.preferredZones.join("/")}
                </div>
                <div className="ws-badges">
                  <span className="ws-badge">难 {c.difficulty}</span>
                  {c.instantNeigong && <span className="ws-badge" data-tone="good">内功立成</span>}
                  {c.requiresDistiller && <span className="ws-badge" data-tone="warn">需蒸馏器</span>}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {activeCraft && (
        <section className="ws-sec" aria-label="自由下料表单">
          <h4 className="ws-sec-head">
            <span>自由下料 · {activeCraft.name}</span>
            <span className="ws-sec-meta">
              已选 {selectedMaterials.length} / {activeCraft.maxMaterials}（至少 {activeCraft.minMaterials} 份）
            </span>
          </h4>
          <div className="ws-form">
            <div className="ws-craft-sub">
              参考关键词：{activeCraft.keywords.join("、") || "自由搭配"}
            </div>

            <div className="ws-picked-list" aria-label="已选投料">
              {selectedMaterials.length === 0 ? (
                <span className="km-dim">从下方背包点选原料投入料槽</span>
              ) : (
                <>
                  {selectedMaterials.map((name, idx) => (
                    <button
                      key={`${name}-${idx}`}
                      type="button"
                      className="ws-picked-chip"
                      onClick={() => removeMaterialAt(idx)}
                      title="点击移出料槽"
                    >
                      <span>{name}</span>
                      <span className="km-dim">×</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="km-link"
                    onClick={() => setSelectedMaterials([])}
                  >
                    清空
                  </button>
                </>
              )}
            </div>

            <div className="ws-inv-grid" aria-label="背包可选原料">
              {inventory.length === 0 ? (
                <p className="km-empty">背包里眼下没有可投入工坊的原料。</p>
              ) : (
                inventory.map((it) => {
                  const used = selectedCounts.get(it.name) || 0;
                  const remain = it.count - used;
                  const isMatch = activeCraft.preferredZones.includes(it.zone)
                    || activeCraft.keywords.some((kw) => it.name.includes(kw));
                  return (
                    <button
                      key={it.name}
                      type="button"
                      className="ws-inv-btn"
                      data-match={isMatch ? "true" : "false"}
                      disabled={remain <= 0 || selectedMaterials.length >= maxMaterials}
                      onClick={() => addMaterial(it.name)}
                    >
                      <span>{it.name}</span>
                      <span className="km-dim">余 {remain}</span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="ws-preview" aria-label="下料预演">
              <div className="ws-preview-row">
                <span>原料契合 {preview.fit.fitScore} · 预计成货名「{preview.fallbackName}」</span>
                <span className="ws-preview-score">
                  {preview.scoreCard ? `${preview.scoreCard.score} 分 · ${preview.scoreCard.baseStars} 星` : "—"}
                </span>
              </div>
              <div className="ws-preview-row">
                <span>
                  预计耗时：{preview.speedup.instant ? "内功催成，立等可收" : `${preview.speedup.effectiveBeats} ${activeWorkshop.beatUnit}`}
                  {preview.speedup.beatCut > 0 ? `（加速 -${preview.speedup.beatCut}）` : ""}
                </span>
                {preview.scoreCard && (
                  <span>说书人定星区间 {preview.scoreCard.minStars}~{preview.scoreCard.maxStars} 星</span>
                )}
              </div>
              {preview.cellarMatch && (
                <div className="ws-badges">
                  <span className="ws-badge" data-tone="gold">
                    命中酒窖古方「{preview.cellarMatch.canonicalResult}」+{preview.cellarMatch.scoreBonus} 分
                  </span>
                </div>
              )}
            </div>

            <div className="ws-submit-row">
              <button
                type="button"
                className="km-btn"
                data-variant="primary"
                data-action="workshop-start"
                disabled={startDisabled}
                onClick={handleStart}
              >
                {serviceOpen ? "营业中暂禁下料" : "开槽下料"}
              </button>
              {startRefuseText && <p className="ws-refuse">{startRefuseText}</p>}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export function registerWorkshopStoveEntry() {
  registerStovePanel("workshop", WorkshopPanel);
  registerStoveMenuItem(WORKSHOP_MENU_ITEM);
}

export default WorkshopPanel;
