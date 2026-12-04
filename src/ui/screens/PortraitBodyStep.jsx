// 创角第二步：选立绘与体貌。左边 54 位侠客正方形立绘（旧八张默认图已下架，可点「放大」看大图），右边三种体貌来源（随立绘、预设库拼凑、自行编辑）。
// 夜色精修：标签页是一排文字、当前项下一条朱红短线；体貌逐行列出、行间一像素细线；
// 可拼入的短句做成签。样式在 screens.css 的「夜色精修·首页与创角」段。
import React, { useState } from "react";
import { BODY_LAYER, INTIMATE_FIELDS, PUBLIC_FIELDS, bodyProfileFilled } from "../../domain/rules/character/bodyProfile.js";
import {
  BODY_PRESETS,
  BODY_SNIPPET_GROUPS,
  BODY_TAG_POOL,
  HERO54_PORTRAIT_PRESETS,
  appendBodyTag,
  applyBodyPreset,
  getPortraitPreset,
  portraitPresetUrl,
} from "../../domain/rules/character/bodyPresets.js";
import { getHero54Profile } from "../../domain/rules/character/hero54Profile.js";
import Hero54ProfileCard from "./Hero54ProfileCard.jsx";
import ImageLightbox from "./ImageLightbox.jsx";
import { maskText, previewText } from "../format/bodyProfile.js";
import { useArtTier } from "../../store/sessionUiStore.js";
import ArtTierToggle from "../components/ArtTierToggle.jsx";
import BodySnippetComposer from "../components/BodySnippetComposer.jsx";

const MODES = [
  { id: "matched", label: "立绘体貌" },
  { id: "library", label: "预设库拼凑" },
  { id: "custom", label: "自行编辑" },
];

export default function PortraitBodyStep({
  base,
  selectedPortraitId,
  bodyProfile,
  onSelectPortrait,
  onBodyChange,
  includeIntimate,
  onIncludeIntimateChange,
  onBack,
  onContinue,
}) {
  const artTier = useArtTier(); // 三档直传：v3 有 V3 用 V3、无则清凉、再无常服
  const [mode, setMode] = useState("matched");
  const [showIntimateEdit, setShowIntimateEdit] = useState(true);
  const [editingKey, setEditingKey] = useState(null);
  const [zoomIndex, setZoomIndex] = useState(null);
  const [activePresetName, setActivePresetName] = useState(
    () => getPortraitPreset(selectedPortraitId).name,
  );

  // 双表查找：选中 54 侠客时不能退回第一张旧立绘（v0.24.22 修：此前只查八张旧立绘，名字与 tag 全读错）。
  const selectedPortrait = getPortraitPreset(selectedPortraitId);
  const heroProfile = getHero54Profile(selectedPortraitId);
  const filled = bodyProfileFilled(bodyProfile);

  const heroIndexOf = (id) => HERO54_PORTRAIT_PRESETS.findIndex((p) => p.id === id);
  const zoomItems = HERO54_PORTRAIT_PRESETS.map((preset) => ({
    id: preset.id,
    url: portraitPresetUrl(preset, base, { tier: artTier }),
    title: preset.name,
    subtitle: preset.tag,
    source: "五十四侠客",
    variants: [
      { key: "normal", label: "常服", url: portraitPresetUrl(preset, base, { tier: "normal" }) },
      { key: "lite", label: "清凉", url: portraitPresetUrl(preset, base, { tier: "lite" }) },
      { key: "v3", label: "更清凉", url: portraitPresetUrl(preset, base, { tier: "v3" }) },
    ].filter((v, i, all) => all.findIndex((x) => x.url === v.url) === i),
  }));
  const openZoom = (id) => { const i = heroIndexOf(id); if (i >= 0) setZoomIndex(i); };

  const pickPortrait = (preset) => {
    // 再点一次已选中的立绘卡：直接放大预览。
    if (preset.id === selectedPortraitId) { openZoom(preset.id); return; }
    setActivePresetName(preset.name);
    onSelectPortrait(preset, { includeIntimate });
  };

  const applyFromLibrary = (preset) => {
    setActivePresetName(preset.name);
    onBodyChange(applyBodyPreset(bodyProfile, preset, { includeIntimate }));
  };

  // 只切开关：之后切立绘或套预设时才连带填私密层，不回头覆盖已改的公开层。
  const toggleIncludeIntimate = () => onIncludeIntimateChange(!includeIntimate);
  const onKeyActivate = (fn) => (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  };

  const renderFieldRow = (field) => {
    const val = bodyProfile?.[field.key] || "";
    const isIntimate = field.layer === BODY_LAYER.INTIMATE;
    const hidden = isIntimate && !showIntimateEdit;
    const isEditing = editingKey === field.key;
    const toggleEdit = () => setEditingKey(isEditing ? null : field.key);
    return (
      <div key={field.key} className="character-create-body-field" data-filled={val ? "" : undefined}>
        <div
          className="character-create-body-field-head"
          role={hidden ? undefined : "button"}
          tabIndex={hidden ? undefined : 0}
          aria-expanded={hidden ? undefined : isEditing}
          onKeyDown={hidden ? undefined : onKeyActivate(toggleEdit)}
          onClick={() => { if (!hidden) toggleEdit(); }}
        >
          <span className="character-create-body-field-label">{field.label}</span>
          <span className="character-create-body-field-value">
            {hidden ? (val ? maskText(val) : "未填") : isEditing ? "" : (previewText(val, 22) || "未填")}
          </span>
          {!hidden && <span className="character-create-body-field-action">{isEditing ? "收起" : "编辑"}</span>}
        </div>
        {isEditing && !hidden && (
          <>
            <textarea
              className="character-create-body-input"
              value={val}
              placeholder={field.hint || field.def}
              onChange={(e) => onBodyChange({ ...bodyProfile, [field.key]: e.target.value })}
            />
            <div className="character-create-chip-row">
              {(BODY_TAG_POOL[field.key] || []).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="entry-chip"
                  onClick={() => onBodyChange({ ...bodyProfile, [field.key]: appendBodyTag(val, tag) })}
                >
                  {tag}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="character-create-appearance">
      <div className="character-create-appearance-layout">
        {/* 左 / 上：54 位侠客正方形立绘 */}
        <div className="character-create-portrait-col">
          <div className="character-create-section-head">
            <span className="entry-label">选定立绘</span>
            <ArtTierToggle />
            <span className="character-create-section-meta">{selectedPortrait.name}</span>
          </div>
          <div className="character-create-portrait-grid">
            {HERO54_PORTRAIT_PRESETS.map((preset) => {
              const active = preset.id === selectedPortraitId;
              return (
                <div key={preset.id} className="character-create-portrait-cell">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => pickPortrait(preset)}
                    className="character-create-portrait-btn"
                  >
                    <img src={portraitPresetUrl(preset, base, { tier: artTier })} alt={preset.name} loading="lazy" decoding="async" />
                    <span className="character-create-portrait-name">{preset.name}</span>
                  </button>
                  <button
                    type="button"
                    className="character-create-portrait-zoom"
                    aria-label={`放大查看${preset.name}`}
                    onClick={(event) => { event.stopPropagation(); openZoom(preset.id); }}
                  >
                    ⤢
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 右 / 下：体貌模式与内容 */}
        <div className="character-create-body-col">
          <div className="character-create-mode-tabs">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={mode === item.id}
                onClick={() => setMode(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="character-create-switch-row">
            <button
              type="button"
              role="switch"
              aria-checked={includeIntimate}
              className="entry-switch"
              onClick={toggleIncludeIntimate}
            >
              <span className="entry-switch-track" aria-hidden="true" />
              换立绘或模板时连带私密层
            </button>
            <span>公开 {filled.public}/7　私密 {filled.intimate}/5</span>
          </div>

          <div className="character-create-body-scroll">
            {mode === "matched" && (
              <>
                {heroIndexOf(selectedPortrait.id) >= 0 && (
                  <button
                    type="button"
                    className="character-create-selected-preview"
                    aria-label={`放大查看${selectedPortrait.name}`}
                    onClick={() => openZoom(selectedPortrait.id)}
                  >
                    <img src={portraitPresetUrl(selectedPortrait, base, { tier: artTier })} alt={`${selectedPortrait.name}预览`} />
                  </button>
                )}
                <div className="character-create-body-line">
                  <span>当前体貌</span>
                  <span>{activePresetName}（{selectedPortrait.tag}）</span>
                </div>
                {heroProfile && <Hero54ProfileCard profile={heroProfile} />}
                {PUBLIC_FIELDS.map((field) => (
                  <div key={field.key} className="character-create-body-line">
                    <span>{field.label}</span>
                    <span>{bodyProfile?.[field.key] || "未填"}</span>
                  </div>
                ))}
                {showIntimateEdit && (
                  <>
                    <div className="character-create-body-caption" data-intimate="">
                      私密设定　按当前形象预制，仅在■模式开启时注入
                    </div>
                    {INTIMATE_FIELDS.map((field) => (
                      <div key={field.key} className="character-create-body-line" data-intimate="">
                        <span>{field.label}</span>
                        <span>{bodyProfile?.[field.key] || "未填"}</span>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}

            {mode === "library" && (
              <>
                <BodySnippetComposer
                  groups={BODY_SNIPPET_GROUPS}
                  onAppend={appendBodyTag}
                  bodyProfile={bodyProfile}
                  onBodyChange={onBodyChange}
                />
                <div className="character-create-body-caption">
                  或整套套用　{BODY_PRESETS.length} 套江湖模板
                </div>
                {BODY_PRESETS.map((preset) => {
                  const chosen = activePresetName === preset.name;
                  return (
                    <div key={preset.id} className="character-create-preset" data-chosen={chosen ? "" : undefined}>
                      <div>
                        <div className="character-create-preset-name">{preset.name}</div>
                        <div className="character-create-preset-tag">{preset.tag}</div>
                      </div>
                      <button
                        type="button"
                        className="entry-btn"
                        data-size="sm"
                        onClick={() => applyFromLibrary(preset)}
                      >
                        {chosen ? "已套用" : "套用"}
                      </button>
                    </div>
                  );
                })}
              </>
            )}

            {mode === "custom" && (
              <>
                <div className="character-create-body-caption">公开层　七项</div>
                {PUBLIC_FIELDS.map(renderFieldRow)}
                <div className="character-create-body-caption-row">
                  <span className="character-create-body-caption" data-intimate="">私密层　五项，仅在■模式开启时注入</span>
                  <button
                    type="button"
                    className="entry-btn"
                    data-variant="text"
                    onClick={() => setShowIntimateEdit((v) => !v)}
                  >
                    {showIntimateEdit ? "隐藏" : "显示并编辑"}
                  </button>
                </div>
                {INTIMATE_FIELDS.map(renderFieldRow)}
              </>
            )}
          </div>
        </div>
      </div>

      {zoomIndex != null && (
        <ImageLightbox
          items={zoomItems}
          index={zoomIndex}
          onIndexChange={setZoomIndex}
          onClose={() => setZoomIndex(null)}
          headerExtra={<ArtTierToggle />}
          actionLabel="选定此人"
          onAction={(_item, i) => {
            const preset = HERO54_PORTRAIT_PRESETS[i];
            setActivePresetName(preset.name);
            onSelectPortrait(preset, { includeIntimate });
            setZoomIndex(null);
          }}
        />
      )}

      <div className="character-create-step-actions">
        <button type="button" className="entry-btn" onClick={onBack}>上一步</button>
        <button type="button" className="entry-btn" data-variant="primary" onClick={onContinue}>
          下一步：分配七维
        </button>
      </div>
    </div>
  );
}
