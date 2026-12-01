// 创角第四步：起手武功三选一。三张件色卡，选中那张描朱红细线；
// 卡上按武学门类或招式路数配线描图标（设计稿：每门武学不单独配图标，按路数显示）。
// 名字必须是卡里第一个 span：e2e 按它读出所选武功，再去武学栏里核对。
import React from "react";
import { deriveMoveFromSkill } from "../../domain/rules/npc/npcGeneration.js";
import { explainMove, moveTypeGist, passiveBonusBrief } from "../../domain/rules/economy/itemEffectText.js";
import { SKILL_TYPE } from "../../domain/data/kungfu/qucuoKungfu.js";
import { Icon } from "../primitives/index.js";

function typeLabel(skill) {
  return skill.type === SKILL_TYPE.MOVE ? `招式　${skill.moveType}` : skill.type;
}

function iconName(skill) {
  return skill.type === SKILL_TYPE.MOVE ? (skill.moveType || "招式") : skill.type;
}

function effectLine(skill) {
  if (skill.passiveBonus) return passiveBonusBrief(skill.passiveBonus);
  const move = deriveMoveFromSkill({ ...skill, stage: "入门" });
  const lines = explainMove(move).filter((line) => !line.text.startsWith("造成 ") && !line.text.startsWith("防御生效"));
  return lines[0]?.text || moveTypeGist(move);
}

export default function StarterSkillCards({ skills, selectedId, rerolls, onSelect, onReroll, onConfirm }) {
  return (
    <>
      <div className="character-create-section-head">
        <span className="entry-label">起手武功</span>
        <span className="character-create-section-meta">三选一</span>
      </div>
      <div className="starter-skill-card-list">
        {skills.map((skill) => (
          <button
            type="button"
            key={skill.id}
            className="starter-skill-card"
            aria-pressed={selectedId === skill.id}
            onClick={() => onSelect(skill.id)}
          >
            <span className="starter-skill-name">{skill.name}</span>
            <span className="starter-skill-meta">
              <Icon name={iconName(skill)} size={14} />
              <span>{typeLabel(skill)}</span>
              <span className="q" data-quality={skill.quality}>{skill.quality}</span>
            </span>
            <span className="starter-skill-effect">{effectLine(skill)}</span>
            <span className="starter-skill-desc">{skill.desc}</span>
          </button>
        ))}
      </div>
      <div className="character-create-actions">
        <button type="button" className="entry-btn" data-block="" onClick={onReroll} disabled={rerolls <= 0}>
          重抽　剩 {rerolls} 次
        </button>
        <button type="button" className="entry-btn" data-variant="primary" data-block="" onClick={onConfirm} disabled={!selectedId}>
          踏入曲措乡
        </button>
      </div>
    </>
  );
}
