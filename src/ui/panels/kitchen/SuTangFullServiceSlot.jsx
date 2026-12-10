// 起灶统一 · 线 5（W2-3 · QZ-5.2）苏唐全包两路独立挂点组件：
//   路一 prep  ：代劳备餐（按已解锁配方挑够料菜品，耗 4 时辰）
//   路二 train ：指挥师兄练厨中十路外艺（不含内功，含 20 整档反哺，耗 2 时辰）
// 总闸：苏唐在队且好感 >= 40（suTangFullServiceGate）。
// 既可在副厨面板（SnackPanel）内直接触发，也可原样挂入主厨面板（CookPanel）的插槽位。
// 零内联样式、零 emoji。
import React, { useMemo, useState } from "react";
import { useKitchenState } from "./useKitchenMode.js";
import {
  EXTERNAL_CULINARY_ARTS,
  SU_TANG_FULL_SERVICE_DEFAULT_MAX_DISHES,
  SU_TANG_FULL_SERVICE_HOURS,
  SU_TANG_TRAIN_FAVOR_BONUS,
  SU_TANG_TRAIN_FAVOR_THRESHOLD,
  SU_TANG_TRAIN_GAIN,
  SU_TANG_TRAIN_HOURS,
  resolveFullServicePrep,
  resolveFullServiceTrain,
  suTangFullServiceGate,
} from "../../../domain/rules/kitchen/suTangRules.js";
import { SU_TANG_FULL_SERVICE_FAVOR } from "../../../domain/rules/companion/suTangKitchen.js";
import { ART_MAX, readCulinaryArts } from "../../../domain/rules/kitchen/culinaryArts.js";
import "./snackPanel.css";

function SuTangFullServiceSlot({ ctx, onDone }) {
  const state = useKitchenState();
  const [strict, setStrict] = useState(false);
  const [maxDishes, setMaxDishes] = useState(SU_TANG_FULL_SERVICE_DEFAULT_MAX_DISHES);
  const [artKey, setArtKey] = useState("");
  const [feedback, setFeedback] = useState(null);

  const gate = useMemo(() => suTangFullServiceGate(state), [state]);
  const arts = useMemo(() => readCulinaryArts(state?.varTree), [state]);
  const weakestArt = useMemo(
    () => EXTERNAL_CULINARY_ARTS.reduce((best, k) => (arts[k] < arts[best] ? k : best), EXTERNAL_CULINARY_ARTS[0]),
    [arts],
  );
  const prepPreview = useMemo(
    () => (gate.ok ? resolveFullServicePrep(state, { maxDishes, strict }) : null),
    [gate.ok, state, maxDishes, strict],
  );
  const trainPreview = useMemo(
    () => (gate.ok ? resolveFullServiceTrain(state, { artKey: artKey || undefined }) : null),
    [gate.ok, state, artKey],
  );

  const expectedGain = SU_TANG_TRAIN_GAIN + (gate.ok && gate.favor >= SU_TANG_TRAIN_FAVOR_THRESHOLD ? SU_TANG_TRAIN_FAVOR_BONUS : 0);
  const gateStatus = gate.ok
    ? `已解锁 · 好感 ${gate.favor}`
    : gate.reason === "favor_too_low"
      ? `好感 ${gate.favor} / ${SU_TANG_FULL_SERVICE_FAVOR} 解锁`
      : "苏唐不在灶边";

  const runPrep = () => {
    const res = ctx?.handlers?.handleSuTangFullServicePrep?.({ maxDishes, strict });
    if (!res) return;
    if (res.ok) {
      setFeedback({ tone: "info", text: `苏唐代劳备好「${res.dishes.map((d) => d.name).join("、")}」（共 ${res.dishes.length} 道，耗 ${res.hours} 时辰）。` });
      if (typeof onDone === "function" && ctx?.closeOnFullService) onDone();
    } else {
      setFeedback({ tone: "warn", text: res.reason === "insufficient_materials" ? "背包食材不足，凑不齐已解锁菜谱。" : "苏唐全包备餐未能执行。" });
    }
  };

  const runTrain = () => {
    const res = ctx?.handlers?.handleSuTangFullServiceTrain?.({ artKey: artKey || undefined });
    if (!res) return;
    if (res.ok) {
      const feed = res.feedthrough?.length ? `，反哺 ${res.feedthrough.map((f) => `${f.key} +${f.amount}`).join("、")}` : "";
      setFeedback({ tone: "info", text: `苏唐指点「${res.artKey}」：${res.before} → ${res.after}（+${res.gain}，耗 ${res.hours} 时辰）${feed}。` });
      if (typeof onDone === "function" && ctx?.closeOnFullService) onDone();
    } else {
      setFeedback({ tone: "warn", text: res.reason === "art_maxed" ? `「${res.artKey}」已满 ${ART_MAX}。` : "苏唐指挥练外功未能执行。" });
    }
  };

  return (
    <section className="km-sec stfs-slot" aria-label="苏唐全包">
      <h3 className="km-sec-label">
        苏唐全包
        <span className={gate.ok ? "km-sec-sub km-good" : "km-sec-sub"}>{gateStatus}</span>
      </h3>
      {!gate.ok && (
        <p className="km-note">
          {gate.reason === "favor_too_low"
            ? `需苏唐在队且好感达到 ${SU_TANG_FULL_SERVICE_FAVOR}（当前 ${gate.favor}）后解锁代劳备餐与指挥练外功。`
            : "苏唐在队且好感达到 40 后，可启用代劳备餐或指挥师兄练十路外艺。"}
        </p>
      )}
      <div className="stfs-routes">
        <div className="stfs-route">
          <div className="km-row-h">
            <span className="km-name">路一 · 代劳备餐</span>
            <span className="km-dim">耗 {SU_TANG_FULL_SERVICE_HOURS} 时辰</span>
          </div>
          <p className="km-sub">按已解锁配方挑背包够料的菜代劳做出，标记「苏唐做」入菜库。</p>
          <label className="km-field">
            上限道数
            <select
              className="km-select"
              aria-label="代劳备餐上限道数"
              value={maxDishes}
              disabled={!gate.ok}
              onChange={(e) => setMaxDishes(Number(e.target.value))}
            >
              <option value={1}>最多 1 道</option>
              <option value={2}>最多 2 道</option>
              <option value={3}>最多 3 道</option>
            </select>
          </label>
          <label className="stfs-check">
            <input type="checkbox" checked={strict} disabled={!gate.ok} onChange={(e) => setStrict(e.target.checked)} />
            <span>严格全素（避荤酒）</span>
          </label>
          {gate.ok && (
            <p className="km-note">
              {prepPreview?.ok
                ? `可备 ${prepPreview.dishes.length} 道：${prepPreview.dishes.map((d) => d.name).join("、")}`
                : "眼下背包凑不齐已解锁菜谱的食材。"}
            </p>
          )}
          <button
            type="button"
            className="km-btn"
            data-route="prep"
            disabled={!gate.ok || !prepPreview?.ok}
            onClick={runPrep}
          >
            让苏唐代劳备餐
          </button>
        </div>

        <div className="stfs-route">
          <div className="km-row-h">
            <span className="km-name">路二 · 指挥练外功</span>
            <span className="km-dim">耗 {SU_TANG_TRAIN_HOURS} 时辰</span>
          </div>
          <p className="km-sub">覆盖厨中十路外艺（不含内功），本次 +{expectedGain} 点，跨 20 整档反哺武学。</p>
          <label className="km-field">
            修习外艺
            <select
              className="km-select"
              aria-label="选择修习的十路外艺"
              value={artKey}
              disabled={!gate.ok}
              onChange={(e) => setArtKey(e.target.value)}
            >
              <option value="">自动挑最弱（{weakestArt} {arts[weakestArt]}）</option>
              {EXTERNAL_CULINARY_ARTS.map((k) => (
                <option key={k} value={k}>{k}（{arts[k]} / {ART_MAX}）</option>
              ))}
            </select>
          </label>
          {gate.ok && (
            <p className="km-note">
              {trainPreview?.ok
                ? `「${trainPreview.artKey}」${trainPreview.before} → ${trainPreview.after}${trainPreview.feedthrough.length ? ` · 反哺 ${trainPreview.feedthrough.map((f) => `${f.key}+${f.amount}`).join("、")}` : ""}`
                : trainPreview?.reason === "art_maxed"
                  ? `「${trainPreview.artKey}」已达 ${ART_MAX} 满值。`
                  : "请选择一路未满的外艺。"}
            </p>
          )}
          <button
            type="button"
            className="km-btn"
            data-route="train"
            disabled={!gate.ok || !trainPreview?.ok}
            onClick={runTrain}
          >
            请苏唐指挥练外功
          </button>
        </div>
      </div>
      {feedback && (
        <p className="snack-feedback" data-tone={feedback.tone} role="status">{feedback.text}</p>
      )}
    </section>
  );
}

export { SuTangFullServiceSlot };
