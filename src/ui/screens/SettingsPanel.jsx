import React, { useLayoutEffect, useRef, useState } from "react";
import { listSlots } from "../../infra/saves.js";
import { countMemories } from "../../infra/memoryStore.js";
import ModalShell from "../primitives/ModalShell.jsx";
import { Icon } from "../primitives/index.js";
import { settingsBackdropStyle } from "../entry/backdrop.js";

// 设置遮罩：整屏盖住游戏界面，底层垫首页同款 CG，上面压一层夜色（--settings-dim），面板浮在最上面。
// 两层叠在同一个 background-image 里，不另加伪元素，手机全屏面板的定位不受影响。实现见 ui/entry/backdrop.js。
export { settingsBackdropStyle };
import InjectionStructurePanel from "./InjectionStructurePanel.jsx";
import ApiTab from "./settings/ApiTab.jsx";
import NarratorTab from "./settings/NarratorTab.jsx";
import SavesTab from "./settings/SavesTab.jsx";
import OtherTab from "./settings/OtherTab.jsx";
import "./settings/settings.css";
import { SETTINGS_TAB_LABELS as TAB_LABELS, settingsHomeCards as homeCards } from "../entry/settingsHome.js";

function SettingsHome({ cards, onPick }) {
  return (
    <div className="set-home">
      {cards.map((c) => (
        <button key={c.id} type="button" className="set-home-card" data-key={c.id} data-wide={c.wide ? "" : undefined} onClick={() => onPick(c.id)}>
          <span className="set-home-icon"><Icon name={c.icon} size={22} /></span>
          <span className="set-home-title">{TAB_LABELS[c.id]}</span>
          <span className="set-home-desc">{c.desc}</span>
          <span className="set-home-state">
            {c.facts.map(([k, v, warn], i) => (
              <span key={i} className="set-home-fact">
                {k && <span>{k}</span>}
                <b data-warn={warn ? "" : undefined}>{v}</b>
              </span>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}

// 设置面板壳：遮罩 + 标题栏 + 首页五格 + tab 分派。
// 各 tab 的实现在 ./settings/ 下；tab 内容的状态（测试/检测/展开/槽位等）由壳
// 集中持有——切 tab 时子组件卸载，状态放壳里回来才不丢。
export default function SettingsPanel({ cfg, setCfg, dispatchCommand, onClose, onOpenCardImport, currentSnapshot, onLoadSnapshot, varTree, setVarTree, initialTab, onSelectTab, uiScale, setUiScale, font, setFont, narrator, setNarrator, getLiveBlockText }) {
  // 遮罩误触修复：原来外层遮罩单纯 onClick={onClose}，在弹窗内输入框/文本区域
  // 选字拖拽、鼠标移出弹窗范围松手时会被浏览器合成一次落在遮罩上的 click，
  // 导致"复制粘贴选着选着弹窗自己关了"。closeGuard 要求 mousedown 和 click
  // 都精确落在遮罩本身才真正关闭，见 utils/overlayClose.js。
  const [tab, setTab] = useState(initialTab || null); // null=首页 | api | preset | narrator | saves | other
  // 切页方向：init=刚打开（首页诸格依次显出），fwd=进子页（自右滑入），back=回首页（自左滑入）
  const [dir, setDir] = useState("init");
  const bodyRef = useRef(null);
  const selectTab = (next) => { setDir(next === null ? "back" : "fwd"); setTab(next); onSelectTab?.(next); };
  // 换页回到顶端，不接着上一页的滚动位置
  useLayoutEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = 0; }, [tab]);
  const [testStatus, setTestStatus] = useState(null); // null | 'testing' | 'ok' | 'error'
  const [testMsg, setTestMsg] = useState("");
  const [apiGroups, setApiGroups] = useState({ generation: false, length: false, profiles: false });
  const [slots, setSlots] = useState(listSlots());
  const [slotLabel, setSlotLabel] = useState("");
  const [modelList, setModelList] = useState(null); // null=未探测过, [] = 探测到但为空, [...] = 有结果
  const [modelStatus, setModelStatus] = useState(null); // null | 'loading' | 'error'
  // 提取模型也要能自动检测：复用同一份 modelList。这个状态记录"点击列表里的某一项，
  // 应该填到哪个字段"：null=主模型输入框，"extractionModel"=默认提取模型，其他字符串=
  // 某个意图key(如"MOVE")。modelPickerTarget非null时，模型列表渲染在对应
  // 位置且点击后写入对应字段并清空该状态收起列表。
  const [modelPickerTarget, setModelPickerTarget] = useState(null);
  const [modelErr, setModelErr] = useState("");
  const [memCount, setMemCount] = useState(null); // 记忆库条数（懒加载）

  React.useEffect(() => {
    if (tab === "api") countMemories().then(setMemCount).catch(() => setMemCount(null));
  }, [tab]);

  const patch = (fields) => setCfg(c => ({ ...c, ...fields }));

  // 分给 api tab 的状态袋（各 setter 原地透传，tab 内事件照旧可写）。
  const st = {
    testStatus, setTestStatus, testMsg, setTestMsg,
    apiGroups, setApiGroups,
    modelList, setModelList, modelStatus, setModelStatus,
    modelPickerTarget, setModelPickerTarget, modelErr, setModelErr,
    memCount, setMemCount,
  };

  const title = tab === null ? (
    <span className="set-titlebar"><Icon name="设置" size={18} className="set-titlebar-mark" />游戏设置</span>
  ) : (
    <span className="set-titlebar">
      <button type="button" className="set-back" onClick={() => selectTab(null)}>← 游戏设置</button>
      <span className="set-titlebar-sep" aria-hidden="true" />
      <span className="set-titlebar-page" key={tab}>{TAB_LABELS[tab] || ""}</span>
    </span>
  );

  return (
    <ModalShell
      onClose={onClose}
      layer="screen"
      className="settings-root settings-root--cg"
      rootStyle={settingsBackdropStyle()}
      panelClassName="mobile-settings-panel settings-panel"
      panelStyle={{ width: "min(1200px, 96vw)", maxWidth: "96vw" }}
      title={title}
    >
      <div className="settings-body" ref={bodyRef}>
        <div className="set-view" key={tab || "home"} data-dir={dir}>
          {tab === null && <SettingsHome cards={homeCards({ cfg, narrator, slots, uiScale, font })} onPick={selectTab} />}

          {/* 预设 tab = 只有 Prompt 注入结构：只看清楚每回合喂了什么，可逐块开关与改写。 */}
          {tab === "preset" && (
            <InjectionStructurePanel
              getLiveBlockText={getLiveBlockText}
              extractionEnabled={!!cfg.extractionEnabled}
              narratorLorebook={cfg.narratorLorebook || ""}
            />
          )}

          {tab === "api" && <ApiTab cfg={cfg} setCfg={setCfg} patch={patch} st={st} />}

          {tab === "narrator" && <NarratorTab cfg={cfg} patch={patch} narrator={narrator} setNarrator={setNarrator} />}

          {tab === "saves" && (
            <SavesTab cfg={cfg} patch={patch} dispatchCommand={dispatchCommand}
              currentSnapshot={currentSnapshot} onLoadSnapshot={onLoadSnapshot}
              slots={slots} setSlots={setSlots} slotLabel={slotLabel} setSlotLabel={setSlotLabel} />
          )}

          {tab === "other" && (
            <OtherTab uiScale={uiScale} setUiScale={setUiScale} font={font} setFont={setFont} />
          )}
        </div>
      </div>
    </ModalShell>
  );
}
