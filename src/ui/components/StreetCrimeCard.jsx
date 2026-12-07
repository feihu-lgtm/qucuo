// BATTLE-2 市井恶行三路抉择：即时剧情写完后，在底部抉择区多出一行（紧贴任务推进/行动抉择条、输入框之上），
// 与「行动抉择」同一形态——左侧标签、右侧按钮，零内联样式。原先挂在正文上方，读着别扭，主人要求移到底部。
// 只读 store 层的现场摘要，点按钮交给上层 duelHandlers.chooseCrime，不碰任何状态直写。
import { useGameStore } from "../../store/gameStore.js";
import { CRIME_CHOICES, selectCrimeChoiceKey } from "../../store/crimeView.js";

export default function StreetCrimeCard({ onChoose }) {
  // 选成字符串再解析：zustand v5 无比较函数，返回新对象会每帧重渲
  const key = useGameStore(selectCrimeChoiceKey);
  if (!key) return null;
  const crime = JSON.parse(key);
  const options = [
    { key: CRIME_CHOICES.BRAVE, label: "见义勇为", title: `与${crime.perp}生死相搏` },
    { key: CRIME_CHOICES.STANDBY, label: "袖手旁观", title: `由${crime.perp}与${crime.victim}自己了断` },
    ...(crime.canAbet ? [{ key: CRIME_CHOICES.ABET, label: "助纣为虐", title: `与${crime.perp}二打一围攻${crime.victim}` }] : []),
  ];
  return (
    <div className="footer-action-bar footer-crime-bar" data-part="street-crime-bar">
      <span className="footer-choice-tag">{`市井恶行·${crime.label}`}</span>
      <span className="footer-choice-group">
        {options.map((option) => (
          <button key={option.key} type="button" className="quest-choice-btn footer-crime-btn" data-choice={option.key} title={option.title} onClick={() => onChoose?.(option.key)}>
            {option.label}
          </button>
        ))}
      </span>
    </div>
  );
}
