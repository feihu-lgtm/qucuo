// 主厨面板（起灶统一 W2-1 · QZ-2.3 + QZ-2.4）：照西蜀豆花庄 openCook 的版面，从中栏顶部下拉，盖住正文。
// 自上而下：料槽、标签条、可用材料、技法、炊具、味型、打算、判定行、警告行、按钮行（含扩展插槽）、菜库。
// 开火只交给 handlers.handleCookFire：预裁不过写原因；掌火时保留料槽，成功出锅才清空，失败可原样重试。
// 读数一律经 store/kitchen/cookPanelView.js；零内联样式、零 emoji，颜色只取 tokens。
import React, { useMemo } from "react";
import { getGameEpoch, isGameEpochStale, useGameStore } from "../../../../store/gameStore.js";
import { setStoveTextRouter } from "../../../../store/sessionUiStore.js";
import { cookPanelModel } from "../../../../store/kitchen/cookPanelView.js";
import { useKitchenState } from "../useKitchenMode.js";
import { kitchenSelection, useKitchenSelection } from "../kitchenSelection.js";
import { registerStoveMenuItem, registerStovePanel } from "../stoveRegistry.js";
import { SuTangFullServiceSlot } from "../SuTangFullServiceSlot.jsx";
import { cookDraft, cookDraftPayload, useCookDraft } from "./cookDraft.js";
import { cookPanelExtensionsOf, registerCookPanelExtension } from "./cookPanelExtensions.js";
import { cookTextRouter } from "./cookInputRoute.js";
import RecipePicker from "./RecipePicker.jsx";
import "../kitchenMode.css";
import "./cookPanel.css";

export const COOK_MENU_ITEM = Object.freeze({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });

const patch = (p) => cookDraft.getState().set({ ...p, warn: "", result: "" });

function Section({ label, sub, children }) {
  return (
    <section className="ckp-sec" aria-label={label}>
      <h3 className="km-sec-label">{label}{sub != null && <span className="km-sec-sub">{sub}</span>}</h3>
      {children}
    </section>
  );
}

function Slots({ slots }) {
  const drop = (i) => {
    const next = [...slots];
    next[i] = null;
    patch({ slots: next });
  };
  return (
    <div className="ckp-slots" role="list" aria-label="料槽">
      {slots.map((name, i) => (
        <button type="button" role="listitem" key={i} className="ckp-slot" data-filled={Boolean(name)} disabled={!name}
          aria-label={name ? `取回${name}` : `料槽${i + 1}空着`} onClick={() => drop(i)}>
          {name || "空"}
        </button>
      ))}
    </div>
  );
}

// 标签条一格：点一下只看这一类，再点取消
function ZoneTag({ zone, on }) {
  return (
    <button type="button" className="ckp-tag" aria-pressed={on} onClick={() => cookDraft.getState().set({ tag: on ? null : zone })}>{zone}</button>
  );
}

function Materials({ model, tag }) {
  const hasRoom = model.slots.includes(null);
  const put = (name) => {
    const next = [...model.slots];
    const i = next.indexOf(null);
    if (i < 0) return;
    next[i] = name;
    patch({ slots: next });
  };
  const shown = tag ? model.materials.filter((m) => m.zone === tag) : model.materials;
  const emptyText = model.pantryLabel
    ? `行囊与${model.pantryLabel}中都没有食材与调料。去铺子买、去野外捡，或从人家那里讨一点。`
    : "囊中没有食材与调料。去铺子买、去野外捡，或从人家那里讨一点。";
  return (
    <>
      {model.zones.length > 1 && (
        <div className="ckp-tags" role="toolbar" aria-label="按类筛选">
          {model.zones.map((zone) => <ZoneTag key={zone} zone={zone} on={tag === zone} />)}
        </div>
      )}
      {model.materials.length === 0 && <p className="km-empty">{emptyText}</p>}
      {!hasRoom && <p className="km-note" role="status">料槽已满，点上方食材取回后再换料。</p>}
      {tag && !shown.length && <p className="km-empty">这一类没有材料，点筛选标签可查看全部。</p>}
      <div className="ckp-mats">
        {shown.map((m) => (
          <button type="button" key={m.name} className="ckp-mat" data-fresh={m.freshness} disabled={m.left <= 0 || !hasRoom}
            onClick={() => put(m.name)}>
            <span className="ckp-mat-name">{m.name}{m.left <= 0 ? " · 已放入" : ""}</span>
            <span className="ckp-mat-meta">
              {[m.zone, m.quality !== "白" ? m.quality : null, m.freshness === "将坏" || m.freshness === "已馊" ? m.freshness : null].filter(Boolean).join(" · ")}
              <span className="ckp-mat-count">×{m.left}</span>
              {m.pantryCount > 0 && (
                <span className="ckp-mat-src">{m.invCount > 0 ? `囊${m.invCount} · 库${m.pantryCount}` : `库${m.pantryCount}`}</span>
              )}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

function Choice({ label, on, disabled, note, title, onPick }) {
  return (
    <button type="button" className="ckp-choice" aria-pressed={on} disabled={disabled} title={title} onClick={onPick}>
      {label}{note && <small>{note}</small>}
    </button>
  );
}

function DishStore({ model, ctx, highlight }) {
  const picked = useKitchenSelection((s) => s.guest);
  const target = model.guests.includes(picked) ? picked : model.guests[0] || null;
  const use = (seq, kind) => {
    const res = ctx?.handlers?.handleCookDishUse?.(seq, kind, { target });
    if (res && !res.ok && res.refuse) cookDraft.getState().set({ warn: res.refuse });
  };
  return (
    <Section label="菜库" sub={`${model.dishes.length} / ${model.dishCapacity} 样 · 满了最早一样自动打包进行囊`}>
      {model.dishes.length === 0 && <p className="km-empty">菜库空着。开火做好的菜存在这里，等着上桌、自吃、分赠或打包。</p>}
      <ul className="ckp-dishes">
        {model.dishes.map((d) => (
          <li key={`${d.seq}-${d.name}`} className="ckp-dish" data-new={d.name === highlight || undefined}>
            <div className="km-row-h">
              <span className="km-name">{d.name || "无名菜"}</span>
              <span className="km-dim">{d.portions} 份</span>
            </div>
            <div className="km-sub">{[d.techniqueId, d.by === "苏唐" ? "苏唐做" : null, d.base ? `基础分 ${Math.round(d.base)}` : null].filter(Boolean).join(" · ")}</div>
            <div className="ckp-dish-uses">
              <button type="button" className="km-link" disabled={!model.guests.length} title={model.guests.length ? undefined : "眼下没有客人在座"}
                onClick={() => { kitchenSelection.getState().set({ serveSeq: d.seq }); ctx?.openPanel?.("serve"); }}>上菜</button>
              <button type="button" className="km-link" onClick={() => use(d.seq, "eat")}>吃一份</button>
              <button type="button" className="km-link" disabled={!target} title={target ? `送给${target}` : "眼下没有人可送"}
                onClick={() => use(d.seq, "gift")}>{target ? `分赠${target}` : "分赠"}</button>
              <button type="button" className="km-link" onClick={() => use(d.seq, "pack")}>打包</button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Extensions({ slot, ...props }) {
  return cookPanelExtensionsOf(slot, props.model).map(({ key, Component }) => <Component key={key} {...props} />);
}

export function CookPanel({ ctx, onDone }) {
  const state = useKitchenState();
  const flags = useGameStore((s) => s.flags);
  const draft = useCookDraft((s) => s);
  const lastDish = useGameStore((s) => s.varTree?.世界?.驻灶?.dishStore?.at?.(-1)?.name || null);
  const model = useMemo(() => cookPanelModel({ ...state, flags }, draft), [state, flags, draft]);
  const materialSub = model.pantryLabel
    ? `${model.materials.length} 样 · 先用背包，不足取自${model.pantryLabel}`
    : `${model.materials.length} 样`;
  const fire = () => {
    if (cookDraft.getState().pending) return;
    const fn = ctx?.handlers?.handleCookFire;
    if (typeof fn !== "function") { cookDraft.getState().set({ warn: "这口灶还接不上主厨，先熄火出灶再起一次。" }); return; }
    const res = fn(cookDraftPayload(cookDraft.getState()));
    if (!res?.ok) { cookDraft.getState().set({ warn: res?.refuse || "这一锅开不了火。" }); return; }
    if (res.completion) {
      const epoch = getGameEpoch();
      cookDraft.getState().set({ pending: true, request: res.completion, warn: "", result: "" });
      Promise.resolve(res.completion).then((out) => {
        if (isGameEpochStale(epoch) || cookDraft.getState().request !== res.completion) return;
        if (out?.ok) {
          cookDraft.getState().clearSlots();
          cookDraft.getState().set({ result: `已出锅 · ${out.dish?.name || "菜已入库"}，可继续做菜或去备餐。` });
        } else cookDraft.getState().set({ warn: "这一锅没能成菜，食材还在，可直接重试。" });
      }).catch(() => {
        if (!isGameEpochStale(epoch) && cookDraft.getState().request === res.completion) cookDraft.getState().set({ warn: "这一锅没能成菜，食材还在，可直接重试。" });
      }).finally(() => {
        if (cookDraft.getState().request === res.completion) cookDraft.getState().set({ pending: false, request: null });
      });
      return;
    }
    cookDraft.getState().clearSlots();
    onDone?.();
  };
  const extProps = { ctx, onDone, model, draft: cookDraftPayload(draft) };
  return (
    <div className="ckp" aria-label="灶台 · 烹饪">
      <fieldset className="ckp-inputs" disabled={draft.pending}>
        <Section label="料槽" sub={`已选 ${model.filled.length} / ${model.slots.length} · 点槽取回`}>
          <Slots slots={model.slots} />
        </Section>
        <RecipePicker recipes={model.recipes} />
        <Section label="可用材料" sub={materialSub}>
          <Materials model={model} tag={draft.tag} />
        </Section>
        <Section label="技法" sub={`已会 ${model.techniques.filter((t) => t.known).length} / ${model.techniques.length}`}>
          <div className="ckp-choices">
            {model.techniques.map((t) => (
              <Choice key={t.id} label={t.id} on={model.techniqueId === t.id} disabled={!t.known} title={t.desc}
                note={!t.known ? "尚未学会" : !t.usable ? "此锅开不了这门火" : null} onPick={() => patch({ techniqueId: t.id })} />
            ))}
          </div>
        </Section>
        <Section label="炊具" sub={`${model.cookware.length} 口`}>
          <div className="ckp-choices">
            {model.cookware.map((c) => (
              <Choice key={c.id} label={c.name} on={model.cookwareId === c.id} title={c.desc} onPick={() => patch({ cookwareId: c.id })} />
            ))}
          </div>
        </Section>
        <Section label="味型" sub="核心调料下齐才调得出">
          <div className="ckp-choices">
            {model.flavors.map((f) => (
              <Choice key={f.id || "free"} label={f.name} on={model.flavorId === f.id} disabled={!f.ready} title={f.desc}
                note={f.ready ? null : `缺料：${f.missing.join("、")}`} onPick={() => patch({ flavorId: f.id })} />
            ))}
          </div>
        </Section>
        <label className="ckp-intent">
          <span className="km-dim">做法备注（怎么下料、怎么动手，至多二百字）</span>
          <input type="text" className="ckp-intent-input" value={draft.intent} maxLength={200} placeholder="比如：火要旺一点，出锅前淋一勺红油"
            onChange={(e) => cookDraft.getState().set({ intent: e.target.value })} />
        </label>
      </fieldset>
      <div className="ckp-action-dock">
        <p className="ckp-verdict" data-kind={model.verdict.kind} role="status">
          {draft.pending ? "正在掌火，出锅后会在这里报菜；可先收起面板。" : draft.result || model.verdict.text}
          {model.preview != null && <span className="ckp-preview">识火眼力 · 约 {model.preview} 分</span>}
        </p>
        {draft.warn && <p className="ckp-warn" role="alert">{draft.warn}</p>}
        <div className="ckp-actions">
          <Extensions slot="actions" {...extProps} />
          <button type="button" className="km-btn ckp-fire" data-variant="primary" disabled={!model.canFire || draft.pending} onClick={fire}>{draft.pending ? "掌火中…" : "开火"}</button>
          <button type="button" className="km-btn" disabled={draft.pending} onClick={() => cookDraft.getState().clearSlots()}>清空</button>
          {model.dishes.length > 0 && <button type="button" className="km-btn" onClick={() => ctx?.openPanel?.("serve")}>去备餐 · {model.dishes.length} 道</button>}
          <button type="button" className="km-btn" onClick={() => onDone?.()}>返回</button>
        </div>
      </div>
      <Extensions slot="footer" {...extProps} />
      <DishStore model={model} ctx={ctx} highlight={lastDish} />
    </div>
  );
}

// 苏唐全包（W2-3 已落地的挂点组件）：苏唐在队且好感过 40 才出现，成事后收起面板
function SuTangFullServiceExtension({ ctx, onDone }) {
  const slotCtx = useMemo(() => ({ ...ctx, closeOnFullService: true }), [ctx]);
  return <SuTangFullServiceSlot ctx={slotCtx} onDone={onDone} />;
}

export function registerCookStoveEntries() {
  registerStovePanel("cook", CookPanel);
  registerStoveMenuItem(COOK_MENU_ITEM);
  registerCookPanelExtension({ key: "sutang-full-service", slot: "footer", order: 10, Component: SuTangFullServiceExtension, visibleOf: (m) => m.suTangFullService });
  setStoveTextRouter(cookTextRouter);
}
