// 角色创建页：全新开局时，在开场信之前，依次定名号、形貌、七维、起手武功。
// 夜色精修：压暗的开场背景上居中一块栏色面板，顶上一排步骤，当前步下一条朱红短线；
// 题下一句说书人的话用楷体。样式在 screens.css 的「夜色精修·首页与创角」段。
// 名讳写入 char.name（替换原「陈狐飞」），性别写入 char.gender（后续注入每轮 user prompt）。
import React, { useEffect, useState } from "react";
import { useArtTier } from "../../store/sessionUiStore.js";
import { getPendingPlayerCard, clearPendingPlayerCard, clearPendingStarterCompanion } from "../../domain/rules/cards/importedRegistry.js";
import { adjustSpecial, baseSpecial, drawStarterSkills, remainingSpecialPoints, randomizeSpecial, starterChoicesOnEnter, validateStarterPicks } from "../../domain/rules/character/starterBuild.js";
import { defaultSelectablePortraitIdForGender, getHero54Profile, resolvePortraitBodyPreset } from "../../domain/rules/character/hero54Profile.js";
import { CLASSIC_STARTER_SKILLS } from "../../domain/data/kungfu/classicKungfu.js";
import StatAllocator from "./StatAllocator.jsx";

const MARTIAL_MODES = [
  { value: "legacy", label: "旧版·潜能修炼", hint: "花潜能修炼内功、外功与武学境界（现行玩法）" },
  { value: "v2", label: "新版·六维十二路", hint: "测试中：六维基本功与十二路外功，练什么长什么，武学境界随熟练自动晋阶" },
];
import StarterSkillCards from "./StarterSkillCards.jsx";
import PortraitBodyStep from "./PortraitBodyStep.jsx";
import EntrySteps from "./EntrySteps.jsx";
import { emptyBodyProfile } from "../../domain/rules/character/bodyProfile.js";
import { readStartBgMode, startBgStyle } from "./startBgMode.js";
import { preloadOpening } from "./openingAssets.js";
import {
  applyBodyPreset,
  getPortraitPreset,
  portraitPresetUrl,
} from "../../domain/rules/character/bodyPresets.js";

const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

// 单选组键盘约定：方向键在选项间循环并连带选中，Home/End 跳首尾；其余键不管。
export function radioKeyTarget(key, index, count) {
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

// 勾选才带 payload；名字原样上送——trim/截字/回退清洗全在 features 纯函数里做（UI 只传值）。
function childhoodPayload(checked, name) {
  return checked ? { checked: true, id: "adv_xu_mingyue", name } : null;
}

const GENDERS = [
  { value: "男", label: "男" },
  { value: "女", label: "女" },
  { value: "其他", label: "其他" },
];

// apiStepDone：本局开头刚走过接通说书人（ApiSetupStep），步骤栏把「说书人」排在线首，前后连成一条线
export default function CharacterCreate({ onConfirm, apiStepDone = false }) {
  // 捏人这几分钟里先把开场卷首的两张图和界面分片取好，点「踏入曲措乡」后不黑屏等图
  useEffect(() => { preloadOpening(); import("./OpeningSequence.jsx").catch(() => null); }, []);
  // 待用主角卡：开始界面入册时若勾了「这张卡当我自己」，卡会存在这里等着。
  // 开局前是唯一能用它的时机——角色一旦创建，再导入就是覆盖了。
  const [pending, setPending] = useState(() => getPendingPlayerCard());
  const [useCard, setUseCard] = useState(() => !!getPendingPlayerCard());
  const [name, setName] = useState(() => getPendingPlayerCard()?.name || "");
  const [gender, setGender] = useState("男");
  const [customGender, setCustomGender] = useState("");
  const [step, setStep] = useState("identity");
  // 武学体系二选一（测试期）：旧版＝潜能修炼内外功；新版＝六维十二路、练什么长什么。存进存档，读档沿用
  const [martialMode, setMartialMode] = useState("legacy");
  const [selectedPortraitId, setSelectedPortraitId] = useState(() => defaultSelectablePortraitIdForGender("男"));
  const [portraitTouched, setPortraitTouched] = useState(false);
  // 手改体貌或从预设库套用也算动过，回头改名字时不能把草稿冲掉。
  const [bodyTouched, setBodyTouched] = useState(false);
  const handleBodyChange = (next) => { setBodyTouched(true); setBodyProfile(next); };
  const [bodyProfile, setBodyProfile] = useState(() =>
    applyBodyPreset(emptyBodyProfile(), resolvePortraitBodyPreset(defaultSelectablePortraitIdForGender("男")), { includeIntimate: true }),
  );
  // 「换立绘连带私密层」开关放在这里：形貌步在切步时会卸载，开关若留在
  // 子组件里，从七维点「上一步」回来就被重置成开，再换立绘会覆盖手写的私密层。
  const [includeIntimate, setIncludeIntimate] = useState(true);
  const [special, setSpecial] = useState(baseSpecial);
  const [starterChoices, setStarterChoices] = useState([]);
  const [starterSkillId, setStarterSkillId] = useState(null);
  const [starterAuxId, setStarterAuxId] = useState(null);
  const [rerolls, setRerolls] = useState(3);
  // 单 B「青梅竹马同行」：勾选后同乡神偷开局零门槛随行入队（不占常规 OC 池），可改称呼。
  const [childhoodChecked, setChildhoodChecked] = useState(false);
  const [childhoodName, setChildhoodName] = useState("");

  const finalGender = gender === "其他" ? (customGender.trim() || "其他") : gender;
  const canConfirm = name.trim().length > 0;

  const submitIdentity = () => {
    if (!canConfirm) return;
    const fromCard = useCard && pending ? pending : null;
    clearPendingPlayerCard();
    if (fromCard) {
      onConfirm({ name: name.trim(), gender: finalGender, fromCard, special: undefined, starterSkillId: undefined, childhood: childhoodPayload(childhoodChecked, childhoodName), martialMode });
      return;
    }
    if (!portraitTouched) {
      const defId = defaultSelectablePortraitIdForGender(gender);
      setSelectedPortraitId(defId);
      if (!bodyTouched) {
        setBodyProfile(applyBodyPreset(emptyBodyProfile(), resolvePortraitBodyPreset(defId), { includeIntimate: true }));
      }
    }
    setStep("appearance");
  };

  const handleSelectPortrait = (preset, { includeIntimate = true } = {}) => {
    setPortraitTouched(true);
    setSelectedPortraitId(preset.id);
    // 54 侠客挂整份 12 项体貌；性别跟立绘走（选雪满弓即切「女」），不再留着上一位男侠的字段。
    setBodyProfile((prev) => applyBodyPreset(prev, resolvePortraitBodyPreset(preset), { includeIntimate }));
    if (preset.defaultGender === "男" || preset.defaultGender === "女") setGender(preset.defaultGender);
  };

  const continueToStats = () => {
    setStep("stats");
  };

  const continueToSkills = () => {
    if (remainingSpecialPoints(special) !== 0) return;
    // 首次进入才抽卡；从七维退回再进来保留已抽的牌与主修/辅修（Devin Review #813）。
    setStarterChoices((current) => starterChoicesOnEnter(current));
    setStep("skills");
  };

  const rerollSkills = () => {
    if (rerolls <= 0) return;
    const oldIds = new Set(starterChoices.map((skill) => skill.id));
    setStarterChoices(drawStarterSkills(undefined, [...oldIds]));
    // 只清掉落在被重抽那三张上的选择；正统武学的选择不受重抽影响。
    setStarterSkillId((id) => (oldIds.has(id) ? null : id));
    setStarterAuxId((id) => (oldIds.has(id) ? null : id));
    setRerolls((count) => count - 1);
  };

  const heroProfile = getHero54Profile(selectedPortraitId);

  const confirmBuild = () => {
    const offeredIds = [...starterChoices, ...CLASSIC_STARTER_SKILLS].map((skill) => skill.id);
    const verdict = validateStarterPicks({ mainId: starterSkillId, auxId: starterAuxId }, offeredIds);
    if (!verdict.ok) return;
    const portrait = getPortraitPreset(selectedPortraitId);
    onConfirm({
      name: name.trim(),
      gender: finalGender,
      fromCard: null,
      special,
      starterSkillId: verdict.mainId,
      starterAuxSkillId: verdict.auxId,
      // 54 侠客立绘 = 认这位侠客的随身装备开局；旧八张立绘不带。
      starterCarry: heroProfile?.carry || null,
      // 选的是哪位侠客：这位从此就是你本人，世上不再另有一个他游走（12-11 立春·折柳剑分身案）
      heroOrigin: heroProfile?.name || null,
      bodyProfile,
      // 存档只记常服路径——lite 与否是显示期偏好，切换开关要对已建角色即时生效（v0.24.18 Review）
      portraitUrl: portraitPresetUrl(portrait, BASE, { lite: false }),
      childhood: childhoodPayload(childhoodChecked, childhoodName),
      martialMode,
    });
  };

  const pubFilled = pending
    ? Object.values(pending.bodyProfile || {}).filter(v => (v || "").trim()).length
    : 0;
  const privFilled = pending
    ? Object.values(pending.bodyProfilePrivate || {}).filter(v => (v || "").trim()).length
    : 0;

  const usingCard = useCard && !!pending;
  const toggleUseCard = () => {
    const next = !useCard;
    setUseCard(next);
    if (next && pending?.name) setName(pending.name);
  };

  const martialModeButtons = MARTIAL_MODES.map((m) => (
    <button key={m.value} type="button" role="radio" aria-checked={martialMode === m.value}
      tabIndex={martialMode === m.value ? 0 : -1} onClick={() => setMartialMode(m.value)}>
      {m.label}
    </button>
  ));
  return (
    <div className="character-create-root" data-theme="night">
      <div className="entry-backdrop" data-dim="deep" style={backdropStyle()} />
      <div className={`character-create-card${step === "appearance" ? " character-create-card--wide" : ""}`} data-step={step}>
        <div className="character-create-title">初入江湖</div>
        <div className="character-create-sub">报上名号，方好行走曲措乡。</div>
        <EntrySteps step={step} withApi={apiStepDone} onlyIdentity={usingCard} />

        {pending && step === "identity" && (
          <div className="character-create-cardbox">
            <div className="character-create-cardbox-head">
              <span className="entry-label">入册待用的角色卡</span>
              <button
                type="button"
                className="entry-btn"
                data-variant="text"
                onClick={() => { clearPendingPlayerCard(); clearPendingStarterCompanion(); setPending(null); setUseCard(false); }}
                title="弃用这张卡，从头自己填"
              >
                弃用
              </button>
            </div>
            <div className="character-create-cardbox-info">
              {pending.name ? `名讳「${pending.name}」，` : ""}体貌公开 {pubFilled}/7 项，私密 {privFilled}/5 项
              {pending.special ? "，七维已录" : ""}
            </div>
            <button type="button" role="switch" aria-checked={useCard} className="entry-switch" onClick={toggleUseCard}>
              <span className="entry-switch-track" aria-hidden="true" />
              用这张卡的设定开局
            </button>
          </div>
        )}

        {step === "identity" && (
          <>
            <label className="character-create-field">
              <span className="entry-label">少侠名讳</span>
              <input
                className="character-create-input"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 12))}
                onKeyDown={(e) => { if (e.key === "Enter") submitIdentity(); }}
                placeholder="最多十二字"
              />
            </label>

            <div className="character-create-field">
              <span className="entry-label" id="character-create-martial">武学体系</span>
              <div className="character-create-seg" role="radiogroup" aria-labelledby="character-create-martial">
                {martialModeButtons}
              </div>
              <span className="character-create-hint">{MARTIAL_MODES.find((m) => m.value === martialMode)?.hint}</span>
            </div>

            <div className="character-create-field">
              <span className="entry-label" id="character-create-gender">性别</span>
              <div className="character-create-seg" role="radiogroup" aria-labelledby="character-create-gender">
                {GENDERS.map((g, index) => (
                  <button
                    key={g.value}
                    type="button"
                    role="radio"
                    aria-checked={gender === g.value}
                    tabIndex={gender === g.value ? 0 : -1}
                    onClick={() => setGender(g.value)}
                    onKeyDown={(e) => {
                      const next = radioKeyTarget(e.key, index, GENDERS.length);
                      if (next == null) return;
                      e.preventDefault();
                      setGender(GENDERS[next].value);
                      e.currentTarget.parentElement?.children[next]?.focus();
                    }}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {gender === "其他" && (
              <label className="character-create-field">
                <span className="entry-label">自称</span>
                <input
                  className="character-create-input"
                  value={customGender}
                  onChange={(e) => setCustomGender(e.target.value.slice(0, 8))}
                  placeholder="填写你认同的称谓，可留空"
                />
              </label>
            )}

            <div className="character-create-field">
              <span className="entry-label">同乡</span>
              <button
                type="button"
                role="switch"
                aria-checked={childhoodChecked}
                className="entry-switch"
                onClick={() => setChildhoodChecked((v) => !v)}
              >
                <span className="entry-switch-track" aria-hidden="true" />
                青梅竹马同行
              </button>
              {childhoodChecked && (
                <>
                  <div className="character-create-cardbox-info">
                    勾选后，曲措乡同乡神偷「许明月」开局零门槛随行入队（不占常规 OC 池），可改称呼。
                  </div>
                  <input
                    className="character-create-input"
                    value={childhoodName}
                    onChange={(e) => setChildhoodName(e.target.value.slice(0, 12))}
                    placeholder="许明月（留空用默认名，最多十二字）"
                  />
                </>
              )}
            </div>

            <button
              type="button"
              className="entry-btn"
              data-variant="primary"
              data-block=""
              onClick={submitIdentity}
              disabled={!canConfirm}
            >
              {usingCard ? "踏入曲措乡" : "下一步：选立绘与体貌"}
            </button>
          </>
        )}

        {step === "appearance" && (
          <PortraitBodyStep
            base={BASE}
            selectedPortraitId={selectedPortraitId}
            bodyProfile={bodyProfile}
            onSelectPortrait={handleSelectPortrait}
            onBodyChange={handleBodyChange}
            includeIntimate={includeIntimate}
            onIncludeIntimateChange={setIncludeIntimate}
            onBack={() => setStep("identity")}
            onContinue={continueToStats}
          />
        )}

        {step === "stats" && (
          <StatAllocator
            special={special}
            remaining={remainingSpecialPoints(special)}
            onAdjust={(key, delta) => setSpecial((current) => adjustSpecial(current, key, delta))}
            onRandomize={() => setSpecial(randomizeSpecial())}
            martialV2={martialMode === "v2"}
            onBack={() => setStep("appearance")}
            onContinue={continueToSkills}
          />
        )}

        {step === "skills" && (
          <StarterSkillCards
            skills={starterChoices}
            selectedId={starterSkillId}
            auxId={starterAuxId}
            profile={heroProfile}
            rerolls={rerolls}
            onSelect={setStarterSkillId}
            onSelectAux={setStarterAuxId}
            onReroll={rerollSkills}
            onBack={() => setStep("stats")}
            onConfirm={confirmBuild}
          />
        )}
      </div>
    </div>
  );
}

// 背景卷轴要读 BASE_URL，只这一处留在 JS 里；整屏定位在 tokens.css 的 .character-create-root。
// 创角背景随首页三态画面（同一个 localStorage 键，默认 start-bg.png），保持 data-dim="deep" 压暗
const backdropStyle = () => startBgStyle(readStartBgMode());
