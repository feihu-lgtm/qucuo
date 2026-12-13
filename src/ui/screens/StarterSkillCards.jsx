// 创角第四步：选武学（v0.24.22 重做）。
// 上方「随身装备」：选了 54 侠客立绘时，列出该侠客开局带的兵刃/护身/佩饰（品阶、简述），并提示与哪路武学契合。
// 中间「已选」条：主修必选一门，辅修可选一门内功或轻功；主修选定后自动切到辅修位，
// 在辅修位点招式按换主修处理；不合规时直接说明原因，确认按钮置灰。
// 下方武学按门类分组：乡野杂学（三张随机抽，可重抽）+ 十五门正统通用武学；可按门类筛选，契合装备的高亮。
// 名字必须是卡里第一个 span：e2e 按它读出所选武功，再去武学栏里核对。
import React, { useMemo, useState } from "react";
import { deriveMoveFromSkill } from "../../domain/rules/npc/npcGeneration.js";
import { explainMove, moveTypeGist, passiveBonusBrief } from "../../domain/rules/economy/itemEffectText.js";
import { SKILL_TYPE } from "../../domain/data/kungfu/qucuoKungfu.js";
import { CLASSIC_STARTER_SKILLS, KUNGFU_CATEGORY } from "../../domain/data/kungfu/classicKungfu.js";
import { STARTER_SKILL_GROUP, isAuxSkill, validateStarterPicks } from "../../domain/rules/character/starterBuild.js";
import { Icon } from "../primitives/index.js";
import { itemTier, tierNameOf, tierOfQuality } from "../../domain/data/items/tierNames.js";

function typeLabel(skill) {
  return skill.type === SKILL_TYPE.MOVE ? `招式　${skill.moveType}` : skill.type;
}

function iconName(skill) {
  return skill.type === SKILL_TYPE.MOVE ? (skill.moveType || "招式") : skill.type;
}

export function skillEffectLine(skill) {
  if (skill.passiveBonus) return passiveBonusBrief(skill.passiveBonus);
  const move = deriveMoveFromSkill({ ...skill, stage: "入门" });
  const lines = explainMove(move).filter((line) => !line.text.startsWith("造成 ") && !line.text.startsWith("防御生效"));
  return lines[0]?.text || moveTypeGist(move);
}

const FILTER_RECOMMENDED = "推荐";
const FILTER_ALL = "全部";
const FILTER_INNER = "身法内功";
const CATEGORY_FILTERS = [
  STARTER_SKILL_GROUP.FOLK,
  KUNGFU_CATEGORY.SWORD, KUNGFU_CATEGORY.BLADE, KUNGFU_CATEGORY.FIST,
  KUNGFU_CATEGORY.POLE, KUNGFU_CATEGORY.HIDDEN, KUNGFU_CATEGORY.EXOTIC, FILTER_INNER,
];

function groupOf(skill) {
  if (!skill.category) return STARTER_SKILL_GROUP.FOLK;
  if (skill.category === KUNGFU_CATEGORY.QINGGONG || skill.category === KUNGFU_CATEGORY.NEIGONG) return FILTER_INNER;
  return skill.category;
}

// 纯函数：按筛选项与推荐集合把武学分组，供组件与单测共用。
// 推荐页＝侠客契合的正统武学＋本局抽到的三门乡野杂学（野球拳、讨饭手之类与兵刃无关，人人都能抽到，
// 不能因为默认立绘是五十四侠客就藏起来）。
export function groupStarterSkills({ draws = [], classics = CLASSIC_STARTER_SKILLS, filter = FILTER_ALL, recommended = new Set() }) {
  const folk = draws.map((skill) => ({ ...skill, category: undefined }));
  const all = [...folk, ...classics];
  const visible = filter === FILTER_RECOMMENDED
    ? [...classics.filter((skill) => recommended.has(skill.id)), ...folk]
    : filter === FILTER_ALL ? all : all.filter((skill) => groupOf(skill) === filter);
  const groups = [];
  for (const skill of visible) {
    const key = filter === FILTER_RECOMMENDED && skill.category ? FILTER_RECOMMENDED : groupOf(skill);
    let group = groups.find((item) => item.key === key);
    if (!group) { group = { key, skills: [] }; groups.push(group); }
    group.skills.push(skill);
  }
  return groups;
}

// 推荐集合：侠客预设的开局功法（首推）+ 与其兵刃大类契合的其余正统武学。
export function recommendedSkillIds(profile, classics = CLASSIC_STARTER_SKILLS) {
  const first = new Set(profile?.starterKungfuIds || []);
  const fit = new Set(first);
  if (profile?.weaponKind) {
    for (const skill of classics) if (skill.fitWeapons?.includes(profile.weaponKind)) fit.add(skill.id);
  }
  return { first, fit };
}

function EquipmentPanel({ profile }) {
  if (!profile) {
    return (
      <div className="starter-equip" data-empty="">
        <div className="starter-equip-head"><Icon name="行囊" size={14} /><span>随身装备</span></div>
        <div className="starter-equip-note">寻常出身，开局只带行囊里的几样杂物；选五十四侠客立绘可带其随身兵刃开局。</div>
      </div>
    );
  }
  const { equipment, name, title, faction, weaponTag } = profile;
  return (
    <div className="starter-equip">
      <div className="starter-equip-head">
        <Icon name="行囊" size={14} />
        <span>随身装备</span>
        <span className="starter-equip-who">{name}{title ? `「${title}」` : ""}{faction ? `　${faction}` : ""}</span>
      </div>
      {equipment.length ? (
        <ul className="starter-equip-list">
          {equipment.map((item) => (
            <li key={`${item.category}-${item.name}`} className="starter-equip-item">
              <span className="starter-equip-name">{item.name}</span>
              <span className="starter-equip-cat">{item.categoryText}</span>
              <span className="q" data-quality={item.quality}>{itemTier(item).name}</span>
              {item.desc && <span className="starter-equip-desc">{item.desc}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="starter-equip-note">这位侠客的随身兵刃尚未入册，开局先空手。</div>
      )}
      {weaponTag && <div className="starter-equip-fit">兵刃路数「{weaponTag}」，标「契合」的武学与之最顺手。</div>}
    </div>
  );
}

export default function StarterSkillCards({ skills, selectedId, auxId = null, rerolls, profile = null, onSelect, onSelectAux, onReroll, onConfirm, onBack }) {
  const [filter, setFilter] = useState(profile ? FILTER_RECOMMENDED : FILTER_ALL);
  const [slot, setSlot] = useState("main");
  const { first, fit } = useMemo(() => recommendedSkillIds(profile), [profile]);
  const groups = useMemo(
    () => groupStarterSkills({ draws: skills, filter, recommended: fit }),
    [skills, filter, fit],
  );
  const offeredIds = useMemo(() => [...skills, ...CLASSIC_STARTER_SKILLS].map((skill) => skill.id), [skills]);
  const byId = useMemo(() => new Map([...skills, ...CLASSIC_STARTER_SKILLS].map((skill) => [skill.id, skill])), [skills]);
  const verdict = validateStarterPicks({ mainId: selectedId, auxId }, offeredIds);
  const main = byId.get(selectedId);
  const aux = byId.get(auxId);
  const filters = [...(profile ? [FILTER_RECOMMENDED] : []), FILTER_ALL, ...CATEGORY_FILTERS];

  // 还没有主修（含重抽把主修清掉）时，选定位置一律落在主修。
  const activeSlot = main ? slot : "main";
  // 能做辅修：内功或轻功，不是当前主修，也不与主修同类（规则见 validateStarterPicks）。
  const canBeAux = (skill) => isAuxSkill(skill) && skill.id !== selectedId && skill.type !== main?.type;

  // 主修定下后自动切到辅修位，下一下点内功或轻功就落进辅修。
  const pickMain = (skill) => {
    onSelect(skill.id);
    if (auxId && (auxId === skill.id || byId.get(auxId)?.type === skill.type)) onSelectAux?.(null);
    setSlot("aux");
  };

  // 招式只能做主修：在辅修位点招式，也按换主修处理。
  const pick = (skill) => {
    if (activeSlot === "aux" && isAuxSkill(skill)) {
      if (!canBeAux(skill)) return;
      onSelectAux?.(auxId === skill.id ? null : skill.id);
      return;
    }
    pickMain(skill);
  };

  return (
    <>
      <EquipmentPanel profile={profile} />

      <div className="character-create-section-head">
        <span className="entry-label">选武学</span>
        <span className="character-create-section-meta">主修必选一门，辅修可选一门内功或轻功</span>
      </div>

      <div className="starter-pick-bar" aria-live="polite">
        <div className="character-create-seg" role="radiogroup" aria-label="选定位置">
          <button type="button" role="radio" aria-checked={activeSlot === "main"} onClick={() => setSlot("main")}>
            主修　{main ? main.name : "未选"}
          </button>
          <button type="button" role="radio" aria-checked={activeSlot === "aux"} onClick={() => setSlot("aux")}>
            辅修　{aux ? aux.name : "未选"}
          </button>
        </div>
        {!verdict.ok && <span className="starter-pick-warn">{verdict.reason}</span>}
      </div>

      <div className="starter-filter-row" role="group" aria-label="武学门类筛选">
        {filters.map((item) => (
          <button key={item} type="button" className="entry-chip" aria-pressed={filter === item} onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
      </div>

      <div className="starter-skill-scroll">
        {groups.length === 0 && <div className="starter-equip-note">此门类暂无可选武学。</div>}
        {groups.map((group) => (
          <section key={group.key} className="starter-skill-group">
            <div className="starter-skill-group-head">
              <span>{group.key}</span>
              {group.key === STARTER_SKILL_GROUP.FOLK && (
                <button type="button" className="entry-btn" data-variant="text" onClick={onReroll} disabled={rerolls <= 0}>
                  重抽　剩 {rerolls} 次
                </button>
              )}
            </div>
            <div className="starter-skill-card-list">
              {group.skills.map((skill) => {
                const isMain = selectedId === skill.id;
                const isAux = auxId === skill.id;
                const blocked = activeSlot === "aux" && isAuxSkill(skill) && !canBeAux(skill);
                const tag = first.has(skill.id) ? "首推" : fit.has(skill.id) ? "契合" : null;
                return (
                  <button
                    type="button"
                    key={skill.id}
                    className="starter-skill-card"
                    aria-pressed={isMain || isAux}
                    aria-disabled={blocked || undefined}
                    data-slot={isMain ? "main" : isAux ? "aux" : undefined}
                    data-recommended={tag ? "" : undefined}
                    onClick={() => pick(skill)}
                  >
                    <span className="starter-skill-name">{skill.name}</span>
                    <span className="starter-skill-meta">
                      <Icon name={iconName(skill)} size={14} />
                      <span>{typeLabel(skill)}</span>
                      {skill.category && <span>{skill.category}</span>}
                      <span className="q" data-quality={skill.quality}>{tierNameOf("martial", tierOfQuality(skill.quality))}</span>
                      {tag && <span className="starter-skill-badge">{tag}</span>}
                      {(isMain || isAux) && <span className="starter-skill-badge" data-state="on">{isMain ? "主修" : "辅修"}</span>}
                    </span>
                    {skill.moves?.length > 0 && <span className="starter-skill-moves">招式　{skill.moves.join("・")}</span>}
                    <span className="starter-skill-effect">{skillEffectLine(skill)}</span>
                    <span className="starter-skill-desc">{skill.desc}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="character-create-actions">
        {onBack && <button type="button" className="entry-btn" data-block="" onClick={onBack}>上一步</button>}
        <button type="button" className="entry-btn" data-variant="primary" data-block="" onClick={onConfirm} disabled={!verdict.ok}>
          踏入曲措乡
        </button>
      </div>
    </>
  );
}
